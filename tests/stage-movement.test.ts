import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import {
  CORE_URL,
  NORTHWIND_RECRUITER,
  ACME_ADMIN,
  login,
  authHeader,
} from "./helpers.js";

describe("Flow 5: Move applications between stages", () => {
  let northwindToken: string;
  let acmeToken: string;
  let applicationId: string;
  let initialStage: string;

  beforeAll(async () => {
    northwindToken = await login(NORTHWIND_RECRUITER);
    acmeToken = await login(ACME_ADMIN);

    const res = await request(CORE_URL)
      .get("/api/applications?limit=1")
      .set(authHeader(northwindToken));
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    applicationId = res.body[0].id as string;
    initialStage = res.body[0].stage as string;
  });

  it("updates an application's stage successfully", async () => {
    const targetStage = initialStage === "interview" ? "screening" : "interview";

    const patchRes = await request(CORE_URL)
      .patch(`/api/applications/${applicationId}`)
      .set(authHeader(northwindToken))
      .send({ stage: targetStage });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.id).toBe(applicationId);
    expect(patchRes.body.stage).toBe(targetStage);
    expect(patchRes.body).toHaveProperty("candidate_id");
    expect(patchRes.body).toHaveProperty("job_id");

    // Verify detail endpoint reflects updated stage
    const detailRes = await request(CORE_URL)
      .get(`/api/applications/${applicationId}`)
      .set(authHeader(northwindToken));

    expect(detailRes.status).toBe(200);
    expect(detailRes.body.stage).toBe(targetStage);
    expect(detailRes.body.candidate).not.toBeNull();
    expect(detailRes.body.job).not.toBeNull();
  });

  it("shows the application in the new stage group when queried by stage", async () => {
    const newStage = "offer";

    await request(CORE_URL)
      .patch(`/api/applications/${applicationId}`)
      .set(authHeader(northwindToken))
      .send({ stage: newStage });

    const groupRes = await request(CORE_URL)
      .get(`/api/applications?stage=${newStage}&limit=200`)
      .set(authHeader(northwindToken));

    expect(groupRes.status).toBe(200);
    const found = (groupRes.body as { id: string; stage: string }[]).find(
      (a) => a.id === applicationId,
    );
    expect(found).toBeDefined();
    expect(found?.stage).toBe(newStage);
  });

  it("prevents updating to an invalid stage", async () => {
    const patchRes = await request(CORE_URL)
      .patch(`/api/applications/${applicationId}`)
      .set(authHeader(northwindToken))
      .send({ stage: "nonexistent_stage_xyz" });

    // DB check constraint or validation catches invalid stages
    expect(patchRes.status).toBeGreaterThanOrEqual(400);
  });

  it("rejects request missing stage field", async () => {
    const patchRes = await request(CORE_URL)
      .patch(`/api/applications/${applicationId}`)
      .set(authHeader(northwindToken))
      .send({});

    expect(patchRes.status).toBe(400);
    expect(patchRes.body.error.code).toBe("VALIDATION");
  });

  it("returns 404 for unknown application id", async () => {
    const patchRes = await request(CORE_URL)
      .patch(`/api/applications/${randomUUID()}`)
      .set(authHeader(northwindToken))
      .send({ stage: "screening" });

    expect(patchRes.status).toBe(404);
    expect(patchRes.body.error.code).toBe("NOT_FOUND");
  });

  it("prevents another company from updating the application", async () => {
    const patchRes = await request(CORE_URL)
      .patch(`/api/applications/${applicationId}`)
      .set(authHeader(acmeToken))
      .send({ stage: "hired" });

    expect(patchRes.status).toBe(404);
  });
});
