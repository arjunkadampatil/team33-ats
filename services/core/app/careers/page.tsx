"use client";

import { useEffect, useState } from "react";
import { apiErrorMessage } from "../lib/api";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { EmptyState, ErrorState, Loading } from "../components/States";

interface PublicJob {
  id: string;
  title: string;
  description: string;
  headcount: number;
  company_name: string;
  created_at: string;
}

const PAGE_SIZE = 20;

export default function CareersPage() {
  const [offset, setOffset] = useState(0);
  const [jobs, setJobs] = useState<PublicJob[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch(`/public/jobs?limit=${PAGE_SIZE + 1}&offset=${offset}`)
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(apiErrorMessage(data, "Could not load open positions"));
        }
        return data as PublicJob[];
      })
      .then((rows) => {
        if (cancelled) return;
        const more = rows.length > PAGE_SIZE;
        setHasMore(more);
        setJobs(more ? rows.slice(0, PAGE_SIZE) : rows);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load open positions");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [offset]);

  return (
    <div className="container">
      <h1>Open Positions</h1>
      <p className="muted" style={{ marginBottom: "1rem" }}>
        Browse open roles and apply with your PDF resume.
      </p>

      {loading ? (
        <Loading label="Loading open positions..." />
      ) : error ? (
        <ErrorState message={error} />
      ) : jobs.length === 0 ? (
        <EmptyState message="No open positions right now" />
      ) : (
        <ul className="list">
          {jobs.map((job) => (
            <li key={job.id}>
              <Card>
                <h3>
                  <a href={`/careers/${job.id}`}>{job.title}</a>
                </h3>
                <p className="muted" style={{ marginBottom: "0.5rem" }}>
                  {job.company_name} · Openings: {job.headcount}
                </p>
                {job.description ? <p>{job.description}</p> : null}
                <div style={{ marginTop: "0.75rem" }}>
                  <a href={`/careers/${job.id}`}>
                    <Button variant="primary">View &amp; Apply</Button>
                  </a>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <nav className="pager" aria-label="Pages">
        <Button
          variant="secondary"
          disabled={offset === 0 || loading}
          onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
        >
          Previous
        </Button>
        <Button
          variant="secondary"
          disabled={!hasMore || loading}
          onClick={() => setOffset(offset + PAGE_SIZE)}
        >
          Next
        </Button>
      </nav>
    </div>
  );
}
