# GramSchool Flow — Product Context

## Purpose
Offline-first bilingual (**Hindi** and **English**) classroom register, weekly lesson planner, and attendance tracker for rural Indian primary and upper-primary schools (Grades 1–8).

## Primary Audience
- **Classroom Teachers:** Often managing multi-grade classrooms (e.g., Grades 1–2 Combined, Grades 4–5 Combined) on entry-level Android phones in bright daylight and intermittent 2G/3G coverage.
- **Headmasters:** Reviewing school-wide attendance trends, following up with guardians after 3+ consecutive student absences, and auditing offline sync conflicts.

## Core Workflows
1. **Daily Roll Call (`/attendance`):** One-tap `48px` mobile attendance marking saved locally to IndexedDB (`Dexie.js`) and synced automatically via `/api/sync/batch` when signal returns.
2. **Weekly Lesson Planning (`/lessons`):** Monday–Saturday bilingual schedules built around low-cost local classroom aids (pebbles, neem sticks, slate and chalk), with monotonic progression (`Draft -> Scheduled -> In Progress -> Completed`).
3. **Classroom Feedback & Inbox (`/feedback`, `/notifications`):** Offline-capable teacher reflections, automated daily feedback reminders, and headmaster attendance digests.
4. **Attendance Reports (`/analytics`):** Daily attendance trend chart, ranked class breakdown, 3+ day consecutive absence alerts with direct `tel:` guardian contact, and Excel-compatible UTF-8 CSV export.

## UX & Copy Constraints
- **Bilingual Native:** Instant `हिन्दी / EN` switching persisted locally and on the server.
- **Plain Teacher Language:** Avoid engineering jargon (`n8n`, `webhook`, `simulated`) in visible UI copy; name actions by what teachers do (`Save`, `Sync`, `Offline test`).
- **Devanagari Legibility:** Minimum `12px` metadata, `14–16px` body, generous `line-height: 1.65` so vowel *matras* never clip.
