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
}

export async function GET(request: Request): Promise<NextResponse> {
  const companyId = request.headers.get("x-auth-company-id");
  const url = new URL(request.url);
  const stage = url.searchParams.get("stage");
  const include = url.searchParams.get("include");
  const limit = Math.min(Number(url.searchParams.get("limit") ?? DEFAULT_LIMIT) || DEFAULT_LIMIT, MAX_LIMIT);
  const offset = Number(url.searchParams.get("offset") ?? 0) || 0;

  const params: unknown[] = [companyId];
  let where = "company_id = $1";
  if (stage) {
    params.push(stage);
    where += ` AND stage = $${params.length}`;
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

  if (include === "interviews") {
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

  return NextResponse.json(applications);
}
