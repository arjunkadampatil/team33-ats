import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

export async function GET(request: Request): Promise<NextResponse> {
  const companyId = request.headers.get("x-auth-company-id");
  const url = new URL(request.url);
  const status = url.searchParams.get("status");
  const limit = Math.min(Number(url.searchParams.get("limit") ?? DEFAULT_LIMIT) || DEFAULT_LIMIT, MAX_LIMIT);
  const offset = Number(url.searchParams.get("offset") ?? 0) || 0;

  if (status !== null && status !== "open" && status !== "closed") {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "status must be 'open' or 'closed'" } },
      { status: 400 },
    );
  }

  const params: unknown[] = [companyId];
  let where = "company_id = $1";
  if (status !== null) {
    params.push(status);
    where += ` AND status = $${params.length}`;
  }
  params.push(limit, offset);
  const limitIndex = params.length - 1;
  const offsetIndex = params.length;

  const result = await pool.query(
    `SELECT id, title, description, status, headcount, created_at FROM jobs WHERE ${where} ORDER BY created_at, id LIMIT $${limitIndex} OFFSET $${offsetIndex}`,
    params,
  );
  return NextResponse.json(result.rows);
}

interface CreateJobBody {
  title?: unknown;
  description?: unknown;
  status?: unknown;
  headcount?: unknown;
}

export async function POST(request: Request): Promise<NextResponse> {
  const companyId = request.headers.get("x-auth-company-id");
  const body = (await request.json().catch(() => ({}))) as CreateJobBody;
  const { title, description, status, headcount } = body;

  if (typeof title !== "string" || title.length === 0) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "title is required" } },
      { status: 400 },
    );
  }

  if (status !== undefined && status !== "open" && status !== "closed") {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "status must be 'open' or 'closed'" } },
      { status: 400 },
    );
  }

  const result = await pool.query(
    `INSERT INTO jobs (company_id, title, description, status, headcount)
     VALUES ($1, $2, COALESCE($3, ''), COALESCE($4, 'open'), COALESCE($5, 1))
     RETURNING id, title, description, status, headcount, created_at`,
    [
      companyId,
      title,
      typeof description === "string" ? description : null,
      typeof status === "string" ? status : null,
      typeof headcount === "number" ? headcount : null,
    ],
  );
  return NextResponse.json(result.rows[0], { status: 201 });
}
