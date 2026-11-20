import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { CORE_URL, NORTHWIND_ADMIN, ACME_ADMIN, login, authHeader } from "./helpers.js";

describe("notes", () => {
  let northwindToken: string;
  let acmeToken: string;
  let northwindApplicationId: string;
  let acmeApplicationId: string;

  beforeAll(async () => {
    northwindToken = await login(NORTHWIND_ADMIN);
    acmeToken = await login(ACME_ADMIN);

    const northwindApps = await request(CORE_URL)
      .get("/api/applications?limit=1")
      .set(authHeader(northwindToken));
    expect(northwindApps.status).toBe(200);
    expect(northwindApps.body.length).toBeGreaterThan(0);
    northwindApplicationId = northwindApps.body[0].id as string;

    const acmeApps = await request(CORE_URL)
      .get("/api/applications?limit=1")
      .set(authHeader(acmeToken));
    expect(acmeApps.status).toBe(200);
    expect(acmeApps.body.length).toBeGreaterThan(0);
    acmeApplicationId = acmeApps.body[0].id as string;
  });

  // Original three tests preserved at top level
  it("creates a note on an application", async () => {
    const response = await request(CORE_URL)
      .post(`/api/applications/${northwindApplicationId}/notes`)
      .set(authHeader(northwindToken))
      .send({ body: "Strong candidate, move to next round." });
    expect(response.status).toBe(201);
    expect(response.body.application_id).toBe(northwindApplicationId);
    expect(response.body.body).toBe("Strong candidate, move to next round.");
  });

  it("rejects a note without a body", async () => {
    const response = await request(CORE_URL)
      .post(`/api/applications/${northwindApplicationId}/notes`)
      .set(authHeader(northwindToken))
      .send({});
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("allows creating more than one note on the same application", async () => {
    const first = await request(CORE_URL)
      .post(`/api/applications/${northwindApplicationId}/notes`)
      .set(authHeader(northwindToken))
      .send({ body: "First note." });
    const second = await request(CORE_URL)
      .post(`/api/applications/${northwindApplicationId}/notes`)
      .set(authHeader(northwindToken))
      .send({ body: "Second note." });
    expect(first.body.id).not.toBe(second.body.id);
  });

  // New tests organized in nested describe blocks
  describe("POST /api/applications/:id/notes", () => {
    it("trims whitespace from note body", async () => {
      const response = await request(CORE_URL)
        .post(`/api/applications/${northwindApplicationId}/notes`)
        .set(authHeader(northwindToken))
        .send({ body: "   Test note with spaces   " });
      expect(response.status).toBe(201);
      expect(response.body.body).toBe("Test note with spaces");
    });

    it("rejects an empty string note", async () => {
      const response = await request(CORE_URL)
        .post(`/api/applications/${northwindApplicationId}/notes`)
        .set(authHeader(northwindToken))
        .send({ body: "" });
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION");
    });

    it("rejects a whitespace-only note", async () => {
      const response = await request(CORE_URL)
        .post(`/api/applications/${northwindApplicationId}/notes`)
        .set(authHeader(northwindToken))
        .send({ body: "   \n  \t  " });
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION");
    });

    it("rejects creating a note on another company's application", async () => {
      const response = await request(CORE_URL)
        .post(`/api/applications/${acmeApplicationId}/notes`)
        .set(authHeader(northwindToken))
        .send({ body: "This should fail." });
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("NOT_FOUND");
    });

    it("rejects creating a note on a non-existent application", async () => {
      const response = await request(CORE_URL)
        .post(`/api/applications/${randomUUID()}/notes`)
        .set(authHeader(northwindToken))
        .send({ body: "This should fail." });
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("NOT_FOUND");
    });

    it("rejects creating a note without authentication", async () => {
      const response = await request(CORE_URL)
        .post(`/api/applications/${northwindApplicationId}/notes`)
        .send({ body: "This should fail." });
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe("UNAUTHENTICATED");
    });

    it("rejects creating a note with a malformed application ID", async () => {
      const response = await request(CORE_URL)
        .post("/api/applications/not-a-uuid/notes")
        .set(authHeader(northwindToken))
        .send({ body: "This should fail." });
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("NOT_FOUND");
    });
  });

  describe("GET /api/applications/:id/notes", () => {
    beforeAll(async () => {
      // Create some test notes
      await request(CORE_URL)
        .post(`/api/applications/${northwindApplicationId}/notes`)
        .set(authHeader(northwindToken))
        .send({ body: "Test note 1" });
      await request(CORE_URL)
        .post(`/api/applications/${northwindApplicationId}/notes`)
        .set(authHeader(northwindToken))
        .send({ body: "Test note 2" });
    });

    it("fetches notes for an authorized application", async () => {
      const response = await request(CORE_URL)
        .get(`/api/applications/${northwindApplicationId}/notes`)
        .set(authHeader(northwindToken));
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);

      const note = response.body[0];
      expect(note.id).toBeDefined();
      expect(note.application_id).toBe(northwindApplicationId);
      expect(note.body).toBeDefined();
      expect(note.created_at).toBeDefined();
      expect(note.author_email).toBeDefined();
    });

    it("returns notes in reverse chronological order", async () => {
      const response = await request(CORE_URL)
        .get(`/api/applications/${northwindApplicationId}/notes`)
        .set(authHeader(northwindToken));
      expect(response.status).toBe(200);

      if (response.body.length > 1) {
        const first = new Date(response.body[0].created_at).getTime();
        const second = new Date(response.body[1].created_at).getTime();
        expect(first).toBeGreaterThanOrEqual(second);
      }
    });

    it("rejects fetching notes for another company's application", async () => {
      const response = await request(CORE_URL)
        .get(`/api/applications/${acmeApplicationId}/notes`)
        .set(authHeader(northwindToken));
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("NOT_FOUND");
    });

    it("rejects fetching notes for a non-existent application", async () => {
      const response = await request(CORE_URL)
        .get(`/api/applications/${randomUUID()}/notes`)
        .set(authHeader(northwindToken));
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("NOT_FOUND");
    });

    it("rejects fetching notes without authentication", async () => {
      const response = await request(CORE_URL)
        .get(`/api/applications/${northwindApplicationId}/notes`);
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe("UNAUTHENTICATED");
    });

    it("rejects fetching notes with a malformed application ID", async () => {
      const response = await request(CORE_URL)
        .get("/api/applications/not-a-uuid/notes")
        .set(authHeader(northwindToken));
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("NOT_FOUND");
    });

    it("returns empty array for application with no notes", async () => {
      // Step 1: Get a job to apply to
      const jobs = await request(CORE_URL)
        .get("/api/jobs?limit=1")
        .set(authHeader(northwindToken));
      expect(jobs.status).toBe(200);
      expect(jobs.body.length).toBeGreaterThan(0);
      const jobId = jobs.body[0].id;

      // Step 2: Create an application using the public apply endpoint
      // This creates both candidate and application in one call
      const application = await request(CORE_URL)
        .post("/public/apply")
        .send({
          job_id: jobId,
          name: "Test Candidate No Notes",
          email: `no-notes-${Date.now()}@test.com`,
          resume_text: "Test resume"
        });
      expect(application.status).toBe(201);
      expect(application.body.id).toBeDefined();

      // Step 3: Fetch notes for this fresh application (should be empty)
      const response = await request(CORE_URL)
        .get(`/api/applications/${application.body.id}/notes`)
        .set(authHeader(northwindToken));

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(0);
    });
  });

  describe("GET /api/applications/:id", () => {
    it("fetches application details with candidate and job info", async () => {
      const response = await request(CORE_URL)
        .get(`/api/applications/${northwindApplicationId}`)
        .set(authHeader(northwindToken));
      expect(response.status).toBe(200);
      expect(response.body.id).toBe(northwindApplicationId);
      expect(response.body.candidate).toBeDefined();
      expect(response.body.job).toBeDefined();
      expect(response.body.stage).toBeDefined();
    });

    it("rejects fetching another company's application", async () => {
      const response = await request(CORE_URL)
        .get(`/api/applications/${acmeApplicationId}`)
        .set(authHeader(northwindToken));
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("NOT_FOUND");
    });

    it("rejects fetching without authentication", async () => {
      const response = await request(CORE_URL)
        .get(`/api/applications/${northwindApplicationId}`);
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe("UNAUTHENTICATED");
    });

    it("rejects fetching with a malformed application ID", async () => {
      const response = await request(CORE_URL)
        .get("/api/applications/not-a-uuid")
        .set(authHeader(northwindToken));
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("NOT_FOUND");
    });
  });
});
