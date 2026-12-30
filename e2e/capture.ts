// Captures every page into docs/redesign/<set>/ at desktop and 360 px.
// Usage: node e2e/capture.ts <set> [light,dark]   (stack running on BASE_URL)
import { mkdir } from "node:fs/promises";
import { chromium, type Browser } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const set = process.argv[2] ?? "after";
const themes = (process.argv[3] ?? "light").split(",");
const outDir = `docs/redesign/${set}`;

const RECRUITER = { email: process.env.RECRUITER_EMAIL ?? "admin@northwind.test", password: "password123" };
const CANDIDATE = {
  name: "Demo Candidate",
  email: process.env.CANDIDATE_EMAIL ?? "capture-candidate@example.test",
  password: "password123",
};

async function post(path: string, body: unknown): Promise<{ status: number; data: Record<string, unknown> }> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: res.status, data: (await res.json().catch(() => ({}))) as Record<string, unknown> };
}

async function login(email: string, password: string): Promise<string> {
  const { status, data } = await post("/auth/login", { email, password });
  if (status !== 200) throw new Error(`login failed for ${email}: ${status}`);
  return data.token as string;
}

async function candidateToken(): Promise<string> {
  await post("/auth/signup", CANDIDATE);
  return login(CANDIDATE.email, CANDIDATE.password);
}

async function get<T>(path: string, token: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { headers: { authorization: `Bearer ${token}` } });
  return (await res.json()) as T;
}

async function main(): Promise<void> {
  await mkdir(outDir, { recursive: true });
  const recruiter = await login(RECRUITER.email, RECRUITER.password);
  const candidate = await candidateToken();

  const jobs = await get<{ id: string }[]>("/api/jobs?status=open&limit=5", recruiter);
  const jobId = jobs[0].id;
  const apps = await get<{ id: string }[]>(`/api/applications?job_id=${jobId}&limit=1`, recruiter);
  const allPublic = (await (await fetch(`${BASE}/public/jobs?limit=200`)).json()) as { id: string; description: string }[];
  const publicJobs = [allPublic.find((j) => j.description.length > 200) ?? allPublic[0]];

  const pages: { name: string; path: string; token: string | null }[] = [
    { name: "landing", path: "/", token: null },
    { name: "login", path: "/login", token: null },
    { name: "signup", path: "/signup", token: null },
    { name: "careers", path: "/careers", token: null },
    { name: "careers-job", path: `/careers/${publicJobs[0].id}`, token: null },
    { name: "dashboard", path: "/dashboard", token: recruiter },
    { name: "jobs", path: "/jobs", token: recruiter },
    { name: "job-board", path: `/jobs/${jobId}`, token: recruiter },
    { name: "candidates", path: "/candidates", token: recruiter },
    { name: "application", path: `/applications/${apps[0].id}`, token: recruiter },
    { name: "my-applications", path: "/my-applications", token: candidate },
  ];

  const browser: Browser = await chromium.launch({ channel: process.env.PW_CHANNEL });
  for (const theme of themes) {
    for (const [label, viewport] of [
      ["desktop", { width: 1280, height: 800 }],
      ["mobile", { width: 360, height: 780 }],
    ] as const) {
      const context = await browser.newContext({ viewport, colorScheme: theme as "light" | "dark" });
      for (const p of pages) {
        const page = await context.newPage();
        await page.addInitScript(
          ([token, chosen]) => {
            if (token) localStorage.setItem("ats_token", token);
            else localStorage.removeItem("ats_token");
            localStorage.setItem("rl_theme", chosen);
          },
          [p.token, theme] as const,
        );
        const res = await page.goto(`${BASE}${p.path}`, { waitUntil: "networkidle", timeout: 120_000 });
        await page.waitForTimeout(800);
        const file = `${outDir}/${p.name}-${label}${themes.length > 1 || theme === "dark" ? `-${theme}` : ""}.png`;
        await page.screenshot({ path: file });
        console.log(res?.status(), page.url().replace(BASE, ""), "->", file);
        await page.close();
      }
      await context.close();
    }
  }
  await browser.close();
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
