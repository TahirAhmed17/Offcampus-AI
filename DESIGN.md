# Design System: Offcampus

Structured per the Stitch `design-md` format; direction chosen per `gemini-frontend-design` (one committed, tailored direction; no generic AI-dashboard tropes).

## 1. Visual Theme & Atmosphere
**"Editorial dossier."** Calm, credible, premium: a case file a founder would actually read. Warm paper, near-black ink, generous whitespace, hairline rules instead of heavy boxes. One accent colour, reserved for primary action and positive state. Motion lives only where work is happening (the agent graph pulse); everything else is still.

## 2. Color Palette & Roles
| Token | Hex | Role |
|---|---|---|
| `--paper` | `#F6F3EC` | Page background (warm paper) |
| `--paper-2` | `#EFEADF` | Subtle fills, board columns, tags |
| `--card` | `#FFFDF8` | Raised surfaces |
| `--ink` | `#16140F` | Primary text, dark buttons, rules |
| `--ink-2` | `#3A362D` | Body copy |
| `--muted` | `#6B665B` | Secondary text (AA on paper) |
| `--line` / `--line-2` | `#E2DCCF` / `#CFC7B6` | Hairlines, input borders |
| `--accent` | `#1F5C3F` | Deep "signal green": primary CTA, matched skills, high fit |
| `--accent-soft` | `#E3EEE6` | Accent tint backgrounds |
| `--warn` / `--warn-soft` | `#8A4B00` / `#F6E9D6` | Missing skills, low fit, notices |
| `--yc` | `#B4480F` | YC batch tag only |

## 3. Typography Rules
- **Display:** Instrument Serif, used tight (`-0.025em`) and large (44–92px). Italic plus accent for the single emphasized word.
- **UI and body:** Inter 400/500/600, 15px base, 1.55 line height.
- **Data:** JetBrains Mono for eyebrows (uppercase, `0.12em` tracking), scores, the agent feed and URLs.

## 4. Component Stylings
- **Buttons:** 10px radius. Ink (default), accent (primary conversion) and ghost (hairline). A 1px lift on hover.
- **Cards:** card fill, 1px line border, soft long shadow, 10px radius.
- **Role rows:** list rows separated by hairlines, not cards, so they read like a ledger. The fit score is set in the serif face.
- **Agent graph:** dots with dashed edges. States are idle, active (pulsing accent), done (soft accent) and skipped (struck through).
- **Agent feed:** an ink terminal panel, colour-coded by event kind (tool blue, decision amber).

## 5. Layout Principles
- 1180px max width, 24px gutters, 40px section rules.
- Asymmetric hero (1.25 : 0.9) with a live-data ticker.
- Case view: a sticky 360px workflow rail beside the output column; it collapses to one column below 900px.
- Accessibility (`a11y-debugging` checklist): skip link, visible focus rings, ARIA live regions for the feed and toasts, labelled filters, `prefers-reduced-motion`, AA contrast.
- Modern platform (`modern-web-guidance`): `color-mix()`, View Transitions, `text-wrap: pretty`, no build step.
