"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { apiRequest } from "../../../lib/api";
import { formatDate, relativeTime } from "../../../lib/format";
import { STAGES, STAGE_LABELS, type Stage } from "../../../lib/stages";
import { Avatar, StageBadge } from "../../../components/Badge";
import { Button } from "../../../components/Button";
import { Icon } from "../../../components/Icon";
import { Input } from "../../../components/Input";
import { useToast } from "../../../components/Overlay";
import { EmptyState, ErrorState, InlineAlert, Skeleton } from "../../../components/States";

interface Application {
  id: string;
  candidate_id: string;
  job_id: string;
  stage: Stage;
  created_at: string;
  updated_at: string;
  candidate: { id: string; name: string; email: string; resume_text?: string } | null;
  job: { id: string; title: string; description?: string } | null;
}

interface Note {
  id: string;
  application_id: string;
  author_id: string;
  body: string;
  created_at: string;
  updated_at: string;
  author_email?: string;
}

function DetailSkeleton() {
  return (
    <div className="detail-layout" aria-busy="true">
      <span className="sr-only" role="status">
        Loading application…
      </span>
      <div className="stack">
        <div className="card profile-head">
          <Skeleton width={48} height={48} style={{ borderRadius: "50%" }} />
          <div className="stack" style={{ gap: 8, flex: 1 }}>
            <Skeleton width="40%" height={20} />
            <Skeleton width="60%" height={12} />
          </div>
        </div>
        <Skeleton height={220} />
      </div>
      <Skeleton height={260} />
    </div>
  );
}

