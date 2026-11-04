import { notifyInterviewScheduled } from "../scheduling/index.js";
import { sendNotification } from "../notifications/index.js";

export interface Candidate {
  id: string;
  company_id: string;
  name: string;
  email: string;
  resume_text: string;
  resume_uri: string | null;
  created_at: string;
}

export interface Application {
  id: string;
  company_id: string;
  candidate_id: string;
  job_id: string;
  stage: string;
  created_at: string;
  updated_at: string;
}

// Candidates module exposes only this public interface.
export async function notifyApplicationUpdate(to: string, stage: string): Promise<void> {
  await sendNotification({
    to,
    template: "application_stage_changed",
    data: { stage },
  });
}

export { notifyInterviewScheduled };
