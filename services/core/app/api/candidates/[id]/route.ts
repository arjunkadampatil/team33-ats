import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");

  const result = await pool.query(
    "SELECT id, company_id, name, email, resume_text, resume_uri, created_at FROM candidates WHERE id = $1 AND company_id = $2",
    [id, companyId],
  );
  const candidate = result.rows[0];

  if (!candidate) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "candidate not found" } },
      { status: 404 },
    );
  }

  return NextResponse.json(candidate);
}
