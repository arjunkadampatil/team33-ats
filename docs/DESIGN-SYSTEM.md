# Design system

Every page of the team-33 hiring app uses the values below. They live as CSS
variables in `services/core/app/globals.css`, and the shared parts in
`services/core/app/components/` use only those variables. A live preview of
everything on this page is at `/design`.

The app is used by recruiters all day, so it stays calm and plain: a light
background, white cards, one strong colour for actions, and colour for meaning
only (status and stage).

## Colours

| Token | Value | Use |
| --- | --- | --- |
| `--color-primary` | `#4F46E5` | Primary buttons, links, the active nav item |
| `--color-primary-hover` | `#4338CA` | Primary button on hover |
| `--color-primary-soft` | `#EEF2FF` | Light highlight behind selected or active items |
| `--color-bg` | `#F8FAFC` | Page background |
| `--color-surface` | `#FFFFFF` | Cards, the header, forms |
| `--color-border` | `#E2E8F0` | Borders of cards, inputs and the header |
| `--color-text` | `#0F172A` | Main text |
| `--color-text-muted` | `#64748B` | Secondary text, labels, hints |
| `--color-success` | `#16A34A` | Success messages, the hired stage |
| `--color-warning` | `#D97706` | Warnings, the offer stage |
| `--color-danger` | `#DC2626` | Errors, the rejected stage, sign out |

### Application stages

Each stage keeps one colour everywhere it appears (badges, column headers).

| Stage | Token | Value |
| --- | --- | --- |
| applied | `--stage-applied` | `#64748B` |
| screening | `--stage-screening` | `#0284C7` |
| interview | `--stage-interview` | `#9333EA` |
| offer | `--stage-offer` | `#D97706` |
| hired | `--stage-hired` | `#16A34A` |
| rejected | `--stage-rejected` | `#DC2626` |

## Typography

- Font: the system font stack, `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`. Nothing is downloaded, so text shows at once.
- Weights: 400 for body text, 600 for headings, buttons and labels.
- Line height: 1.5 for body text, 1.25 for headings.

| Token | Size | Use |
| --- | --- | --- |
| `--text-xs` | 12px | Badges, small hints |
| `--text-sm` | 14px | Labels, table text, secondary text |
| `--text-md` | 16px | Body text, inputs, buttons |
| `--text-lg` | 20px | Card titles |
| `--text-xl` | 24px | Page titles |
| `--text-2xl` | 32px | The sign-in heading |

## Spacing

All spacing is a multiple of 4px.

| Token | Value |
| --- | --- |
| `--space-1` | 4px |
| `--space-2` | 8px |
| `--space-3` | 12px |
| `--space-4` | 16px |
| `--space-6` | 24px |
| `--space-8` | 32px |

Page content is at most 1100px wide and centred, with 24px of padding at the sides.

## Shape, shadow and border

| Token | Value | Use |
| --- | --- | --- |
| `--radius-sm` | 6px | Buttons, inputs, badges |
| `--radius-md` | 10px | Cards |
| `--border` | `1px solid var(--color-border)` | Cards, inputs, the header |
| `--shadow-card` | `0 1px 3px rgba(15, 23, 42, 0.08)` | Cards |
| `--focus-ring` | `0 0 0 3px #C7D2FE` | Keyboard focus on buttons, inputs and links |

## Shared parts

| Part | File | Notes |
| --- | --- | --- |
| Button | `components/Button.tsx` | `primary`, `secondary` or `danger`; shows "Please wait..." while `loading` |
| Input | `components/Input.tsx` | Label above, error text below in `--color-danger` |
| Card | `components/Card.tsx` | Surface, border, `--radius-md`, `--shadow-card` |
| Job board | classes `board`, `board-column`, `board-cards` | One column per stage, in stage order, with the stage badge and a count; columns wrap on narrow screens |
| Loading, EmptyState, ErrorState | `components/States.tsx` | Every page that loads data shows one of these while it has no rows to show |
| Stage badge | class `badge stage-<name>` | Text in the stage colour on a light tint |
| List | class `list` | A list of cards with `--space-3` between them |
| Pager | class `pager` | Previous and Next buttons (`secondary`), right-aligned |

## Rules

- Use the tokens, never a raw colour or pixel value in a page.
- Every page that loads data shows a loading state, an empty state and an error state.
- One primary button per form or section. Destructive actions use `danger`.
