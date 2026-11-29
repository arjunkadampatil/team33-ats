import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";
import { rankByCosine } from "../../../../../src/ranking";

interface RouteParams {
  params: Promise<{ id: string }>;
}

interface ApplicantRow {
  application_id: string;
  candidate_id: string;
  stage: string;
  name: string;
  email: string;
  resume_text: string | null;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

// The job's best applicants, ranked by how well their resume matches the job.
// Each one comes with a sentence quoted from their own resume.
export async function GET(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");

  if (!UUID_REGEX.test(id)) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "job not found" } },
      { status: 404 },
    );
  }

  const rawLimit = new URL(request.url).searchParams.get("limit");
  if (rawLimit !== null && (!/^\d+$/.test(rawLimit) || Number(rawLimit) < 1)) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "limit must be a whole number of 1 or more" } },
      { status: 400 },
    );
  }
  const limit = rawLimit === null ? DEFAULT_LIMIT : Math.min(Number(rawLimit), MAX_LIMIT);

  const jobResult = await pool.query<{ id: string; title: string; description: string }>(
    "SELECT id, title, description FROM jobs WHERE id = $1 AND company_id = $2",
    [id, companyId],
  );
  const job = jobResult.rows[0];
  if (!job) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "job not found" } },
      { status: 404 },
    );
  }

  const applicantResult = await pool.query<ApplicantRow>(
    `SELECT a.id AS application_id, a.candidate_id, a.stage, c.name, c.email, c.resume_text
     FROM applications a
     JOIN candidates c ON c.id = a.candidate_id AND c.company_id = a.company_id
     WHERE a.job_id = $1 AND a.company_id = $2
     ORDER BY a.created_at, a.id`,
    [id, companyId],
  );
  const applicants = new Map(applicantResult.rows.map((row) => [row.application_id, row]));

  const ranked = rankByCosine(
    `${job.title}\n${job.description}`,
    applicantResult.rows.map((row) => ({ id: row.application_id, text: row.resume_text ?? "" })),
  );

  return NextResponse.json({
    job_id: job.id,
    method: "cosine",
    total_applicants: ranked.length,
    ranked: ranked.slice(0, limit).map((item) => {
      const applicant = applicants.get(item.id)!;
      return {
        rank: item.rank,
        application_id: applicant.application_id,
        candidate_id: applicant.candidate_id,
        name: applicant.name,
        email: applicant.email,
        stage: applicant.stage,
        score: item.score,
        reason: item.reason,
        flags: item.flags,
      };
    }),
  });
}
