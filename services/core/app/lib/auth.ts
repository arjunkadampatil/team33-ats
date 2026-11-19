"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getToken } from "./api";

/**
 * Hook to require authentication on a page.
 * If user is not signed in, redirects to /login.
 */
export function useRequireAuth(): void {
  const router = useRouter();

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
    }
  }, [router]);
}
