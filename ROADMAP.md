# School Management System — Complete Reset & Execution Roadmap

> **Status:** Awaiting User Approval (`ROADMAP.md` only — no source files have been reset or modified yet)  
> **Workspace:** `D:\gramschool-flow` (Git remote `CypherNinjaa/gramschool-flow` preserved)  
> **Stack:** MongoDB + Mongoose · Express.js (Node ESM) · React 18 + TypeScript + Vite + Tailwind CSS · GSAP (`@gsap/react`, `Flip`) · `@dnd-kit`

---

## 1. Project Reset Strategy & Product Vision

### Clean-Slate Reset Strategy
Upon approval of this roadmap, we will perform a **clean workspace reset** inside `D:\gramschool-flow`:
- **Preserve:** `.git/` (remote `https://github.com/CypherNinjaa/gramschool-flow.git`), `.gitignore`, and this approved `ROADMAP.md`.
- **Wipe:** All legacy rural-ledger / n8n / Dexie / old UI code (`client/`, `server/`, `n8n/`, `docs/`, old `PRODUCT.md`, `DESIGN.md`, `README.md`, `docker-compose.yml`, `vercel.json`, `package.json`).
- **Rebuild from zero:** A dedicated, modern, studio-grade **School Management System** engineered specifically around Admin authority, conflict-free visual scheduling, strict Class Teacher-only attendance, and one-click CSV/PDF reporting.

### Product Principles
1. **Admin-First Authority:** The Admin sits at the top of the hierarchy — creating and governing Schools, Classes, Subjects, Teachers (with credentials, block/deactivate/delete controls), Students, and Master Schedules, with full visibility into attendance compliance across every class.
2. **Strict Class Teacher Attendance Rule:** A Teacher may be assigned as Class Teacher of **at most one class**, and **only that Class Teacher** can take or update daily attendance for that class. Subject-only teachers see their teaching timetable but cannot mark attendance.
3. **Conflict-Proof Visual Scheduling:** Admin builds weekly (`Mon`–`Sun`) class schedules visually on an interactive drag-and-drop and click-to-assign canvas with real calendar dates, protected in real time (and atomically on the server) against cross-class teacher double-booking and intra-class time overlaps.
4. **Admin & Teacher Authentication Only:** Zero student login accounts or student auth portals; students exist strictly as managed school roster records.
5. **Audit-Ready Exports:** Dedicated Export buttons for both Attendance data and Class Schedule charts in UTF-8 `.csv` and landscape print-ready `.pdf`.

---

## 2. Design & Skill Architecture (`Impeccable` + `Anthropic frontend-design` + `GSAP Skills` + Studio UI Stack)

### 2.1 Skills & Studio UI Libraries
1. **Impeccable (`pbakaus/impeccable`)** — `npx skills add pbakaus/impeccable`
   - Primary mode: **Operate** (frequent administrative & classroom actions visible without hunting).
   - Workflow commands: `shape`, `init` (`PRODUCT.md`), `document` (`DESIGN.md`), `layout`, `typeset`, `colorize`, `animate`, `critique`, `audit`, `harden`, `polish`.
2. **GSAP Official Skills (`greensock/gsap-skills`)** — `npx skills add https://github.com/greensock/gsap-skills`
   - Enforces official `@gsap/react` (`useGSAP`), `Flip` layout transitions, deterministic context cleanup, and `gsap.matchMedia()` for `prefers-reduced-motion`.
3. **Anthropic `frontend-design`** (installed at `C:\Users\Vikash\.agents\skills\frontend-design\SKILL.md`)
   - Enforces opinionated aesthetic direction, typographic discipline (`< 80ch`), restraint, active-voice UI copy, and elimination of templated AI defaults.
