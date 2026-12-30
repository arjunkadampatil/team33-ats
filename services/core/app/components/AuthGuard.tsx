"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getAuthClaims } from "../lib/api";
import { Loading } from "./States";

type Access = "public" | "candidate" | "recruiter";

function accessFor(pathname: string): Access {
  if (
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/design" ||
    pathname === "/careers" ||
    pathname.startsWith("/careers/")
  ) {
    return "public";
  }
  if (pathname === "/my-applications") return "candidate";
  return "recruiter";
}

// Client-side routing only. The API enforces access on every request.
export function AuthGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const access = accessFor(pathname);
  const [allowed, setAllowed] = useState(access === "public");

  useEffect(() => {
    if (access === "public") {
      setAllowed(true);
      return;
    }
    const claims = getAuthClaims();
    if (!claims) {
      setAllowed(false);
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    const isCandidate = claims.role === "candidate";
    if (access === "recruiter" && isCandidate) {
      setAllowed(false);
      router.replace("/my-applications");
      return;
    }
    if (access === "candidate" && !isCandidate) {
      setAllowed(false);
      router.replace("/dashboard");
      return;
    }
    setAllowed(true);
  }, [access, pathname, router]);

  if (!allowed) return <Loading label="Checking your session..." />;
  return <>{children}</>;
}
