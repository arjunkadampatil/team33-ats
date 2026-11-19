import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "team-33 Hiring",
  description: "Jobs, candidates and applications for recruiters",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="header">
          <div className="header-inner">
            <a className="brand" href="/">
              team-33 Hiring
            </a>
            <nav className="nav">
              <a href="/jobs">Jobs</a>
              <a href="/candidates">Candidates</a>
            </nav>
          </div>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
