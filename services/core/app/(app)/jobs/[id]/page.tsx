"use client";

import Link from "next/link";
import { useEffect, useState, type DragEvent } from "react";
import { useParams } from "next/navigation";
import { apiRequest } from "../../../lib/api";
import { loadAll } from "../../../lib/paging";
import { plural, relativeTime } from "../../../lib/format";
import { STAGES, STAGE_LABELS, type Stage } from "../../../lib/stages";
import { Avatar, Badge } from "../../../components/Badge";
import { Icon } from "../../../components/Icon";
import { Tabs, useToast } from "../../../components/Overlay";
import { TopApplicants } from "../../../components/TopApplicants";
import { EmptyState, ErrorState, Skeleton } from "../../../components/States";

interface Job {
  id: string;
  title: string;
  status: string;
  headcount: number;
}

interface Application {
  id: string;
  job_id: string;
  stage: Stage;
  created_at: string;
  candidate: { id: string; name: string; email: string } | null;
}

function BoardSkeleton() {
  return (
    <div className="board" aria-hidden="true">
      {STAGES.map((stage) => (
        <div key={stage} className="board-column">
          <div className="board-column-head">
            <Skeleton width={80} height={20} />
          </div>
          <div className="board-cards">
            {[0, 1].map((i) => (
              <Skeleton key={i} height={88} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function Board({
  applications,
  updatingId,
  onMove,
}: {
  applications: Application[];
  updatingId: string | null;
  onMove: (app: Application, stage: Stage) => void;
}) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<Stage | null>(null);

  const drop = (event: DragEvent, stage: Stage) => {
    event.preventDefault();
    setOverStage(null);
    const id = event.dataTransfer.getData("text/plain") || dragId;
    const app = applications.find((a) => a.id === id);
    if (app) onMove(app, stage);
    setDragId(null);
  };

  return (
    <div className="board">
      {STAGES.map((stage) => {
        const inStage = applications.filter((a) => a.stage === stage);
        return (
          <section
            key={stage}
            className={`board-column${overStage === stage ? " is-over" : ""}`}
            aria-labelledby={`col-${stage}`}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              if (overStage !== stage) setOverStage(stage);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) setOverStage(null);
            }}
            onDrop={(e) => drop(e, stage)}
          >
            <div className="board-column-head">
              <h2 id={`col-${stage}`} className={`badge badge-dot stage-${stage}`} style={{ fontSize: "var(--text-xs)" }}>
                {STAGE_LABELS[stage]}
              </h2>
              <span className="board-count" aria-label={plural(inStage.length, "application")}>
                {inStage.length}
              </span>
            </div>
            <ul className="board-cards">
              {inStage.length === 0 ? <li className="board-empty">Drop applicants here</li> : null}
              {inStage.map((app) => {
                const name = app.candidate?.name ?? "Unknown candidate";
                return (
                  <li
                    key={app.id}
                    className={`board-card${dragId === app.id ? " is-dragging" : ""}${updatingId === app.id ? " is-updating" : ""}`}
                    draggable={updatingId !== app.id}
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", app.id);
                      e.dataTransfer.effectAllowed = "move";
                      setDragId(app.id);
                    }}
                    onDragEnd={() => {
                      setDragId(null);
                      setOverStage(null);
                    }}
                  >
                    <div className="board-card-head">
                      <Avatar name={name} size="sm" />
                      <Link href={`/applications/${app.id}`} draggable={false}>
                        {name}
                      </Link>
                    </div>
                    <span className="xs subtle" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {app.candidate?.email} · {relativeTime(app.created_at)}
                    </span>
                    <label htmlFor={`stage-${app.id}`} className="sr-only">
                      Change stage for {name}
                    </label>
                    <select
                      id={`stage-${app.id}`}
                      className="select"
                      value={app.stage}
                      disabled={updatingId === app.id}
                      onChange={(e) => onMove(app, e.target.value as Stage)}
                    >
                      {STAGES.map((s) => (
                        <option key={s} value={s}>
                          {STAGE_LABELS[s]}
                        </option>
                      ))}
                    </select>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export default function JobBoardPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const [job, setJob] = useState<Job | null>(null);
  const [applications, setApplications] = useState<Application[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadAll<Job>("/api/jobs"), loadAll<Application>(`/api/applications?job_id=${id}&include=candidate`)])
      .then(([jobs, rows]) => {
        if (cancelled) return;
        const found = jobs.find((j) => j.id === id) ?? null;
        setJob(found);
        if (!found) setError("Job not found");
        setApplications(rows);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load applications");
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Optimistic: the card moves at once and moves back if the API refuses.
  const move = async (app: Application, stage: Stage) => {
    if (stage === app.stage || updatingId) return;
    const previous = app.stage;
    const name = app.candidate?.name ?? "Candidate";
    setUpdatingId(app.id);
    setApplications((prev) => prev?.map((a) => (a.id === app.id ? { ...a, stage } : a)) ?? prev);
    try {
      await apiRequest(`/api/applications/${app.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage }),
      });
      toast(`Moved ${name} to ${STAGE_LABELS[stage]}`);
    } catch (err: unknown) {
      setApplications((prev) => prev?.map((a) => (a.id === app.id ? { ...a, stage: previous } : a)) ?? prev);
      toast(err instanceof Error ? err.message : "Failed to update stage", "error");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <>
      <nav aria-label="Breadcrumb" className="breadcrumb">
        <Link href="/jobs">Jobs</Link>
        <Icon name="chevronRight" />
        <span aria-current="page">{job?.title ?? "Job"}</span>
      </nav>
      <div className="page-header">
        <div>
          <div className="row" style={{ gap: 10 }}>
            <h1>{job ? job.title : error ? "Job" : <Skeleton width={260} height={28} />}</h1>
            {job ? (
              <Badge tone={job.status === "open" ? "success" : "neutral"} dot>
                {job.status === "open" ? "Open" : "Closed"}
              </Badge>
            ) : null}
          </div>
          <p className="muted">
            {applications && job
              ? `${plural(applications.length, "applicant")} · ${plural(job.headcount, "opening")}`
              : "\u00a0"}
          </p>
        </div>
        {job ? (
          <Link href={`/careers/${job.id}`} className="btn btn-secondary btn-sm">
            <Icon name="external" /> Public posting
          </Link>
        ) : null}
      </div>

      {error ? (
        <ErrorState message={error} />
      ) : !applications || !job ? (
        <BoardSkeleton />
      ) : (
        <Tabs
          label="Job views"
          tabs={[
            {
              id: "pipeline",
              label: "Pipeline",
              content:
                applications.length === 0 ? (
                  <div className="card">
                    <EmptyState
                      illustration="board"
                      title="No applications yet"
                      message="Share the public posting. Applicants appear here as soon as they apply."
                    />
                  </div>
                ) : (
                  <>
                    <p className="small muted" style={{ marginBottom: 12 }}>
                      Drag a card to another column, or use its stage menu.
                    </p>
                    <Board applications={applications} updatingId={updatingId} onMove={move} />
                  </>
                ),
            },
            {
              id: "ranking",
              label: (
                <span className="row" style={{ gap: 6, display: "inline-flex" }}>
                  <Icon name="sparkles" style={{ width: 14, height: 14 }} /> AI shortlist
                </span>
              ),
              content: (
                <div className="card">
                  <TopApplicants jobId={id} />
                </div>
              ),
            },
          ]}
        />
      )}
    </>
  );
}
