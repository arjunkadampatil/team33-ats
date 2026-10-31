import { describe, it, expect } from "vitest";
import request from "supertest";
import { readFileSync } from "node:fs";
import { CORE_URL, queryDb } from "./helpers.js";

// M2-R5: flags must be readable with no token and changeable without a deploy.
// The flag value is changed with SQL, the way an operator would in production,
// and the endpoint must show the new value on the next request.
describe("feature flags (M2-R5)", () => {
  it("serves the flags at /flags without a token", async () => {
    const response = await request(CORE_URL).get("/flags");
    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toMatch(/application\/json/);
    expect(Array.isArray(response.body)).toBe(false);
    expect(typeof response.body).toBe("object");
    expect(Object.keys(response.body).length).toBeGreaterThanOrEqual(1);
  });

  it("shows a changed flag value on the next request, with no restart", async () => {
    const before = await request(CORE_URL).get("/flags");
    expect(before.status).toBe(200);
    const name = Object.keys(before.body)[0];
    expect(name).toMatch(/^[a-z0-9_]+$/);

    try {
      queryDb(`UPDATE feature_flags SET value = NOT value WHERE name = '${name}'`);
      const after = await request(CORE_URL).get("/flags");
      expect(after.status).toBe(200);
      expect(after.body[name]).toBe(!before.body[name]);
    } finally {
      queryDb(`UPDATE feature_flags SET value = ${before.body[name]} WHERE name = '${name}'`);
    }
  });

  it("lists the flags path in deployment.yml", () => {
    const content = readFileSync(new URL("../deployment.yml", import.meta.url), "utf8");
    const match = /^feature_flags:\s*\r?\n\s+endpoint:\s*(\S+)/m.exec(content);
    expect(match?.[1]).toBe("/flags");
  });
});
