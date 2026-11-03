import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// M1-R1: a fresh clone copies .env.example to .env and starts the stack with
// no further editing, so .env.example must give JWT_SECRET a value. This reads
// the file directly because CI supplies its own JWT_SECRET to the stack.
describe(".env.example", () => {
  it("defines a non-empty JWT_SECRET so a fresh clone can log in (M1-R1)", () => {
    const content = readFileSync(new URL("../.env.example", import.meta.url), "utf8");
    const match = /^JWT_SECRET=(.*)$/m.exec(content);
    expect(match?.[1]?.trim()).toBeTruthy();
  });
});

// M2 working rule: .env.example lists every environment variable the app reads.
// OTEL_EXPORTER_OTLP_* stay out on purpose (docs/ARCHITECTURE.md).
describe(".env.example lists every variable the app reads", () => {
  const roots = ["services", "packages/shared/src", "src", "db"];
  const skip = new Set(["node_modules", ".next", "dist"]);

  function sourceFiles(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) return skip.has(entry.name) ? [] : sourceFiles(full);
      return /\.(ts|tsx|js|mjs)$/.test(entry.name) ? [full] : [];
    });
  }

  it("has a key for every env.NAME the source reads", () => {
    const repo = fileURLToPath(new URL("..", import.meta.url));
    const read = new Set<string>();
    for (const root of roots) {
      for (const file of sourceFiles(join(repo, root))) {
        for (const match of readFileSync(file, "utf8").matchAll(/\benv\.([A-Z][A-Z0-9_]*)/g)) {
          if (!match[1].startsWith("OTEL_")) read.add(match[1]);
        }
      }
    }
    const listed = new Set(
      readFileSync(join(repo, ".env.example"), "utf8")
        .split(/\r?\n/)
        .map((line) => /^([A-Z][A-Z0-9_]*)=/.exec(line)?.[1])
        .filter((key): key is string => Boolean(key)),
    );
    expect([...read].filter((key) => !listed.has(key)).sort()).toEqual([]);
  });
});
