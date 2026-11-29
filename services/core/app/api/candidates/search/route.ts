import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

export async function GET(request: Request): Promise<NextResponse> {
  const companyId = request.headers.get("x-auth-company-id");
  const q = new URL(request.url).searchParams.get("q") ?? "";

  // Postgres text cannot hold a NUL character, so no candidate contains one.
  if (q.includes("\0")) {
    return NextResponse.json([]);
  }

  // q is a query parameter, never part of the SQL text. strpos matches it as
  // plain characters, so a quote cannot end the string and % or _ are not wildcards.
  const result = await pool.query(
    `SELECT id, name, email, resume_uri, created_at FROM candidates
     WHERE company_id = $1
       AND (strpos(lower(name), lower($2::text)) > 0
         OR strpos(lower(email), lower($2::text)) > 0
         OR strpos(lower(resume_text), lower($2::text)) > 0)
     ORDER BY created_at LIMIT 50`,
    [companyId, q],
  );
  return NextResponse.json(result.rows);
}
