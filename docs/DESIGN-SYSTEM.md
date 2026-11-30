# Design system

Every page of the team-33 hiring app uses the values below. They live as CSS
variables in `services/core/app/globals.css`. Shared components use these tokens
so the app stays consistent.

The visual direction is calm, modern and human-centered: warm neutral backgrounds,
white surfaces, deep teal actions, muted sage accents, readable charcoal text,
subtle borders and restrained shadows.

## Colours

| Token | Value | Use |
|---|---|---|
| `--color-primary` | `#205C50` | Primary actions, links, active navigation |
| `--color-primary-hover` | `#17483F` | Primary action hover |
| `--color-primary-active` | `#123D35` | Pressed primary actions |
| `--color-primary-soft` | `#E7F1EC` | Selected and highlighted surfaces |
| `--color-bg` | `#F6F7F3` | Warm page background |
| `--color-surface` | `#FFFFFF` | Cards, forms, header |
| `--color-surface-muted` | `#F0F3EF` | Secondary surface |
| `--color-border` | `#E3E9E3` | Default borders |
| `--color-border-strong` | `#D1DCD4` | Emphasized borders |
| `--color-text` | `#202C29` | Main text |
| `--color-text-muted` | `#65736D` | Secondary text |
| `--color-text-subtle` | `#8A9690` | Muted supporting text |
| `--color-success` | `#347653` | Success feedback |
| `--color-success-soft` | `#E8F2E9` | Success backgrounds |
| `--color-warning` | `#91651C` | Warning feedback |
| `--color-warning-soft` | `#F4EED8` | Warning backgrounds |
| `--color-danger` | `#B65E4B` | Errors and destructive actions |
| `--color-danger-soft` | `#F3E1D8` | Error backgrounds |
| `--color-info` | `#3E6F83` | Informational feedback |
| `--color-info-soft` | `#E3EEF2` | Info backgrounds |

## Application stages

Each application stage has its own readable foreground colour and soft background.
Keep the mapping consistent wherever stage badges or stage controls are used.

| Stage | Token | Foreground | Soft background |
|---|---|---|---|
| Applied | `--stage-applied` | `#64736D` | `#EDF0ED` |
| Screening | `--stage-screening` | `#477B8E` | `#E5F0F3` |
| Interview | `--stage-interview` | `#776B98` | `#EEEAF5` |
| Offer | `--stage-offer` | `#98732B` | `#F4EED8` |
| Hired | `--stage-hired` | `#347653` | `#E8F2E9` |
| Rejected | `--stage-rejected` | `#B65E4B` | `#F3E1D8` |

## Typography

- Font: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`.
- No external fonts are downloaded.
- Weight 400 for body text and 600 for headings, buttons and labels.
- Body line height: 1.5; heading line height: 1.25.

| Token | Size | Use |
|---|---|---|
| `--text-xs` | 12px | Compact hints and feedback |
| `--text-sm` | 14px | Labels and secondary text |
| `--text-md` | 16px | Body, inputs, buttons |
| `--text-lg` | 20px | Section headings |
| `--text-xl` | 24px | Page headings |
| `--text-2xl` | 32px | Large headings |

## Spacing

All spacing is based on a 4px rhythm.

| Token | Value |
|---|---|
| `--space-1` | 4px |
| `--space-2` | 8px |
| `--space-3` | 12px |
| `--space-4` | 16px |
| `--space-6` | 24px |
| `--space-8` | 32px |

Page content is centred with a maximum width of 1100px and 24px side padding.
On small screens, containers use 16px side padding.

## Shape, shadow and border

| Token | Value | Use |
|---|---|---|
| `--radius-sm` | 8px | Buttons and inputs |
| `--radius-md` | 12px | Cards and standard containers |
| `--radius-lg` | 14px | Larger containers |
| `--radius-xl` | 16px | Dialogs and floating panels |
| `--border` | `1px solid var(--color-border)` | Shared border |
| `--shadow-card` | `0 2px 8px rgba(32, 44, 41, 0.045)` | Cards |
| `--shadow-hover` | `0 5px 14px rgba(32, 44, 41, 0.075)` | Hover elevation |
| `--shadow-floating` | `0 12px 32px rgba(32, 44, 41, 0.11)` | Floating elements |
| `--focus-ring` | `0 0 0 3px rgba(32, 92, 80, 0.18)` | Keyboard focus |

## Shared parts

| Part | File | Notes |
|---|---|---|
| Button | `components/Button.tsx` | `primary`, `secondary` or `danger`; preserves loading/disabled states |
| Input | `components/Input.tsx` | Label above, error text below |
| Card | `components/Card.tsx` | White surface, border, medium radius, subtle shadow |
| Job board | `board`, `board-column`, `board-cards` | Columns per stage, responsive wrapping |
| Loading, EmptyState, ErrorState | `components/States.tsx` | Existing loading, empty and error feedback |
| Stage badge | `badge stage-<name>` | Stage colour with soft tint |
| List | `list` | Cards spaced with shared spacing |
| Pager | `pager` | Right-aligned Previous and Next controls |
| Top applicants | `components/TopApplicants.tsx`, `top-applicants`, `top-list`, `top-rank`, `top-quote`, `top-term` | A ranked shortlist on the job page: rank, name, stage badge, match percentage, a sentence quoted from the resume and the matched words |

## Rules

- Use design tokens instead of introducing repeated raw colours or spacing values.
- Keep existing pages, content, routes, API calls and interaction behaviour unchanged.
- Preserve the current button variants and input validation.
- Use colour for emphasis and meaning, not decoration.
- Keep hover effects subtle and focus states visible.
- Maintain responsive layouts and prevent horizontal overflow.
