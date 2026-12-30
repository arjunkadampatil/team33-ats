// The order a recruiter moves an application through, used by the job board
// and the stage control. Matches the stage CHECK in the applications table.
export const STAGES = ["applied", "screening", "interview", "offer", "hired", "rejected"] as const;

export type Stage = (typeof STAGES)[number];

// The forward path; "rejected" can happen from any of these.
export const PIPELINE: readonly Stage[] = ["applied", "screening", "interview", "offer", "hired"];

export const STAGE_LABELS: Record<Stage, string> = {
  applied: "Applied",
  screening: "Screening",
  interview: "Interview",
  offer: "Offer",
  hired: "Hired",
  rejected: "Rejected",
};

export function isStage(value: string): value is Stage {
  return (STAGES as readonly string[]).includes(value);
}

export function stageLabel(value: string): string {
  return isStage(value) ? STAGE_LABELS[value] : value;
}
