import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { queryDb } from "./helpers.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, "..", "migrations");

// M2-R1: every migration in migrations/ must be reversible on a seeded database.
describe("reversible migrations (M2-R1)", () => {
  it("every .up.sql in migrations/ has a .down.sql with the same timestamp and name", () => {
    const upFiles = readdirSync(migrationsDir)
      .filter((f) => f.endsWith(".up.sql"))
      .sort();
    expect(upFiles.length).toBeGreaterThan(0);

    const missingDownFiles: string[] = [];
    for (const upFile of upFiles) {
      const downFile = upFile.replace(/\.up\.sql$/, ".down.sql");
      if (!existsSync(path.join(migrationsDir, downFile))) {
        missingDownFiles.push(downFile);
      }
    }

    expect(
      missingDownFiles,
      `Missing .down.sql files for: ${missingDownFiles.join(", ")}`,
    ).toEqual([]);
  });

  it("running every .down.sql newest first, then every .up.sql oldest first, succeeds on a seeded database", () => {
    const upFiles = readdirSync(migrationsDir)
      .filter((f) => f.endsWith(".up.sql"))
      .sort();

    const downSqls: string[] = [];
    for (const upFile of [...upFiles].reverse()) {
      const downFile = upFile.replace(/\.up\.sql$/, ".down.sql");
      const downPath = path.join(migrationsDir, downFile);
      expect(
        existsSync(downPath),
        `Missing down migration for ${upFile}: expected ${downFile}`,
      ).toBe(true);
      downSqls.push(readFileSync(downPath, "utf8"));
    }

    const upSqls = upFiles.map((upFile) =>
      readFileSync(path.join(migrationsDir, upFile), "utf8"),
    );

    const roundTripSql = [
      "BEGIN;",
      ...downSqls,
      ...upSqls,
      "ROLLBACK;",
    ].join("\n");

    expect(() => queryDb(roundTripSql)).not.toThrow();
  });
});

