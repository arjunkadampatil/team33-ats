"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getAuthClaims, getToken } from "../lib/api";
import { Loading } from "./States";

interface AuthGuardProps {
  children: ReactNode;
}

function isPublicPath(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/design" ||
    pathname === "/careers" ||
    pathname.startsWith("/careers/")
  );
}

export function AuthGuard({ children }: AuthGuardProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [isAuthed, setIsAuthed] = useState(false);

  const publicRoute = isPublicPath(pathname);

  useEffect(() => {
    setMounted(true);
    const token = getToken();
    const claims = getAuthClaims();
    const authed = Boolean(token);
    setIsAuthed(authed);

    if (!publicRoute && !authed) {
      router.replace("/login");
      return;
    }

    // Candidates should not land on recruiter-only pages (/jobs, /candidates, /applications)
    if (!publicRoute && claims?.role === "candidate") {
      router.replace("/careers");
    }
  }, [pathname, publicRoute, router]);

  if (publicRoute) {
    return <>{children}</>;
  }

  if (!mounted || !isAuthed) {
    return <Loading label="Checking authentication..." />;
  }

  return <>{children}</>;
}