4. **Accessible & Tactile UI Primitive Stack (User-Requested Enhancements):**
   - **`shadcn/ui` + `@radix-ui/react-*` primitives:** Dialog, Select, Popover, Tabs, Tooltip, DropdownMenu, Switch for studio-grade keyboard accessibility and crisp overlay behavior.
   - **`cmdk` (`dip/cmdk`):** Global `Ctrl+K` / `Cmd+K` Command Palette to jump directly to any Class, Teacher, Student, Schedule Canvas, Attendance Register, or Export action.
   - **`sonner` (`emilkowalski/sonner`):** Tactile stacked toast notifications for schedule confirmations, conflict rejections, attendance saves, and exports.
   - **`vaul` (`emilkowalski/vaul`):** Silky slide-over / mobile drawers for responsive navigation and quick slot/student inspection.
   - **`motion` (`motion/react`) + `@formkit/auto-animate`:** Spring-physics active tab indicators, smooth modal presence, and zero-jitter list filtering/insertion on teacher & student tables.
   - **Curated OriginUI / Motion Primitives Craft Patterns:** Precision segmented controls, crisp hairline inputs, and restrained micro-feedback without clutter.

### 2.2 Anti-Cliché Design Contract
To directly fix the flaws of the previous interface, the new UI strictly forbids:
- **NO** warm cream `#F4F1EA` + terracotta `#D97757` palette.
- **NO** generic equal-height SaaS card grids wrapped in identical `rgba(0,0,0,0.1)` shadows.
- **NO** tracked ALL-CAPS eyebrow labels above every heading.
- **NO** `A · B · C` middle-dot metadata strings or decorative `→` arrows on buttons.
- **NO** repetitive fade-and-slide-up animations on every card.

### 2.3 Visual Identity — "Architectural Academic Studio"
A crisp, high-contrast, drafting-table aesthetic inspired by precision academic timetables and architectural schedules.

#### Color Tokens
| Role | Token | Hex | Usage |
| :--- | :--- | :--- | :--- |
| Ground | `--bg-ground` | `#F7F8FA` | Porcelain app canvas |
| Surface | `--bg-surface` | `#FFFFFF` | Drafting sheets, timetable grid, inspector drawers |
| Ink Primary | `--ink-primary` | `#0F172A` | Slate Ink headings, primary data, table rows |
| Ink Secondary | `--ink-secondary` | `#475569` | Secondary labels, timestamps, teacher roles |
| Hairline Border | `--border-subtle` | `#E2E8F0` | Structural grid lines & 1px dividers |
| Brand Cobalt | `--accent-cobalt` | `#1D4ED8` | Primary CTAs, active nav indicator, selection focus |
| Cobalt Hover / Tint | `--accent-cobalt-hover` / `--accent-soft` | `#1E40AF` / `#EFF6FF` | Hover states & selected slot highlight |
| Present / Available | `--state-ok` / `--state-ok-bg` | `#047857` / `#ECFDF5` | Present status, attendance submitted, free teacher slot |
| Absent / Conflict | `--state-err` / `--state-err-bg` | `#BE123C` / `#FFF1F2` | Absent status, blocked teacher, overlap conflict |
| Pending / Late | `--state-warn` / `--state-warn-bg` | `#B45309` / `#FFFBEB` | Pending attendance submission, late mark |

**6-Color Subject Accent Spectrum** (crisp `3px` left accent border on timetable blocks):
- Cobalt `#1D4ED8` · Teal `#0F766E` · Plum `#6D28D9` · Ochre `#B45309` · Forest `#15803D` · Coral `#BE123C`

#### Typography
- **Display / Headings:** `Bricolage Grotesque` (weights `500`, `600`, `700`; tight `-0.025em` tracking).
- **Operational UI / Tables:** `DM Sans` (weights `400`, `500`, `600`) with `font-variant-numeric: tabular-nums` on all time ranges (`09:00–10:00`), dates, and attendance counts.
- **Readability:** Prose and helper copy constrained to `< 80ch`; active-voice button labels (`Save schedule`, `Mark absent`, `Export CSV`).

### 2.4 Layout & ASCII Wireframes

#### 1. Admin Shell & Command Overview (Attendance Compliance Radar + School Pulse)
```text
+------------------+-------------------------------------------------------------------+
|  GRAM SCHOOL     |  [ School: Oakridge High v ]   [ Date: Dec 4, 2026 ]   [Admin]    |
+------------------+-------------------------------------------------------------------+
|  Overview        |  School Pulse                                [ Export Attendance ]|
|  Schedule Canvas |  +--------------------+ +--------------------+ +------------------+ |
|  Attendance      |  | Active Classes  12 | | Present Today 94%  | | Pending Roll   2 | |
|  Teachers        |  +--------------------+ +--------------------+ +------------------+ |
|  Classes & Subj  |                                                                   |
|  Students        |  Today's Attendance Compliance (Who Took vs. Pending)             |
|  School Settings |  +---------------------------------------------------------------+ |
|                  |  | Class      | Class Teacher  | Status      | Marked | Action  | |
|                  |  | Grade 1-A  | R. Sharma      | Submitted   | 28/30  | View    | |
|                  |  | Grade 2-B  | P. Nair        | Not Taken   | 0/32   | Remind  | |
|                  |  +---------------------------------------------------------------+ |
+------------------+-------------------------------------------------------------------+
```

