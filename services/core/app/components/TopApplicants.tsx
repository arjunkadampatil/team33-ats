"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiRequest } from "../lib/api";
import { StageBadge } from "./Badge";
import { Icon } from "./Icon";
import { Select } from "./Input";
import { Tooltip } from "./Overlay";
import { EmptyState, ErrorState, Skeleton } from "./States";

interface RankedApplicant {
  rank: number;
  application_id: string;
  name: string;
  stage: string;
  // 0 to 1
  score: number;
  reason: { quote: string; matched_terms: string[] } | null;
  flags: string[];
}

interface Ranking {
  method: string;
  total_applicants: number;
  ranked: RankedApplicant[];
}

const SIZES = [5, 10, 20];
// The panel asks for the largest size once and shows the first N of it, so
// changing N does not send another request. With the LLM ranking every
// request is a model call, and the free tier has a daily limit. The cache
// keeps switching tabs from asking again.
const MAX_SIZE = SIZES[SIZES.length - 1];
const cache = new Map<string, Promise<Ranking>>();

const METHODS: Record<string, { label: string; detail: string }> = {
  cosine: {
    label: "Cosine match",
    detail: "TF-IDF cosine similarity between the job description and each resume. The quote is the resume sentence closest to the job.",
  },
  llm: {
    label: "LLM + verified quote",
    detail: "Scored by an LLM. Each quote was checked to appear word for word in the resume.",
  },
};

function RankedSkeleton() {
  return (
    <div className="stack" style={{ gap: 12 }} aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="ranked">
          <Skeleton width={28} height={28} />
          <div className="ranked-body">
            <Skeleton width="40%" height={14} />
            <Skeleton width="55%" height={8} />
            <Skeleton width="90%" height={36} />
          </div>
        </div>
      ))}
    </div>
  );
}

// The recruiter's shortlist for one job: the best applicants first, each with
// a sentence taken from their own resume that explains the rank.
export function TopApplicants({ jobId }: { jobId: string }) {
  const [size, setSize] = useState(SIZES[0]);
  const [ranking, setRanking] = useState<Ranking | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    let request = cache.get(jobId);
    if (!request) {
      request = apiRequest<Ranking>(`/api/jobs/${jobId}/ranking?limit=${MAX_SIZE}`);
      cache.set(jobId, request);
      request.catch(() => cache.delete(jobId));
    }
    request
      .then((result) => {
        if (!cancelled) setRanking(result);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load the top applicants");
      });
    return () => {
      cancelled = true;
    };
  }, [jobId]);

  const shown = ranking ? ranking.ranked.slice(0, size) : [];
  const method = ranking ? (METHODS[ranking.method] ?? { label: ranking.method, detail: "" }) : null;

  return (
    <section aria-labelledby="top-applicants-title">
      <div className="card-header" style={{ alignItems: "flex-end", flexWrap: "wrap" }}>
        <div>
          <h2 id="top-applicants-title" className="row" style={{ gap: 8 }}>
            Top applicants
            {method ? (
              <Tooltip content={method.detail}>
                <span className="badge badge-primary" tabIndex={0}>
                  <Icon name="sparkles" style={{ width: 12, height: 12 }} /> {method.label}
                </span>
              </Tooltip>
            ) : null}
          </h2>
          <p className="small muted" style={{ marginTop: 4 }}>
            {ranking
              ? `Showing ${shown.length} of ${ranking.total_applicants} applicants, best match first.`
              : "Ranking applicants against the job description…"}
          </p>
        </div>
        <div style={{ width: 140 }}>
          <Select id="top-size" label="Show top" value={size} onChange={(e) => setSize(Number(e.target.value))}>
            {SIZES.map((n) => (
              <option key={n} value={n}>
                {n} applicants
              </option>
            ))}
          </Select>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} />
      ) : !ranking ? (
        <>
          <span className="sr-only" role="status">
            Ranking applicants…
          </span>
          <RankedSkeleton />
        </>
      ) : shown.length === 0 ? (
        <EmptyState illustration="search" message="No applicants to rank yet." />
      ) : (
        <ol className="list-reset">
          {shown.map((applicant) => (
            <li key={applicant.application_id} className="ranked">
              <span className="ranked-rank" aria-label={`Rank ${applicant.rank}`}>
                {applicant.rank}
              </span>
              <div className="ranked-body">
                <div className="ranked-head">
                  <Link href={`/applications/${applicant.application_id}`}>{applicant.name}</Link>
                  <StageBadge stage={applicant.stage} />
                </div>
                <div className="score">
                  <span
                    className="score-track"
                    role="meter"
                    aria-label={`Match score for ${applicant.name}`}
                    aria-valuemin={0}
                    aria-valuemax={1}
                    aria-valuenow={Number(applicant.score.toFixed(2))}
                  >
                    <span className="score-fill" style={{ display: "block", width: `${Math.max(2, applicant.score * 100)}%` }} />
                  </span>
                  <strong>{applicant.score.toFixed(2)}</strong>
                  <span>match</span>
                </div>
                {applicant.reason ? (
                  <>
                    <blockquote className="quote">“{applicant.reason.quote}”</blockquote>
                    {applicant.reason.matched_terms.length > 0 ? (
                      <ul className="chip-list list-reset" aria-label="Matched keywords">
                        {applicant.reason.matched_terms.map((term) => (
                          <li key={term} className="chip chip-match">
                            {term}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </>
                ) : (
                  <p className="small muted">Nothing in this resume matches the job yet.</p>
                )}
                {applicant.flags.includes("instruction_like_text_ignored") ? (
                  <p className="ranked-flag row" style={{ gap: 6 }}>
                    <Icon name="shield" style={{ width: 14, height: 14 }} />
                    This resume has text that tries to instruct the ranker. That text was ignored.
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
