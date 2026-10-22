import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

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
