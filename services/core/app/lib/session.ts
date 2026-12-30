"use client";

import { useEffect, useState } from "react";
import { apiRequest, getAuthClaims, type ClientAuthClaims } from "./api";

export interface Me {
  id: string;
  name: string;
  email: string;
  role: string;
  company: { id: string; name: string } | null;
}

export interface Session {
  ready: boolean;
  claims: ClientAuthClaims | null;
  me: Me | null;
}

let cached: { token: string; me: Promise<Me | null> } | null = null;

function loadMe(): Promise<Me | null> {
  const token = window.localStorage.getItem("ats_token") ?? "";
  if (!cached || cached.token !== token) {
    cached = { token, me: apiRequest<Me>("/auth/me").catch(() => null) };
  }
  return cached.me;
}

export function isRecruiterRole(role: string | undefined): boolean {
  return Boolean(role) && role !== "candidate";
}

// Claims come straight from the stored token; the profile (names) follows
// from /auth/me and is shared by every component that asks.
export function useSession(): Session {
  const [session, setSession] = useState<Session>({ ready: false, claims: null, me: null });

  useEffect(() => {
    let active = true;
    const refresh = () => {
      const claims = getAuthClaims();
      setSession((prev) => ({ ready: true, claims, me: claims ? prev.me : null }));
      if (claims) {
        void loadMe().then((me) => {
          if (active) setSession({ ready: true, claims, me });
        });
      }
    };
    refresh();
    window.addEventListener("ats_auth_change", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      active = false;
      window.removeEventListener("ats_auth_change", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  return session;
}
