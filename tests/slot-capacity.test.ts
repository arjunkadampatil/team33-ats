/**
 * M3-R1: Interview slot overbooking race condition
 *
 * Reproduces the bug where concurrent POST /interviews requests to the same
 * capacity-1 slot all succeed, exceeding the slot's capacity.
 *
 * Root cause: the booking route uses a non-atomic check-then-insert pattern:
 *   1. SELECT count(*) FROM interviews WHERE slot_id = $1   -- capacity check
 *   2. INSERT INTO interviews ...                           -- booking
 *
 * Between steps 1 and 2 there is no lock. When N requests run concurrently,
 * all of them read count=0, all pass the capacity check, and all insert a row.
 * The fix (M3-R1-B) must use an atomic SELECT … FOR UPDATE or a single
 * INSERT … WHERE (SELECT count …) < capacity inside a transaction.
 *
 * TWO assertions here:
 *
 * 1. Structural: the route source must NOT contain the unguarded two-query
 *    pattern (bare SELECT count followed by INSERT outside a transaction).
 *    This fails deterministically until the fix is applied.
 *
 * 2. Concurrency: 50 simultaneous requests must not produce more than one
 *    successful booking. This provides a runtime safety net.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { queryDb, SCHEDULING_URL } from "./helpers.js";

describe("M3-R1: slot capacity is never exceeded under concurrent bookings", () => {
  let slotId: string;
  let applicationIds: string[];

  // Track exact slot/application pairs created by tests for safe cleanup
  const createdInterviews: Array<{ slotId: string; applicationId: string }> = [];

  beforeAll(() => {
    // Find a capacity-1 slot that currently has no interviews booked.
    slotId = queryDb(
      `SELECT s.id
       FROM interview_slots s
       WHERE s.capacity = 1
         AND NOT EXISTS (
           SELECT 1 FROM interviews i WHERE i.slot_id = s.id
         )
       LIMIT 1`,
    );

    if (!slotId) {
      throw new Error(
        "No capacity-1 slot without an existing interview found in seed data. " +
          "Run `make seed` to restore fixtures.",
      );
    }

    // Gather 50 application ids whose company matches the slot's company and
    // that are not already booked into any interview.
    const raw = queryDb(
      `SELECT a.id
       FROM applications a
       JOIN interview_slots s ON s.id = '${slotId}'
       WHERE a.company_id = s.company_id
         AND a.id NOT IN (SELECT application_id FROM interviews)
       LIMIT 50`,
    );

    applicationIds = raw
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    if (applicationIds.length < 2) {
      throw new Error(
        `Need at least 2 un-booked applications for the slot's company; found ${applicationIds.length}. ` +
          "Run `make seed` to restore fixtures.",
      );
    }
  });

  it("route uses an atomic booking pattern (structural check)", () => {
    // Read the booking route source directly.
    const routePath = resolve(
      __dirname,
      "../services/scheduling/app/interviews/route.ts",
    );
    const src = readFileSync(routePath, "utf8");

    // The unsafe pattern: a bare SELECT count(*) followed somewhere later by
    // an INSERT, with no BEGIN/transaction wrapping the pair.
    // We detect "SELECT count" appearing in the file at all without a
    // surrounding transaction. A fixed implementation removes this count query
    // in favour of a FOR UPDATE lock or a constraint-based insert.
    const hasUnsafeCount = /SELECT\s+count\s*\(/i.test(src);
    const hasTransaction = /BEGIN|START TRANSACTION|pool\.query\s*\(\s*['"`]BEGIN/i.test(src);

    // If there is a SELECT count without a wrapping transaction, the race is
    // still present. This assertion fails until M3-R1-B applies the fix.
    expect(
      hasUnsafeCount && !hasTransaction,
      "Booking route still uses an unguarded SELECT count → INSERT pattern " +
        "(TOCTOU race condition). " +
        "Fix: wrap the count check and INSERT in a transaction with SELECT … FOR UPDATE, " +
        "or replace the count check with a constraint-based atomic INSERT.",
    ).toBe(false);
  });

  it("allows exactly one booking for a capacity-1 slot under concurrent load", async () => {
    // Track all attempted pairs for cleanup BEFORE sending requests
    // (we don't know which one will succeed, so track all of them)
    applicationIds.forEach(appId => {
      createdInterviews.push({ slotId, applicationId: appId });
    });

    // Fire all concurrent POST /interviews requests – same slot_id, different
    // application_id values – and collect the HTTP status codes.
    const responses = await Promise.all(
      applicationIds.map((application_id) =>
        request(SCHEDULING_URL)
          .post("/interviews")
          .send({ application_id, slot_id: slotId }),
      ),
    );

    const statuses = responses.map((r) => r.status);
    const successes = statuses.filter((s) => s === 201);
    const conflicts = statuses.filter((s) => s === 409);

    // Exactly one request should succeed; every other must get 409.
    expect(successes.length).toBe(1);
    expect(conflicts.length).toBe(applicationIds.length - 1);

    // Double-check at the DB level: the slot must hold exactly one interview.
    const dbCount = Number(
      queryDb(`SELECT count(*) FROM interviews WHERE slot_id = '${slotId}'`),
    );
    expect(dbCount).toBe(1);
  });

  it("rejects another booking when the slot is already full", async () => {
    // Find a different capacity-1 slot that currently has no interviews booked.
    const fullSlotId = queryDb(
      `SELECT s.id
       FROM interview_slots s
       WHERE s.capacity = 1
         AND s.id != '${slotId}'
         AND NOT EXISTS (
           SELECT 1 FROM interviews i WHERE i.slot_id = s.id
         )
       LIMIT 1`,
    );

    if (!fullSlotId) {
      throw new Error(
        "No second capacity-1 slot without an existing interview found in seed data. " +
          "Run `make seed` to restore fixtures.",
      );
    }

    // Find two unbooked applications for the same company as this slot
    const raw = queryDb(
      `SELECT a.id
       FROM applications a
       JOIN interview_slots s ON s.id = '${fullSlotId}'
       WHERE a.company_id = s.company_id
         AND a.id NOT IN (SELECT application_id FROM interviews)
       LIMIT 2`,
    );

    const testApplicationIds = raw
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    if (testApplicationIds.length < 2) {
      throw new Error(
        `Need at least 2 un-booked applications for the slot's company; found ${testApplicationIds.length}. ` +
          "Run `make seed` to restore fixtures.",
      );
    }

    // Track both pairs for cleanup BEFORE sending any requests
    // (if the bug exists, the second booking might succeed; cleanup must handle both)
    createdInterviews.push({ slotId: fullSlotId, applicationId: testApplicationIds[0] });
    createdInterviews.push({ slotId: fullSlotId, applicationId: testApplicationIds[1] });

    // Book the slot using the first application
    const firstResponse = await request(SCHEDULING_URL)
      .post("/interviews")
      .send({ application_id: testApplicationIds[0], slot_id: fullSlotId });

    expect(firstResponse.status).toBe(201);

    // Attempt to book the same slot using the second application
    const secondResponse = await request(SCHEDULING_URL)
      .post("/interviews")
      .send({ application_id: testApplicationIds[1], slot_id: fullSlotId });

    expect(secondResponse.status).toBe(409);

    // Verify at the DB level: the slot must hold exactly one interview
    const dbCount = Number(
      queryDb(`SELECT count(*) FROM interviews WHERE slot_id = '${fullSlotId}'`),
    );
    expect(dbCount).toBe(1);
  });

  afterAll(() => {
    // Clean up only the interview records created by this test file.
    // Do NOT delete the three pre-existing records in slot de9346d4-441b-44c6-bc40-2ddc8b53b30a.

    if (createdInterviews.length === 0) {
      // No resources were created, skip cleanup
      return;
    }

    // Group pairs by slot for efficient batch deletion
    const slotGroups = new Map<string, string[]>();

    for (const { slotId, applicationId } of createdInterviews) {
      if (!slotGroups.has(slotId)) {
        slotGroups.set(slotId, []);
      }
      slotGroups.get(slotId)!.push(applicationId);
    }

    // Build DELETE statements for each slot with exact application pairs
    for (const [slotId, appIds] of slotGroups.entries()) {
      const appIdList = appIds.map(id => `'${id}'`).join(", ");

      try {
        // Delete only interviews matching this exact slot AND one of its tracked applications
        queryDb(
          `DELETE FROM interviews
           WHERE slot_id = '${slotId}'
             AND application_id IN (${appIdList})`
        );
      } catch (error) {
        // Log the error but don't fail the test suite if cleanup fails
        console.warn(`Failed to clean up interviews for slot ${slotId}:`, error);
      }
    }
  });
});
