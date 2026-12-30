// Visual smoke test: every page, in both themes, at desktop and 360 px. Each
// page must render its heading with no console errors and no sideways scroll.
import { test, expect, type Page } from "@playwright/test";

const RECRUITER = { email: process.env.RECRUITER_EMAIL ?? "recruiter@cpsproject.test", password: "password123" };
const CANDIDATE = { email: process.env.CANDIDATE_EMAIL ?? "candidate@cpsproject.test", password: "password123" };

interface Fixtures {
  recruiter: string;
  candidate: string;
  jobId: string;
  applicationId: string;
  publicJobId: string;
}

let fixtures: Fixtures;

async function api<T>(baseURL: string, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${baseURL}${path}`, init);
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return (await res.json()) as T;
}

async function login(baseURL: string, creds: { email: string; password: string }): Promise<string> {
  const data = await api<{ token: string }>(baseURL, "/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(creds),
  });
  return data.token;
}

// eslint-disable-next-line no-empty-pattern
test.beforeAll(async ({}, info) => {
  const baseURL = info.project.use.baseURL as string;
  const recruiter = await login(baseURL, RECRUITER);
  const candidate = await login(baseURL, CANDIDATE);
  const auth = { headers: { authorization: `Bearer ${recruiter}` } };
  const jobs = await api<{ id: string }[]>(baseURL, "/api/jobs?status=open&limit=1", auth);
  const apps = await api<{ id: string }[]>(baseURL, `/api/applications?job_id=${jobs[0].id}&limit=1`, auth);
  const allPublic = await api<{ id: string; description: string }[]>(baseURL, "/public/jobs?limit=200");
  const publicJobs = [allPublic.find((j) => j.description.length > 200) ?? allPublic[0]];
  fixtures = { recruiter, candidate, jobId: jobs[0].id, applicationId: apps[0].id, publicJobId: publicJobs[0].id };
});

type Role = "recruiter" | "candidate" | null;

const PAGES: { name: string; path: (f: Fixtures) => string; role: Role; heading: RegExp }[] = [
  { name: "landing", path: () => "/", role: null, heading: /hire from the evidence/i },
  { name: "login", path: () => "/login", role: null, heading: /sign in/i },
  { name: "signup", path: () => "/signup", role: null, heading: /create a candidate account/i },
  { name: "careers", path: () => "/careers", role: null, heading: /find your next role/i },
  { name: "careers job", path: (f) => `/careers/${f.publicJobId}`, role: null, heading: /.+/ },
  { name: "design system", path: () => "/design", role: null, heading: /design system/i },
  { name: "dashboard", path: () => "/dashboard", role: "recruiter", heading: /welcome back|dashboard/i },
  { name: "jobs", path: () => "/jobs", role: "recruiter", heading: /^jobs$/i },
  { name: "job board", path: (f) => `/jobs/${f.jobId}`, role: "recruiter", heading: /.+/ },
  { name: "candidates", path: () => "/candidates", role: "recruiter", heading: /candidates/i },
  { name: "application", path: (f) => `/applications/${f.applicationId}`, role: "recruiter", heading: /.+/ },
  { name: "my applications", path: () => "/my-applications", role: "candidate", heading: /my applications/i },
];

async function open(page: Page, path: string, role: Role, theme: string): Promise<string[]> {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  const token = role ? fixtures[role] : null;
  await page.addInitScript(
    ([t, chosen]) => {
      if (t) localStorage.setItem("ats_token", t);
      else localStorage.removeItem("ats_token");
      localStorage.setItem("rl_theme", chosen);
    },
    [token, theme] as const,
  );
  await page.goto(path);
  return errors;
}

for (const p of PAGES) {
  test(`${p.name} renders cleanly`, async ({ page }, info) => {
    const theme = info.project.name.endsWith("dark") ? "dark" : "light";
    const errors = await open(page, p.path(fixtures), p.role, theme);

    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(page.getByRole("heading", { level: 1, name: p.heading }).first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, "page scrolls sideways").toBeLessThanOrEqual(1);
    expect(errors, "console errors").toEqual([]);

    await info.attach(`${p.name}-${info.project.name}`, {
      body: await page.screenshot({ fullPage: false }),
      contentType: "image/png",
    });
  });
}

test("demo buttons fill the recruiter account and land on the dashboard", async ({ page }, info) => {
  test.skip(!info.project.name.startsWith("desktop-light"), "one run is enough");
  await open(page, "/", null, "light");
  await page.getByRole("link", { name: "Try as recruiter" }).first().click();
  await expect(page.getByLabel("Email")).toHaveValue(RECRUITER.email);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("Open jobs", { exact: true })).toBeVisible();
});

test("theme toggle switches and remembers dark mode", async ({ page }, info) => {
  test.skip(!info.project.name.startsWith("desktop-light"), "one run is enough");
  await page.goto("/careers");
  await page.getByRole("button", { name: "Toggle dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
