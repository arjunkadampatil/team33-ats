# Design system: Rankloop

Rankloop is the product name of the redesigned UI (a student project, not a real
company). Every page uses the tokens below. They live as CSS variables in
`services/core/app/globals.css`: light values on `:root`, dark values on
`[data-theme="dark"]`. A live preview of everything here is at `/design`.

The direction: calm slate surfaces, one indigo action colour, a cyan accent for
AI evidence, and stage colours that keep their meaning in both themes.

## Theme

- `<html data-theme="light|dark">`. An inline script in `app/layout.tsx` sets it
  before the first paint, from `localStorage.rl_theme` or the system setting, so
  the page never flashes the wrong theme.
- The toggle in the header (`ThemeToggle` in `components/Shell.tsx`) flips the
  attribute and stores the choice.
- Dark values are chosen per token, not inverted. Text and stage colours were
  checked for WCAG AA (4.5:1) against their backgrounds in both themes.

## Colours

| Token | Light | Dark | Use |
|---|---|---|---|
| `--color-primary` | `#4F46E5` | `#4F46E5` | Primary buttons, chart bars (light), focus |
| `--color-primary-text` | `#4338CA` | `#A5B4FC` | Links and primary-coloured text |
| `--color-primary-soft` | `#EEF2FF` | indigo 16% | Selected nav item, highlights |
| `--color-accent` | `#06B6D4` | `#22D3EE` | AI evidence: quote border, score gradient |
| `--color-bg` | `#F8FAFC` | `#020617` | Page background |
| `--color-surface` | `#FFFFFF` | `#0F172A` | Cards, sidebar, inputs |
| `--color-surface-muted` | `#F1F5F9` | `#1E293B` | Secondary surfaces, table header |
| `--color-border` | `#E2E8F0` | `#1E293B` | Default borders |
| `--color-border-strong` | `#CBD5E1` | `#334155` | Inputs, emphasised borders |
| `--color-text` | `#0F172A` | `#F1F5F9` | Main text |
| `--color-text-muted` | `#475569` | `#CBD5E1` | Secondary text |
| `--color-text-subtle` | `#5B6B80` | `#94A3B8` | Hints, metadata |
| `--color-success` / `-soft` | `#047857` | `#6EE7B7` | Success feedback |
| `--color-warning` / `-soft` | `#B45309` | `#FCD34D` | Warnings, ranker flags |
| `--color-danger` / `-soft` | `#BE123C` | `#FDA4AF` | Errors, destructive actions |
| `--color-info` / `-soft` | `#0369A1` | `#7DD3FC` | Informational alerts |

## Application stages

Each stage has a foreground and a soft background, used by `StageBadge`, the
board columns and the dashboard. A badge always shows the stage name too, so
colour is never the only signal.

| Stage | Light | Dark |
|---|---|---|
| Applied | `#475569` | `#CBD5E1` |
| Screening | `#0E7490` | `#67E8F9` |
| Interview | `#6D28D9` | `#C4B5FD` |
| Offer | `#B45309` | `#FCD34D` |
| Hired | `#047857` | `#6EE7B7` |
| Rejected | `#BE123C` | `#FDA4AF` |

## Typography

- Inter (variable, latin subset), self-hosted with `next/font/local` from
  `app/fonts/InterVariable-latin.woff2`. No request leaves the site.
  Inter is © The Inter Project Authors, under the SIL Open Font License
  (`app/fonts/Inter-OFL.txt`).
- Body 400, labels and buttons 600, headings 650 to 750 with slight negative
  tracking. Body line height 1.5, headings 1.25.

| Token | Size |
|---|---|
| `--text-xs` | 12px |
| `--text-sm` | 14px |
| `--text-md` | 16px |
| `--text-lg` | 20px |
| `--text-xl` | 24px |
| `--text-2xl` | 32px |
| `--text-3xl` | 44px |

## Spacing, radius, shadow

Spacing is a 4px scale: `--space-1` (4px), `-2` (8), `-3` (12), `-4` (16), `-5`
(20), `-6` (24), `-8` (32), `-10` (40), `-12` (48), `-16` (64).

| Token | Value | Use |
|---|---|---|
| `--radius-sm` | 8px | Buttons, inputs, small cards |
| `--radius-md` | 12px | Cards, tables, toasts |
| `--radius-lg` | 16px | Dialogs, hero preview |
| `--shadow-sm` / `-card` | 1–3px soft | Resting surfaces |
| `--shadow-hover` | 6–16px | Hovered cards |
| `--shadow-floating` | 16–40px | Menus, dialogs, toasts |
| `--focus-ring` | 3px indigo halo | Every focusable control |

Keyboard focus is always visible: buttons, inputs, tabs, menus and links show
`--focus-ring` or a 2px outline on `:focus-visible`.

## Components

| Component | File | Notes |
|---|---|---|
| Logo, Brand | `components/Logo.tsx` | Gradient tile with a loop and ranked bars; favicon is `app/icon.svg` |
| Icon | `components/Icon.tsx` | Inline SVG, 24px grid, 2px stroke, `aria-hidden` unless labelled |
| Button, ButtonLink, IconButton | `components/Button.tsx` | `primary`, `secondary`, `ghost`, `danger`; `sm`/`lg`; icons; loading spinner with label |
| Input, Select | `components/Input.tsx` | Label, hint, error wired with `aria-describedby`; optional leading icon; textarea via `multiline` |
| Badge, StageBadge, Avatar | `components/Badge.tsx` | Avatar shows initials on a colour picked from the name; all eight colours pass AA with white text |
| Card | `card`, `card-link`, `card-header` classes | Surface, border, 12px radius |
| Table | `table-wrap`, `table` | Sticky header, clickable rows with a real button inside |
| Tabs | `components/Overlay.tsx` | ARIA tabs with arrow, Home and End keys |
| Dialog (modal and drawer) | `components/Overlay.tsx` | Native `<dialog>` with `showModal()`: focus trap, Esc, backdrop click |
| Toast | `components/Overlay.tsx` | `useToast()`; polite live region; errors stay 7s |
| Tooltip | `components/Overlay.tsx` | Shows on hover and focus, linked with `aria-describedby` |
| Skeleton, Loading, EmptyState, ErrorState, InlineAlert | `components/States.tsx` | Skeletons match final sizes to avoid layout shift; empty states have inline SVG illustrations |
| PublicShell, AppShell | `components/Shell.tsx` | Public header and footer; recruiter sidebar (off-canvas under 900px), workspace switcher, top-bar search, account menu |
| Top applicants | `components/TopApplicants.tsx` | Score bar 0–1 (`role="meter"`), quoted resume sentence, matched keywords as chips, ranker label |

## Charts

The dashboard draws its charts as inline SVG (no chart library). One series, one
colour, bars with rounded tops, a recessive grid, a hover tooltip and a
screen-reader table of the same numbers. Stage totals use horizontal bars with
the number written beside each.

## Rules

- Use tokens, not raw colours or spacing.
- Every page works at 360px wide with no sideways scroll, in both themes.
- Links inside running text are underlined; colour is never the only signal.
- Skeletons take the size of the content they stand for.
- Keep API calls, validation and behaviour the same as the backend expects.
