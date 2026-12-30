import { NextResponse } from "next/server";
import { pool, verifyToken } from "@cps-template/shared";

interface MyApplicationRow {
  id: string;
  stage: string;
  created_at: string;
  updated_at: string;
  job_id: string;
  job_title: string;
  job_status: string;
  company_name: string;
}

function errorResponse(status: number, code: string, message: string): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status });
}

// A candidate's own applications. The proxy keeps candidates out of /api/*,
// so this route checks the token itself. Applications are matched to the
// account by email, the same key /public/apply uses to stop duplicates.
export async function GET(request: Request): Promise<NextResponse> {
  const authHeader = request.headers.get("authorization");
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice("Bearer ".length) : undefined;
  if (!token) return errorResponse(401, "UNAUTHENTICATED", "missing or invalid token");

  let claims: { sub: string; role: string };
  try {
    claims = await verifyToken(token);
  } catch {
    return errorResponse(401, "UNAUTHENTICATED", "missing or invalid token");
  }
  if (claims.role !== "candidate") {
    return errorResponse(403, "FORBIDDEN", "only candidates have their own applications");
  }

  const user = await pool.query<{ email: string }>("SELECT email FROM users WHERE id = $1", [claims.sub]);
  if (!user.rows[0]) return errorResponse(401, "UNAUTHENTICATED", "missing or invalid token");

  const result = await pool.query<MyApplicationRow>(
    `SELECT a.id, a.stage, a.created_at, a.updated_at,
            j.id AS job_id, j.title AS job_title, j.status AS job_status,
            co.name AS company_name
     FROM applications a
     JOIN candidates c ON c.id = a.candidate_id
     JOIN jobs j ON j.id = a.job_id
     JOIN companies co ON co.id = a.company_id
     WHERE LOWER(c.email) = LOWER($1)
     ORDER BY a.created_at DESC
     LIMIT 200`,
    [user.rows[0].email],
  );

  return NextResponse.json(
    result.rows.map((row) => ({
      id: row.id,
      stage: row.stage,
      created_at: row.created_at,
      updated_at: row.updated_at,
      job: { id: row.job_id, title: row.job_title, status: row.job_status },
      company_name: row.company_name,
    })),
  );
}
