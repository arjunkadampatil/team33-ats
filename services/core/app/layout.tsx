import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Header } from "./components/Header";
import { AuthGuard } from "./components/AuthGuard";

export const metadata: Metadata = {
  title: "team-33 Hiring",
  description: "Jobs, candidates and applications for recruiters",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Header />
        <main>
          <AuthGuard>{children}</AuthGuard>
        </main>
      </body>
    </html>
  );
}
