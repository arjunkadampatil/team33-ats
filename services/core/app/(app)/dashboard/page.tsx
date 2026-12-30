"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { loadAll } from "../../lib/paging";
import { formatShortDate, plural, relativeTime } from "../../lib/format";
import { useSession } from "../../lib/session";
import { STAGES, STAGE_LABELS, type Stage } from "../../lib/stages";
import { Avatar, StageBadge } from "../../components/Badge";
import { ButtonLink } from "../../components/Button";
import { Icon, type IconName } from "../../components/Icon";
import { EmptyState, ErrorState, Skeleton } from "../../components/States";

interface Job {
  id: string;
  title: string;
  status: string;
}

interface Application {
  id: string;
  candidate_id: string;
  job_id: string;
  stage: string;
  created_at: string;
  candidate?: { id: string; name: string } | null;
}

const WEEKS = 8;
const DAY = 24 * 60 * 60 * 1000;

function startOfWeek(time: number): number {
  const d = new Date(time);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

function weeklyCounts(apps: Application[]): { start: number; count: number }[] {
  const thisWeek = startOfWeek(Date.now());
  const buckets = Array.from({ length: WEEKS }, (_, i) => ({ start: thisWeek - (WEEKS - 1 - i) * 7 * DAY, count: 0 }));
  for (const app of apps) {
    const week = startOfWeek(new Date(app.created_at).getTime());
    const bucket = buckets.find((b) => b.start === week);
    if (bucket) bucket.count += 1;
  }
  return buckets;
}

function niceMax(value: number): number {
  if (value <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(value));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * step >= value) return m * step;
  return 10 * step;
}

