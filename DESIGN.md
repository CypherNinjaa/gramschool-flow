# DESIGN.md — Architectural Academic Studio

## Visual Direction
An architectural drafting-studio aesthetic tailored for high-density school operations: crisp porcelain grounds, pure white working sheets, razor-sharp 1px slate rules, bold cobalt action clarity, and structured 6-color subject edge bars on the visual timetable canvas.

## Anti-Cliché Rules
- No warm cream (`#F4F1EA`) + terracotta (`#D97757`) cliché.
- No identical drop-shadow SaaS cards or decorative background gradients.
- No tracked ALL-CAPS eyebrow labels above every heading.
- No middle-dot metadata chains (`A · B · C`) or decorative `→` button arrows.
- No repetitive fade-up entrance animations on every element.

## Color System
- **Porcelain Ground:** `#F7F8FA`
- **Drafting Sheet Surface:** `#FFFFFF`
- **Subtle Elevated Surface:** `#F1F5F9`
- **Slate Ink Primary:** `#0F172A`
- **Slate Ink Secondary:** `#475569`
- **Slate Muted:** `#64748B`
- **Structural Border:** `#E2E8F0`
- **Primary Brand Accent (Academic Cobalt):** `#1D4ED8` (hover `#1E40AF`, tint `#EFF6FF`)
- **Semantic Present / Free:** `#047857` / `#ECFDF5`
- **Semantic Absent / Conflict:** `#BE123C` / `#FFF1F2`
- **Semantic Pending / Late:** `#B45309` / `#FFFBEB`

### Subject Accent Spectrum (3px Left Accent Bar + Tinted Sheet)
- `cobalt`: `#1D4ED8` / `#EFF6FF`
- `teal`: `#0F766E` / `#F0FDFA`
- `plum`: `#6D28D9` / `#F5F3FF`
- `ochre`: `#B45309` / `#FFFBEB`
- `forest`: `#15803D` / `#F0FDF4`
- `coral`: `#BE123C` / `#FFF1F2`

## Typography
- **Display / Headings:** `Bricolage Grotesque` (`500`, `600`, `700`), tracking `-0.025em`.
- **UI & Tables:** `DM Sans` (`400`, `500`, `600`), `font-variant-numeric: tabular-nums` for times, dates, roll numbers, and metrics.
- **Line Lengths:** Prose/helper text capped below `80ch`. Active voice everywhere (`Save schedule`, `Mark absent`, `Export PDF`).

## Component & Motion Stack
- **Radix UI + shadcn-style primitives:** Accessible Dialog, Select, Popover, Tabs, DropdownMenu, Tooltip, Switch.
- **cmdk:** `Ctrl+K` / `Cmd+K` global command palette.
- **Vaul:** Responsive slide/bottom drawers for mobile navigation and quick detail inspection.
- **Sonner:** Tactile toast notifications with crisp action/conflict feedback.
- **GSAP (`gsap` + `@gsap/react` + `Flip`):** Single workspace entry reveal (`< 320ms`), physical `Flip` layout reflow on Schedule Canvas slot moves/filters, horizontal Conflict Shake on rejected drops, strict `gsap.matchMedia()` reduced-motion support.
- **Motion (`motion/react`) + `@formkit/auto-animate`:** Spring tab underline indicators and smooth list filtering/insertion.
