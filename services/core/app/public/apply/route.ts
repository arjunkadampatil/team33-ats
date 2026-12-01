import { NextResponse } from "next/server";
import { pool, verifyToken } from "@cps-template/shared";
import { extractPdfText, MAX_PDF_BYTES, PdfValidationError } from "../../../src/pdf";

interface PublicApplyBody {
  job_id?: unknown;
  name?: unknown;
  email?: unknown;
  resume_text?: unknown;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function resolveCallerIdentity(
  request: Request,
): Promise<{ name: string; email: string } | null> {
  const authHeader = request.headers.get("authorization");
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length)
    : undefined;
  if (!token) return null;

  try {
    const claims = await verifyToken(token);
    const userRes = await pool.query<{ name: string; email: string }>(
      "SELECT name, email FROM users WHERE id = $1",
      [claims.sub],
    );
    return userRes.rows[0] ?? null;
  } catch {
    return null;
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const contentType = request.headers.get("content-type") ?? "";

  let jobId: string;
  let name: string;
  let email: string;
  let resumeText: string;
  let resumeUri: string | null = null;

  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData().catch(() => null);
    if (!formData) {
      return NextResponse.json(
        { error: { code: "VALIDATION", message: "Invalid form submission" } },
        { status: 400 },
      );
    }

    const rawJobId = formData.get("job_id");
    const rawName = formData.get("name");
    const rawEmail = formData.get("email");
    const file = formData.get("resume");

    jobId = typeof rawJobId === "string" ? rawJobId.trim() : "";
    name = typeof rawName === "string" ? rawName.trim() : "";
    email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";

    if (!name || !email) {
      const caller = await resolveCallerIdentity(request);
      if (caller) {
        if (!name) name = caller.name;
        if (!email) email = caller.email.toLowerCase();
      }
    }

    if (!jobId || !name || !email) {
      return NextResponse.json(
        { error: { code: "VALIDATION", message: "Job, full name, and email are required" } },
        { status: 400 },
      );
    }

    if (!EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { error: { code: "VALIDATION", message: "Please enter a valid email address" } },
        { status: 400 },
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: { code: "VALIDATION", message: "Please attach your resume as a PDF file" } },
        { status: 400 },
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { error: { code: "VALIDATION", message: "The uploaded PDF file is empty" } },
        { status: 400 },
      );
    }

    if (file.size > MAX_PDF_BYTES) {
      return NextResponse.json(
        { error: { code: "VALIDATION", message: "Resume PDF must be 5 MB or smaller" } },
        { status: 400 },
      );
    }

    const hasPdfExtension = file.name.toLowerCase().endsWith(".pdf");
    const hasPdfMime = !file.type || file.type === "application/pdf";
    if (!hasPdfExtension && !hasPdfMime) {
      return NextResponse.json(
        { error: { code: "VALIDATION", message: "Only PDF resume files are accepted" } },
        { status: 400 },
      );
    }

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      resumeText = await extractPdfText(bytes);
      resumeUri = file.name || "resume.pdf";
    } catch (err) {
      const message =
        err instanceof PdfValidationError
          ? err.message
          : "Could not process the uploaded PDF file";
      return NextResponse.json(
        { error: { code: "VALIDATION", message } },
        { status: 400 },
      );
    }
  } else {
    const body = (await request.json().catch(() => ({}))) as PublicApplyBody;
    jobId = typeof body.job_id === "string" ? body.job_id.trim() : "";
    name = typeof body.name === "string" ? body.name.trim() : "";
    email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    resumeText = typeof body.resume_text === "string" ? body.resume_text : "";

    if (!jobId || !name || !email) {
      return NextResponse.json(
        { error: { code: "VALIDATION", message: "job_id, name, and email are required" } },
        { status: 400 },
      );
    }
  }

  if (!UUID_REGEX.test(jobId)) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "Job not found" } },
      { status: 404 },
    );
  }

  const job = await pool.query<{ id: string; company_id: string; status: string }>(
    "SELECT id, company_id, status FROM jobs WHERE id = $1",
    [jobId],
  );
  const jobRow = job.rows[0];

  if (!jobRow) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "Job not found" } },
      { status: 404 },
    );
  }

  if (jobRow.status !== "open") {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "This job is no longer accepting applications" } },
      { status: 400 },
    );
  }

  const existingApp = await pool.query(
    `SELECT a.id
     FROM applications a
     JOIN candidates c ON c.id = a.candidate_id
     WHERE a.job_id = $1 AND LOWER(c.email) = $2`,
    [jobId, email],
  );

  if (existingApp.rows.length > 0) {
    return NextResponse.json(
      { error: { code: "CONFLICT", message: "You have already applied to this job" } },
      { status: 409 },
    );
  }

  const candidate = await pool.query<{ id: string }>(
    `INSERT INTO candidates (company_id, name, email, resume_text, resume_uri)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [jobRow.company_id, name, email, resumeText, resumeUri],
  );

  const application = await pool.query(
    `INSERT INTO applications (company_id, candidate_id, job_id)
     VALUES ($1, $2, $3)
     RETURNING id, candidate_id, job_id, stage, created_at, updated_at`,
    [jobRow.company_id, candidate.rows[0].id, jobId],
  );

  return NextResponse.json(application.rows[0], { status: 201 });
}
