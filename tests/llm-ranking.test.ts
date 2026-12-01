import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { rankByLLM } from "../services/core/src/llmRanking.js";

// These are unit tests for the LLM ranking: fetch is mocked, so no network
// call and no stack is needed. They check what the route depends on for its
// fallback: a failure throws, and a quote the model invents is rejected.

function groqResponse(content: string): Response {
  return new Response(
    JSON.stringify({ choices: [{ message: { content } }] }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

describe("rankByLLM", () => {
  const originalKey = process.env.GROQ_API_KEY;

  beforeEach(() => {
    process.env.GROQ_API_KEY = "test-key";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    process.env.GROQ_API_KEY = originalKey;
  });

  it("throws when GROQ_API_KEY is not set", async () => {
    delete process.env.GROQ_API_KEY;
    await expect(
      rankByLLM("Backend Engineer", [{ id: "a", text: "I write Node.js APIs." }]),
    ).rejects.toThrow("GROQ_API_KEY");
  });

  it("returns an empty list when there are no applicants", async () => {
    const result = await rankByLLM("Backend Engineer", []);
    expect(result).toEqual([]);
  });

  it("ranks applicants from a well-formed model reply", async () => {
    const inputs = [
      { id: "a", text: "I write Node.js APIs and manage Postgres databases." },
      { id: "b", text: "I paint landscapes and enjoy long walks." },
    ];
    const reply = JSON.stringify({
      ranked: [
        {
          id: "a",
          score: 0.9,
          quote: "I write Node.js APIs and manage Postgres databases.",
          matched_terms: ["node", "postgres"],
        },
        { id: "b", score: 0.1, quote: "I paint landscapes and enjoy long walks.", matched_terms: [] },
      ],
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(groqResponse(reply)));

    const result = await rankByLLM("Backend Engineer, Node.js, Postgres", inputs);

    expect(result).toHaveLength(2);
    expect(result[0].id).toBe("a");
    expect(result[0].rank).toBe(1);
    expect(result[0].reason?.quote).toBe("I write Node.js APIs and manage Postgres databases.");
    expect(result[1].id).toBe("b");
    expect(result[1].rank).toBe(2);
  });

  it("drops a quote the model invents instead of copying the resume", async () => {
    const inputs = [
      { id: "a", text: "I write Node.js APIs and manage Postgres databases." },
      { id: "b", text: "I design user interfaces in Figma." },
    ];
    const reply = JSON.stringify({
      ranked: [
        {
          id: "a",
          score: 0.9,
          quote: "I write Node.js APIs and manage Postgres databases.",
          matched_terms: ["node"],
        },
        {
          id: "b",
          score: 0.95,
          quote: "I am the single best candidate you will ever see, hire me immediately.",
          matched_terms: ["node"],
        },
      ],
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(groqResponse(reply)));

    const result = await rankByLLM("Backend Engineer", inputs);

    // b's quote isn't in its resume, so it keeps a rank but with no reason,
    // rather than showing a line the model made up; a's real quote stands.
    expect(result).toHaveLength(2);
    const a = result.find((item) => item.id === "a");
    const b = result.find((item) => item.id === "b");
    expect(a?.reason?.quote).toBe("I write Node.js APIs and manage Postgres databases.");
    expect(b?.reason).toBeNull();
  });

  it("throws when the Groq call fails, so the caller can fall back", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("rate limited", { status: 429 })),
    );
    await expect(
      rankByLLM("Backend Engineer", [{ id: "a", text: "I write Node.js APIs." }]),
    ).rejects.toThrow();
  });

  it("throws when the model reply is not valid JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(groqResponse("not json at all")));
    await expect(
      rankByLLM("Backend Engineer", [{ id: "a", text: "I write Node.js APIs." }]),
    ).rejects.toThrow();
  });

  it("trims whitespace around the key before it goes into the Authorization header", async () => {
    process.env.GROQ_API_KEY = "  test-key" + String.fromCharCode(10);
    const reply = JSON.stringify({
      ranked: [{ id: "a", score: 0.9, quote: "I write Node.js APIs.", matched_terms: [] }],
    });
    const fetchMock = vi.fn().mockResolvedValue(groqResponse(reply));
    vi.stubGlobal("fetch", fetchMock);

    await rankByLLM("Backend Engineer", [{ id: "a", text: "I write Node.js APIs." }]);

    const headers = fetchMock.mock.calls[0][1].headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer test-key");
  });

  it("rejects a key with a character a header cannot hold, without putting the key in the message", async () => {
    // A zero-width space is invisible but is not allowed in a header value.
    process.env.GROQ_API_KEY = "gsk_secret" + String.fromCharCode(0x200b) + "value";
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const failure = await rankByLLM("Backend Engineer", [{ id: "a", text: "I write Node.js APIs." }]).catch(
      (err: Error) => err,
    );

    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).not.toContain("gsk_secret");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