function ApplicationsChart({ data }: { data: { start: number; count: number }[] }) {
  const [active, setActive] = useState<number | null>(null);
  const W = 640;
  const H = 220;
  const pad = { top: 12, right: 8, bottom: 28, left: 32 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;
  const max = niceMax(Math.max(...data.map((d) => d.count)));
  const ticks = [0, max / 2, max];
  const slot = innerW / data.length;
  const barW = Math.min(44, slot - 2 - slot * 0.3);
  const total = data.reduce((sum, d) => sum + d.count, 0);

  const bars = data.map((d, i) => {
    const h = (d.count / max) * innerH;
    const x = pad.left + i * slot + (slot - barW) / 2;
    const y = pad.top + innerH - h;
    return { ...d, x, y, h, label: `Week of ${formatShortDate(d.start)}` };
  });

  const current = active === null ? null : bars[active];

  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Applications per week for the last ${WEEKS} weeks, ${total} in total`}>
        {ticks.map((t) => {
          const y = pad.top + innerH - (t / max) * innerH;
          return (
            <g key={t}>
              <line className="grid-line" x1={pad.left} x2={W - pad.right} y1={y} y2={y} />
              <text className="axis-label" x={pad.left - 8} y={y + 4} textAnchor="end">
                {t}
              </text>
            </g>
          );
        })}
        {bars.map((b, i) => {
          const r = Math.min(4, b.h);
          return (
            <g key={b.start}>
              {b.h > 0 ? (
                <path
                  className={`bar${active === i ? " is-active" : ""}`}
                  d={`M${b.x},${b.y + b.h} V${b.y + r} Q${b.x},${b.y} ${b.x + r},${b.y} H${b.x + barW - r} Q${b.x + barW},${b.y} ${b.x + barW},${b.y + r} V${b.y + b.h} Z`}
                />
              ) : null}
              <text className="axis-label" x={b.x + barW / 2} y={H - 8} textAnchor="middle">
                {formatShortDate(b.start)}
              </text>
              <rect
                className="bar-hit"
                x={pad.left + i * slot}
                y={pad.top}
                width={slot}
                height={innerH}
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
              />
            </g>
          );
        })}
      </svg>
      {current ? (
        <div
          className="chart-tooltip"
          style={{ left: `${((current.x + barW / 2) / W) * 100}%`, top: `${(Math.min(current.y, pad.top + innerH - 4) / H) * 100}%` }}
          aria-hidden="true"
        >
          <strong>{plural(current.count, "application")}</strong>
          {current.label}
        </div>
      ) : null}
      <table className="sr-only">
        <caption>Applications per week</caption>
        <thead>
          <tr>
            <th scope="col">Week starting</th>
            <th scope="col">Applications</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.start}>
              <td>{formatShortDate(d.start)}</td>
              <td>{d.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Funnel({ counts }: { counts: Record<Stage, number> }) {
  const max = Math.max(1, ...STAGES.map((s) => counts[s]));
  return (
    <ul className="funnel" aria-label="Applications by stage">
      {STAGES.map((stage) => (
        <li key={stage} className="funnel-row">
          <span>{STAGE_LABELS[stage]}</span>
          <span className="funnel-track" aria-hidden="true">
            <span
              className="funnel-fill"
              style={{ display: "block", width: `${(counts[stage] / max) * 100}%`, minWidth: counts[stage] ? 4 : 0 }}
            />
          </span>
          <span className="funnel-count">{counts[stage].toLocaleString("en")}</span>
        </li>
      ))}
    </ul>
  );
}

function Kpi({ icon, label, value, note }: { icon: IconName; label: string; value: number | null; note?: string }) {
  return (
    <div className="card kpi">
      <span className="kpi-label">
        <Icon name={icon} /> {label}
      </span>
      <span className="kpi-value">{value === null ? <Skeleton width={64} height="1.1em" /> : value.toLocaleString("en")}</span>
      <span className="kpi-note">{note ?? "\u00a0"}</span>
    </div>
  );
}

export default function DashboardPage() {
  const { me } = useSession();
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [apps, setApps] = useState<Application[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadAll<Job>("/api/jobs"), loadAll<Application>("/api/applications?include=candidate")])
      .then(([j, a]) => {
        if (cancelled) return;
        setJobs(j);
        setApps(a);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load the dashboard");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = useMemo(() => {
    if (!jobs || !apps) return null;
    const counts = Object.fromEntries(STAGES.map((s) => [s, 0])) as Record<Stage, number>;
    for (const app of apps) if (app.stage in counts) counts[app.stage as Stage] += 1;
    const jobTitles = new Map(jobs.map((job) => [job.id, job.title]));
    const perJob = new Map<string, number>();
    for (const app of apps) perJob.set(app.job_id, (perJob.get(app.job_id) ?? 0) + 1);
    const openJobs = jobs.filter((job) => job.status === "open");
    return {
      openJobs: openJobs.length,
      applicants: new Set(apps.map((a) => a.candidate_id)).size,
      counts,
      weekly: weeklyCounts(apps),
      recent: [...apps].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 6),
      jobTitles,
      topJobs: openJobs
        .map((job) => ({ ...job, count: perJob.get(job.id) ?? 0 }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5),
    };
  }, [jobs, apps]);

  const firstName = me?.name.split(" ")[0];

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{firstName ? `Welcome back, ${firstName}` : "Dashboard"}</h1>
          <p className="muted">{me?.company ? `Hiring at ${me.company.name}, from live data.` : "Hiring at a glance, from live data."}</p>
        </div>
        <ButtonLink href="/jobs" icon="briefcase" variant="secondary">
          View jobs
        </ButtonLink>
      </div>

      {error ? (
        <ErrorState message={error} />
      ) : (
        <>
          <section className="kpis" aria-label="Key numbers">
            <Kpi icon="briefcase" label="Open jobs" value={stats?.openJobs ?? null} note={jobs ? `${jobs.length} in total` : undefined} />
            <Kpi
              icon="users"
              label="Applicants"
              value={stats?.applicants ?? null}
              note={apps ? plural(apps.length, "application") : undefined}
            />
            <Kpi icon="calendar" label="In interview" value={stats?.counts.interview ?? null} />
            <Kpi icon="award" label="Hires" value={stats?.counts.hired ?? null} />
          </section>

          <div className="dash-grid">
            <section className="card" aria-labelledby="chart-title">
              <div className="card-header">
                <div>
                  <h2 id="chart-title">Applications over time</h2>
                  <p className="small muted">New applications per week, last {WEEKS} weeks</p>
                </div>
              </div>
              {stats ? (
                <ApplicationsChart data={stats.weekly} />
              ) : (
                <div style={{ aspectRatio: "640 / 220" }}>
                  <Skeleton height="100%" />
                </div>
              )}
            </section>

            <section className="card" aria-labelledby="funnel-title">
              <div className="card-header">
                <div>
                  <h2 id="funnel-title">Pipeline by stage</h2>
                  <p className="small muted">Where every application stands now</p>
                </div>
              </div>
              {stats ? <Funnel counts={stats.counts} /> : <Skeleton height={186} />}
            </section>

            <section className="card" aria-labelledby="recent-title">
              <div className="card-header">
                <h2 id="recent-title">Recent applications</h2>
                <Link href="/candidates" className="small">
                  All candidates
                </Link>
              </div>
              {!stats ? (
                <Skeleton height={240} />
              ) : stats.recent.length === 0 ? (
                <EmptyState message="No applications yet. Share your careers page to get started." />
              ) : (
                <ul className="recent-list list-reset">
                  {stats.recent.map((app) => {
                    const name = app.candidate?.name ?? "Candidate";
                    return (
                      <li key={app.id}>
                        <Avatar name={name} />
                        <div className="who">
                          <Link href={`/applications/${app.id}`}>{name}</Link>
                          <div className="xs subtle">{stats.jobTitles.get(app.job_id) ?? "Job"}</div>
                        </div>
                        <StageBadge stage={app.stage} />
                        <span className="xs subtle desktop-only">{relativeTime(app.created_at)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="card" aria-labelledby="jobs-title">
              <div className="card-header">
                <h2 id="jobs-title">Busiest open jobs</h2>
                <Link href="/jobs" className="small">
                  All jobs
                </Link>
              </div>
              {!stats ? (
                <Skeleton height={240} />
              ) : stats.topJobs.length === 0 ? (
                <EmptyState message="No open jobs." />
              ) : (
                <ul className="recent-list list-reset">
                  {stats.topJobs.map((job) => (
                    <li key={job.id}>
                      <span className="feature-icon" style={{ margin: 0, width: 32, height: 32 }}>
                        <Icon name="briefcase" />
                      </span>
                      <div className="who">
                        <Link href={`/jobs/${job.id}`}>{job.title}</Link>
                      </div>
                      <span className="small muted">{plural(job.count, "applicant")}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
