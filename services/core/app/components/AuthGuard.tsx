"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getToken } from "../lib/api";
import { Loading } from "./States";

interface AuthGuardProps {
  children: ReactNode;
}

const PUBLIC_PATHS = ["/login", "/design"];

export function AuthGuard({ children }: AuthGuardProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [isAuthed, setIsAuthed] = useState(false);

  useEffect(() => {
    setMounted(true);
    const token = getToken();
    const authed = Boolean(token);
    setIsAuthed(authed);

    if (!PUBLIC_PATHS.includes(pathname) && pathname !== "/") {
      if (!authed) {
        router.replace("/login");
      }
    }
  }, [pathname, router]);

  // Public paths and the root page (which handles its own redirect) render immediately
  if (PUBLIC_PATHS.includes(pathname) || pathname === "/") {
    return <>{children}</>;
  }

  // Protected pages wait until mounted and authenticated
  if (!mounted || !isAuthed) {
    return <Loading label="Checking authentication..." />;
  }

  return <>{children}</>;
}
