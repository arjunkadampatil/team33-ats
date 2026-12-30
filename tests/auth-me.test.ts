import { describe, it, expect } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { CORE_URL, NORTHWIND_ADMIN, authHeader, login } from "./helpers.js";

describe("GET /auth/me (signed-in user and company)", () => {
  it("returns a recruiter's profile with their company name", async () => {
    const token = await login(NORTHWIND_ADMIN);
    const res = await request(CORE_URL).get("/auth/me").set(authHeader(token));

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ email: NORTHWIND_ADMIN.email, role: "admin" });
    expect(typeof res.body.name).toBe("string");
    expect(res.body.company.name).toMatch(/northwind/i);
    expect(res.body).not.toHaveProperty("password_hash");
  });

  it("returns a candidate with no company", async () => {
    const email = `me-${randomUUID().slice(0, 8)}@example.test`;
    const signup = await request(CORE_URL)
      .post("/auth/signup")
      .send({ name: "Me Candidate", email, password: "password123" });

    const res = await request(CORE_URL).get("/auth/me").set(authHeader(signup.body.token as string));

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: "Me Candidate", email, role: "candidate", company: null });
  });

  it("answers 401 without a valid token", async () => {
    const anonymous = await request(CORE_URL).get("/auth/me");
    expect(anonymous.status).toBe(401);
    expect(anonymous.body.error.code).toBe("UNAUTHENTICATED");

    const bad = await request(CORE_URL).get("/auth/me").set(authHeader("not-a-token"));
    expect(bad.status).toBe(401);
  });
});
