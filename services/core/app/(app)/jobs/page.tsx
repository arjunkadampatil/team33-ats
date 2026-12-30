"use client";

import { useEffect, useState } from "react";
import { apiRequest } from "../lib/api";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { EmptyState, ErrorState, Loading } from "../components/States";

interface Job {
  id: string;
  title: string;
  description: string;
  status: string;
  headcount: number;
  created_at: string;
}

const PAGE_SIZE = 20;

export default function JobsPage() {
  const [offset, setOffset] = useState(0);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    // Fetch one extra record to detect if another page exists
    const path = `/api/jobs?status=open&limit=${PAGE_SIZE + 1}&offset=${offset}`;

    apiRequest<Job[]>(path)
      .then((rows) => {
        if (!cancelled) {
          // If we got more than PAGE_SIZE, there's another page
          const more = rows.length > PAGE_SIZE;
          setHasMore(more);
          // Store only PAGE_SIZE records for display
          const displayJobs = more ? rows.slice(0, PAGE_SIZE) : rows;
          setJobs(displayJobs);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load jobs");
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
      <h1>Open Jobs</h1>

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} />
      ) : jobs.length === 0 ? (
        <EmptyState message="No open jobs" />
      ) : (
        <ul className="list">
          {jobs.map((job) => (
            <li key={job.id}>
              <Card>
                <h3>
                  <a href={`/jobs/${job.id}`}>{job.title}</a>
                </h3>
                <p>{job.description}</p>
                <p className="muted">Headcount: {job.headcount}</p>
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
