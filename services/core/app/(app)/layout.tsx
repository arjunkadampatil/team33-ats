import type { ReactNode } from "react";
import { AuthGuard } from "../components/AuthGuard";
import { AppShell } from "../components/Shell";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell>
      <AuthGuard>{children}</AuthGuard>
    </AppShell>
  );
}