#### 2. Visual Drag-and-Drop Timetable Studio
```text
+--------------------------------------------------------------------------------------+
| Schedule Canvas   Class: [ Grade 2-B v ]   Week: [<] Dec 7 – Dec 13, 2026 [>] [Export]|
+------------------------+-------------------------------------------------------------+
| FACULTY & SUBJECT DOCK |  Time   | Mon 7   | Tue 8   | Wed 9   | Thu 10  | ... | Sun |
| [Search teachers...]   +---------+---------+---------+---------+---------+-----+-----+
|                        | 09:00 - | Math    | English | Math    | Science |     |     |
| :: A. Verma (Math)     | 10:00   | A.Verma | S. Rao  | A.Verma | K. Das  |     |     |
|    Load: 14h / wk      +---------+---------+---------+---------+---------+-----+-----+
|                        | 10:00 - | [DRAG]  | [BUSY!] | Click   |         |     |     |
| :: S. Rao (English)    | 11:00   | Drop ok | A.Verma | to      |         |     |     |
|    Busy Mon 10-11 (G1) |         |         | in G1-A | assign  |         |     |     |
|                        +---------+---------+---------+---------+---------+-----+-----+
| [Subject Tags]         | 11:00 - |         |         |         |         |     |     |
| [Math] [Sci] [Eng]     | 12:00   |         |         |         |         |     |     |
+------------------------+-------------------------------------------------------------+
  * Click any day/time cell -> opens Assign Slot Popover (Teacher, Subject, Start/End)
  * Dragging a teacher immediately highlights BUSY slots in red across all Mon-Sun cells
```

#### 3. Class Teacher Attendance Register
```text
+--------------------------------------------------------------------------------------+
| My Class Register: Grade 1-A (Class Teacher: R. Sharma)   Date: [ Dec 4 ]  [Export]  |
+--------------------------------------------------------------------------------------+
| Roll # | Student Name        | Attendance Status              | Note                 |
| 01     | Aarav Kulkarni      | [ Present ] [ Absent ] [ Late ]|                      |
| 02     | Diya Deshmukh       | [ Present ] [ Absent ] [ Late ]| Medical leave        |
+--------------------------------------------------------------------------------------+
| Summary: 28 Present · 1 Absent · 1 Late                      [ Save Attendance ]     |
+--------------------------------------------------------------------------------------+
```

### 2.5 GSAP Motion Choreography Plan
1. **Single Orchestrated Entry:** One clean workspace reveal (`< 350ms`, `power3.out`) on route mount — never scattered stagger animations on every card.
2. **GSAP `Flip` Reflow:** When dragging, dropping, swapping, or filtering timetable blocks on the Schedule Canvas, `Flip.from()` smoothly animates grid cells into their new positions.
3. **Conflict Shake & Crimson Ring:** Attempting to drop or assign a teacher into an overlapping slot triggers a subtle horizontal `x: [-6, 6, -4, 4, 0]` shake (`0.28s`) with a crisp `#BE123C` border flash and inline conflict explanation (`"A. Verma is already teaching Grade 1-A on Mon 10:00–11:00"`).
4. **Drawer & Register Micro-Feedback:** Smooth `y`/`opacity` slide-over inspector drawer and tactile status-pill transition when marking Present/Absent/Late.
5. **Accessibility (`gsap.matchMedia()`):** Automatically disables transform motion when `prefers-reduced-motion: reduce` is active.

---

## 3. Role-Based Access Control (STRICT — Admin & Teacher Only)

> **No Student Login:** Students have no email/password, no JWT, and no login page.

