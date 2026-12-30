import type { HTMLAttributes, ReactNode } from "react";
import { isStage, stageLabel } from "../lib/stages";
import { initials } from "../lib/format";

type Tone = "neutral" | "primary" | "success" | "warning";

export function Badge({
  tone = "neutral",
  dot,
  className,
  children,
  ...rest
}: { tone?: Tone; dot?: boolean; children: ReactNode } & HTMLAttributes<HTMLSpanElement>) {
  const cls = ["badge", tone !== "neutral" && `badge-${tone}`, dot && "badge-dot", className].filter(Boolean).join(" ");
  return (
    <span className={cls} {...rest}>
      {children}
    </span>
  );
}

export function StageBadge({ stage }: { stage: string }) {
  return <span className={`badge badge-dot${isStage(stage) ? ` stage-${stage}` : ""}`}>{stageLabel(stage)}</span>;
}

// White text passes AA (4.5:1) on every one of these.
const AVATAR_COLORS = ["#4f46e5", "#0e7490", "#6d28d9", "#047857", "#b45309", "#be123c", "#475569", "#0369a1"];

function colorFor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  return (
    <span
      className={`avatar${size !== "md" ? ` avatar-${size}` : ""}`}
      style={{ background: colorFor(name) }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}
