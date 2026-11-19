import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { Input } from "../components/Input";
import { EmptyState, ErrorState, Loading } from "../components/States";

// A live preview of docs/DESIGN-SYSTEM.md, so the team can check every token
// and shared part in the browser.
const colours = [
  "primary",
  "primary-hover",
  "primary-soft",
  "bg",
  "surface",
  "border",
  "text",
  "text-muted",
  "success",
  "warning",
  "danger",
];
const stages = ["applied", "screening", "interview", "offer", "hired", "rejected"];
const sizes = ["2xl", "xl", "lg", "md", "sm", "xs"];

export default function DesignPage() {
  return (
    <div className="container">
      <h1>Design system</h1>
      <p className="muted">Every value here comes from docs/DESIGN-SYSTEM.md.</p>

      <Card style={{ marginBottom: "var(--space-6)" }}>
        <h2>Colours</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: "var(--space-4)" }}>
          {colours.map((name) => (
            <div key={name}>
              <div
                style={{
                  height: 48,
                  borderRadius: "var(--radius-sm)",
                  border: "var(--border)",
                  background: `var(--color-${name})`,
                }}
              />
              <div className="muted">--color-{name}</div>
            </div>
          ))}
        </div>
      </Card>

      <Card style={{ marginBottom: "var(--space-6)" }}>
        <h2>Stages</h2>
        <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap" }}>
          {stages.map((stage) => (
            <span key={stage} className={`badge stage-${stage}`}>
              {stage}
            </span>
          ))}
        </div>
      </Card>

      <Card style={{ marginBottom: "var(--space-6)" }}>
        <h2>Typography</h2>
        {sizes.map((size) => (
          <div key={size} style={{ fontSize: `var(--text-${size})` }}>
            --text-{size}: Senior Backend Engineer
          </div>
        ))}
      </Card>

      <Card style={{ marginBottom: "var(--space-6)" }}>
        <h2>Buttons</h2>
        <div style={{ display: "flex", gap: "var(--space-3)", flexWrap: "wrap" }}>
          <Button>Sign in</Button>
          <Button variant="secondary">Cancel</Button>
          <Button variant="danger">Sign out</Button>
          <Button loading>Sign in</Button>
          <Button disabled>Disabled</Button>
        </div>
      </Card>

      <Card style={{ marginBottom: "var(--space-6)", maxWidth: 420 }}>
        <h2>Inputs</h2>
        <Input id="demo-email" label="Email" type="email" placeholder="you@company.test" />
        <Input id="demo-password" label="Password" type="password" error="Email or password is wrong" />
      </Card>

      <Card>
        <h2>States</h2>
        <Loading />
        <EmptyState message="No open jobs" />
        <ErrorState message="Could not load jobs. Please try again." />
      </Card>
    </div>
  );
}
