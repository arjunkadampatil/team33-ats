"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "./Button";
import { getToken, clearToken } from "../lib/api";

export function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const [hasToken, setHasToken] = useState(false);

  useEffect(() => {
    const update = () => {
      setHasToken(Boolean(getToken()));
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
    router.replace("/login");
  };

  const showSignOut = pathname !== "/login" && hasToken;

  return (
    <header className="header">
      <div className="header-inner">
        <a className="brand" href="/">
          team-33 Hiring
        </a>
        <nav className="nav">
          <a href="/jobs">Jobs</a>
          <a href="/candidates">Candidates</a>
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
