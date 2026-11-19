import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  TOKEN_KEY,
  getToken,
  setToken,
  clearToken,
  apiErrorMessage,
  formatApiError,
  apiFetch,
  apiRequest,
} from "../services/core/app/lib/api.js";

describe("api helper", () => {
  beforeEach(() => {
    // Mock localStorage
    const store: Record<string, string> = {};
    vi.stubGlobal("window", {
      localStorage: {
        getItem: vi.fn((key: string) => store[key] ?? null),
        setItem: vi.fn((key: string, val: string) => {
          store[key] = val;
        }),
        removeItem: vi.fn((key: string) => {
          delete store[key];
        }),
      },
      dispatchEvent: vi.fn(),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("token storage", () => {
    it("stores, retrieves and clears the token", () => {
      expect(getToken()).toBeNull();
      setToken("sample-token");
      expect(getToken()).toBe("sample-token");
      expect(window.localStorage.getItem).toHaveBeenCalledWith(TOKEN_KEY);
      expect(window.localStorage.setItem).toHaveBeenCalledWith(TOKEN_KEY, "sample-token");
      expect(window.dispatchEvent).toHaveBeenCalled();

      clearToken();
      expect(getToken()).toBeNull();
      expect(window.localStorage.removeItem).toHaveBeenCalledWith(TOKEN_KEY);
    });
  });

  describe("apiErrorMessage", () => {
    it("extracts error message from standard API error payload", () => {
      const payload = {
        error: {
          code: "UNAUTHENTICATED",
          message: "invalid credentials",
        },
      };
      expect(apiErrorMessage(payload)).toBe("invalid credentials");
      expect(formatApiError(payload)).toBe("invalid credentials");
    });

    it("returns fallback when payload has no error message", () => {
      expect(apiErrorMessage(null)).toBe("An unexpected error occurred");
      expect(apiErrorMessage({})).toBe("An unexpected error occurred");
      expect(apiErrorMessage({ error: {} }, "Custom fallback")).toBe("Custom fallback");
      expect(apiErrorMessage({ error: { message: "   " } }, "Custom fallback")).toBe("Custom fallback");
    });
  });

  describe("apiFetch", () => {
    it("adds Authorization header when token is present", async () => {
      setToken("auth-token-123");
      const mockFetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true })));
      vi.stubGlobal("fetch", mockFetch);

      await apiFetch("/api/jobs");

      expect(mockFetch).toHaveBeenCalledTimes(1);
      const [, options] = mockFetch.mock.calls[0] as [string, RequestInit];
      const headers = new Headers(options?.headers);
      expect(headers.get("Authorization")).toBe("Bearer auth-token-123");
    });

    it("does not add Authorization header when token is absent", async () => {
      const mockFetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true })));
      vi.stubGlobal("fetch", mockFetch);

      await apiFetch("/api/jobs");

      expect(mockFetch).toHaveBeenCalledTimes(1);
      const [, options] = mockFetch.mock.calls[0] as [string, RequestInit];
      const headers = new Headers(options?.headers);
      expect(headers.has("Authorization")).toBe(false);
    });

    it("preserves custom headers", async () => {
      setToken("auth-token-123");
      const mockFetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true })));
      vi.stubGlobal("fetch", mockFetch);

      await apiFetch("/api/jobs", {
        headers: { "X-Custom": "custom-val" },
      });

      const [, options] = mockFetch.mock.calls[0] as [string, RequestInit];
      const headers = new Headers(options?.headers);
      expect(headers.get("X-Custom")).toBe("custom-val");
      expect(headers.get("Authorization")).toBe("Bearer auth-token-123");
    });
  });

  describe("apiRequest", () => {
    it("parses JSON response on success", async () => {
      const mockFetch = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ data: [1, 2, 3] }), { status: 200 }),
      );
      vi.stubGlobal("fetch", mockFetch);

      const res = await apiRequest<{ data: number[] }>("/api/jobs");
      expect(res).toEqual({ data: [1, 2, 3] });
    });

    it("throws readable error message on failure", async () => {
      const mockFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: { code: "UNAUTHENTICATED", message: "invalid credentials" },
          }),
          { status: 401 },
        ),
      );
      vi.stubGlobal("fetch", mockFetch);

      await expect(apiRequest("/api/jobs")).rejects.toThrow("invalid credentials");
    });
  });
});
