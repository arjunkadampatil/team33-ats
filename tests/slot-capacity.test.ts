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
 * The fix (M3-R1-B) will use an atomic SELECT … FOR UPDATE or a single
 * INSERT … WHERE (SELECT count …) < capacity inside a transaction.
 */

import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { queryDb, SCHEDULING_URL } from "./helpers.js";

describe("M3-R1: slot capacity is never exceeded under concurrent bookings", () => {
  let slotId: string;
  let applicationIds: string[];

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

    // Gather 10 application ids whose company matches the slot's company and
    // that are not already booked into any interview (to avoid FK / unique
    // constraint errors unrelated to the capacity check).
    const raw = queryDb(
      `SELECT a.id
       FROM applications a
       JOIN interview_slots s ON s.id = '${slotId}'
       WHERE a.company_id = s.company_id
         AND a.id NOT IN (SELECT application_id FROM interviews)
       LIMIT 10`,
    );

    applicationIds = raw
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    if (applicationIds.length < 10) {
      throw new Error(
        `Need at least 10 un-booked applications for the slot's company; found ${applicationIds.length}. ` +
          "Run `make seed` to restore fixtures.",
      );
    }
  });

  it("allows exactly one booking for a capacity-1 slot under concurrent load", async () => {
    // Fire 10 concurrent POST /interviews requests – same slot_id, different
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

    // Exactly one request should succeed; the other nine must get 409.
    expect(successes.length).toBe(1);
    expect(conflicts.length).toBe(applicationIds.length - 1);

    // Double-check at the DB level: the slot must hold exactly one interview.
    const dbCount = Number(
      queryDb(
        `SELECT count(*) FROM interviews WHERE slot_id = '${slotId}'`,
      ),
    );
    expect(dbCount).toBe(1);
  });
});
