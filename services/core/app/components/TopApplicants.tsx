"use client";

import { useEffect, useState } from "react";
import { apiRequest } from "../lib/api";
import type { Stage } from "../lib/stages";
import { Card } from "./Card";
import { EmptyState, ErrorState, Loading } from "./States";

interface RankedApplicant {
  rank: number;
  application_id: string;
  name: string;
  stage: Stage;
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
// request is a model call, and the free tier has a daily limit.
const MAX_SIZE = SIZES[SIZES.length - 1];

const METHOD_LABELS: Record<string, string> = {
  cosine: "Ranked by how closely each resume matches the job",
  llm: "Ranked by AI from each resume",
};

// The recruiter's shortlist for one job: the best applicants first, each with
// a sentence taken from their own resume that explains the rank.
export function TopApplicants({ jobId }: { jobId: string }) {
  const [size, setSize] = useState(SIZES[0]);
  const [ranking, setRanking] = useState<Ranking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    apiRequest<Ranking>(`/api/jobs/${jobId}/ranking?limit=${MAX_SIZE}`)
      .then((result) => {
        if (!cancelled) setRanking(result);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load the top applicants");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [jobId]);

  const shown = ranking ? ranking.ranked.slice(0, size) : [];

  return (
    <section className="top-applicants" aria-label="Top applicants">
      <div className="top-header">
        <div>
          <h2>Top applicants</h2>
          {shown.length > 0 && ranking ? (
            <p className="muted">
              {METHOD_LABELS[ranking.method] ?? "Ranked by resume"}. Showing {shown.length} of{" "}
              {ranking.total_applicants}.
            </p>
          ) : null}
        </div>
        <label className="top-size">
          Show top
          <select value={size} onChange={(e) => setSize(Number(e.target.value))}>
            {SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading ? (
        <Loading label="Ranking applicants..." />
      ) : error ? (
        <ErrorState message={error} />
      ) : shown.length === 0 ? (
        <EmptyState message="No applicants to rank yet" />
      ) : (
        <ol className="top-list">
          {shown.map((applicant) => (
            <li key={applicant.application_id}>
              <Card>
                <div className="top-row">
                  <span className="top-rank" aria-label={`Rank ${applicant.rank}`}>
                    {applicant.rank}
                  </span>
                  <div className="top-body">
                    <div className="top-head">
                      <a href={`/applications/${applicant.application_id}`}>{applicant.name}</a>
                      <span className={`badge stage-${applicant.stage}`}>{applicant.stage}</span>
                      <span className="top-score">Match {Math.round(applicant.score * 100)}%</span>
                    </div>
                    {applicant.reason ? (
                      <>
                        <blockquote className="top-quote">{applicant.reason.quote}</blockquote>
                        {applicant.reason.matched_terms.length > 0 ? (
                          <div className="top-terms">
                            {applicant.reason.matched_terms.map((term) => (
                              <span key={term} className="top-term">
                                {term}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </>
                    ) : (
                      <p className="muted">Nothing in this resume matches the job yet.</p>
                    )}
                    {applicant.flags.includes("instruction_like_text_ignored") ? (
                      <p className="top-note">
                        This resume has text that tries to instruct the ranker. That text was ignored.
                      </p>
                    ) : null}
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