| Capability | Admin | Class Teacher (Assigned to 1 Class) | Subject Teacher (No Class Teacher Role) |
| :--- | :---: | :---: | :---: |
| Create / Edit / Switch Schools | Full | Read-only (own school) | Read-only (own school) |
| Create / Edit / Delete Classes | Full | Read-only | Read-only |
| Assign / Reassign Class Teacher (max 1 class per teacher) | Full | Read-only | Read-only |
| Create / Edit / Delete Subjects | Full | Read-only | Read-only |
| Create Teacher ID & Password, Reset Password | Full | No | No |
| Block / Deactivate / Reactivate / Delete Teacher | Full | No | No |
| Add / Edit / Reassign / Delete Students | Full | Read-only (own class roster) | No |
| Create / Drag-and-Drop / Edit Class Schedules | Full | Read-only (view own schedule) | Read-only (view own schedule) |
| View All Classes' Attendance & Compliance Radar | Full | Own assigned class only | No |
| Mark / Submit / Update Daily Attendance | View & Audit (or override if needed, logged) | **Yes — ONLY for own assigned class** | **Blocked (`403`)** |
| Export Attendance & Schedule Data (CSV / PDF) | All classes & teachers | Own class attendance & own timetable | Own timetable only |

**Account Enforcement:** If an Admin sets a teacher's status to `blocked` or `deactivated`, both `POST /api/auth/login` and all authenticated endpoints immediately reject requests with `403 Forbidden` and a clear status message.

---

## 4. Visual Schedule Canvas & Mathematical Conflict Prevention Engine

### 4.1 Class-Scoped Weekly Chart (`Mon`–`Sun`) with Real Calendar Dates
- Top toolbar provides **Class Selector** (`Grade 1-A`, `Grade 2-B`, etc.), **Week Navigator** (`< Prev Week`, `Today`, `Next Week`, and Date Picker), and **View Switcher** (`Class Timetable` vs. `Teacher Load Matrix`).
- Every weekday column (`Mon` through `Sun`) displays its exact calendar date (e.g., `Mon · 7 Dec`, `Tue · 8 Dec`, ..., `Sun · 13 Dec`) so Admin can inspect any calendar week while maintaining the clean recurring/week-aware class timetable.
- **Dual Input Modes:**
  1. **Drag-and-Drop:** Drag a Teacher (with chosen Subject) from the left dock onto any day/time cell, or drag an existing block to another day or time slot.
  2. **Click-to-Assign:** Click any day/time cell (or `+ Add Period` on any day header) to open a clean inline popover selecting **Teacher**, **Subject**, **Start Time**, and **End Time**.

### 4.2 Conflict Detection Rules (Client Preview + Atomic Server `409 Conflict`)
All times are normalized to minutes from midnight (`startMin`, `endMin`, e.g., `10:00 = 600`, `11:00 = 660`, with `endMin > startMin`). Two intervals `[A_start, A_end)` and `[B_start, B_end)` overlap **if and only if**:

```text
A_start < B_end  AND  B_start < A_end
```
*(Back-to-back slots such as `09:00–10:00` and `10:00–11:00` do NOT overlap and are allowed.)*

1. **Rule A — Cross-Class Teacher Conflict:** A teacher **cannot** be assigned to two different classes on the same day during overlapping time intervals (e.g., if Teacher X teaches `Grade 1-A` on Monday `10:00–11:00`, assigning Teacher X to `Grade 2-B` on Monday `10:00–11:00` or `10:30–11:30` is blocked).
2. **Rule B — Intra-Class Double-Booking Conflict:** A single class **cannot** have two teachers or two subjects scheduled at the same overlapping day & time period.
3. **Rule C — Active Teacher Guard:** `blocked` or `deactivated` teachers cannot be scheduled into any new or moved slot.

