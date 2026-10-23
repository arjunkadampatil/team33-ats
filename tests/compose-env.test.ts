import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

// M1-R2: core calls scheduling and notify over the internal compose network.
// When SCHEDULING_URL or NOTIFY_URL are empty in the shell, docker-compose.yml
// must default them to http://scheduling:3002 and http://notify:3003 so requests
// reach the respective service containers instead of failing inside core.
// This reads docker-compose.yml directly because CI supplies its own
// SCHEDULING_URL and NOTIFY_URL to the stack.
describe("docker-compose.yml", () => {
  it("defaults SCHEDULING_URL to the scheduling service (M1-R2)", () => {
    const content = readFileSync(new URL("../docker-compose.yml", import.meta.url), "utf8");
    const schedulingMatch = /^\s*SCHEDULING_URL:\s*(.*)$/m.exec(content);
    expect(schedulingMatch?.[1]?.trim()).toBe("${SCHEDULING_URL:-http://scheduling:3002}");
  });

  it("defaults NOTIFY_URL to the notify service (M1-R2)", () => {
    const content = readFileSync(new URL("../docker-compose.yml", import.meta.url), "utf8");
    const notifyMatch = /^\s*NOTIFY_URL:\s*(.*)$/m.exec(content);
    expect(notifyMatch?.[1]?.trim()).toBe("${NOTIFY_URL:-http://notify:3003}");
  });
});
