import { NextResponse } from "next/server";
import { pool, verifyToken } from "@cps-template/shared";

interface MeRow {
  id: string;
  name: string;
  email: string;
  role: string;
  company_id: string | null;
  company_name: string | null;
}

function unauthenticated(): NextResponse {
  return NextResponse.json(
    { error: { code: "UNAUTHENTICATED", message: "missing or invalid token" } },
    { status: 401 },
  );
}

// The signed-in user's profile, for the app shell. It sits outside /api/* so
// candidates can call it too, which means it checks the token itself.
export async function GET(request: Request): Promise<NextResponse> {
  const authHeader = request.headers.get("authorization");
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice("Bearer ".length) : undefined;
  if (!token) return unauthenticated();

  let sub: string;
  try {
    sub = (await verifyToken(token)).sub;
  } catch {
    return unauthenticated();
  }

  const result = await pool.query<MeRow>(
    `SELECT u.id, u.name, u.email, u.role, u.company_id, c.name AS company_name
     FROM users u
     LEFT JOIN companies c ON c.id = u.company_id
     WHERE u.id = $1`,
    [sub],
  );
  const row = result.rows[0];
  if (!row) return unauthenticated();

  return NextResponse.json({
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    company: row.company_id ? { id: row.company_id, name: row.company_name } : null,
  });
}
