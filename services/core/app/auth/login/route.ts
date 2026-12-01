import { NextResponse } from "next/server";
import { pool, verifyPassword, signToken } from "@cps-template/shared";

interface LoginBody {
  email?: unknown;
  password?: unknown;
}

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json().catch(() => ({}))) as LoginBody;
  const { email, password } = body;

  if (typeof email !== "string" || typeof password !== "string") {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "email and password are required" } },
      { status: 400 },
    );
  }

  const emailNormalized = email.trim().toLowerCase();
  const result = await pool.query(
    "SELECT id, company_id, role, name, password_hash FROM users WHERE LOWER(email) = $1",
    [emailNormalized],
  );
  const user = result.rows[0] as
    | { id: string; company_id: string | null; role: string; name: string; password_hash: string }
    | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Invalid email or password" } },
      { status: 401 },
    );
  }

  const token = await signToken({
    sub: user.id,
    company_id: user.company_id ?? "",
    role: user.role,
  });
  return NextResponse.json({ token, role: user.role, name: user.name });
}
