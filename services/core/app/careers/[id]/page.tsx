"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { apiErrorMessage, getToken } from "../../lib/api";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Input } from "../../components/Input";
import { ErrorState, Loading } from "../../components/States";

interface PublicJob {
  id: string;
  title: string;
  description: string;
  headcount: number;
  company_name: string;
}

const MAX_PDF_BYTES = 5 * 1024 * 1024;

export default function CareerJobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [job, setJob] = useState<PublicJob | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    fetch(`/public/jobs/${id}`)
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(apiErrorMessage(data, "Could not load this job"));
        }
        return data as PublicJob;
      })
      .then((data) => {
        if (!cancelled) setJob(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "Could not load this job");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError("");

    if (!file) {
      setSubmitError("Please select your resume PDF file.");
      return;
    }

    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      setSubmitError("Only PDF files are accepted.");
      return;
    }

    if (file.size === 0) {
      setSubmitError("The selected PDF file is empty.");
      return;
    }

    if (file.size > MAX_PDF_BYTES) {
      setSubmitError("Resume PDF must be 5 MB or smaller.");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("job_id", id);
      formData.append("name", name.trim());
      formData.append("email", email.trim());
      formData.append("resume", file);

      const headers = new Headers();
      const token = getToken();
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }

      const res = await fetch("/public/apply", {
        method: "POST",
        headers,
        body: formData,
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setSubmitError(apiErrorMessage(data, "Could not submit your application"));
        setSubmitting(false);
        return;
      }

      setSubmitted(true);
    } catch {
      setSubmitError("Unable to connect to the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <Loading label="Loading job details..." />;

  if (loadError || !job) {
    return (
      <div className="container">
        <p className="muted">
          <a href="/careers">Back to Open Positions</a>
        </p>
        <ErrorState message={loadError ?? "Job not found"} />
      </div>
    );
  }

  return (
    <div className="container">
      <p className="muted" style={{ marginBottom: "0.75rem" }}>
        <a href="/careers">Open Positions</a> / {job.title}
      </p>

      <Card style={{ marginBottom: "1.5rem" }}>
        <h1>{job.title}</h1>
        <p className="muted" style={{ marginBottom: "0.75rem" }}>
          {job.company_name} · Openings: {job.headcount}
        </p>
        {job.description ? <p>{job.description}</p> : null}
      </Card>

      {submitted ? (
        <Card>
          <h2>Application submitted</h2>
          <p style={{ marginTop: "0.5rem", marginBottom: "1rem" }}>
            Thank you for applying to <strong>{job.title}</strong> at{" "}
            <strong>{job.company_name}</strong>. Your PDF resume has been received.
          </p>
          <a href="/careers">
            <Button variant="secondary">Browse more open positions</Button>
          </a>
        </Card>
      ) : (
        <Card>
          <h2 style={{ marginBottom: "1rem" }}>Apply with PDF Resume</h2>
          <form onSubmit={handleSubmit} className="login-form">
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
              <label htmlFor="resume" className="label">
                Resume (PDF, max 5 MB)
              </label>
              <input
                id="resume"
                name="resume"
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => {
                  const selected = e.target.files?.[0] ?? null;
                  setFile(selected);
                  if (submitError) setSubmitError("");
                }}
                required
              />
            </div>

            {submitError ? (
              <p className="error-text" role="alert">
                {submitError}
              </p>
            ) : null}

            <div className="login-actions">
              <Button type="submit" variant="primary" loading={submitting}>
                Submit Application
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
