# Design System: Offcampus

Structured per the Stitch `design-md` format; direction chosen per `gemini-frontend-design` (one committed, tailored direction; no generic AI-dashboard tropes).

## 1. Visual Theme & Atmosphere
**"Midnight cobalt and electric lime."** A blue-black night stage for the 3D talent globe (students in lime, startups in apricot, live arcs between them), then bone-white editorial sections with a cobalt action colour. A serif display face gives it a premium, human feel; mono labels make it read as precise and data-driven. Motion lives where work is happening: the globe, the scroll story and the live agent graph. Everything is still when reduced motion is on.

## 2. Color Palette & Roles
| Token | Hex | Role |
|---|---|---|
| `--night` | `#080A16` | Hero, CTA band and footer on the landing page |
| lime (signal) | `#CFFF45` | On dark only: primary CTA, live dots, emphasized word, student nodes |
| apricot | `#FF7A45` | Startup and company nodes in the globe; YC tags (`--yc` `#C2410C` on light) |
| `--paper` / `--paper-2` | `#F3F1EA` / `#E9E7DF` | Light sections (bone) |
| `--card` | `#FDFCF8` | Raised surfaces |
| `--ink` / `--ink-2` | `#0D0F1C` / `#2E3142` | Text, dark buttons, the agent trace panel |
| `--muted` | `#5C5F72` | Secondary text (AA on paper) |
| `--accent` | `#3340FF` | Cobalt: actions, matched skills, progress, high fit on light |
| `--accent-soft` | `#E6E8FF` | Accent tint |
| `--warn` / `--warn-soft` | `#A3360F` / `#FDE6DB` | Missing skills, low fit |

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