```mermaid
sequenceDiagram
    actor Admin
    participant Canvas as Schedule Canvas (React + GSAP Flip)
    participant API as Express Conflict Engine
    participant DB as MongoDB (ScheduleSlot)

    Admin->>Canvas: Drag Teacher X onto Grade 2-B (Mon 10:00-11:00)
    Canvas->>Canvas: Check preloaded school availability map
    alt Teacher X busy in Grade 1-A (Mon 10:00-11:00)
        Canvas-->>Admin: Highlight cell Crimson + GSAP Conflict Shake ("Busy in Grade 1-A")
    else Slot looks available
        Admin->>Canvas: Drop / Click Save
        Canvas->>API: POST /api/schedules (or PATCH /api/schedules/move)
        API->>DB: Query overlapping slots for (schoolId, dayOfWeek, teacherId) & (schoolId, dayOfWeek, classId)
        alt Overlap found on server (race condition / stale client)
            API-->>Canvas: 409 Conflict + conflicting class & time
            Canvas-->>Admin: Revert via GSAP Flip + Show Conflict Alert
        else Zero overlap
            API->>DB: Save ScheduleSlot
            API-->>Canvas: 201 Created / 200 OK
            Canvas-->>Admin: Snap block smoothly with GSAP Flip
        end
    end
```

---

## 5. Database Schema & Entity-Relationship Diagram (MongoDB + Mongoose)

```mermaid
erDiagram
    SCHOOL ||--o{ USER : employs
    SCHOOL ||--o{ CLASSROOM : contains
    SCHOOL ||--o{ SUBJECT : defines
    SCHOOL ||--o{ STUDENT : enrolls
    SCHOOL ||--o{ SCHEDULESLOT : schedules
    SCHOOL ||--o{ ATTENDANCERECORD : tracks

    USER ||--o| CLASSROOM : "class teacher of (max 1)"
    CLASSROOM ||--o{ STUDENT : "has students"
    CLASSROOM ||--o{ SCHEDULESLOT : "has periods"
    USER ||--o{ SCHEDULESLOT : "teaches"
    SUBJECT ||--o{ SCHEDULESLOT : "taught in"
    CLASSROOM ||--o{ ATTENDANCERECORD : "daily roll"
    USER ||--o{ ATTENDANCERECORD : "taken by class teacher"

    SCHOOL {
        ObjectId _id PK
        string name
        string code UK
        string address
        string board
        string academicSession
        string workStartTime "default 08:00"
        string workEndTime "default 16:00"
        number defaultSlotMinutes "default 60"
        string[] activeDays "Mon..Sun"
    }

    USER {
        ObjectId _id PK
        ObjectId schoolId FK
        string fullName
        string email UK
        string employeeCode UK
        string passwordHash
        string role "admin | teacher"
        string status "active | blocked | deactivated"
        string phone
    }

    CLASSROOM {
        ObjectId _id PK
        ObjectId schoolId FK
        string name "e.g. Grade 1"
        string section "e.g. A"
        string roomNumber
        string academicYear
        ObjectId classTeacherId FK "unique sparse per school"
    }

    SUBJECT {
        ObjectId _id PK
        ObjectId schoolId FK
        string name
        string code
        string colorToken "cobalt | teal | plum | ochre | forest | coral"
        number weeklyTargetPeriods
    }

    STUDENT {
        ObjectId _id PK
        ObjectId schoolId FK
        ObjectId classId FK
        string rollNumber
        string fullName
        string guardianName
        string guardianPhone
        date dateOfBirth
        string status "active | inactive"
    }

    SCHEDULESLOT {
        ObjectId _id PK
        ObjectId schoolId FK
        ObjectId classId FK
        ObjectId teacherId FK
        ObjectId subjectId FK
        number dayOfWeek "0=Mon .. 6=Sun"
        string startTime "HH:mm"
        string endTime "HH:mm"
        number startMin
        number endMin
        string weekStartDate "optional YYYY-MM-DD override or null for recurring"
    }

    ATTENDANCERECORD {
        ObjectId _id PK
        ObjectId schoolId FK
        ObjectId classId FK
        string date "YYYY-MM-DD"
        ObjectId takenByTeacherId FK
        array entries "studentId, status(present|absent|late), note"
        datetime submittedAt
    }
```

### Key Integrity Indexes
- `ClassRoom`: Unique sparse compound index `{ schoolId: 1, classTeacherId: 1 }` (enforces 1 teacher = max 1 class teacher role).
- `ScheduleSlot`: Compound indexes `{ schoolId: 1, dayOfWeek: 1, teacherId: 1, startMin: 1, endMin: 1 }` and `{ schoolId: 1, dayOfWeek: 1, classId: 1, startMin: 1, endMin: 1 }` for sub-millisecond conflict checks.
- `AttendanceRecord`: Unique compound index `{ classId: 1, date: 1 }` (one canonical register per class per calendar day).
- `Student`: Unique compound index `{ classId: 1, rollNumber: 1 }`.

