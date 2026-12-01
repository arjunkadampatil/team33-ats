import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const limit = Math.min(
    Math.max(Number(url.searchParams.get("limit") ?? DEFAULT_LIMIT) || DEFAULT_LIMIT, 1),
    MAX_LIMIT,
  );
  const offset = Math.max(Number(url.searchParams.get("offset") ?? 0) || 0, 0);

  const result = await pool.query(
    `SELECT j.id, j.title, j.description, j.status, j.headcount, j.created_at,
            c.name AS company_name
     FROM jobs j
     JOIN companies c ON c.id = j.company_id
     WHERE j.status = 'open'
     ORDER BY j.created_at DESC, j.id
     LIMIT $1 OFFSET $2`,
    [limit, offset],
  );

  return NextResponse.json(result.rows);
}
