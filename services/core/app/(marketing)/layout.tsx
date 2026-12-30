import type { ReactNode } from "react";
import { AuthGuard } from "../components/AuthGuard";
import { PublicShell } from "../components/Shell";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <PublicShell>
      <AuthGuard>{children}</AuthGuard>
    </PublicShell>
  );
}
