import { describe, it, expect } from "vitest";
import request from "supertest";
import { ACME_ADMIN, CORE_URL, NORTHWIND_ADMIN, authHeader, login, queryDb } from "./helpers.js";

interface ApplicationRow {
  id: string;
  candidate_id: string;
}

// A Northwind candidate with more than one application, read straight from the seed.
function northwindCandidateWithApplications(): { id: string; count: number } {
  const row = queryDb(
    `SELECT a.candidate_id || '|' || count(*) FROM applications a
     JOIN companies c ON c.id = a.company_id AND c.name = 'Northwind Talent'
     GROUP BY a.candidate_id HAVING count(*) > 1 ORDER BY a.candidate_id LIMIT 1`,
  );
  const [id, count] = row.split("|");
  return { id, count: Number(count) };
}

describe("GET /api/applications?candidate_id= (candidate drawer)", () => {
  it("returns only that candidate's applications", async () => {
    const token = await login(NORTHWIND_ADMIN);
    const candidate = northwindCandidateWithApplications();

    const res = await request(CORE_URL)
      .get(`/api/applications?candidate_id=${candidate.id}&limit=200`)
      .set(authHeader(token));

    expect(res.status).toBe(200);
    const rows = res.body as ApplicationRow[];
    expect(rows).toHaveLength(candidate.count);
    expect(rows.every((r) => r.candidate_id === candidate.id)).toBe(true);
  });

  it("rejects a malformed candidate_id with 400 VALIDATION", async () => {
    const token = await login(NORTHWIND_ADMIN);
    const res = await request(CORE_URL)
      .get("/api/applications?candidate_id=not-a-uuid")
      .set(authHeader(token));

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION");
  });

  it("returns nothing for another company's candidate", async () => {
    const token = await login(ACME_ADMIN);
    const candidate = northwindCandidateWithApplications();

    const res = await request(CORE_URL)
      .get(`/api/applications?candidate_id=${candidate.id}`)
      .set(authHeader(token));

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});
