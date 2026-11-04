import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import {
  CORE_URL,
  NORTHWIND_ADMIN,
  NORTHWIND_RECRUITER,
  NORTHWIND_INTERVIEWER,
  ACME_RECRUITER,
  login,
  authHeader,
} from "./helpers.js";

describe("jobs", () => {
  let adminToken: string;
  let recruiterToken: string;
  let interviewerToken: string;
  let acmeRecruiterToken: string;

  beforeAll(async () => {
    adminToken = await login(NORTHWIND_ADMIN);
    recruiterToken = await login(NORTHWIND_RECRUITER);
    interviewerToken = await login(NORTHWIND_INTERVIEWER);
    acmeRecruiterToken = await login(ACME_RECRUITER);
  });

  it("lists jobs for the authenticated company", async () => {
    const response = await request(CORE_URL).get("/api/jobs").set(authHeader(adminToken));
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
  });

  it("respects the limit parameter", async () => {
    const response = await request(CORE_URL).get("/api/jobs?limit=3").set(authHeader(adminToken));
    expect(response.status).toBe(200);
    expect(response.body.length).toBeLessThanOrEqual(3);
  });

  it("creates a job with default status and headcount", async () => {
    const response = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(adminToken))
      .send({ title: "Platform Engineer" });
    expect(response.status).toBe(201);
    expect(response.body.title).toBe("Platform Engineer");
    expect(response.body.status).toBe("open");
    expect(response.body.headcount).toBe(1);
  });

  it("creates a job with explicit status and headcount", async () => {
    const response = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(adminToken))
      .send({ title: "Staff Engineer", status: "closed", headcount: 3 });
    expect(response.status).toBe(201);
    expect(response.body.status).toBe("closed");
    expect(response.body.headcount).toBe(3);
  });

  it("rejects a job without a title", async () => {
    const response = await request(CORE_URL).post("/api/jobs").set(authHeader(adminToken)).send({});
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("shows a created job in a subsequent list", async () => {
    const created = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(adminToken))
      .send({ title: "Site Reliability Engineer" });
    const list = await request(CORE_URL).get("/api/jobs?limit=200").set(authHeader(adminToken));
    const ids = (list.body as { id: string }[]).map((job) => job.id);
    expect(ids).toContain(created.body.id);
  });

  // T7-A: Job Status Management tests

  it("existing seeded jobs default to open", async () => {
    const response = await request(CORE_URL).get("/api/jobs?limit=200").set(authHeader(adminToken));
    expect(response.status).toBe(200);
    expect(response.body.length).toBeGreaterThan(0);
    for (const job of response.body as { status: string }[]) {
      expect(job.status).toBeDefined();
      expect(typeof job.status).toBe("string");
    }
    const openJobs = (response.body as { status: string }[]).filter((j) => j.status === "open");
    expect(openJobs.length).toBeGreaterThan(0);
  });

  it("newly created jobs default to open", async () => {
    const response = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(adminToken))
      .send({ title: "DevOps Engineer", description: "Infra and CI/CD" });
    expect(response.status).toBe(201);
    expect(response.body.status).toBe("open");
  });

  it("a recruiter can close their own job and receive the updated job with status", async () => {
    const createRes = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(adminToken))
      .send({ title: "Backend Engineer to Close" });
    expect(createRes.status).toBe(201);
    const jobId = createRes.body.id as string;

    const patchRes = await request(CORE_URL)
      .patch(`/api/jobs/${jobId}`)
      .set(authHeader(recruiterToken))
      .send({ status: "closed" });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.id).toBe(jobId);
    expect(patchRes.body.title).toBe("Backend Engineer to Close");
    expect(patchRes.body.status).toBe("closed");
    expect(patchRes.body.headcount).toBeDefined();
    expect(patchRes.body.created_at).toBeDefined();

    // Verify change persists in GET
    const listRes = await request(CORE_URL).get("/api/jobs?limit=200").set(authHeader(adminToken));
    const updated = (listRes.body as { id: string; status: string }[]).find((j) => j.id === jobId);
    expect(updated).toBeDefined();
    expect(updated!.status).toBe("closed");
  });

  it("a recruiter can reopen their own closed job", async () => {
    const createRes = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(adminToken))
      .send({ title: "Frontend Engineer to Reopen", status: "closed" });
    expect(createRes.status).toBe(201);
    const jobId = createRes.body.id as string;
    expect(createRes.body.status).toBe("closed");

    const patchRes = await request(CORE_URL)
      .patch(`/api/jobs/${jobId}`)
      .set(authHeader(recruiterToken))
      .send({ status: "open" });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.id).toBe(jobId);
    expect(patchRes.body.status).toBe("open");

    // Verify change persists
    const listRes = await request(CORE_URL).get("/api/jobs?limit=200").set(authHeader(adminToken));
    const updated = (listRes.body as { id: string; status: string }[]).find((j) => j.id === jobId);
    expect(updated).toBeDefined();
    expect(updated!.status).toBe("open");
  });

  it("filters open jobs with ?status=open", async () => {
    // Ensure we have at least one open and one closed job
    await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(adminToken))
      .send({ title: "Open Job Filter Test", status: "open" });
    const closedRes = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(adminToken))
      .send({ title: "Closed Job Filter Test", status: "closed" });
    const closedJobId = closedRes.body.id as string;

    const response = await request(CORE_URL)
      .get("/api/jobs?status=open&limit=200")
      .set(authHeader(adminToken));
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBeGreaterThan(0);

    for (const job of response.body as { id: string; status: string }[]) {
      expect(job.status).toBe("open");
      expect(job.id).not.toBe(closedJobId);
    }
  });

  it("filters closed jobs with ?status=closed", async () => {
    const closedRes = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(adminToken))
      .send({ title: "Closed Filter Verification", status: "closed" });
    const closedJobId = closedRes.body.id as string;

    const response = await request(CORE_URL)
      .get("/api/jobs?status=closed&limit=200")
      .set(authHeader(adminToken));
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBeGreaterThan(0);

    const ids = (response.body as { id: string; status: string }[]).map((j) => {
      expect(j.status).toBe("closed");
      return j.id;
    });
    expect(ids).toContain(closedJobId);
  });

  it("preserves pagination when status filtering is applied", async () => {
    const allOpenRes = await request(CORE_URL)
      .get("/api/jobs?status=open&limit=200")
      .set(authHeader(adminToken));
    expect(allOpenRes.status).toBe(200);
    const allOpen = allOpenRes.body as { id: string; status: string }[];
    expect(allOpen.length).toBeGreaterThanOrEqual(3);

    const page1Res = await request(CORE_URL)
      .get("/api/jobs?status=open&limit=2&offset=0")
      .set(authHeader(adminToken));
    expect(page1Res.status).toBe(200);
    expect(page1Res.body).toHaveLength(2);
    expect(page1Res.body[0].id).toBe(allOpen[0].id);
    expect(page1Res.body[1].id).toBe(allOpen[1].id);

    const page2Res = await request(CORE_URL)
      .get("/api/jobs?status=open&limit=2&offset=2")
      .set(authHeader(adminToken));
    expect(page2Res.status).toBe(200);
    expect(page2Res.body).toHaveLength(Math.min(2, allOpen.length - 2));
    expect(page2Res.body[0].id).toBe(allOpen[2].id);
  });

  it("rejects unauthenticated requests to PATCH /api/jobs/{id}", async () => {
    const createRes = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(adminToken))
      .send({ title: "Auth Check Job" });
    const jobId = createRes.body.id as string;

    const response = await request(CORE_URL)
      .patch(`/api/jobs/${jobId}`)
      .send({ status: "closed" });
    expect(response.status).toBe(401);
    expect(response.body.error).toBeDefined();
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("rejects unauthenticated requests to GET /api/jobs", async () => {
    const response = await request(CORE_URL).get("/api/jobs");
    expect(response.status).toBe(401);
    expect(response.body.error).toBeDefined();
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("prevents an admin from updating job status", async () => {
    const createRes = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(adminToken))
      .send({ title: "Admin Role Check Job" });
    expect(createRes.status).toBe(201);
    const jobId = createRes.body.id as string;

    const patchRes = await request(CORE_URL)
      .patch(`/api/jobs/${jobId}`)
      .set(authHeader(adminToken))
      .send({ status: "closed" });
    expect(patchRes.status).toBe(403);
    expect(patchRes.body.error.code).toBe("FORBIDDEN");
    expect(patchRes.body.error.message).toBe("only recruiters can update job status");

    // Verify job status unchanged
    const listRes = await request(CORE_URL).get("/api/jobs?limit=200").set(authHeader(adminToken));
    const job = (listRes.body as { id: string; status: string }[]).find((j) => j.id === jobId);
    expect(job).toBeDefined();
    expect(job!.status).toBe("open");
  });

  it("prevents an interviewer from updating job status", async () => {
    const createRes = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(adminToken))
      .send({ title: "Interviewer Role Check Job" });
    expect(createRes.status).toBe(201);
    const jobId = createRes.body.id as string;

    const patchRes = await request(CORE_URL)
      .patch(`/api/jobs/${jobId}`)
      .set(authHeader(interviewerToken))
      .send({ status: "closed" });
    expect(patchRes.status).toBe(403);
    expect(patchRes.body.error.code).toBe("FORBIDDEN");
    expect(patchRes.body.error.message).toBe("only recruiters can update job status");

    // Verify job status unchanged
    const listRes = await request(CORE_URL).get("/api/jobs?limit=200").set(authHeader(adminToken));
    const job = (listRes.body as { id: string; status: string }[]).find((j) => j.id === jobId);
    expect(job).toBeDefined();
    expect(job!.status).toBe("open");
  });

  it("prevents a recruiter from modifying another company's job", async () => {
    // Create job as Northwind
    const createRes = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(adminToken))
      .send({ title: "Northwind Secret Job" });
    expect(createRes.status).toBe(201);
    const northwindJobId = createRes.body.id as string;

    // Acme recruiter tries to modify Northwind's job
    const intruderRes = await request(CORE_URL)
      .patch(`/api/jobs/${northwindJobId}`)
      .set(authHeader(acmeRecruiterToken))
      .send({ status: "closed" });
    expect(intruderRes.status).toBe(404);
    expect(intruderRes.body.error.code).toBe("NOT_FOUND");

    // Verify Northwind job remains unmodified
    const checkRes = await request(CORE_URL)
      .get("/api/jobs?limit=200")
      .set(authHeader(adminToken));
    const northwindJob = (checkRes.body as { id: string; status: string }[]).find(
      (j) => j.id === northwindJobId,
    );
    expect(northwindJob).toBeDefined();
    expect(northwindJob!.status).toBe("open");
  });

  it("rejects invalid status values on PATCH", async () => {
    const createRes = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(adminToken))
      .send({ title: "Validation Test Job" });
    const jobId = createRes.body.id as string;

    const invalidStatuses = ["pending", "archived", "OPEN", "CLOSED", "", 123, null, false];
    for (const invalidStatus of invalidStatuses) {
      const response = await request(CORE_URL)
        .patch(`/api/jobs/${jobId}`)
        .set(authHeader(recruiterToken))
        .send({ status: invalidStatus });
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION");
    }

    // Empty object
    const emptyRes = await request(CORE_URL)
      .patch(`/api/jobs/${jobId}`)
      .set(authHeader(recruiterToken))
      .send({});
    expect(emptyRes.status).toBe(400);
    expect(emptyRes.body.error.code).toBe("VALIDATION");
  });

  it("rejects invalid status values on POST", async () => {
    const response = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(adminToken))
      .send({ title: "Bad Status Job", status: "invalid_status" });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("handles non-existent job ID on PATCH with 404", async () => {
    const nonExistentId = randomUUID();
    const response = await request(CORE_URL)
      .patch(`/api/jobs/${nonExistentId}`)
      .set(authHeader(recruiterToken))
      .send({ status: "closed" });
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("handles malformed job ID on PATCH with 404", async () => {
    const response = await request(CORE_URL)
      .patch("/api/jobs/not-a-valid-uuid")
      .set(authHeader(recruiterToken))
      .send({ status: "closed" });
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  // Correction tests: input validation hardening

  it("rejects invalid ?status query parameter on GET /api/jobs", async () => {
    const invalidValues = ["invalid", "OPEN", "CLOSED", "pending", " open", ""];
    for (const val of invalidValues) {
      const response = await request(CORE_URL)
        .get(`/api/jobs?status=${encodeURIComponent(val)}`)
        .set(authHeader(adminToken));
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION");
    }
  });

  it("rejects PATCH with a null JSON body", async () => {
    const createRes = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(adminToken))
      .send({ title: "Null Body Test Job" });
    const jobId = createRes.body.id as string;

    const response = await request(CORE_URL)
      .patch(`/api/jobs/${jobId}`)
      .set(authHeader(recruiterToken))
      .set("Content-Type", "application/json")
      .send("null");
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("rejects PATCH with a malformed JSON body", async () => {
    const createRes = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(adminToken))
      .send({ title: "Malformed Body Test Job" });
    const jobId = createRes.body.id as string;

    const response = await request(CORE_URL)
      .patch(`/api/jobs/${jobId}`)
      .set(authHeader(recruiterToken))
      .set("Content-Type", "application/json")
      .send("not-valid-json{{{");
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });
});
