import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";
import { rankByCosine, type RankResult } from "../../../../../src/ranking";
import { rankByLLM } from "../../../../../src/llmRanking";

// Gives the LLM call (8s timeout) room to finish, or to fail and fall back
// to cosine, within one request on hosts with a shorter default limit.
export const maxDuration = 15;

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

  const jobText = `${job.title}\n${job.description}`;
  const rankInputs = applicantResult.rows.map((row) => ({
    id: row.application_id,
    text: row.resume_text ?? "",
  }));

  // Groq's free tier rejects a very large prompt (HTTP 413), so a job with
  // hundreds of applicants cannot all go to the LLM at once. A cheap cosine
  // pass narrows the field first, and only that shortlist goes to the LLM
  // for the real score and quote. A small job sends everyone.
  const LLM_CANDIDATE_POOL = 30;
  const preRanked = rankByCosine(jobText, rankInputs);
  const shortlistIds = new Set(preRanked.slice(0, LLM_CANDIDATE_POOL).map((item) => item.id));
  const shortlistInputs = rankInputs.filter((input) => shortlistIds.has(input.id));

  // The LLM ranking is tried first. Any failure (no key, a network error, a
  // bad or unparsable reply, a quote that isn't actually in the resume, or
  // too large a prompt) falls back to the cosine-similarity ranking, so the
  // endpoint always answers with a usable list.
  let ranked: RankResult[];
  let method: "llm" | "cosine";
  try {
    const llmRanked = await rankByLLM(jobText, shortlistInputs);
    // Applicants the shortlist left out keep their cosine rank, placed after
    // the LLM-ranked shortlist, so nobody drops out of the list entirely.
    const rest = preRanked.filter((item) => !shortlistIds.has(item.id));
    ranked = [...llmRanked, ...rest].map((item, index) => ({ ...item, rank: index + 1 }));
    method = "llm";
  } catch (err) {
    // Log only the reason, with any bearer token hidden, so an error message
    // that quotes the Authorization header can never put the key in the logs.
    const reason = err instanceof Error ? err.message : "unknown error";
    console.error("LLM ranking failed, falling back to cosine:", reason.replace(/Bearer\s+\S+/gi, "Bearer [hidden]"));
    ranked = preRanked;
    method = "cosine";
  }

  return NextResponse.json({
    job_id: job.id,
    method,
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
