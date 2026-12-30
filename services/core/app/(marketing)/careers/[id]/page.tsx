"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { apiErrorMessage, getAuthClaims, getToken } from "../../../lib/api";
import { parseDescription, parseJobMeta } from "../../../lib/jobMeta";
import { plural, formatDate } from "../../../lib/format";
import { Button, ButtonLink, IconButton } from "../../../components/Button";
import { Icon } from "../../../components/Icon";
import { Input } from "../../../components/Input";
import { ErrorState, InlineAlert, Skeleton } from "../../../components/States";

interface PublicJob {
  id: string;
  title: string;
  description: string;
  headcount: number;
  company_name: string;
  created_at?: string;
}

const MAX_PDF_BYTES = 5 * 1024 * 1024;

function fileProblem(file: File): string | null {
  if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") return "Only PDF files are accepted.";
  if (file.size === 0) return "The selected PDF file is empty.";
  if (file.size > MAX_PDF_BYTES) return "Resume PDF must be 5 MB or smaller.";
  return null;
}

function formatBytes(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// XHR instead of fetch because only XHR reports upload progress.
function upload(form: FormData, onProgress: (percent: number) => void): Promise<{ status: number; data: unknown }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/public/apply");
    const token = getToken();
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      let data: unknown;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        data = null;
      }
      resolve({ status: xhr.status, data });
    };
    xhr.onerror = () => reject(new Error("network"));
    xhr.send(form);
  });
}

function JobSkeleton() {
  return (
    <div className="container" aria-busy="true">
      <span className="sr-only" role="status">
        Loading job details…
      </span>
      <div className="job-layout">
        <div className="stack">
          <Skeleton width={120} height={14} />
          <Skeleton width="60%" height={32} />
          <Skeleton width="40%" height={14} />
          <div className="card stack" style={{ marginTop: 16 }}>
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} width={`${90 - (i % 3) * 15}%`} height={12} />
            ))}
          </div>
        </div>
        <div className="card stack">
          <Skeleton width="50%" height={18} />
          <Skeleton height={40} />
          <Skeleton height={40} />
          <Skeleton height={120} />
        </div>
      </div>
    </div>
  );
}

