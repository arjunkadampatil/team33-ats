"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { apiRequest } from "../../lib/api";
import { loadAll } from "../../lib/paging";
import { formatDate, plural } from "../../lib/format";
import { parseJobMeta } from "../../lib/jobMeta";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { Icon } from "../../components/Icon";
import { Input } from "../../components/Input";
import { Dialog, useToast } from "../../components/Overlay";
import { EmptyState, ErrorState, InlineAlert, Loading, Skeleton } from "../../components/States";

interface Job {
  id: string;
  title: string;
  description: string;
  status: string;
  headcount: number;
  created_at: string;
}

type Filter = "open" | "closed" | "all";
const PAGE_SIZE = 20;

function CreateJobDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (job: Job) => void }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [headcount, setHeadcount] = useState("1");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle("");
      setDescription("");
      setHeadcount("1");
      setError("");
    }
  }, [open]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const count = Number(headcount);
    if (!title.trim()) return setError("Give the job a title.");
    if (!Number.isInteger(count) || count < 1) return setError("Headcount must be a whole number of 1 or more.");
    setSaving(true);
    setError("");
    try {
      const job = await apiRequest<Job>("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), description, headcount: count }),
      });
      onCreated(job);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not create the job");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Create a job"
      description="It opens right away and appears on the public careers page."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="create-job" loading={saving} loadingLabel="Creating...">
            Create job
          </Button>
        </>
      }
    >
      <form id="create-job" className="form" onSubmit={submit}>
        <Input id="job-title" label="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
        <Input
          id="job-headcount"
          label="Openings"
          type="number"
          min={1}
          inputMode="numeric"
          value={headcount}
          onChange={(e) => setHeadcount(e.target.value)}
        />
        <Input
          id="job-description"
          label="Description"
          multiline
          rows={7}
          hint='Add lines like "Location: Remote" and "Employment Type: Full-time" to power the careers filters.'
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        {error ? <InlineAlert kind="error">{error}</InlineAlert> : null}
      </form>
    </Dialog>
  );
}

export default function JobsPage() {
  const toast = useToast();
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [counts, setCounts] = useState<Map<string, number> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("open");
  const [page, setPage] = useState(0);
  const [creating, setCreating] = useState(false);
  const [toggling, setToggling] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadAll<Job>("/api/jobs")
      .then((rows) => {
        if (!cancelled) setJobs(rows.sort((a, b) => b.created_at.localeCompare(a.created_at)));
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load jobs");
      });
    loadAll<{ job_id: string }>("/api/applications")
      .then((apps) => {
        if (cancelled) return;
        const map = new Map<string, number>();
        for (const app of apps) map.set(app.job_id, (map.get(app.job_id) ?? 0) + 1);
        setCounts(map);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => setPage(0), [filter]);

  const filtered = useMemo(() => (jobs ?? []).filter((job) => filter === "all" || job.status === filter), [jobs, filter]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const tally = (status: Filter) => (jobs ?? []).filter((j) => status === "all" || j.status === status).length;

  async function toggleStatus(job: Job) {
    const status = job.status === "open" ? "closed" : "open";
    setToggling(job.id);
    try {
      const updated = await apiRequest<Job>(`/api/jobs/${job.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      setJobs((prev) => prev?.map((j) => (j.id === job.id ? { ...j, status: updated.status } : j)) ?? prev);
      toast(status === "open" ? `Reopened "${job.title}"` : `Closed "${job.title}"`);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : "Could not update the job", "error");
    } finally {
      setToggling(null);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Jobs</h1>
          <p className="muted">Open a job to see its pipeline board and AI-ranked shortlist.</p>
        </div>
        <Button icon="plus" onClick={() => setCreating(true)}>
          New job
        </Button>
      </div>

      <div className="row" style={{ marginBottom: 16, justifyContent: "space-between" }}>
        <div className="segmented" role="group" aria-label="Filter jobs by status">
          {(["open", "closed", "all"] as Filter[]).map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {f === "all" ? "All" : f === "open" ? "Open" : "Closed"}
              {jobs ? <span className="subtle"> {tally(f)}</span> : null}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <ErrorState message={error} />
      ) : !jobs ? (
        <Loading label="Loading jobs..." />
      ) : filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            illustration="board"
            title={filter === "closed" ? "No closed jobs" : "No jobs yet"}
            message={filter === "closed" ? "Jobs you close show up here." : "Create your first job to start collecting applications."}
            action={
              filter !== "closed" ? (
                <Button icon="plus" onClick={() => setCreating(true)}>
                  New job
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <>
          <ul className="stack list-reset" style={{ gap: 12 }}>
            {visible.map((job) => {
              const meta = parseJobMeta(job.description, job.title);
              const count = counts?.get(job.id) ?? 0;
              return (
                <li key={job.id} className="card job-row">
                  <div className="stack" style={{ gap: 8, minWidth: 0 }}>
                    <div className="row" style={{ gap: 8 }}>
                      <h2>
                        <Link href={`/jobs/${job.id}`}>{job.title}</Link>
                      </h2>
                      <Badge tone={job.status === "open" ? "success" : "neutral"} dot>
                        {job.status === "open" ? "Open" : "Closed"}
                      </Badge>
                    </div>
                    <div className="meta">
                      <span>
                        <Icon name="users" />
                        {counts ? plural(count, "applicant") : <Skeleton width={72} height={12} />}
                      </span>
                      <span>
                        <Icon name="briefcase" /> {plural(job.headcount, "opening")}
                      </span>
                      {meta.location ? (
                        <span>
                          <Icon name="mapPin" /> {meta.location}
                        </span>
                      ) : null}
                      <span>
                        <Icon name="calendar" /> Created {formatDate(job.created_at)}
                      </span>
                    </div>
                  </div>
                  <div className="row" style={{ gap: 8 }}>
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={toggling === job.id}
                      loadingLabel="Saving..."
                      onClick={() => toggleStatus(job)}
                      aria-label={`${job.status === "open" ? "Close" : "Reopen"} ${job.title}`}
                    >
                      {job.status === "open" ? "Close job" : "Reopen"}
                    </Button>
                    <Link className="btn btn-secondary btn-sm" href={`/jobs/${job.id}`}>
                      Pipeline <Icon name="arrowRight" />
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
          {pageCount > 1 ? (
            <nav className="pager" aria-label="Job pages">
              <span>
                Page {page + 1} of {pageCount}
              </span>
              <div className="pager-buttons">
                <Button variant="secondary" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
                  Previous
                </Button>
                <Button variant="secondary" size="sm" disabled={page >= pageCount - 1} onClick={() => setPage(page + 1)}>
                  Next
                </Button>
              </div>
            </nav>
          ) : null}
        </>
      )}

      <CreateJobDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(job) => {
          setCreating(false);
          setJobs((prev) => [job, ...(prev ?? [])]);
          setFilter("open");
          toast(`Created "${job.title}"`);
        }}
      />
    </>
  );
}
