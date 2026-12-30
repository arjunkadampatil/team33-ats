"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AuthAside, DEMO_ACCOUNTS, homeFor, safeNext } from "../../components/AuthAside";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { InlineAlert } from "../../components/States";
import { getAuthClaims, getToken, setToken, apiErrorMessage } from "../../lib/api";

type DemoRole = keyof typeof DEMO_ACCOUNTS;

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoFilled, setDemoFilled] = useState<DemoRole | null>(null);
  const [next, setNext] = useState<string | null>(null);

  useEffect(() => {
    if (getToken()) {
      router.replace(homeFor(getAuthClaims()?.role));
      return;
    }
    const params = new URLSearchParams(window.location.search);
    setNext(safeNext(params.get("next")));
    const demo = params.get("demo");
    if (demo === "recruiter" || demo === "candidate") fillDemo(demo);
  }, [router]);

  function fillDemo(role: DemoRole) {
    setEmail(DEMO_ACCOUNTS[role].email);
    setPassword(DEMO_ACCOUNTS[role].password);
    setDemoFilled(role);
    setError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(apiErrorMessage(data, "Invalid email or password"));
        setLoading(false);
        return;
      }

      if (data && typeof data === "object" && typeof data.token === "string") {
        setToken(data.token);
        const home = homeFor(data.role);
        const candidateNext = next === "/my-applications";
        router.replace(next && (data.role === "candidate") === candidateNext ? next : home);
      } else {
        setError("Invalid response from server");
        setLoading(false);
      }
    } catch {
      setError("Unable to connect to the server");
      setLoading(false);
    }
  }

  return (
    <div className="auth">
      <div className="auth-panel">
        <div className="auth-card">
          <h1>Sign in</h1>
          <p className="muted">Welcome back. Recruiters land on their dashboard, candidates on their applications.</p>
          <form onSubmit={handleSubmit} className="form" noValidate={false}>
            {demoFilled ? (
              <InlineAlert kind="info">
                Demo {demoFilled} account filled in. Press <strong>Sign in</strong> to continue.
              </InlineAlert>
            ) : null}
            <Input
              id="email"
              name="email"
              label="Email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError("");
              }}
              required
            />
            <Input
              id="password"
              name="password"
              label="Password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError("");
              }}
              error={error || undefined}
              required
            />
            <Button type="submit" block loading={loading} loadingLabel="Signing in...">
              Sign in
            </Button>
          </form>

          <div className="demo-box">
            <p>Exploring the project? Fill in a published demo account:</p>
            <div className="demo-buttons">
              <Button variant="secondary" icon="briefcase" onClick={() => fillDemo("recruiter")}>
                Try as recruiter
              </Button>
              <Button variant="secondary" icon="user" onClick={() => fillDemo("candidate")}>
                Try as candidate
              </Button>
            </div>
          </div>

          <p className="small muted" style={{ marginTop: 24 }}>
            Looking for a role? <Link href="/signup">Create a candidate account</Link> or{" "}
            <Link href="/careers">browse open jobs</Link>.
          </p>
        </div>
      </div>
      <AuthAside title="Rank applicants by evidence, not by keyword count." />
    </div>
  );
}
