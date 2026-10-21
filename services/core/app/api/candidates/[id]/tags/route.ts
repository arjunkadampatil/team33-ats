import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const MAX_TAG_LENGTH = 30;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function errorResponse(status: number, code: string, message: string): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status });
}

async function candidateExists(candidateId: string, companyId: string | null): Promise<boolean> {
  const result = await pool.query("SELECT 1 FROM candidates WHERE id = $1 AND company_id = $2", [
    candidateId,
    companyId,
  ]);
  return result.rows.length > 0;
}

export async function GET(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");

  if (!UUID_PATTERN.test(id)) {
    return errorResponse(400, "VALIDATION", "candidate id must be a valid UUID");
  }
  if (!(await candidateExists(id, companyId))) {
    return errorResponse(404, "NOT_FOUND", "candidate not found");
  }

  const result = await pool.query(
    "SELECT tag FROM candidate_tags WHERE candidate_id = $1 AND company_id = $2 ORDER BY created_at, tag",
    [id, companyId],
  );
  return NextResponse.json({ tags: result.rows.map((row) => row.tag) });
}

export async function POST(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");
  const body = (await request.json().catch(() => ({}))) as { tag?: unknown };

  if (!UUID_PATTERN.test(id)) {
    return errorResponse(400, "VALIDATION", "candidate id must be a valid UUID");
  }
  if (typeof body.tag !== "string" || body.tag.trim().length === 0) {
    return errorResponse(400, "VALIDATION", "tag is required and must be a non-empty string");
  }
  const tag = body.tag.trim();
  if (tag.length > MAX_TAG_LENGTH) {
    return errorResponse(400, "VALIDATION", `tag must be at most ${MAX_TAG_LENGTH} characters`);
  }
  if (!(await candidateExists(id, companyId))) {
    return errorResponse(404, "NOT_FOUND", "candidate not found");
  }

  await pool.query(
    `INSERT INTO candidate_tags (candidate_id, company_id, tag)
     VALUES ($1, $2, $3)
     ON CONFLICT (candidate_id, tag) DO NOTHING`,
    [id, companyId, tag],
  );
  return NextResponse.json({ tag }, { status: 201 });
}