---

## 6. REST API Contract Overview

| Module | Endpoint | Method | Access | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **Auth** | `/api/auth/login` | `POST` | Public | Admin/Teacher login; rejects `blocked` / `deactivated` with `403` |
| | `/api/auth/me` | `GET` | Auth | Current user profile + assigned class (if Class Teacher) |
| **Schools** | `/api/schools` | `GET`, `POST` | Admin | List / create schools |
| | `/api/schools/:id` | `PATCH` | Admin | Update school name, session, working hours, active days |
| **Teachers** | `/api/teachers` | `GET`, `POST` | Admin | List teachers with load & assigned class; create teacher ID + password |
| | `/api/teachers/:id` | `PATCH`, `DELETE` | Admin | Update teacher profile or permanently delete teacher (clears/guards slots) |
| | `/api/teachers/:id/status` | `PATCH` | Admin | Set `active` / `blocked` / `deactivated` |
| | `/api/teachers/:id/reset-password` | `PATCH` | Admin | Admin resets teacher password |
| **Classes** | `/api/classes` | `GET`, `POST` | Auth / Admin | List classes (Teacher sees relevant classes); Admin creates class |
| | `/api/classes/:id` | `PATCH`, `DELETE` | Admin | Edit or delete class |
| | `/api/classes/:id/class-teacher` | `PATCH` | Admin | Assign/unassign Class Teacher (enforces max 1 class per teacher) |
| **Subjects** | `/api/subjects` | `GET`, `POST` | Auth / Admin | List or create subjects with color tokens |
| | `/api/subjects/:id` | `PATCH`, `DELETE` | Admin | Update or delete subject |
| **Students** | `/api/students` | `GET`, `POST` | Auth / Admin | List students (filtered by class); Admin adds student |
| | `/api/students/:id` | `PATCH`, `DELETE` | Admin | Update/reassign student or delete student |
| **Schedules** | `/api/schedules` | `GET`, `POST` | Auth / Admin | Query by `classId`, `teacherId`, or `schoolId`; Admin creates slot with conflict check |
| | `/api/schedules/availability` | `GET` | Admin | Full Mon–Sun busy/free matrix for live drag-and-drop radar |
| | `/api/schedules/:id/move` | `PATCH` | Admin | Drag-and-drop move/resize with atomic `409` conflict validation |
| | `/api/schedules/:id` | `DELETE` | Admin | Remove slot from timetable |
| | `/api/schedules/export` | `GET` | Auth | Download `.csv` timetable (class, all classes, or teacher scope) |
| **Attendance** | `/api/attendance` | `GET`, `POST` | Auth | Get class register by date; **only assigned Class Teacher** (or Admin override) can `POST` |
| | `/api/attendance/compliance` | `GET` | Admin | Daily board showing every class: Taken vs. Not Taken + teacher attribution |
| | `/api/attendance/summary` | `GET` | Admin / CT | Range analytics (daily/weekly attendance %, absentee list) |
| | `/api/attendance/export` | `GET` | Admin / CT | Download `.csv` attendance report (class or school-wide, date/range) |

---

## 7. Export Specifications (Attendance & Class Schedules)

1. **Attendance Export (`.csv` & Print-Ready `.pdf`)**
   - **CSV:** UTF-8 with BOM (`\uFEFF`) so Hindi/English names open cleanly in Excel; columns include `School, Date, Class, Roll Number, Student Name, Status, Note, Taken By Teacher, Submitted At`. Supports single class or all classes, single date or date range.
   - **PDF:** Clean landscape print stylesheet / downloadable PDF report with school header, date range, class summary metrics (`Present / Absent / Late / %`), and teacher attribution footer.
2. **Class Schedule Export (`.csv` & Landscape Weekly `.pdf`)**
   - **CSV:** Columns `School, Class, Day, Start Time, End Time, Subject, Teacher Name, Teacher Code`. Supports selected class, all classes, or selected teacher.
   - **PDF:** Landscape `Mon`–`Sun` weekly wall-chart timetable formatted for clean single-page classroom printing.

---

## 8. Phased Execution Roadmap (Post-Approval)

