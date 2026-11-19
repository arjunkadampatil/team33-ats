"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiFetch, getToken } from "../../lib/api";
import { STAGES, type Stage } from "../../lib/stages";
import { Card } from "../../components/Card";
import { EmptyState, ErrorState, Loading } from "../../components/States";

interface Job {
  id: string;
  title: string;
  status: string;
}

interface Application {
  id: string;
  job_id: string;
  stage: Stage;
  created_at: string;
  candidate: { id: string; name: string; email: string } | null;
}

const PAGE_SIZE = 200;

// The API returns at most 200 rows per call, and a busy job has more.
async function loadApplications(jobId: string): Promise<Application[]> {
  const all: Application[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const page = await apiFetch<Application[]>(
      `/api/applications?job_id=${jobId}&include=candidate&limit=${PAGE_SIZE}&offset=${offset}`,
    );
    all.push(...page);
    if (page.length < PAGE_SIZE) return all;
  }
}

export default function JobBoardPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const [job, setJob] = useState<Job | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    let cancelled = false;
    Promise.all([apiFetch<Job[]>("/api/jobs?limit=200"), loadApplications(id)])
      .then(([jobs, rows]) => {
        if (cancelled) return;
        setJob(jobs.find((j) => j.id === id) ?? null);
        setApplications(rows);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load applications");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, router]);

  if (loading) return <Loading label="Loading applications..." />;

  return (
    <div className="container">
      <p className="muted">
        <a href="/jobs">Jobs</a> / {job?.title ?? "Job"}
      </p>
      <h1>{job?.title ?? "Applications"}</h1>

      {error ? (
        <ErrorState message={error} />
      ) : !job ? (
        <ErrorState message="Job not found" />
      ) : applications.length === 0 ? (
        <EmptyState message="No applications for this job yet" />
      ) : (
        <div className="board">
          {STAGES.map((stage) => {
            const inStage = applications.filter((a) => a.stage === stage);
            return (
              <section key={stage} className="board-column" aria-label={stage}>
                <h2 className="board-column-title">
                  <span className={`badge stage-${stage}`}>{stage}</span>
                  <span className="muted">{inStage.length}</span>
                </h2>
                {inStage.length === 0 ? (
                  <p className="muted">None</p>
                ) : (
                  <ul className="board-cards">
                    {inStage.map((application) => (
                      <li key={application.id}>
                        <Card>
                          <a href={`/applications/${application.id}`}>
                            {application.candidate?.name ?? "Unknown candidate"}
                          </a>
                          <p className="muted">{application.candidate?.email}</p>
                        </Card>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
