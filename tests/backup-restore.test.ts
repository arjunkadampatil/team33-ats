import { describe, it, expect, afterAll } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, rmSync, statSync } from "node:fs";
import { queryDb } from "./helpers.js";

// M2-R3: `make backup` writes a dump under backups/ and `make restore FILE=...`
// brings a damaged database back. Both run through the compose db container.

const ISO_8601_SQL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z\.sql$/;

function counts(): string {
  return queryDb(
    "SELECT (SELECT count(*) FROM candidates) || ',' || (SELECT count(*) FROM applications) || ',' || (SELECT count(*) FROM jobs)",
  );
}

function make(...args: string[]): void {
  execFileSync("make", args, { stdio: "pipe" });
}

let dump: string | undefined;

afterAll(() => {
  if (dump) rmSync(dump, { force: true });
  // A failed restore must not leave later test files without data.
  if (counts().startsWith("0,")) {
    execFileSync("docker", ["compose", "exec", "-T", "core", "pnpm", "run", "seed"], { stdio: "pipe" });
  }
}, 120_000);

describe("make backup and make restore", () => {
  it("make backup writes a non-empty dump named with an ISO 8601 timestamp (M2-R3)", () => {
    const existing = new Set(existsSync("backups") ? readdirSync("backups") : []);
    make("backup");
    const created = readdirSync("backups").filter((f) => f.endsWith(".sql") && !existing.has(f));
    expect(created).toHaveLength(1);
    expect(created[0]).toMatch(ISO_8601_SQL);
    dump = `backups/${created[0]}`;
    expect(statSync(dump).size).toBeGreaterThan(0);
  }, 120_000);

  it("make restore brings the data back after the database is damaged (M2-R3)", () => {
    expect(dump).toBeDefined();
    const original = counts();
    expect(original).not.toMatch(/^0,/);
    queryDb("DELETE FROM candidates");
    expect(counts()).not.toBe(original);
    make("restore", `FILE=${dump}`);
    expect(counts()).toBe(original);
  }, 120_000);

  it("make restore works again on a database that is already restored (M2-R3)", () => {
    expect(dump).toBeDefined();
    const original = counts();
    make("restore", `FILE=${dump}`);
    expect(counts()).toBe(original);
  }, 120_000);
});