export default function CareerJobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [job, setJob] = useState<PublicJob | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [isCandidate, setIsCandidate] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setIsCandidate(getAuthClaims()?.role === "candidate");
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    fetch(`/public/jobs/${id}`)
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(apiErrorMessage(data, "Could not load this job"));
        return data as PublicJob;
      })
      .then((data) => {
        if (!cancelled) setJob(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "Could not load this job");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  function chooseFile(selected: File | null) {
    setSubmitError("");
    if (selected) {
      const problem = fileProblem(selected);
      if (problem) {
        setFile(null);
        setSubmitError(problem);
        if (fileInput.current) fileInput.current.value = "";
        return;
      }
    }
    setFile(selected);
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    chooseFile(event.dataTransfer.files?.[0] ?? null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError("");

    if (!file) {
      setSubmitError("Please select your resume PDF file.");
      return;
    }
    const problem = fileProblem(file);
    if (problem) {
      setSubmitError(problem);
      return;
    }

    setSubmitting(true);
    setProgress(0);
    try {
      const formData = new FormData();
      formData.append("job_id", id);
      formData.append("name", name.trim());
      formData.append("email", email.trim());
      formData.append("resume", file);

      const { status, data } = await upload(formData, setProgress);
      if (status < 200 || status >= 300) {
        setSubmitError(apiErrorMessage(data, "Could not submit your application"));
        return;
      }
      setSubmitted(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setSubmitError("Unable to connect to the server. Please try again.");
    } finally {
      setSubmitting(false);
      setProgress(null);
    }
  }

  if (loading) return <JobSkeleton />;

  if (loadError || !job) {
    return (
      <div className="container">
        <Link href="/careers" className="breadcrumb">
          <Icon name="arrowLeft" /> All open roles
        </Link>
        <ErrorState message={loadError ?? "Job not found"} />
      </div>
    );
  }

  const meta = parseJobMeta(job.description, job.title);
  const blocks = parseDescription(job.description);

  if (submitted) {
    return (
      <div className="container container-narrow">
        <div className="card state" style={{ padding: "48px 24px" }}>
          <span className="success-mark">
            <Icon name="check" />
          </span>
          <h1 style={{ fontSize: "var(--text-xl)" }}>Application sent</h1>
          <p>
            Thanks for applying to <strong>{job.title}</strong> at <strong>{job.company_name}</strong>. Your resume was
            received and the hiring team will review it.
          </p>
          <div className="row" style={{ justifyContent: "center" }}>
            {isCandidate ? (
              <ButtonLink href="/my-applications" icon="layers">
                Track my applications
              </ButtonLink>
            ) : (
              <ButtonLink href="/signup" icon="user">
                Create an account to track it
              </ButtonLink>
            )}
            <ButtonLink href="/careers" variant="secondary">
              Browse more roles
            </ButtonLink>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <nav aria-label="Breadcrumb" className="breadcrumb">
        <Link href="/careers">Careers</Link>
        <Icon name="chevronRight" />
        <span aria-current="page">{job.title}</span>
      </nav>

      <div className="job-layout">
        <article>
          <header className="job-hero">
            <span className="company-line">
              <Icon name="building" style={{ width: 16, height: 16 }} />
              {job.company_name}
            </span>
            <h1>{job.title}</h1>
            <div className="meta">
              {meta.team ? (
                <span>
                  <Icon name="layers" /> {meta.team}
                </span>
              ) : null}
              {meta.location ? (
                <span>
                  <Icon name="mapPin" /> {meta.location}
                </span>
              ) : null}
              {meta.type ? (
                <span>
                  <Icon name="clock" /> {meta.type}
                </span>
              ) : null}
              {meta.level ? (
                <span>
                  <Icon name="award" /> {meta.level}
                </span>
              ) : null}
              <span>
                <Icon name="users" /> {plural(job.headcount, "opening")}
              </span>
              {job.created_at ? (
                <span>
                  <Icon name="calendar" /> Posted {formatDate(job.created_at)}
                </span>
              ) : null}
            </div>
          </header>
          <div className="card prose">
            {blocks.length === 0 ? (
              <p className="muted">No description provided.</p>
            ) : (
              blocks.map((block, i) =>
                block.kind === "heading" ? (
                  <h2 key={i}>{block.text}</h2>
                ) : block.kind === "list" ? (
                  <ul key={i}>
                    {block.items.map((item, j) => (
                      <li key={j}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p key={i}>{block.text}</p>
                ),
              )
            )}
          </div>
        </article>

        <aside className="job-apply" aria-labelledby="apply-title">
          <div className="card">
            <h2 id="apply-title">Apply for this role</h2>
            <p className="small muted" style={{ margin: "4px 0 16px" }}>
              Takes about a minute. We only need your name, email and resume.
            </p>
            <form onSubmit={handleSubmit} className="form">
              <Input
                id="name"
                name="name"
                label="Full name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (submitError) setSubmitError("");
                }}
                required
              />
              <Input
                id="email"
                name="email"
                label="Email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (submitError) setSubmitError("");
                }}
                required
              />
              <div className="field">
                <span className="label" id="resume-label">
                  Resume
                </span>
                {file ? (
                  <div className="file-pill">
                    <Icon name="file" />
                    <span className="name">{file.name}</span>
                    <span className="xs subtle">{formatBytes(file.size)}</span>
                    <IconButton icon="x" label="Remove file" disabled={submitting} onClick={() => chooseFile(null)} />
                  </div>
                ) : (
                  <label
                    className={`dropzone${dragging ? " is-dragging" : ""}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={onDrop}
                  >
                    <Icon name="upload" />
                    <span>
                      <strong>Choose a PDF</strong> or drag it here
                    </span>
                    <span className="xs subtle" id="resume-hint">
                      PDF only, up to 5 MB
                    </span>
                    <input
                      ref={fileInput}
                      id="resume"
                      name="resume"
                      type="file"
                      className="sr-only"
                      accept=".pdf,application/pdf"
                      aria-labelledby="resume-label"
                      aria-describedby="resume-hint"
                      onChange={(e) => chooseFile(e.target.files?.[0] ?? null)}
                    />
                  </label>
                )}
              </div>

              {progress !== null ? (
                <div className="stack" style={{ gap: 6 }}>
                  <div
                    className="progress"
                    role="progressbar"
                    aria-label="Upload progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progress}
                  >
                    <span style={{ width: `${progress}%` }} />
                  </div>
                  <span className="xs subtle">{progress < 100 ? `Uploading… ${progress}%` : "Processing your resume…"}</span>
                </div>
              ) : null}

              {submitError ? <InlineAlert kind="error">{submitError}</InlineAlert> : null}

              <Button type="submit" block size="lg" loading={submitting} loadingLabel="Submitting...">
                Submit application
              </Button>
            </form>
          </div>
        </aside>
      </div>
    </div>
  );
}
