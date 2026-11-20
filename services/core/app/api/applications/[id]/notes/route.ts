import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

interface RouteParams {
  params: Promise<{ id: string }>;
}

interface CreateNoteBody {
  body?: unknown;
}

interface NoteRow {
  id: string;
  application_id: string;
  author_id: string;
  body: string;
  created_at: string;
  updated_at: string;
  author_email?: string;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");

  if (!companyId) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "company_id required" } },
      { status: 401 },
    );
  }

  if (!UUID_REGEX.test(id)) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "application not found" } },
      { status: 404 },
    );
  }

  // First verify the application exists and belongs to this company
  const appCheck = await pool.query(
    `SELECT id FROM applications WHERE id = $1 AND company_id = $2`,
    [id, companyId],
  );

  if (appCheck.rows.length === 0) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "application not found" } },
      { status: 404 },
    );
  }

  // Fetch notes with author information
  const result = await pool.query<NoteRow>(
    `SELECT n.id, n.application_id, n.author_id, n.body, n.created_at, n.updated_at,
            u.email as author_email
     FROM notes n
     LEFT JOIN users u ON n.author_id = u.id
     WHERE n.application_id = $1 AND n.company_id = $2
     ORDER BY n.created_at DESC`,
    [id, companyId],
  );

  return NextResponse.json(result.rows);
}

export async function POST(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");
  const authorId = request.headers.get("x-auth-sub");

  if (!companyId) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "company_id required" } },
      { status: 401 },
    );
  }

  if (!authorId) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "author_id required" } },
      { status: 401 },
    );
  }

  if (!UUID_REGEX.test(id)) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "application not found" } },
      { status: 404 },
    );
  }

  const requestBody = (await request.json().catch(() => ({}))) as CreateNoteBody;
  const { body } = requestBody;

  if (typeof body !== "string" || body.trim().length === 0) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "body is required and cannot be empty" } },
      { status: 400 },
    );
  }

  // Insert note only if the application belongs to the authenticated company
  // This enforces ownership during insertion
  const result = await pool.query(
    `INSERT INTO notes (company_id, application_id, author_id, body)
     SELECT $1, $2, $3, $4
     FROM applications
     WHERE id = $2 AND company_id = $1
     RETURNING id, application_id, author_id, body, created_at`,
    [companyId, id, authorId, body.trim()],
  );

  if (result.rows.length === 0) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "application not found" } },
      { status: 404 },
    );
  }

  return NextResponse.json(result.rows[0], { status: 201 });
}
