// One-command demo setup for a fresh database (for example a free Neon
// project). Run through `pnpm demo:setup`, which compiles packages/shared and
// applies the migrations first. This script then:
//   1. creates the demo company and the two published demo logins,
//   2. loads the demo jobs, candidates and applications (db/seed-production-demo.ts),
//   3. gives the demo candidate a few applications for the "My applications" page.
// Every step checks before it inserts, so running it again changes nothing.

import { spawnSync } from "node:child_process";
import { Client } from "pg";
import { hashPassword, loadConfig } from "@cps-template/shared";

const COMPANY_NAME = "Rankloop Demo Co.";
const PASSWORD = "password123";
const RECRUITER = { email: "recruiter@cpsproject.test", name: "Riya Recruiter" };
const CANDIDATE = { email: "candidate@cpsproject.test", name: "Demo Candidate" };

const CANDIDATE_RESUME = `Demo Candidate
Full-stack developer. Built React and TypeScript front ends backed by Node.js and PostgreSQL REST APIs.
Wrote integration tests with Vitest and shipped through GitHub Actions to Vercel.`;

// The demo candidate's applications: job title (from the demo jobs) and stage.
const CANDIDATE_APPLICATIONS: { title: string; stage: string }[] = [
  { title: "Junior Full Stack Developer", stage: "interview" },
  { title: "Machine Learning Engineer", stage: "screening" },
];

async function ensureCompany(client: Client): Promise<string> {
  const found = await client.query<{ id: string }>("SELECT id FROM companies WHERE name = $1", [COMPANY_NAME]);
  if (found.rows[0]) return found.rows[0].id;
  const created = await client.query<{ id: string }>(
    "INSERT INTO companies (name) VALUES ($1) RETURNING id",
    [COMPANY_NAME],
  );
  console.log(`Created company ${COMPANY_NAME}`);
  return created.rows[0].id;
}

async function ensureUser(
  client: Client,
  user: { email: string; name: string },
  role: "recruiter" | "candidate",
  companyId: string | null,
): Promise<void> {
  const found = await client.query("SELECT id FROM users WHERE LOWER(email) = $1", [user.email]);
  if (found.rows[0]) {
    console.log(`Login exists: ${user.email}`);
    return;
  }
  await client.query(
    "INSERT INTO users (company_id, email, password_hash, role, name) VALUES ($1, $2, $3, $4, $5)",
    [companyId, user.email, hashPassword(PASSWORD), role, user.name],
  );
  console.log(`Created login: ${user.email} (${role})`);
}

async function ensureCandidateApplications(client: Client, companyId: string): Promise<void> {
  for (const { title, stage } of CANDIDATE_APPLICATIONS) {
    const job = await client.query<{ id: string }>(
      "SELECT id FROM jobs WHERE company_id = $1 AND title = $2 LIMIT 1",
      [companyId, title],
    );
    if (!job.rows[0]) {
      console.log(`Skipped "${title}": job not found`);
      continue;
    }
    const existing = await client.query(
      `SELECT a.id FROM applications a JOIN candidates c ON c.id = a.candidate_id
       WHERE a.job_id = $1 AND LOWER(c.email) = $2`,
      [job.rows[0].id, CANDIDATE.email],
    );
    if (existing.rows[0]) continue;
    const candidate = await client.query<{ id: string }>(
      "INSERT INTO candidates (company_id, name, email, resume_text) VALUES ($1, $2, $3, $4) RETURNING id",
      [companyId, CANDIDATE.name, CANDIDATE.email, CANDIDATE_RESUME],
    );
    await client.query(
      "INSERT INTO applications (company_id, candidate_id, job_id, stage) VALUES ($1, $2, $3, $4)",
      [companyId, candidate.rows[0].id, job.rows[0].id, stage],
    );
    console.log(`Demo candidate applied to "${title}" (${stage})`);
  }
}

async function main(): Promise<void> {
  const config = loadConfig();
  const client = new Client({ connectionString: config.migrationDatabaseUrl });
  await client.connect();
  try {
    const companyId = await ensureCompany(client);
    await ensureUser(client, RECRUITER, "recruiter", companyId);
    await ensureUser(client, CANDIDATE, "candidate", null);

    const seed = spawnSync(process.execPath, ["db/seed-production-demo.ts", "--confirm-production"], {
      stdio: "inherit",
      env: { ...process.env, DEMO_COMPANY_ID: companyId, DATABASE_URL: config.migrationDatabaseUrl },
    });
    if (seed.status !== 0) throw new Error("db/seed-production-demo.ts failed");

    await ensureCandidateApplications(client, companyId);
    console.log(`\nDone. Sign in as ${RECRUITER.email} or ${CANDIDATE.email}, password ${PASSWORD}.`);
  } finally {
    await client.end();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
