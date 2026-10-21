import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { CORE_URL, NORTHWIND_ADMIN, ACME_ADMIN, login, authHeader } from "./helpers.js";

describe("candidate tags", () => {
  let token: string;
  let acmeToken: string;
  let candidateId: string;

  beforeAll(async () => {
    token = await login(NORTHWIND_ADMIN);
    acmeToken = await login(ACME_ADMIN);
    const created = await request(CORE_URL)
      .post("/api/candidates")
      .set(authHeader(token))
      .send({ name: "Tag Target", email: "tag.target@example.test" });
    candidateId = created.body.id;
  });

  it("requires authentication", async () => {
    const response = await request(CORE_URL).get(`/api/candidates/${candidateId}/tags`);
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("adds a tag and returns it", async () => {
    const response = await request(CORE_URL)
      .post(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(token))
      .send({ tag: "python" });
    expect(response.status).toBe(201);
    expect(response.body).toEqual({ tag: "python" });
  });

  it("lists the candidate's tags", async () => {
    await request(CORE_URL)
      .post(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(token))
      .send({ tag: "referral" });
    const response = await request(CORE_URL).get(`/api/candidates/${candidateId}/tags`).set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.tags).toEqual(expect.arrayContaining(["python", "referral"]));
  });

  it("accepts a repeated tag without creating a duplicate", async () => {
    const first = await request(CORE_URL)
      .post(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(token))
      .send({ tag: "repeat" });
    const second = await request(CORE_URL)
      .post(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(token))
      .send({ tag: "repeat" });
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    const listed = await request(CORE_URL).get(`/api/candidates/${candidateId}/tags`).set(authHeader(token));
    expect(listed.body.tags.filter((tag: string) => tag === "repeat")).toHaveLength(1);
  });

  it("keeps one row when the same tag is added concurrently", async () => {
    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(CORE_URL).post(`/api/candidates/${candidateId}/tags`).set(authHeader(token)).send({ tag: "race" }),
      ),
    );
    expect(responses.every((response) => response.status === 201)).toBe(true);
    const listed = await request(CORE_URL).get(`/api/candidates/${candidateId}/tags`).set(authHeader(token));
    expect(listed.body.tags.filter((tag: string) => tag === "race")).toHaveLength(1);
  });

  it("accepts a tag of exactly 30 characters", async () => {
    const response = await request(CORE_URL)
      .post(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(token))
      .send({ tag: "a".repeat(30) });
    expect(response.status).toBe(201);
  });

  it("rejects a tag longer than 30 characters", async () => {
    const response = await request(CORE_URL)
      .post(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(token))
      .send({ tag: "a".repeat(31) });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("rejects a missing, empty or non-string tag", async () => {
    for (const body of [{}, { tag: "" }, { tag: "   " }, { tag: 42 }]) {
      const response = await request(CORE_URL)
        .post(`/api/candidates/${candidateId}/tags`)
        .set(authHeader(token))
        .send(body);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION");
    }
  });

  it("removes a tag", async () => {
    await request(CORE_URL)
      .post(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(token))
      .send({ tag: "to-remove" });
    const removed = await request(CORE_URL)
      .delete(`/api/candidates/${candidateId}/tags/to-remove`)
      .set(authHeader(token));
    expect(removed.status).toBe(204);
    const listed = await request(CORE_URL).get(`/api/candidates/${candidateId}/tags`).set(authHeader(token));
    expect(listed.body.tags).not.toContain("to-remove");
  });

  it("answers 204 when removing a tag the candidate does not have", async () => {
    const response = await request(CORE_URL)
      .delete(`/api/candidates/${candidateId}/tags/never-added`)
      .set(authHeader(token));
    expect(response.status).toBe(204);
  });

  it("returns 404 for another company's candidate on every method", async () => {
    const post = await request(CORE_URL)
      .post(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(acmeToken))
      .send({ tag: "intruder" });
    const get = await request(CORE_URL).get(`/api/candidates/${candidateId}/tags`).set(authHeader(acmeToken));
    const del = await request(CORE_URL)
      .delete(`/api/candidates/${candidateId}/tags/python`)
      .set(authHeader(acmeToken));
    for (const response of [post, get, del]) {
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("NOT_FOUND");
    }
    const owner = await request(CORE_URL).get(`/api/candidates/${candidateId}/tags`).set(authHeader(token));
    expect(owner.body.tags).toContain("python");
    expect(owner.body.tags).not.toContain("intruder");
  });

  it("returns 404 for an unknown candidate id", async () => {
    const response = await request(CORE_URL)
      .get("/api/candidates/00000000-0000-0000-0000-000000000000/tags")
      .set(authHeader(token));
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("returns a 4xx for a malformed candidate id", async () => {
    const response = await request(CORE_URL).get("/api/candidates/not-a-uuid/tags").set(authHeader(token));
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });
});
