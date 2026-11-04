import { sendNotification } from "../notifications/index.js";

export interface Interview {
  id: string;
  company_id: string;
  application_id: string;
  slot_id: string;
  created_at: string;
}

export interface InterviewSlot {
  id: string;
  company_id: string;
  job_id: string;
  interviewer_id: string;
  starts_at: string;
  ends_at: string;
  capacity: number;
  created_at: string;
}

// Scheduling module exposes only this public interface.
export async function notifyInterviewScheduled(to: string, slotId: string): Promise<void> {
  await sendNotification({
    to,
    template: "interview_scheduled",
    data: { slot_id: slotId },
  });
}
