"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { clearToken } from "../lib/api";
import { isRecruiterRole, useSession } from "../lib/session";
import { Avatar } from "./Badge";
import { ButtonLink, IconButton } from "./Button";
import { Icon, type IconName } from "./Icon";
import { Brand, PRODUCT_NAME } from "./Logo";
import { Skeleton } from "./States";

export const THEME_KEY = "rl_theme";

export function ThemeToggle() {
  const toggle = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {
      // Private windows can refuse storage; the theme still applies for this page.
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "dark" ? "#020617" : "#f8fafc");
  };
  return (
    <button type="button" className="icon-btn theme-toggle" aria-label="Toggle dark mode" onClick={toggle}>
      <Icon name="moon" className="icon-moon" />
      <Icon name="sun" className="icon-sun" />
    </button>
  );
}

// Closes a popover on outside click or Escape and hands focus back.
function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return { open, setOpen, ref, buttonRef };
}

function UserMenu({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const { claims, me } = useSession();
  const { open, setOpen, ref, buttonRef } = usePopover();
  const name = me?.name ?? "Account";
  const recruiter = isRecruiterRole(claims?.role);

  const signOut = () => {
    clearToken();
    setOpen(false);
    router.replace("/login");
  };

  return (
    <div className="user-menu" ref={ref}>
      <button
        ref={buttonRef}
        type="button"
        className="user-menu-button"
       
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="sr-only">Account menu</span>
        {me ? <Avatar name={me.name} /> : <Skeleton width={32} height={32} style={{ borderRadius: "50%" }} />}
        {compact ? null : <span className="user-name desktop-only">{me?.name ?? ""}</span>}
        <Icon name="chevronDown" />
      </button>
      {open ? (
        <div className="menu">
          <div className="menu-header">
            <strong>{name}</strong>
            {me ? <div className="xs subtle">{me.email}</div> : null}
          </div>
          {recruiter ? (
            <Link href="/dashboard" onClick={() => setOpen(false)}>
              <Icon name="dashboard" /> Dashboard
            </Link>
          ) : (
            <Link href="/my-applications" onClick={() => setOpen(false)}>
              <Icon name="layers" /> My applications
            </Link>
          )}
          <Link href="/careers" onClick={() => setOpen(false)}>
            <Icon name="briefcase" /> Careers site
          </Link>
          <button type="button" onClick={signOut}>
            <Icon name="logout" /> Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}

/* ---------- Public pages ---------- */

const PUBLIC_NAV = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#features", label: "Features" },
  { href: "/careers", label: "Careers" },
];

export function PublicShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { ready, claims } = useSession();
  const recruiter = isRecruiterRole(claims?.role);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="site-header-inner">
          <Brand />
          <nav className="site-nav" aria-label="Main">
            {PUBLIC_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={pathname === item.href || (item.href === "/careers" && pathname.startsWith("/careers")) ? "page" : undefined}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="site-actions">
            <ThemeToggle />
            {!ready ? (
              <Skeleton width={84} height={32} />
            ) : claims ? (
              <>
                <ButtonLink href={recruiter ? "/dashboard" : "/my-applications"} variant="secondary" size="sm" className="desktop-only">
                  {recruiter ? "Open dashboard" : "My applications"}
                </ButtonLink>
                <UserMenu compact />
              </>
            ) : (
              <>
                <ButtonLink href="/login" variant="ghost" size="sm">
                  Sign in
                </ButtonLink>
                <ButtonLink href="/login?demo=recruiter" size="sm" className="desktop-only">
                  Try the demo
                </ButtonLink>
              </>
            )}
          </div>
        </div>
      </header>
      <main id="main" className="site-main">
        {children}
      </main>
      <footer className="site-footer">
        <div className="site-footer-inner">
          <span className="row" style={{ gap: 8 }}>
            <strong>{PRODUCT_NAME}</strong>
            <span>A student project by Team 33, not a real company.</span>
          </span>
          <nav className="row" aria-label="Footer">
            <Link href="/careers">Careers</Link>
            <Link href="/design">Design system</Link>
            <a href="https://github.com/arjunkadampatil/team33-ats">Source on GitHub</a>
          </nav>
        </div>
      </footer>
    </>
  );
}

/* ---------- Recruiter app ---------- */

interface NavItem {
  href: string;
  label: string;
  icon: IconName;
}

const APP_NAV: { label: string; items: NavItem[] }[] = [
  {
    label: "Hiring",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
      { href: "/jobs", label: "Jobs", icon: "briefcase" },
      { href: "/candidates", label: "Candidates", icon: "users" },
    ],
  },
  {
    label: "Public",
    items: [
      { href: "/careers", label: "Careers site", icon: "external" },
      { href: "/design", label: "Design system", icon: "palette" },
    ],
  },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/jobs") return pathname === "/jobs" || pathname.startsWith("/jobs/");
  if (href === "/candidates") return pathname.startsWith("/candidates") || pathname.startsWith("/applications");
  return pathname === href;
}

function TenantSwitcher() {
  const { me } = useSession();
  const { open, setOpen, ref, buttonRef } = usePopover();
  const company = me?.company?.name;

  return (
    <div className="user-menu" ref={ref}>
      <button
        ref={buttonRef}
        type="button"
        className="tenant"
       
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="sr-only">Workspace:</span>
        <span className="tenant-logo" aria-hidden="true">
          {company ? company.slice(0, 1).toUpperCase() : ""}
        </span>
        <span className="tenant-text">
          {company ? <span className="tenant-name" style={{ display: "block" }}>{company}</span> : <Skeleton width={110} height={14} />}
          <span className="tenant-role" style={{ display: "block" }}>
            {me?.role ?? "\u00a0"}
          </span>
        </span>
        <Icon name="chevronUpDown" />
      </button>
      {open ? (
        <div className="menu">
          <div className="menu-header xs subtle">Workspaces</div>
          <button aria-current="true" type="button" onClick={() => setOpen(false)}>
            <Icon name="check" /> {company}
          </button>
          <p className="menu-note">Your account belongs to one company. Every page only shows its data.</p>
        </div>
      ) : null}
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [navOpen, setNavOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    setNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!navOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setNavOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [navOpen]);

  const onSearch = (event: FormEvent) => {
    event.preventDefault();
    const q = query.trim();
    router.push(q ? `/candidates?q=${encodeURIComponent(q)}` : "/candidates");
  };

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <aside className={`sidebar${navOpen ? " is-open" : ""}`} id="app-sidebar" aria-label="Sidebar">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <Brand href="/dashboard" />
          <IconButton icon="x" label="Close navigation" className="mobile-only" onClick={() => setNavOpen(false)} />
        </div>
        <TenantSwitcher />
        <nav aria-label="App">
          {APP_NAV.map((group) => (
            <div key={group.label} className="side-nav">
              <div className="side-nav-label">{group.label}</div>
              {group.items.map((item) => (
                <Link key={item.href} href={item.href} aria-current={isActive(pathname, item.href) ? "page" : undefined}>
                  <Icon name={item.icon} />
                  {item.label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">Built by Team 33 · CPS 2026</div>
      </aside>
      <button
        type="button"
        className={`nav-backdrop${navOpen ? " is-open" : ""}`}
        aria-label="Close navigation"
        tabIndex={-1}
        onClick={() => setNavOpen(false)}
      />
      <div className="app-main">
        <header className="topbar">
          <IconButton
            icon="menu"
            label="Open navigation"
            className="mobile-only"
            aria-expanded={navOpen}
            aria-controls="app-sidebar"
            onClick={() => setNavOpen(true)}
          />
          <form className="topbar-search" role="search" onSubmit={onSearch}>
            <label htmlFor="global-search" className="sr-only">
              Search candidates
            </label>
            <div className="input-icon">
              <Icon name="search" />
              <input
                id="global-search"
                className="input"
                type="search"
                placeholder="Search candidates…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
          </form>
          <div className="topbar-actions">
            <ThemeToggle />
            <UserMenu />
          </div>
        </header>
        <main id="main" className="app-content">
          {children}
        </main>
      </div>
    </div>
  );
}
