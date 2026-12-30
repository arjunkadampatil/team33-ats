"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { apiRequest } from "../../lib/api";
import { STAGES, type Stage } from "../../lib/stages";
import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { EmptyState, ErrorState, Loading } from "../../components/States";

interface Application {
  id: string;
  candidate_id: string;
  job_id: string;
  stage: Stage;
  created_at: string;
  updated_at: string;
  candidate: {
    id: string;
    name: string;
    email: string;
    resume_text?: string;
  } | null;
  job: {
    id: string;
    title: string;
    description?: string;
  } | null;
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

export default function ApplicationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [application, setApplication] = useState<Application | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [noteBody, setNoteBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [notesRefreshError, setNotesRefreshError] = useState<string | null>(null);

  // Flow 5: Stage management states
  const [selectedStage, setSelectedStage] = useState<Stage | null>(null);
  const [updatingStage, setUpdatingStage] = useState(false);
  const [stageError, setStageError] = useState<string | null>(null);
  const [stageSuccess, setStageSuccess] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [app, notesList] = await Promise.all([
        apiRequest<Application>(`/api/applications/${id}`),
        apiRequest<Note[]>(`/api/applications/${id}/notes`),
      ]);
      setApplication(app);
      setSelectedStage(app.stage);
      setNotes(notesList);
      setNotesRefreshError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load application");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const handleUpdateStage = async () => {
    if (!application || !selectedStage || selectedStage === application.stage) return;

    setUpdatingStage(true);
    setStageError(null);
    setStageSuccess(null);

    try {
      const updated = await apiRequest<Application>(`/api/applications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: selectedStage }),
      });

      setApplication((prev) => (prev ? { ...prev, stage: updated.stage } : null));
      setStageSuccess(`Stage updated to ${selectedStage} successfully!`);
      setTimeout(() => setStageSuccess(null), 3000);
    } catch (err: unknown) {
      setStageError(err instanceof Error ? err.message : "Could not update stage");
    } finally {
      setUpdatingStage(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedBody = noteBody.trim();
    if (!trimmedBody) {
      setNoteError("Note cannot be empty or whitespace only");
      return;
    }

    setSubmitting(true);
    setNoteError(null);
    setSaveSuccess(false);
    setNotesRefreshError(null);

    try {
      // Step 1: Save the note
      await apiRequest(`/api/applications/${id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: trimmedBody }),
      });

      // Note saved successfully - clear input and show success
      setNoteBody("");
      setSaveSuccess(true);

      // Clear success message after 3 seconds
      setTimeout(() => setSaveSuccess(false), 3000);

