"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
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
  const router = useRouter();
  const [application, setApplication] = useState<Application | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [noteBody, setNoteBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [changingStage, setChangingStage] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [app, notesList] = await Promise.all([
        apiRequest<Application>(`/api/applications/${id}`),
        apiRequest<Note[]>(`/api/applications/${id}/notes`),
      ]);
      setApplication(app);
      setNotes(notesList);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load application");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteBody.trim()) {
      setNoteError("Note cannot be empty");
      return;
    }

    setSubmitting(true);
    setNoteError(null);
    try {
      await apiRequest(`/api/applications/${id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: noteBody }),
      });
      setNoteBody("");
      // Reload notes
      const updatedNotes = await apiRequest<Note[]>(`/api/applications/${id}/notes`);
      setNotes(updatedNotes);
    } catch (err: unknown) {
      setNoteError(err instanceof Error ? err.message : "Could not add note");
    } finally {
      setSubmitting(false);
    }
  };

  const handleChangeStage = async (newStage: Stage) => {
    if (!application || newStage === application.stage) return;

    setChangingStage(true);
    setError(null);
    try {
      const updated = await apiRequest<Application>(`/api/applications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: newStage }),
      });
      setApplication({ ...application, stage: updated.stage, updated_at: updated.updated_at });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not change stage");
    } finally {
      setChangingStage(false);
    }
  };

  if (loading) return <Loading label="Loading application..." />;
  if (error && !application) return <ErrorState message={error} />;
  if (!application) return <ErrorState message="Application not found" />;

  return (
    <div className="container">
      <p className="muted">
        <a href="/jobs">Jobs</a> / <a href={`/jobs/${application.job_id}`}>{application.job?.title ?? "Job"}</a> /
        Application
      </p>
      <h1>{application.candidate?.name ?? "Application"}</h1>

      {error && <ErrorState message={error} />}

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
              <strong>Stage:</strong> <span className={`badge stage-${application.stage}`}>{application.stage}</span>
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

        {/* Stage Control */}
        <Card>
          <h2 style={{ marginTop: 0 }}>Change Stage</h2>
          <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap" }}>
            {STAGES.map((stage) => (
              <Button
                key={stage}
                variant={application.stage === stage ? "primary" : "secondary"}
                onClick={() => handleChangeStage(stage)}
                disabled={changingStage || application.stage === stage}
                loading={changingStage}
              >
                {stage}
              </Button>
            ))}
          </div>
        </Card>

        {/* Notes Section */}
        <Card>
          <h2 style={{ marginTop: 0 }}>Notes</h2>

          {/* Add Note Form */}
          <form onSubmit={handleAddNote} style={{ marginBottom: "var(--space-6)" }}>
            <Input
              label="Add a note"
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              placeholder="Enter your note here..."
              error={noteError ?? undefined}
              disabled={submitting}
              multiline
              rows={4}
            />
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
