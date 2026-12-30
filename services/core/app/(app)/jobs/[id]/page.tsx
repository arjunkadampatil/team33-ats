"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { apiRequest } from "../../lib/api";
import { STAGES, type Stage } from "../../lib/stages";
import { Card } from "../../components/Card";
import { TopApplicants } from "../../components/TopApplicants";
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
    const page = await apiRequest<Application[]>(
      `/api/applications?job_id=${jobId}&include=candidate&limit=${PAGE_SIZE}&offset=${offset}`,
    );
    all.push(...page);
    if (page.length < PAGE_SIZE) return all;
  }
}

export default function JobBoardPage() {
  const { id } = useParams<{ id: string }>();
  const [job, setJob] = useState<Job | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ id: string; error: boolean; message: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([apiRequest<Job[]>("/api/jobs?limit=200"), loadApplications(id)])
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
  }, [id]);

  const handleStageChange = async (appId: string, currentStage: Stage, newStage: Stage) => {
    if (newStage === currentStage || updatingId === appId) return;

    setUpdatingId(appId);
    setFeedback(null);

    try {
      await apiRequest(`/api/applications/${appId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: newStage }),
      });

      setApplications((prev) =>
        prev.map((app) => (app.id === appId ? { ...app, stage: newStage } : app)),
      );
      setFeedback({
        id: appId,
        error: false,
        message: `Moved to ${newStage}`,
      });
      setTimeout(() => {
        setFeedback((f) => (f?.id === appId ? null : f));
      }, 3000);
    } catch (err: unknown) {
      setFeedback({
        id: appId,
        error: true,
        message: err instanceof Error ? err.message : "Failed to update stage",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading) return <Loading label="Loading applications..." />;

  return (
    <div className="container">
      <p className="muted">
        <a href="/jobs">Jobs</a> / {job?.title ?? "Job"}
      </p>
      <h1>{job?.title ?? "Applications"}</h1>

      {job && !error ? <TopApplicants jobId={id} /> : null}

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
                          <div className="card-stage-control">
                            <label
                              htmlFor={`stage-select-${application.id}`}
                              className="card-stage-label"
                            >
                              Stage
                            </label>
                            <select
                              id={`stage-select-${application.id}`}
                              aria-label={`Change stage for ${application.candidate?.name ?? "candidate"}`}
                              className="stage-select"
                              value={application.stage}
                              disabled={updatingId === application.id}
                              onChange={(e) =>
                                handleStageChange(
                                  application.id,
                                  application.stage,
                                  e.target.value as Stage,
                                )
                              }
                            >
                              {STAGES.map((s) => (
                                <option key={s} value={s}>
                                  {s.charAt(0).toUpperCase() + s.slice(1)}
                                </option>
                              ))}
                            </select>
                            {updatingId === application.id && (
                              <span className="stage-feedback muted">Updating...</span>
                            )}
                            {feedback?.id === application.id && (
                              <span
                                role={feedback.error ? "alert" : "status"}
                                className={`stage-feedback ${feedback.error ? "stage-feedback-error" : "stage-feedback-success"}`}
                              >
                                {feedback.message}
                              </span>
                            )}
                          </div>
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