export default function ApplicationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const [application, setApplication] = useState<Application | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [noteBody, setNoteBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [notesRefreshError, setNotesRefreshError] = useState<string | null>(null);
  const [updatingStage, setUpdatingStage] = useState<Stage | null>(null);
  const [stageError, setStageError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [app, notesList] = await Promise.all([
        apiRequest<Application>(`/api/applications/${id}`),
        apiRequest<Note[]>(`/api/applications/${id}/notes`),
      ]);
      setApplication(app);
      setNotes(notesList);
      setNotesRefreshError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load application");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const updateStage = async (stage: Stage) => {
    if (!application || stage === application.stage || updatingStage) return;
    setUpdatingStage(stage);
    setStageError(null);
    try {
      const updated = await apiRequest<Application>(`/api/applications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage }),
      });
      setApplication((prev) => (prev ? { ...prev, stage: updated.stage, updated_at: updated.updated_at ?? prev.updated_at } : null));
      toast(`Stage updated to ${STAGE_LABELS[stage]}`);
    } catch (err: unknown) {
      setStageError(err instanceof Error ? err.message : "Could not update stage");
    } finally {
      setUpdatingStage(null);
    }
  };

  const handleAddNote = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedBody = noteBody.trim();
    if (!trimmedBody) {
      setNoteError("Note cannot be empty or whitespace only");
      return;
    }

    setSubmitting(true);
    setNoteError(null);
    setNotesRefreshError(null);

    try {
      await apiRequest(`/api/applications/${id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: trimmedBody }),
      });
      setNoteBody("");
      toast("Note added");

      // The note is saved; a failed refresh only means the list is stale.
      try {
        setNotes(await apiRequest<Note[]>(`/api/applications/${id}/notes`));
      } catch (refreshErr: unknown) {
        setNotesRefreshError(
          refreshErr instanceof Error
            ? `Note saved, but could not refresh list: ${refreshErr.message}`
            : "Note saved, but could not refresh list",
        );
      }
    } catch (err: unknown) {
      setNoteError(err instanceof Error ? err.message : "Could not add note");
    } finally {
      setSubmitting(false);
    }
  };

  const breadcrumb = (
    <nav aria-label="Breadcrumb" className="breadcrumb">
      <Link href="/jobs">Jobs</Link>
      <Icon name="chevronRight" />
      {application ? <Link href={`/jobs/${application.job_id}`}>{application.job?.title ?? "Job"}</Link> : <span>Job</span>}
      <Icon name="chevronRight" />
      <span aria-current="page">Application</span>
    </nav>
  );

  if (loading && !application) {
    return (
      <>
        {breadcrumb}
        <DetailSkeleton />
      </>
    );
  }

  if (error && !application) {
    return (
      <>
        {breadcrumb}
        <ErrorState message={error} action={<Button onClick={loadData}>Retry</Button>} />
      </>
    );
  }

  if (!application) return <ErrorState message="Application not found" />;

  const name = application.candidate?.name ?? "Unknown candidate";
  const sortedNotes = [...notes].sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <>
      {breadcrumb}
      <div className="detail-layout">
        <div className="stack">
          <div className="card row" style={{ justifyContent: "space-between" }}>
            <div className="profile-head">
              <Avatar name={name} size="lg" />
              <div style={{ minWidth: 0 }}>
                <h1>{name}</h1>
                <p className="small muted" style={{ overflowWrap: "anywhere" }}>
                  {application.candidate?.email ?? "No email"} · applied for{" "}
                  <Link href={`/jobs/${application.job_id}`}>{application.job?.title ?? "a job"}</Link>
                </p>
              </div>
            </div>
            <StageBadge stage={application.stage} />
          </div>

          <section className="card" aria-labelledby="notes-title">
            <div className="card-header">
              <h2 id="notes-title">Notes</h2>
              <span className="small subtle">{notes.length} total</span>
            </div>

            {notesRefreshError ? (
              <div style={{ marginBottom: 16 }}>
                <InlineAlert kind="error">
                  {notesRefreshError}{" "}
                  <Button variant="secondary" size="sm" onClick={loadData}>
                    Retry refresh
                  </Button>
                </InlineAlert>
              </div>
            ) : null}

            <form onSubmit={handleAddNote} className="form" style={{ marginBottom: 24 }}>
              <Input
                id="note-body"
                label="Add a note"
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="Interview feedback, next steps, anything the team should know"
                error={noteError ?? undefined}
                disabled={submitting}
                multiline
                rows={3}
              />
              <div>
                <Button type="submit" icon="message" loading={submitting} loadingLabel="Saving..." disabled={submitting || !noteBody.trim()}>
                  Add note
                </Button>
              </div>
            </form>

            {sortedNotes.length === 0 ? (
              <EmptyState message="No notes yet. Add the first note above." />
            ) : (
              <ul className="notes">
                {sortedNotes.map((note) => (
                  <li key={note.id} className="note">
                    <Avatar name={note.author_email ?? "?"} size="sm" />
                    <div>
                      <div className="note-meta">
                        <strong style={{ color: "var(--color-text)" }}>{note.author_email ?? "Unknown"}</strong>
                        <time dateTime={note.created_at} title={new Date(note.created_at).toLocaleString()}>
                          {relativeTime(note.created_at)}
                        </time>
                      </div>
                      <div className="note-body">{note.body}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card" aria-labelledby="resume-title">
            <div className="card-header">
              <h2 id="resume-title">Resume</h2>
            </div>
            {application.candidate?.resume_text ? (
              <pre className="resume" tabIndex={0} aria-label="Resume text">
                {application.candidate.resume_text}
              </pre>
            ) : (
              <p className="small subtle">No resume text on file.</p>
            )}
          </section>
        </div>

        <aside className="stack">
          <section className="card" aria-labelledby="stage-title">
            <div className="card-header">
              <h2 id="stage-title">Stage</h2>
            </div>
            <div className="stage-picker" role="group" aria-labelledby="stage-title">
              {STAGES.map((stage) => (
                <button
                  key={stage}
                  type="button"
                  className="stage-option"
                  aria-pressed={application.stage === stage}
                  disabled={Boolean(updatingStage)}
                  onClick={() => updateStage(stage)}
                >
                  {updatingStage === stage ? "Saving…" : STAGE_LABELS[stage]}
                </button>
              ))}
            </div>
            {stageError ? (
              <div style={{ marginTop: 12 }}>
                <InlineAlert kind="error">{stageError}</InlineAlert>
              </div>
            ) : null}
          </section>

          <section className="card" aria-labelledby="details-title">
            <div className="card-header">
              <h2 id="details-title">Details</h2>
            </div>
            <dl className="dl">
              <dt>Job</dt>
              <dd>{application.job?.title ?? "Unknown"}</dd>
              <dt>Applied</dt>
              <dd>{formatDate(application.created_at)}</dd>
              <dt>Updated</dt>
              <dd>{relativeTime(application.updated_at)}</dd>
              <dt>Email</dt>
              <dd>{application.candidate?.email ?? "N/A"}</dd>
            </dl>
          </section>
        </aside>
      </div>
    </>
  );
}
