"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { Input } from "../components/Input";
import { getAuthClaims, getToken, setToken, apiErrorMessage } from "../lib/api";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (getToken()) {
      const claims = getAuthClaims();
      router.replace(claims?.role === "candidate" ? "/careers" : "/jobs");
    }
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

  return (
    <div className="login-wrap">
      <Card className="login-card">
        <h1 className="login-title">Candidate Sign Up</h1>
        <form onSubmit={handleSubmit} className="login-form">
          <Input
            id="name"
            name="name"
            label="Full name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError("");
            }}
            required
            autoFocus
          />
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
            autoComplete="new-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (error) setError("");
            }}
            error={error || undefined}
            required
          />
          <div className="login-actions">
            <Button type="submit" variant="primary" loading={loading}>
              Create account
            </Button>
          </div>
        </form>
        <p className="muted" style={{ marginTop: "1rem", fontSize: "0.9rem" }}>
          Already have an account? <a href="/login">Sign in</a>
        </p>
      </Card>
    </div>
  );
}
