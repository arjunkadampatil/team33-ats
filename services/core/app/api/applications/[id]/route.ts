import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

interface RouteParams {
  params: Promise<{ id: string }>;
}

interface PatchBody {
  stage?: unknown;
}

interface ApplicationDetailRow {
  app_id: string;
  app_candidate_id: string;
  app_job_id: string;
  app_stage: string;
  app_created_at: string;
  app_updated_at: string;
  candidate_id: string | null;
  candidate_name: string | null;
  candidate_email: string | null;
  candidate_resume_text: string | null;
  job_id: string | null;
  job_title: string | null;
  job_description: string | null;
}

interface ApplicationDetail {
  id: string;
  candidate_id: string;
  job_id: string;
  stage: string;
  created_at: string;
  updated_at: string;
  candidate: {
    id: string;
    name: string;
    email: string;
    resume_text?: string;
  } | null;
  job: {
    id: string;
    title: string;
    description?: string;
  } | null;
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

  const result = await pool.query<ApplicationDetailRow>(
    `SELECT
       a.id as app_id,
       a.candidate_id as app_candidate_id,
       a.job_id as app_job_id,
       a.stage as app_stage,
       a.created_at as app_created_at,
       a.updated_at as app_updated_at,
       c.id as candidate_id,
       c.name as candidate_name,
       c.email as candidate_email,
       c.resume_text as candidate_resume_text,
       j.id as job_id,
       j.title as job_title,
       j.description as job_description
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
    id: row.app_id,
    candidate_id: row.app_candidate_id,
    job_id: row.app_job_id,
    stage: row.app_stage,
    created_at: row.app_created_at,
    updated_at: row.app_updated_at,
    candidate: row.candidate_id && row.candidate_name && row.candidate_email
      ? {
          id: row.candidate_id,
          name: row.candidate_name,
          email: row.candidate_email,
          resume_text: row.candidate_resume_text ?? undefined,
        }
      : null,
    job: row.job_id && row.job_title
      ? {
          id: row.job_id,
          title: row.job_title,
          description: row.job_description ?? undefined,
        }
      : null,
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