      // Step 2: Refresh the notes list separately
      try {
        const updatedNotes = await apiRequest<Note[]>(`/api/applications/${id}/notes`);
        setNotes(updatedNotes);
        setNotesRefreshError(null);
      } catch (refreshErr: unknown) {
        // Note was saved, but refresh failed
        setNotesRefreshError(
          refreshErr instanceof Error
            ? `Note saved, but could not refresh list: ${refreshErr.message}`
            : "Note saved, but could not refresh list"
        );
      }
    } catch (err: unknown) {
      // Save failed - keep the input so user can retry
      setNoteError(err instanceof Error ? err.message : "Could not add note");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetry = () => {
    loadData();
  };

  if (loading) return <Loading label="Loading application..." />;

  if (error && !application) {
    return (
      <div className="container">
        <ErrorState message={error} />
        <div style={{ textAlign: "center", marginTop: "var(--space-4)" }}>
          <Button onClick={handleRetry}>Retry</Button>
        </div>
      </div>
    );
  }

  if (!application) return <ErrorState message="Application not found" />;

  return (
    <div className="container">
      <p className="muted">
        <a href="/jobs">Jobs</a> / <a href={`/jobs/${application.job_id}`}>{application.job?.title ?? "Job"}</a> /
        Application
      </p>
      <h1>{application.candidate?.name ?? "Application"}</h1>

      <div style={{ display: "grid", gap: "var(--space-6)", marginTop: "var(--space-6)" }}>
        {/* Application Details */}
        <Card>
          <h2 style={{ marginTop: 0 }}>Application Details</h2>
          <div style={{ display: "grid", gap: "var(--space-4)" }}>
            <div>
              <strong>Candidate:</strong> {application.candidate?.name ?? "Unknown"}
            </div>
            <div>
              <strong>Email:</strong> {application.candidate?.email ?? "N/A"}
            </div>
            <div>
              <strong>Job:</strong> {application.job?.title ?? "Unknown"}
            </div>
            <div>
              <strong>Current Stage:</strong>{" "}
              <span className={`badge stage-${application.stage}`}>{application.stage}</span>
            </div>
            <div style={{ marginTop: "var(--space-2)" }}>
              <label
                htmlFor="application-stage-select"
                style={{
                  display: "block",
                  fontSize: "var(--text-sm)",
                  fontWeight: 600,
                  marginBottom: "var(--space-1)",
                }}
              >
                Change Stage
              </label>
              <div
                style={{
                  display: "flex",
                  gap: "var(--space-2)",
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                <select
                  id="application-stage-select"
                  aria-label="Change stage"
                  className="input stage-select"
                  value={selectedStage ?? application.stage}
                  onChange={(e) => {
                    setSelectedStage(e.target.value as Stage);
                    setStageError(null);
                    setStageSuccess(null);
                  }}
                  disabled={updatingStage}
                  style={{ width: "auto", minWidth: 160 }}
                >
                  {STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s.charAt(0).toUpperCase() + s.slice(1)}
                    </option>
                  ))}
                </select>
                <Button
                  variant="primary"
                  onClick={handleUpdateStage}
                  loading={updatingStage}
                  disabled={updatingStage || (selectedStage ?? application.stage) === application.stage}
                >
                  Update Stage
                </Button>
              </div>
              {stageSuccess && (
                <p
                  role="status"
                  style={{
                    color: "var(--color-success)",
                    fontSize: "var(--text-sm)",
                    marginTop: "var(--space-2)",
                  }}
                >
                  {stageSuccess}
                </p>
              )}
              {stageError && (
                <p
                  role="alert"
                  style={{
                    color: "var(--color-danger)",
                    fontSize: "var(--text-sm)",
                    marginTop: "var(--space-2)",
                  }}
                >
                  {stageError}
                </p>
              )}
            </div>
            <div>
              <strong>Applied:</strong>{" "}
              {new Date(application.created_at).toLocaleDateString(undefined, {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </div>
            {application.candidate?.resume_text && (
              <div>
                <strong>Resume:</strong>
                <pre
                  style={{
                    whiteSpace: "pre-wrap",
                    marginTop: "var(--space-2)",
                    padding: "var(--space-3)",
                    background: "var(--color-bg)",
                    border: "var(--border)",
                    borderRadius: "var(--radius-sm)",
                    fontSize: "var(--text-sm)",
                  }}
                >
                  {application.candidate.resume_text}
                </pre>
              </div>
            )}
          </div>
        </Card>

        {/* Notes Section */}
        <Card>
          <h2 style={{ marginTop: 0 }}>Notes</h2>

          {notesRefreshError && (
            <div style={{
              padding: "var(--space-3)",
              marginBottom: "var(--space-4)",
              background: "#FEF2F2",
              border: "1px solid var(--color-danger)",
              borderRadius: "var(--radius-sm)",
              color: "var(--color-danger)"
            }}>
              {notesRefreshError}
              <Button
                variant="secondary"
                onClick={loadData}
                style={{ marginLeft: "var(--space-3)", fontSize: "var(--text-sm)" }}
              >
                Retry Refresh
              </Button>
            </div>
          )}

          {/* Add Note Form */}
          <form onSubmit={handleAddNote} style={{ marginBottom: "var(--space-6)" }}>
            <Input
              id="note-body"
              label="Add a note"
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              placeholder="Enter your note here..."
              error={noteError ?? undefined}
              disabled={submitting}
              multiline
              rows={4}
            />
            {saveSuccess && (
              <p style={{ color: "var(--color-success)", fontSize: "var(--text-sm)", marginTop: "var(--space-2)" }}>
                Note added successfully!
              </p>
            )}
            <div style={{ marginTop: "var(--space-3)" }}>
              <Button type="submit" loading={submitting} disabled={submitting || !noteBody.trim()}>
                Add Note
              </Button>
            </div>
          </form>

          {/* Notes List */}
          {notes.length === 0 ? (
            <EmptyState message="No notes yet. Add the first note above." />
          ) : (
            <ul className="list">
              {notes.map((note) => (
                <li key={note.id}>
                  <Card>
                    <div style={{ marginBottom: "var(--space-2)" }}>
                      <strong>{note.author_email ?? "Unknown"}</strong>
                      <span className="muted" style={{ marginLeft: "var(--space-2)" }}>
                        {new Date(note.created_at).toLocaleString(undefined, {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{note.body}</p>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
