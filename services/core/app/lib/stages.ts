// The order a recruiter moves an application through, used by the job board
// and the stage control. Matches the stage CHECK in the applications table.
export const STAGES = ["applied", "screening", "interview", "offer", "hired", "rejected"] as const;

export type Stage = (typeof STAGES)[number];
