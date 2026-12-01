"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getAuthClaims, getToken } from "./lib/api";
import { Loading } from "./components/States";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }
    const claims = getAuthClaims();
    router.replace(claims?.role === "candidate" ? "/careers" : "/jobs");
  }, [router]);

  return <Loading label="Opening the app..." />;
}
