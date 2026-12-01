import { NextResponse } from "next/server";
import { pool, hashPassword, signToken } from "@cps-template/shared";

interface SignupBody {
  name?: unknown;
  email?: unknown;
  password?: unknown;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json().catch(() => ({}))) as SignupBody;
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!name) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "Full name is required" } },
      { status: 400 },
    );
  }

  if (!email || !EMAIL_REGEX.test(email)) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "Please enter a valid email address" } },
      { status: 400 },
    );
  }

  if (password.length < 6) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "Password must be at least 6 characters" } },
      { status: 400 },
    );
  }

  const existing = await pool.query("SELECT id FROM users WHERE email = $1", [email]);
  if (existing.rows.length > 0) {
    return NextResponse.json(
      { error: { code: "CONFLICT", message: "An account with this email already exists" } },
      { status: 409 },
    );
  }

  const passwordHash = hashPassword(password);
  let user: { id: string; name: string; email: string; role: string };
  try {
    const result = await pool.query<{ id: string; name: string; email: string; role: string }>(
      `INSERT INTO users (name, email, password_hash, role, company_id)
       VALUES ($1, $2, $3, 'candidate', NULL)
       RETURNING id, name, email, role`,
      [name, email, passwordHash],
    );
    user = result.rows[0];
  } catch (err) {
    if ((err as { code?: string }).code === "23505") {
      return NextResponse.json(
        { error: { code: "CONFLICT", message: "An account with this email already exists" } },
        { status: 409 },
      );
    }
    throw err;
  }

  const token = await signToken({
    sub: user.id,
    company_id: "",
    role: user.role,
  });

  return NextResponse.json(
    { token, user: { id: user.id, name: user.name, email: user.email, role: user.role } },
    { status: 201 },
  );
}