### Phase 0 — Skill Installation & Clean Workspace Reset
- Install `pbakaus/impeccable` and `greensock/gsap-skills` via `npx skills add`; read their `SKILL.md` instructions alongside `frontend-design`.
- Wipe legacy code from `D:\gramschool-flow` (retaining `.git/` and `ROADMAP.md`).
- Scaffold fresh monorepo root (`package.json`, `server/`, `client/`, `.env.example`, `README.md`) and initialize `PRODUCT.md` + `DESIGN.md` via Impeccable structure.

### Phase 1 — Backend Core, Auth, RBAC & Conflict Engine
- Build Express + Mongoose server, JWT auth, `requireRole('admin')` and `requireClassTeacher` middleware, plus active-account guard (`blocked`/`deactivated` rejection).
- Implement full Admin CRUD (Schools, Teachers, Classes, Subjects, Students).
- Implement `scheduleConflictService` (cross-class teacher + intra-class time overlap checks returning structured `409 Conflict` payloads) and `attendanceComplianceService`.
- Implement CSV export endpoints + rich demo seed (`1` school, `6` teachers, `4` classes with assigned Class Teachers, `6` subjects, `40` students, conflict-free sample timetable, sample attendance).
- Write & run `node:test` integration tests covering RBAC, teacher block/deactivate, Class Teacher-only attendance, and `409` cross-class schedule conflicts.

### Phase 2 — Frontend Foundation & Design System
- Initialize Vite + React 18 + TypeScript + Tailwind CSS + GSAP (`gsap`, `@gsap/react`) + `@dnd-kit/core` + `lucide-react`.
- Configure Google Fonts (`Bricolage Grotesque`, `DM Sans`), Architectural Academic Studio CSS tokens, and `gsap.matchMedia()` reduced-motion setup.
- Build Login screen (Admin & Teacher only — zero student login) and Role-adaptive App Shell.

### Phase 3 — Admin Core Modules
- Build **School Settings**, **Teacher Directory & Lifecycle** (create ID/password, block, deactivate, reactivate, reset password, delete), **Class & Class Teacher Manager** (enforcing 1 class per Class Teacher), **Subject Catalog** (color tokens), and **Student Roster** (add, edit, reassign, delete).

### Phase 4 — Visual Drag-and-Drop Schedule Canvas Studio (Flagship)
- Build the **Mon–Sun Calendar-Dated Weekly Canvas** with week navigation, Class selector, Faculty/Subject Drag Dock, Click-to-Assign popover, `@dnd-kit` drag-and-drop, GSAP `Flip` transitions, real-time cross-class busy highlighting, GSAP conflict shake on invalid drop, Teacher Load Matrix view, and CSV/PDF schedule export.

### Phase 5 — Attendance Register & Admin Compliance Radar
- Build **Class Teacher Daily Register** (strictly gated to assigned Class Teacher; read-only notice for subject-only teachers).
- Build **Admin Overview & Attendance Compliance Board** (real-time "Taken vs. Not Taken" tracker across all classes for any date, drill-down view, and CSV/PDF export).

### Phase 6 — Impeccable Critique, Audit, GSAP Polish & Full E2E Verification
- Execute Impeccable `critique`, `audit`, `harden`, and `polish` passes across desktop (`1280x800`) and mobile (`375x812`).
- Run full backend test suite, `tsc --noEmit`, `vite build`, and live browser E2E verification covering:
  - Admin creating school, teachers, classes, subjects, students
  - Visual scheduling + live cross-class conflict prevention (`Grade 1` Mon `10:00` blocks `Grade 2` Mon `10:00` for same teacher)
  - Blocking/deactivating a teacher and verifying login rejection
  - Class Teacher marking attendance vs. non-Class Teacher blocked
  - Admin compliance view + Schedule & Attendance exports.

---

## 9. Approval Gate — Confirm Before Implementation

Please review this roadmap and reply **"Approved"** (or let me know if you want to adjust any of these 3 quick preferences):

1. **Default Timetable Grid Hours:** `08:00 – 16:00` with `60-minute` default grid slots (and customizable exact start/end times per slot in School Settings) — okay?
2. **UI Language:** Clean **English** operational UI (default), or do you also want an **English / Hindi** toggle?
3. **School Scope:** Support **multiple schools** with a top-bar School Switcher (defaulting seamlessly to the primary school on login) — okay?
