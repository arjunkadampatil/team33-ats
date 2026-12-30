import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

interface InterviewRow {
  id: string;
  company_id: string;
  application_id: string;
  slot_id: string;
  created_at: string;
}

interface ApplicationRow {
  id: string;
  candidate_id: string;
  job_id: string;
  stage: string;
  created_at: string;
  updated_at: string;
  interviews?: InterviewRow[];
  candidate?: CandidateSummary | null;
}

interface CandidateSummary {
  id: string;
  name: string;
  email: string;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request): Promise<NextResponse> {
  const companyId = request.headers.get("x-auth-company-id");
  const url = new URL(request.url);
  const stage = url.searchParams.get("stage");
  const jobId = url.searchParams.get("job_id");
  const candidateId = url.searchParams.get("candidate_id");
  // include takes a comma-separated list, for example include=interviews,candidate.
  const include = new Set((url.searchParams.get("include") ?? "").split(","));
  const limit = Math.min(Number(url.searchParams.get("limit") ?? DEFAULT_LIMIT) || DEFAULT_LIMIT, MAX_LIMIT);
  const offset = Number(url.searchParams.get("offset") ?? 0) || 0;

  if (jobId !== null && !UUID_REGEX.test(jobId)) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "job_id must be a uuid" } },
      { status: 400 },
    );
  }

  if (candidateId !== null && !UUID_REGEX.test(candidateId)) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "candidate_id must be a uuid" } },
      { status: 400 },
    );
  }

  const params: unknown[] = [companyId];
  let where = "company_id = $1";
  if (stage) {
    params.push(stage);
    where += ` AND stage = $${params.length}`;
  }
  if (jobId) {
    params.push(jobId);
    where += ` AND job_id = $${params.length}`;
  }
  if (candidateId) {
    params.push(candidateId);
    where += ` AND candidate_id = $${params.length}`;
  }
  params.push(limit, offset);
  const limitIndex = params.length - 1;
  const offsetIndex = params.length;

  const result = await pool.query<ApplicationRow>(
    `SELECT id, candidate_id, job_id, stage, created_at, updated_at FROM applications
     WHERE ${where} ORDER BY created_at LIMIT $${limitIndex} OFFSET $${offsetIndex}`,
    params,
  );
  const applications = result.rows;

  if (include.has("interviews")) {
    const appIds = applications.map((a) => a.id);
    const interviewsByAppId = new Map<string, InterviewRow[]>();
    if (appIds.length > 0) {
      const interviewsResult = await pool.query<InterviewRow>(
        `SELECT id, company_id, application_id, slot_id, created_at
         FROM interviews
         WHERE company_id = $1 AND application_id = ANY($2)
         ORDER BY created_at`,
        [companyId, appIds],
      );
      for (const row of interviewsResult.rows) {
        const list = interviewsByAppId.get(row.application_id);
        if (list) {
          list.push(row);
        } else {
          interviewsByAppId.set(row.application_id, [row]);
        }
      }
    }
    for (const application of applications) {
      application.interviews = interviewsByAppId.get(application.id) ?? [];
    }
  }

  // One query for every candidate on the page, the same way as interviews above.
  if (include.has("candidate")) {
    const candidateIds = [...new Set(applications.map((a) => a.candidate_id))];
    const candidatesById = new Map<string, CandidateSummary>();
    if (candidateIds.length > 0) {
      const candidatesResult = await pool.query<CandidateSummary>(
        "SELECT id, name, email FROM candidates WHERE company_id = $1 AND id = ANY($2)",
        [companyId, candidateIds],
      );
      for (const row of candidatesResult.rows) {
        candidatesById.set(row.id, row);
      }
    }
    for (const application of applications) {
      application.candidate = candidatesById.get(application.candidate_id) ?? null;
    }
  }

  return NextResponse.json(applications);
}
