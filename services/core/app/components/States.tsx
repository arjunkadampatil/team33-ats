import type { CSSProperties, ReactNode } from "react";
import { Icon } from "./Icon";

export function Skeleton({ width = "100%", height = 16, style }: { width?: number | string; height?: number | string; style?: CSSProperties }) {
  return <span className="skeleton" style={{ width, height, ...style }} aria-hidden="true" />;
}

// A few skeleton rows in place of a list or card while data loads.
export function Loading({ label = "Loading...", rows = 3 }: { label?: string; rows?: number }) {
  return (
    <div role="status" aria-live="polite" className="stack" style={{ gap: 12 }}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="card stack" style={{ gap: 10 }}>
          <Skeleton width="40%" height={14} />
          <Skeleton width="85%" height={12} />
          <Skeleton width="60%" height={12} />
        </div>
      ))}
    </div>
  );
}

type Illustration = "inbox" | "search" | "board" | "error";

// Small inline illustrations for empty states. They are decorative.
function EmptyIllustration({ kind }: { kind: Illustration }) {
  return (
    <svg className="illustration" viewBox="0 0 120 96" aria-hidden="true" focusable="false">
      <rect x="10" y="18" width="100" height="66" rx="10" fill="var(--color-surface-muted)" stroke="var(--color-border-strong)" />
      {kind === "search" ? (
        <>
          <circle cx="54" cy="48" r="16" fill="var(--color-surface)" stroke="var(--color-primary)" strokeWidth="3" />
          <path d="m66 60 12 12" stroke="var(--color-primary)" strokeWidth="4" strokeLinecap="round" />
        </>
      ) : kind === "board" ? (
        <>
          {[22, 50, 78].map((x, i) => (
            <g key={x}>
              <rect x={x} y="28" width="20" height="46" rx="4" fill="var(--color-surface)" stroke="var(--color-border-strong)" />
              <rect x={x + 3} y={33 + i * 4} width="14" height="8" rx="2" fill={i === 1 ? "var(--color-accent)" : "var(--color-primary)"} opacity="0.7" />
            </g>
          ))}
        </>
      ) : kind === "error" ? (
        <>
          <circle cx="60" cy="50" r="18" fill="var(--color-danger-soft)" stroke="var(--color-danger)" strokeWidth="2" />
          <path d="M60 40v12M60 58v.5" stroke="var(--color-danger)" strokeWidth="3.5" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d="M30 52h16l5 8h18l5-8h16v18a4 4 0 0 1-4 4H34a4 4 0 0 1-4-4z" fill="var(--color-surface)" stroke="var(--color-primary)" strokeWidth="2" />
          <path d="M38 34h44M44 42h32" stroke="var(--color-border-strong)" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      <circle cx="98" cy="14" r="6" fill="var(--color-accent)" opacity="0.5" />
      <circle cx="16" cy="88" r="4" fill="var(--color-primary)" opacity="0.35" />
    </svg>
  );
}

export function EmptyState({
  message,
  title,
  illustration = "inbox",
  action,
}: {
  message: string;
  title?: string;
  illustration?: Illustration;
  action?: ReactNode;
}) {
  return (
    <div className="state">
      <EmptyIllustration kind={illustration} />
      {title ? <h3>{title}</h3> : null}
      <p>{message}</p>
      {action}
    </div>
  );
}

export function ErrorState({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div className="state" role="alert">
      <EmptyIllustration kind="error" />
      <h3>Something went wrong</h3>
      <p className="state-error">{message}</p>
      {action}
    </div>
  );
}

export function InlineAlert({ kind, children }: { kind: "error" | "success" | "info"; children: ReactNode }) {
  const icon = kind === "error" ? "alert" : kind === "success" ? "checkCircle" : "info";
  return (
    <div className={`alert alert-${kind}`} role={kind === "error" ? "alert" : "status"}>
      <Icon name={icon} />
      <div>{children}</div>
    </div>
  );
}
