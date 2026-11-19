"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loading } from "./components/States";

// "/" has no content of its own: signed-in users go to their jobs, everyone
// else goes to sign in. The token key is shared with app/lib/api.ts.
export default function Home() {
  const router = useRouter();

  useEffect(() => {
    const token = window.localStorage.getItem("ats_token");
    router.replace(token ? "/jobs" : "/login");
  }, [router]);

  return <Loading label="Opening the app..." />;
}
