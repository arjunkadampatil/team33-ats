import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { CORE_URL, NORTHWIND_ADMIN, ACME_ADMIN, login, authHeader } from "./helpers.js";

function search(token: string, text: string) {
  return request(CORE_URL)
    .get(`/api/candidates/search?q=${encodeURIComponent(text)}`)
    .set(authHeader(token));
}

describe("candidate search (M3-R3)", () => {
  let northwindToken: string;
  let acmeToken: string;

  beforeAll(async () => {
    northwindToken = await login(NORTHWIND_ADMIN);
    acmeToken = await login(ACME_ADMIN);
  });

  it("still finds a seeded candidate by name", async () => {
    const response = await search(northwindToken, "Priya Raman");
    expect(response.status).toBe(200);
    const names = (response.body as { name: string }[]).map((c) => c.name);
    expect(names).toContain("Priya Raman");
  });

  it("returns 200 for a name with an apostrophe", async () => {
    const response = await search(northwindToken, "O'Brien");
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
  });

  it("searches text that looks like SQL as plain text", async () => {
    const response = await search(northwindToken, "' OR '1'='1");
    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("treats % as a plain character, not a wildcard", async () => {
    const response = await search(northwindToken, "Priya%Raman");
    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("only returns the signed-in company's candidates", async () => {
    const response = await search(acmeToken, "Priya Raman");
    expect(response.status).toBe(200);
    const names = (response.body as { name: string }[]).map((c) => c.name);
    expect(names).not.toContain("Priya Raman");
  });
});
