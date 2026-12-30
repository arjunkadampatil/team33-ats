import { describe, it, expect } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { CORE_URL, NORTHWIND_ADMIN, authHeader, login } from "./helpers.js";

async function signUpCandidate(): Promise<{ token: string; email: string }> {
  const email = `my-apps-${randomUUID().slice(0, 8)}@example.test`;
  const res = await request(CORE_URL)
    .post("/auth/signup")
    .send({ name: "Timeline Candidate", email, password: "password123" });
  return { token: res.body.token as string, email };
}

describe("GET /candidate/applications (candidate's own applications)", () => {
  it("lists the signed-in candidate's applications with job and company", async () => {
    const { token, email } = await signUpCandidate();
    const jobs = await request(CORE_URL).get("/public/jobs?limit=1");
    const job = jobs.body[0] as { id: string; title: string; company_name: string };

    const applied = await request(CORE_URL)
      .post("/public/apply")
      .send({ job_id: job.id, name: "Timeline Candidate", email, resume_text: "TypeScript and React" });
    expect(applied.status).toBe(201);

    const res = await request(CORE_URL).get("/candidate/applications").set(authHeader(token));

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({
      id: applied.body.id,
      stage: "applied",
      job: { id: job.id, title: job.title },
      company_name: job.company_name,
    });
  });

  it("shows a candidate nothing from other people's applications", async () => {
    const { token } = await signUpCandidate();
    const res = await request(CORE_URL).get("/candidate/applications").set(authHeader(token));

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("answers 401 without a token and 403 for a recruiter", async () => {
    const anonymous = await request(CORE_URL).get("/candidate/applications");
    expect(anonymous.status).toBe(401);
    expect(anonymous.body.error.code).toBe("UNAUTHENTICATED");

    const recruiter = await login(NORTHWIND_ADMIN);
    const forbidden = await request(CORE_URL).get("/candidate/applications").set(authHeader(recruiter));
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe("FORBIDDEN");
  });
});
