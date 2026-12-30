"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiRequest } from "../../lib/api";
import { formatDate, plural } from "../../lib/format";
import { useSession } from "../../lib/session";
import { PIPELINE, STAGE_LABELS, isStage } from "../../lib/stages";
import { StageBadge } from "../../components/Badge";
import { ButtonLink } from "../../components/Button";
import { Icon } from "../../components/Icon";
import { EmptyState, ErrorState, Loading } from "../../components/States";

interface MyApplication {
  id: string;
  stage: string;
  created_at: string;
  updated_at: string;
  job: { id: string; title: string; status: string };
  company_name: string;
}

// There is no stage history table, so the timeline shows how far along the
// application is: every step before the current stage counts as done.
function StageTimeline({ stage }: { stage: string }) {
  const rejected = stage === "rejected";
  const currentIndex = isStage(stage) && !rejected ? PIPELINE.indexOf(stage) : -1;

  return (
    <ol className={`timeline${rejected ? " is-rejected" : ""}`} aria-label="Application progress">
      {PIPELINE.map((step, i) => {
        const state = rejected ? (i === 0 ? "current" : "") : i < currentIndex ? "done" : i === currentIndex ? "current" : "";
        const label = rejected && i === 0 ? "Not selected" : STAGE_LABELS[step];
        return (
          <li key={step} className={state} aria-current={state === "current" ? "step" : undefined}>
            <span className="dot">{state === "done" ? <Icon name="check" /> : null}</span>
            <span>{label}</span>
            <span className="sr-only">{state === "done" ? "(completed)" : state === "current" ? "(current stage)" : "(upcoming)"}</span>
          </li>
        );
      })}
    </ol>
  );
}

export default function MyApplicationsPage() {
  const { me } = useSession();
  const [apps, setApps] = useState<MyApplication[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<MyApplication[]>("/candidate/applications")
      .then(setApps)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load your applications"));
  }, []);

  return (
    <div className="container container-narrow">
      <div className="page-header">
        <div>
          <span className="eyebrow">Candidate</span>
          <h1 style={{ marginTop: 4 }}>My applications</h1>
          <p className="muted">
            {me ? `Applications sent with ${me.email}.` : "Every application sent with your account email."}
          </p>
        </div>
        <ButtonLink href="/careers" variant="secondary" icon="search">
          Find more roles
        </ButtonLink>
      </div>

      {error ? (
        <ErrorState message={error} />
      ) : !apps ? (
        <Loading label="Loading your applications..." />
      ) : apps.length === 0 ? (
        <div className="card">
          <EmptyState
            title="No applications yet"
            message="When you apply with the email on this account, the application and its progress show up here."
            action={<ButtonLink href="/careers">Browse open roles</ButtonLink>}
          />
        </div>
      ) : (
        <>
          <p className="result-count">{plural(apps.length, "application")}</p>
          <ul className="stack list-reset">
            {apps.map((app) => (
              <li key={app.id} className="card">
                <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <h2 style={{ fontSize: "var(--text-md)" }}>
                      <Link href={`/careers/${app.job.id}`} style={{ color: "var(--color-text)" }}>
                        {app.job.title}
                      </Link>
                    </h2>
                    <p className="small muted">{app.company_name}</p>
                  </div>
                  <StageBadge stage={app.stage} />
                </div>
                <StageTimeline stage={app.stage} />
                <div className="meta xs" style={{ marginTop: 16 }}>
                  <span>
                    <Icon name="calendar" /> Applied {formatDate(app.created_at)}
                  </span>
                  <span>
                    <Icon name="clock" /> Last update {formatDate(app.updated_at)}
                  </span>
                  {app.job.status !== "open" ? <span>This job is no longer open</span> : null}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
