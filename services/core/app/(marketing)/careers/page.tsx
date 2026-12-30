import type { Metadata } from "next";
import { pool } from "@cps-template/shared";
import { CareersView, type PublicJob } from "./CareersView";

export const metadata: Metadata = { title: "Careers" };
export const dynamic = "force-dynamic";

interface JobRow extends Omit<PublicJob, "created_at"> {
  created_at: Date;
}

// The same open jobs GET /public/jobs lists, read directly so the page arrives with its cards.
export default async function CareersPage() {
  try {
    const result = await pool.query<JobRow>(
      `SELECT j.id, j.title, j.description, j.headcount, j.created_at, c.name AS company_name
       FROM jobs j
       JOIN companies c ON c.id = j.company_id
       WHERE j.status = 'open'
       ORDER BY j.created_at DESC, j.id
       LIMIT 1000`,
    );
    const jobs = result.rows.map((row) => ({ ...row, created_at: row.created_at.toISOString() }));
    return <CareersView initialJobs={jobs} error={null} />;
  } catch {
    return <CareersView initialJobs={[]} error="Could not load open positions" />;
  }
}
