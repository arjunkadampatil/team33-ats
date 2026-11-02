import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { queryDb } from "./helpers.js";

// M2-R2: no script in package.json may delete data from a database that already
// holds some. Both tests below go through `docker compose exec`, like helpers.ts.

function inCore(...args: string[]): string {
  return execFileSync("docker", ["compose", "exec", "-T", "core", ...args], {
    encoding: "utf8",
    stdio: "pipe",
  });
}

function rowCounts(): string {
  return queryDb(
    "SELECT (SELECT count(*) FROM candidates) || ',' || (SELECT count(*) FROM jobs) || ',' || (SELECT count(*) FROM applications)",
  );
}

function reseed(): void {
  inCore("pnpm", "run", "seed");
}

describe("database scripts in package.json", () => {
  // The first test may wipe the database on a broken script, so seed again when
  // the tests are done, and other test files still find the seeded data.
  beforeAll(reseed, 120_000);
  afterAll(reseed, 120_000);

  it("db:push keeps the rows of a database that already holds data (M2-R2)", () => {
    const before = rowCounts();
    expect(before).not.toBe("0,0,0");
    inCore("pnpm", "--dir", "../..", "run", "db:push");
    expect(rowCounts()).toBe(before);
  }, 120_000);

  it("no script in any package.json drops or truncates data (M2-R2)", () => {
    const files = [
      "../package.json",
      "../services/core/package.json",
      "../services/notify/package.json",
      "../services/scheduling/package.json",
      "../packages/shared/package.json",
    ];
    const destructive = /drop\s+(schema|database|table)|truncate|dropdb/i;
    for (const file of files) {
      const pkg = JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8")) as {
        scripts?: Record<string, string>;
      };
      for (const [name, command] of Object.entries(pkg.scripts ?? {})) {
        expect(command, `${file} script "${name}"`).not.toMatch(destructive);
      }
    }
  });
});
