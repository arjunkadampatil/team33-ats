import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { CORE_URL, NORTHWIND_ADMIN, ACME_ADMIN, login, authHeader } from "./helpers.js";

describe("applications", () => {
  let token: string;
  let sampleApplicationId: string;

  beforeAll(async () => {
    token = await login(NORTHWIND_ADMIN);
    const list = await request(CORE_URL).get("/api/applications?limit=1").set(authHeader(token));
    sampleApplicationId = list.body[0].id as string;
  });

  it("lists applications for the authenticated company", async () => {
    const response = await request(CORE_URL).get("/api/applications").set(authHeader(token));
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
  });

  it("respects the limit parameter", async () => {
    const response = await request(CORE_URL).get("/api/applications?limit=4").set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.length).toBeLessThanOrEqual(4);
  });

  it("filters by stage", async () => {
    const response = await request(CORE_URL)
      .get("/api/applications?stage=applied&limit=20")
      .set(authHeader(token));
    expect(response.status).toBe(200);
    for (const application of response.body as { stage: string }[]) {
      expect(application.stage).toBe("applied");
    }
  });

  it("filters by stage and limit together", async () => {
    const response = await request(CORE_URL)
      .get("/api/applications?stage=applied&limit=3")
      .set(authHeader(token));
    expect(response.body.length).toBeLessThanOrEqual(3);
    for (const application of response.body as { stage: string }[]) {
      expect(application.stage).toBe("applied");
    }
  });

  it("updates the stage of an application", async () => {
    const response = await request(CORE_URL)
      .patch(`/api/applications/${sampleApplicationId}`)
      .set(authHeader(token))
      .send({ stage: "screening" });
    expect(response.status).toBe(200);
    expect(response.body.stage).toBe("screening");
  });

  it("rejects a stage transition without a stage", async () => {
    const response = await request(CORE_URL)
      .patch(`/api/applications/${sampleApplicationId}`)
      .set(authHeader(token))
      .send({});
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("returns not found for an unknown application id", async () => {
    const response = await request(CORE_URL)
      .patch(`/api/applications/${randomUUID()}`)
      .set(authHeader(token))
      .send({ stage: "screening" });
    expect(response.status).toBe(404);
  });

  it("fetches interview details in about the same time as without them (M2-R4)", async () => {
    // Warm-up: one request of each to warm the cache and connection pool
    await request(CORE_URL).get("/api/applications?limit=200").set(authHeader(token));
    await request(CORE_URL).get("/api/applications?include=interviews&limit=200").set(authHeader(token));

    const plainTimes: number[] = [];
    for (let i = 0; i < 3; i += 1) {
      const start = performance.now();
      const res = await request(CORE_URL).get("/api/applications?limit=200").set(authHeader(token));
      plainTimes.push(performance.now() - start);
      expect(res.status).toBe(200);
    }

    const interviewTimes: number[] = [];
    let lastInterviewRes: request.Response | undefined;
    for (let i = 0; i < 3; i += 1) {
      const start = performance.now();
      const res = await request(CORE_URL).get("/api/applications?include=interviews&limit=200").set(authHeader(token));
      interviewTimes.push(performance.now() - start);
      expect(res.status).toBe(200);
      lastInterviewRes = res;
    }

    expect(lastInterviewRes).toBeDefined();
    expect(lastInterviewRes!.body.length).toBe(200);
    for (const app of lastInterviewRes!.body) {
      expect(Array.isArray(app.interviews)).toBe(true);
    }

    const appsWithInterviews = (
      lastInterviewRes!.body as {
        id: string;
        interviews: {
          id: string;
          company_id: string;
          application_id: string;
          slot_id: string;
          created_at: string;
        }[];
      }[]
    ).filter((app) => app.interviews.length > 0);
    expect(appsWithInterviews.length).toBeGreaterThan(0);
    const firstInterview = appsWithInterviews[0].interviews[0];
    expect(firstInterview).toHaveProperty("id");
    expect(firstInterview).toHaveProperty("company_id");
    expect(firstInterview).toHaveProperty("application_id", appsWithInterviews[0].id);
    expect(firstInterview).toHaveProperty("slot_id");
    expect(firstInterview).toHaveProperty("created_at");

    const medianPlain = [...plainTimes].sort((a, b) => a - b)[1];
    const medianInterviews = [...interviewTimes].sort((a, b) => a - b)[1];

    expect(medianInterviews).toBeLessThan(medianPlain * 5);
  }, 60_000);
});

describe("applications for one job, with candidates", () => {
  let token: string;
  let acmeToken: string;
  let jobId: string;

  beforeAll(async () => {
    token = await login(NORTHWIND_ADMIN);
    acmeToken = await login(ACME_ADMIN);
    const sample = await request(CORE_URL).get("/api/applications?limit=1").set(authHeader(token));
    jobId = sample.body[0].job_id as string;
  });

  it("filters by job_id", async () => {
    const response = await request(CORE_URL)
      .get(`/api/applications?job_id=${jobId}&limit=200`)
      .set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.length).toBeGreaterThan(0);
    for (const application of response.body as { job_id: string }[]) {
      expect(application.job_id).toBe(jobId);
    }
  });

  it("returns nothing for another company's job_id", async () => {
    const response = await request(CORE_URL)
      .get(`/api/applications?job_id=${jobId}`)
      .set(authHeader(acmeToken));
    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("rejects a malformed job_id with 400", async () => {
    const response = await request(CORE_URL)
      .get("/api/applications?job_id=not-a-uuid")
      .set(authHeader(token));
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("adds each application's candidate with include=candidate", async () => {
    const response = await request(CORE_URL)
      .get(`/api/applications?job_id=${jobId}&include=candidate&limit=5`)
      .set(authHeader(token));
    expect(response.status).toBe(200);
    const first = response.body[0] as { candidate_id: string; candidate: { id: string; name: string; email: string } };
    expect(first.candidate.id).toBe(first.candidate_id);

    const candidate = await request(CORE_URL).get(`/api/candidates/${first.candidate_id}`).set(authHeader(token));
    expect(first.candidate.name).toBe(candidate.body.name);
    expect(first.candidate.email).toBe(candidate.body.email);
  });

  it("combines include=interviews,candidate", async () => {
    const response = await request(CORE_URL)
      .get("/api/applications?include=interviews,candidate&limit=5")
      .set(authHeader(token));
    expect(response.status).toBe(200);
    for (const application of response.body as { interviews: unknown[]; candidate: unknown }[]) {
      expect(Array.isArray(application.interviews)).toBe(true);
      expect(application.candidate).toBeTruthy();
    }
  });
});
