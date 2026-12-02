# GramSchool Flow — Design System (`unslop` + `Impeccable`)

*Attribution: Visual craft guidelines adapted from Damir Sokolovsky's `unslop` ([@heydamir](https://x.com/heydamir), CC BY 4.0) and Paul Bakaus's `Impeccable` design framework.*

## Direction
- **Product:** An offline-first bilingual (Hindi and English) classroom register, weekly lesson planner, and attendance tracker for rural Indian primary school teachers and headmasters.
- **Character:** Grounded, legible, warm, steady.
- **World:** A village school desk in morning daylight — warm handmade register paper, ruled ledger margins, slate-green blackboard ink, and chalk dust.
- **Moments:**
  1. The ruled daily roll-call register with `IBM Plex Mono` tabular roll numbers and tactile `48px` attendance buttons.
  2. The wide daily attendance trend chart paired beside a narrow ranked class-attendance list on `/analytics`.
- **Signature:** Ruled register ledger numbering (`01`, `02`, `03` in `IBM Plex Mono` tabular numerals with a crisp `2px` blackboard ledger rule on active items) and a single quiet live sync status dot.

---

## Color System (Warm Ledger Ramp + 1 Brand Accent)

| Role | Token | Hex | Usage |
| :--- | :--- | :--- | :--- |
| Page canvas | `chalk` | `#F7F4EE` | Warm register paper background |
| Card & sidebar surface | `paper` | `#FDFBF7` | Cards, navigation rail, top bar |
| Raised control / hover | `raised` | `#EFE9DF` | Active nav row, segmented control track, tags |
| Hairline border | `stoneRule` | `#E3DDD2` | Quiet dividers and card outlines |
| Primary text | `ink` | `#1F1B16` | Headings, body copy, primary labels |
| Secondary text | `inkSecondary` | `#5E554A` | Descriptions, subtitles, guardian details |
| Muted meta & icons | `mutedStone` | `#7B7266` | Captions, roll indices, `16px` icons |
| Brand accent | `blackboard` | `#18362B` | Primary CTA button, `2px` active ledger border, chart stroke |
| Brand accent hover | `blackboardSoft` | `#122920` | Primary button hover |
| Positive semantic | `river` / `riverSoft` | `#15803D` / `#ECFDF3` | Online status dot, `Present` active state |
| Warning semantic | `marigold` / `marigoldSoft` | `#B45309` / `#FEF6E7` | Offline/pending indicator, `Late` active state |
| Alert semantic | `terracotta` / `terracottaSoft` | `#B91C1C` / `#FEF2F2` | `Absent` active state, 3+ day absence flag |

---

## Typography & Hierarchy
- **Interface & Devanagari:** `Instrument Sans` paired with `Noto Sans Devanagari`
- **Tabular Figures & Roll Numbers:** `IBM Plex Mono` (`font-variant-numeric: tabular-nums`)
- **Weights:** `400` and `500` everywhere; `600` reserved strictly for rare primary emphasis. Zero `700`–`900` headings, zero italic emphasis, zero tracked `ALL-CAPS` labels.

---

## Spacing, Radii, Icons & Motion
- **4px Grid:** All padding, margins, gaps, and heights use multiples of `4px` (`4, 8, 12, 16, 20, 24, 32, 48`). Touch targets remain `>= 48px` (`min-h-[48px]`).
- **Nested Radii:** Panels/Modals `16px`, Cards `12px`, Controls/Buttons/Inputs `8px`, Tags/Segmented active items `6px`.
- **Icons:** `lucide-react` exclusively (`16px` / `w-4 h-4`, `strokeWidth={1.5}`), inheriting text color in fixed-width slots. Zero emojis or `Sparkles` icons.
- **Motion:** Single curve `cubic-bezier(0.22, 1, 0.36, 1)` (`150ms` transitions for color/border/opacity/transform; `280ms` subtle page enter; zero `animate-pulse`/`animate-ping` or `transition-all`).
