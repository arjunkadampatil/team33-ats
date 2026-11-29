import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

export async function GET(request: Request): Promise<NextResponse> {
  const applicationId = new URL(request.url).searchParams.get("application_id");

  const result = await pool.query(
    `SELECT id, company_id, application_id, slot_id, created_at
     FROM interviews WHERE application_id = $1 ORDER BY created_at`,
    [applicationId],
  );
  return NextResponse.json(result.rows);
}

interface CreateInterviewBody {
  application_id?: unknown;
  slot_id?: unknown;
}

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json().catch(() => ({}))) as CreateInterviewBody;
  const { application_id, slot_id } = body;

  if (typeof application_id !== "string" || typeof slot_id !== "string") {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "application_id and slot_id are required" } },
      { status: 400 },
    );
  }

  // The slot row is locked for the rest of this transaction, so concurrent
  // bookings of the same slot wait for each other here: the capacity check
  // and the insert then happen one request at a time per slot, while other
  // slots are untouched and book in parallel.
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const slotResult = await client.query(
      "SELECT company_id, capacity FROM interview_slots WHERE id = $1 FOR UPDATE",
      [slot_id],
    );
    const slot = slotResult.rows[0] as { company_id: string; capacity: number } | undefined;

    if (!slot) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "slot not found" } },
        { status: 404 },
      );
    }

    const countResult = await client.query(
      "SELECT count(*) FROM interviews WHERE slot_id = $1",
      [slot_id],
    );
    const bookedCount = Number(countResult.rows[0].count);

    if (bookedCount >= slot.capacity) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: { code: "CONFLICT", message: "slot is full" } },
        { status: 409 },
      );
    }

    const result = await client.query(
      `INSERT INTO interviews (company_id, application_id, slot_id)
       VALUES ($1, $2, $3)
       RETURNING id, application_id, slot_id, created_at`,
      [slot.company_id, application_id, slot_id],
    );
    await client.query("COMMIT");
    return NextResponse.json(result.rows[0], { status: 201 });
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
