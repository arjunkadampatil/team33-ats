"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { parseJobMeta, summarize, type JobMeta } from "../../lib/jobMeta";
import { relativeTime, plural } from "../../lib/format";
import { Button } from "../../components/Button";
import { Icon } from "../../components/Icon";
import { Input, Select } from "../../components/Input";
import { EmptyState, ErrorState } from "../../components/States";

type JobWithMeta = PublicJob & { meta: JobMeta; summary: string };

const PAGE_SIZE = 12;

function options(jobs: JobWithMeta[], key: keyof JobMeta): string[] {
  return [...new Set(jobs.map((job) => job.meta[key]).filter((v): v is string => Boolean(v)))].sort();
}

export interface PublicJob {
  id: string;
  title: string;
  description: string;
  headcount: number;
  company_name: string;
  created_at: string;
}

// The server renders the job list, so the cards are in the first paint; this
// component only filters and pages it.
export function CareersView({ initialJobs, error }: { initialJobs: PublicJob[]; error: string | null }) {
  const [query, setQuery] = useState("");
  const [team, setTeam] = useState("");
  const [location, setLocation] = useState("");
  const [type, setType] = useState("");
  const [page, setPage] = useState(0);

  const jobs = useMemo<JobWithMeta[]>(
    () => initialJobs.map((job) => ({ ...job, meta: parseJobMeta(job.description, job.title), summary: summarize(job.description) })),
    [initialJobs],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return jobs.filter(
      (job) =>
        (!q || `${job.title} ${job.company_name} ${job.description}`.toLowerCase().includes(q)) &&
        (!team || job.meta.team === team) &&
        (!location || job.meta.location === location) &&
        (!type || job.meta.type === type),
    );
  }, [jobs, query, team, location, type]);

  useEffect(() => setPage(0), [query, team, location, type]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  const hasFilters = Boolean(query || team || location || type);
  const reset = () => {
    setQuery("");
    setTeam("");
    setLocation("");
    setType("");
  };

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <span className="eyebrow">Careers</span>
          <h1 style={{ fontSize: "var(--text-2xl)", marginTop: 4 }}>Find your next role</h1>
          <p className="muted">Open positions from every company hiring on Rankloop. Apply with a PDF resume in a minute.</p>
        </div>
      </div>

      <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <Input
          id="job-search"
          label="Search jobs"
          hideLabel
          icon="search"
          type="search"
          placeholder="Search by title, skill or company"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Select id="filter-team" label="Team" hideLabel value={team} onChange={(e) => setTeam(e.target.value)}>
          <option value="">All teams</option>
          {options(jobs, "team").map((v) => (
            <option key={v}>{v}</option>
          ))}
        </Select>
        <Select id="filter-location" label="Location" hideLabel value={location} onChange={(e) => setLocation(e.target.value)}>
          <option value="">All locations</option>
          {options(jobs, "location").map((v) => (
            <option key={v}>{v}</option>
          ))}
        </Select>
        <Select id="filter-type" label="Employment type" hideLabel value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All types</option>
          {options(jobs, "type").map((v) => (
            <option key={v}>{v}</option>
          ))}
        </Select>
      </form>

      {error ? (
        <ErrorState message={error} />
      ) : filtered.length === 0 ? (
        <EmptyState
          illustration="search"
          title={hasFilters ? "No roles match those filters" : "No open positions right now"}
          message={hasFilters ? "Try a different search or clear the filters." : "Check back soon."}
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={reset}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="row result-count" style={{ justifyContent: "space-between" }}>
            <p role="status">
              {plural(filtered.length, "open role")}
              {hasFilters ? " match" : ""}
            </p>
            {hasFilters ? (
              <Button variant="ghost" size="sm" icon="x" onClick={reset}>
                Clear filters
              </Button>
            ) : null}
          </div>
          <ul className="grid grid-3 list-reset">
            {visible.map((job) => (
              <li key={job.id} className="card card-link job-card-wrap">
                <div className="job-card">
                  <span className="company-line">
                    <Icon name="building" style={{ width: 16, height: 16 }} />
                    {job.company_name}
                  </span>
                  <h2>
                    <Link href={`/careers/${job.id}`}>{job.title}</Link>
                  </h2>
                  {job.summary ? <p className="summary">{job.summary}</p> : null}
                  <div className="meta" style={{ marginTop: "auto" }}>
                    {job.meta.location ? (
                      <span>
                        <Icon name="mapPin" /> {job.meta.location}
                      </span>
                    ) : null}
                    {job.meta.type ? (
                      <span>
                        <Icon name="clock" /> {job.meta.type}
                      </span>
                    ) : null}
                    <span>
                      <Icon name="users" /> {plural(job.headcount, "opening")}
                    </span>
                  </div>
                  <div className="row" style={{ justifyContent: "space-between" }}>
                    {job.meta.team ? <span className="badge">{job.meta.team}</span> : <span />}
                    <span className="xs subtle" suppressHydrationWarning>
                      Posted {relativeTime(job.created_at)}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {pageCount > 1 ? (
            <nav className="pager" aria-label="Job pages">
              <span>
                Page {page + 1} of {pageCount}
              </span>
              <div className="pager-buttons">
                <Button variant="secondary" size="sm" icon="arrowLeft" disabled={page === 0} onClick={() => setPage(page - 1)}>
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  iconRight="arrowRight"
                  disabled={page >= pageCount - 1}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </Button>
              </div>
            </nav>
          ) : null}
        </>
      )}
    </div>
  );
}
