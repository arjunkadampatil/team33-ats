"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AuthAside, homeFor } from "../../components/AuthAside";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { getAuthClaims, getToken, setToken, apiErrorMessage } from "../../lib/api";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (getToken()) router.replace(homeFor(getAuthClaims()?.role));
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(apiErrorMessage(data, "Could not create your account"));
        setLoading(false);
        return;
      }

      if (data && typeof data === "object" && typeof data.token === "string") {
        setToken(data.token);
        router.replace("/careers");
      } else {
        setError("Invalid response from server");
        setLoading(false);
      }
    } catch {
      setError("Unable to connect to the server");
      setLoading(false);
    }
  }

  const clear = () => {
    if (error) setError("");
  };

  return (
    <div className="auth">
      <div className="auth-panel">
        <div className="auth-card">
          <h1>Create a candidate account</h1>
          <p className="muted">Apply faster and follow every application from one page.</p>
          <form onSubmit={handleSubmit} className="form">
            <Input
              id="name"
              name="name"
              label="Full name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                clear();
              }}
              required
            />
            <Input
              id="email"
              name="email"
              label="Email"
              type="email"
              autoComplete="email"
              hint="Use the email you apply with, so your applications show up here."
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                clear();
              }}
              required
            />
            <Input
              id="password"
              name="password"
              label="Password"
              type="password"
              autoComplete="new-password"
              hint="At least 6 characters."
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clear();
              }}
              error={error || undefined}
              required
            />
            <Button type="submit" block loading={loading} loadingLabel="Creating account...">
              Create account
            </Button>
          </form>
          <p className="small muted" style={{ marginTop: 24 }}>
            Already have an account? <Link href="/login">Sign in</Link>
          </p>
        </div>
      </div>
      <AuthAside title="One place for every application you send." />
    </div>
  );
}
