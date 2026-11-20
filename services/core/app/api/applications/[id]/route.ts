import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

interface RouteParams {
  params: Promise<{ id: string }>;
}

interface PatchBody {
  stage?: unknown;
}

interface ApplicationDetail {
  id: string;
  candidate_id: string;
  job_id: string;
  stage: string;
  created_at: string;
  updated_at: string;
  candidate?: {
    id: string;
    name: string;
    email: string;
    resume_text?: string;
  } | null;
  job?: {
    id: string;
    title: string;
    description?: string;
  } | null;
}

export async function GET(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");

  const result = await pool.query<ApplicationDetail>(
    `SELECT a.id, a.candidate_id, a.job_id, a.stage, a.created_at, a.updated_at,
            c.id as candidate_id, c.name as candidate_name, c.email as candidate_email, c.resume_text as candidate_resume,
            j.id as job_id, j.title as job_title, j.description as job_description
     FROM applications a
     LEFT JOIN candidates c ON a.candidate_id = c.id
     LEFT JOIN jobs j ON a.job_id = j.id
     WHERE a.id = $1 AND a.company_id = $2`,
    [id, companyId],
  );

  if (result.rows.length === 0) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "application not found" } },
      { status: 404 },
    );
  }

  const row = result.rows[0];
  const application: ApplicationDetail = {
    id: row.id,
    candidate_id: row.candidate_id,
    job_id: row.job_id,
    stage: row.stage,
    created_at: row.created_at,
    updated_at: row.updated_at,
    candidate: {
      id: row.candidate_id,
      name: (row as any).candidate_name,
      email: (row as any).candidate_email,
      resume_text: (row as any).candidate_resume,
    },
    job: {
      id: row.job_id,
      title: (row as any).job_title,
      description: (row as any).job_description,
    },
  };

  return NextResponse.json(application);
}

export async function PATCH(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");
  const body = (await request.json().catch(() => ({}))) as PatchBody;
  const { stage } = body;

  if (typeof stage !== "string") {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "stage is required" } },
      { status: 400 },
    );
  }

  const result = await pool.query(
    `UPDATE applications SET stage = $1, updated_at = now()
     WHERE id = $2 AND company_id = $3
     RETURNING id, candidate_id, job_id, stage, created_at, updated_at`,
    [stage, id, companyId],
  );
  const application = result.rows[0];

  if (!application) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "application not found" } },
      { status: 404 },
    );
  }

  return NextResponse.json(application);
}
