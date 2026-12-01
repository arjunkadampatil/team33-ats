"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "./Button";
import { getAuthClaims, getToken, clearToken } from "../lib/api";

export function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const [hasToken, setHasToken] = useState(false);
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    const update = () => {
      const token = getToken();
      const claims = getAuthClaims();
      setHasToken(Boolean(token));
      setRole(claims?.role ?? null);
    };
    update();
    window.addEventListener("ats_auth_change", update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener("ats_auth_change", update);
      window.removeEventListener("storage", update);
    };
  }, [pathname]);

  const handleSignOut = () => {
    clearToken();
    setHasToken(false);
    setRole(null);
    router.replace("/login");
  };

  const isCandidate = role === "candidate";
  const showSignOut = pathname !== "/login" && pathname !== "/signup" && hasToken;

  return (
    <header className="header">
      <div className="header-inner">
        <a className="brand" href={isCandidate ? "/careers" : "/"}>
          team-33 Hiring
        </a>
        <nav className="nav">
          {!hasToken ? (
            <>
              <a href="/careers">Open Jobs</a>
              <a href="/login">Sign in</a>
              <a href="/signup">Candidate Sign up</a>
            </>
          ) : isCandidate ? (
            <a href="/careers">Open Jobs</a>
          ) : (
            <>
              <a href="/jobs">Jobs</a>
              <a href="/candidates">Candidates</a>
            </>
          )}
        </nav>
        {showSignOut ? (
          <Button variant="danger" onClick={handleSignOut}>
            Sign out
          </Button>
        ) : null}
      </div>
    </header>
  );
}
