import { describe, it, expect } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { CORE_URL, NORTHWIND_ADMIN, authHeader, login } from "./helpers.js";

function buildMinimalPdf(text: string): Buffer {
  const escaped = text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const stream = `BT\n/F1 12 Tf\n72 720 Td\n(${escaped}) Tj\nET`;

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(stream, "ascii")} >>\nstream\n${stream}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(body, "ascii"));
    body += obj;
  }

  const xrefOffset = Buffer.byteLength(body, "ascii");
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    body += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(body, "ascii");
}

describe("candidate signup, public open jobs, and PDF resume apply (M3 Task 5)", () => {
  it("allows a candidate to sign up, browse open jobs, apply with a PDF, and appear in ranking", async () => {
    const unique = randomUUID().slice(0, 8);
    const email = `candidate-${unique}@example.test`;

    // 1. Candidate signs up
    const signupRes = await request(CORE_URL).post("/auth/signup").send({
      name: "Test Candidate",
      email,
      password: "password123",
    });
    expect(signupRes.status).toBe(201);
    expect(typeof signupRes.body.token).toBe("string");
    expect(signupRes.body.user.role).toBe("candidate");

    // Duplicate email returns 409
    const dupRes = await request(CORE_URL).post("/auth/signup").send({
      name: "Test Candidate",
      email,
      password: "password123",
    });
    expect(dupRes.status).toBe(409);

    // Candidate token cannot access recruiter /api/* endpoints (returns 403)
    const forbiddenRes = await request(CORE_URL)
      .get("/api/jobs")
      .set(authHeader(signupRes.body.token as string));
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.error.code).toBe("FORBIDDEN");

    // 2. Recruiter creates a specific open job
    const recruiterToken = await login(NORTHWIND_ADMIN);
    const jobRes = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(recruiterToken))
      .send({
        title: `Staff Distributed Systems Engineer ${unique}`,
        description: "Kubernetes Rust Raft consensus distributed storage systems",
        status: "open",
        headcount: 1,
      });
    expect(jobRes.status).toBe(201);
    const jobId = jobRes.body.id as string;

    // 3. Candidate lists public open jobs and sees the new job
    const publicJobsRes = await request(CORE_URL).get("/public/jobs?limit=200");
    expect(publicJobsRes.status).toBe(200);
    const found = (publicJobsRes.body as { id: string }[]).find((j) => j.id === jobId);
    expect(found).toBeDefined();

    // 4. Candidate applies with a PDF resume
    const pdfBuffer = buildMinimalPdf(
      "Built Kubernetes operators in Rust with Raft consensus for distributed storage systems.",
    );
    const applyRes = await request(CORE_URL)
      .post("/public/apply")
      .set(authHeader(signupRes.body.token as string))
      .field("job_id", jobId)
      .field("name", "Test Candidate")
      .field("email", email)
      .attach("resume", pdfBuffer, { filename: "resume.pdf", contentType: "application/pdf" });
    expect(applyRes.status).toBe(201);

    // 5. Recruiter opens job ranking and sees the new candidate ranked with a quote from the PDF
    const rankingRes = await request(CORE_URL)
      .get(`/api/jobs/${jobId}/ranking?limit=10`)
      .set(authHeader(recruiterToken));
    expect(rankingRes.status).toBe(200);
    expect(rankingRes.body.ranked.length).toBeGreaterThan(0);
    const ranked = rankingRes.body.ranked[0] as {
      name: string;
      reason: { quote: string; matched_terms: string[] } | null;
    };
    expect(ranked.name).toBe("Test Candidate");
    expect(ranked.reason?.quote).toContain("Kubernetes");
  });

  it("rejects non-PDF uploads with a clean 400 validation error", async () => {
    const publicJobsRes = await request(CORE_URL).get("/public/jobs?limit=1");
    expect(publicJobsRes.status).toBe(200);
    const jobId = (publicJobsRes.body as { id: string }[])[0].id;

    const applyRes = await request(CORE_URL)
      .post("/public/apply")
      .field("job_id", jobId)
      .field("name", "Bad File")
      .field("email", `bad-${randomUUID().slice(0, 8)}@example.test`)
      .attach("resume", Buffer.from("not a pdf"), {
        filename: "resume.txt",
        contentType: "text/plain",
      });
    expect(applyRes.status).toBe(400);
    expect(applyRes.body.error.code).toBe("VALIDATION");
  });
});
