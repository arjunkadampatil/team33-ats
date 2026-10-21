import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

interface RouteParams {
  params: Promise<{ id: string; tag: string }>;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function errorResponse(status: number, code: string, message: string): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status });
}

function decodeTag(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export async function DELETE(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id, tag: rawTag } = await params;
  const companyId = request.headers.get("x-auth-company-id");

  if (!UUID_PATTERN.test(id)) {
    return errorResponse(400, "VALIDATION", "candidate id must be a valid UUID");
  }

  const candidate = await pool.query("SELECT 1 FROM candidates WHERE id = $1 AND company_id = $2", [id, companyId]);
  if (candidate.rows.length === 0) {
    return errorResponse(404, "NOT_FOUND", "candidate not found");
  }

  await pool.query("DELETE FROM candidate_tags WHERE candidate_id = $1 AND company_id = $2 AND tag = $3", [
    id,
    companyId,
    decodeTag(rawTag).trim(),
  ]);
  return new NextResponse(null, { status: 204 });
}
