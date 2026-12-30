"use client";

import { useState, type ReactNode } from "react";
import { STAGES } from "../../lib/stages";
import { Avatar, Badge, StageBadge } from "../../components/Badge";
import { Button, IconButton } from "../../components/Button";
import { Icon } from "../../components/Icon";
import { Input, Select } from "../../components/Input";
import { LogoMark } from "../../components/Logo";
import { Dialog, Tabs, Tooltip, useToast } from "../../components/Overlay";
import { EmptyState, ErrorState, InlineAlert, Skeleton } from "../../components/States";

// A live preview of docs/DESIGN-SYSTEM.md, so every token and shared part can
// be checked in the browser, in both themes.
const COLOURS = [
  "primary",
  "primary-text",
  "primary-soft",
  "accent",
  "bg",
  "surface",
  "surface-muted",
  "border",
  "text",
  "text-muted",
  "success",
  "warning",
  "danger",
  "info",
];
const SIZES = ["3xl", "2xl", "xl", "lg", "md", "sm", "xs"];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card" style={{ marginBottom: 16 }} aria-labelledby={`ds-${title}`}>
      <h2 id={`ds-${title}`} style={{ marginBottom: 16 }}>
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function DesignPage() {
  const toast = useToast();
  const [modal, setModal] = useState(false);
  const [drawer, setDrawer] = useState(false);

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <span className="eyebrow">Rankloop UI</span>
          <h1 style={{ fontSize: "var(--text-2xl)", marginTop: 4 }}>Design system</h1>
          <p className="muted">Tokens and components from docs/DESIGN-SYSTEM.md. Toggle the theme in the header to check dark mode.</p>
        </div>
        <LogoMark className="desktop-only" />
      </div>

      <Section title="Colour">
        <div className="swatches">
          {COLOURS.map((c) => (
            <div key={c} className="swatch">
              <span style={{ background: `var(--color-${c})` }} />
              <p className="mono">--color-{c}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Type">
        <div className="stack" style={{ gap: 8 }}>
          {SIZES.map((s) => (
            <p key={s} style={{ fontSize: `var(--text-${s})`, fontWeight: 600, lineHeight: 1.2 }}>
              Inter {s} · Hire from the evidence
            </p>
          ))}
        </div>
      </Section>

      <Section title="Buttons">
        <div className="row">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button icon="plus" size="sm">
            Small
          </Button>
          <Button size="lg" iconRight="arrowRight">
            Large
          </Button>
          <Button loading loadingLabel="Saving...">
            Save
          </Button>
          <IconButton icon="search" label="Search" />
        </div>
      </Section>

      <Section title="Inputs">
        <div className="grid grid-2">
          <Input id="ds-name" label="Full name" placeholder="Ada Lovelace" hint="As it appears on your resume." />
          <Input id="ds-email" label="Email" defaultValue="not-an-email" error="Enter a valid email address." />
          <Input id="ds-search" label="Search" icon="search" placeholder="Search candidates" />
          <Select id="ds-select" label="Stage" defaultValue="interview">
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </div>
      </Section>

      <Section title="Badges, chips and avatars">
        <div className="stack">
          <div className="row">
            {STAGES.map((s) => (
              <StageBadge key={s} stage={s} />
            ))}
          </div>
          <div className="row">
            <Badge>Neutral</Badge>
            <Badge tone="primary">Primary</Badge>
            <Badge tone="success" dot>
              Open
            </Badge>
            <Badge tone="warning">Warning</Badge>
            <span className="chip">tag</span>
            <span className="chip chip-match">react</span>
          </div>
          <div className="row">
            {["Ada Lovelace", "Grace Hopper", "Alan Turing", "Katherine Johnson", "Linus T"].map((n) => (
              <Avatar key={n} name={n} />
            ))}
            <Avatar name="Large Avatar" size="lg" />
          </div>
        </div>
      </Section>

      <Section title="Tabs, tooltip, alerts">
        <Tabs
          label="Example tabs"
          tabs={[
            { id: "one", label: "Overview", content: <p className="muted">Arrow keys move between tabs.</p> },
            { id: "two", label: "Activity", content: <p className="muted">Second panel.</p> },
          ]}
        />
        <div className="row" style={{ margin: "16px 0" }}>
          <Tooltip content="Tooltips show on hover and keyboard focus.">
            <Button variant="secondary" icon="info">
              Hover or focus me
            </Button>
          </Tooltip>
        </div>
        <div className="stack" style={{ gap: 8 }}>
          <InlineAlert kind="info">Informational message.</InlineAlert>
          <InlineAlert kind="success">Saved successfully.</InlineAlert>
          <InlineAlert kind="error">Something needs attention.</InlineAlert>
        </div>
      </Section>

      <Section title="Overlays and feedback">
        <div className="row">
          <Button variant="secondary" onClick={() => setModal(true)}>
            Open modal
          </Button>
          <Button variant="secondary" onClick={() => setDrawer(true)}>
            Open drawer
          </Button>
          <Button variant="secondary" onClick={() => toast("Candidate moved to Interview")}>
            Success toast
          </Button>
          <Button variant="secondary" onClick={() => toast("Could not save", "error")}>
            Error toast
          </Button>
        </div>
        <Dialog
          open={modal}
          onClose={() => setModal(false)}
          title="Example modal"
          description="Native dialog: focus is trapped and Esc closes it."
          footer={<Button onClick={() => setModal(false)}>Done</Button>}
        >
          <p className="muted">Modal content.</p>
        </Dialog>
        <Dialog variant="drawer" open={drawer} onClose={() => setDrawer(false)} title="Example drawer">
          <p className="muted">Drawers slide in from the right and hold detail views.</p>
        </Dialog>
      </Section>

      <Section title="Loading, empty and error states">
        <div className="grid grid-3">
          <div className="card stack" style={{ gap: 10 }}>
            <Skeleton width="50%" height={14} />
            <Skeleton height={12} />
            <Skeleton width="80%" height={12} />
          </div>
          <EmptyState title="No candidates yet" message="They appear here after applying." />
          <ErrorState message="Could not load jobs." />
        </div>
        <div className="row" style={{ marginTop: 16, gap: 16 }}>
          <Icon name="sparkles" label="Sparkles icon" style={{ width: 20, height: 20 }} />
          <span className="small muted">Icons are inline SVG, 24px grid, 2px stroke.</span>
        </div>
      </Section>
    </div>
  );
}
