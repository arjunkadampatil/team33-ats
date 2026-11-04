import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

interface RouteParams {
  params: Promise<{ id: string }>;
}

interface PatchJobBody {
  status?: unknown;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INVALID_TEXT_REPRESENTATION = "22P02";

export async function PATCH(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");
  const role = request.headers.get("x-auth-role");

  if (role !== "recruiter") {
    return NextResponse.json(
      { error: { code: "FORBIDDEN", message: "only recruiters can update job status" } },
      { status: 403 },
    );
  }

  if (!UUID_REGEX.test(id)) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "job not found" } },
      { status: 404 },
    );
  }

  const rawBody = await request.json().catch(() => null);
  const body: PatchJobBody =
    rawBody !== null && typeof rawBody === "object" && !Array.isArray(rawBody)
      ? (rawBody as PatchJobBody)
      : {};
  const { status } = body;

  if (typeof status !== "string" || (status !== "open" && status !== "closed")) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "status must be 'open' or 'closed'" } },
      { status: 400 },
    );
  }

  try {
    const result = await pool.query(
      `UPDATE jobs SET status = $1
       WHERE id = $2 AND company_id = $3
       RETURNING id, title, description, status, headcount, created_at`,
      [status, id, companyId],
    );
    const job = result.rows[0];

    if (!job) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "job not found" } },
        { status: 404 },
      );
    }

    return NextResponse.json(job);
  } catch (err) {
    if ((err as { code?: string }).code === INVALID_TEXT_REPRESENTATION) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "job not found" } },
        { status: 404 },
      );
    }
    throw err;
  }
}
