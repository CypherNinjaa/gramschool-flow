# School Studio OS — Academic Operations & Visual Timetable System

A studio-grade **School Management System** built with MongoDB, Express, React 18, TypeScript, Tailwind CSS, Radix UI, GSAP (`Flip` + `useGSAP`), Motion, `@dnd-kit`, Sonner, Vaul, and `cmdk`.

---

## Core Capabilities

- **Admin & Teacher Authentication Only (No Student Login):**
  - Admin controls Schools, Classes, Subjects, Students (Add / Edit / Transfer / Delete), and Teachers (Create login ID & password, Reset Password, Block, Deactivate, Reactivate, Delete).
  - Blocked or deactivated teachers are immediately rejected on both login and active tokens (`403 Forbidden`).
- **Strict Class Teacher Attendance Rule:**
  - A teacher can be assigned as Class Teacher of **at most one class**.
  - **Only that designated Class Teacher** can mark/submit daily student attendance for their class (enforced both on the Express API and in the UI).
  - **Admin Compliance Radar:** Admin sees all classes' attendance for any date and tracks exactly which Class Teacher has taken attendance vs. who is still pending.
- **Visual Drag-and-Drop Weekly Schedule Canvas (`Mon`–`Sun` + Calendar Dates):**
  - Build and adjust class timetables visually with Drag-and-Drop (`@dnd-kit` + GSAP `Flip`) or Click-to-Assign popovers.
  - Real calendar dates shown across `Mon`–`Sun` with week switcher and date jump.
  - **Real-Time & Server-Atomic Conflict Prevention:** A teacher scheduled in Grade 1 on Monday `09:00–10:00` cannot be double-booked into Grade 2 during any overlapping Monday period, and no class can have two teachers at the same overlapping period (`409 Conflict` + live crimson radar + GSAP Conflict Shake).
  - Switch to **Teacher Load Matrix** to view any teacher's full weekly schedule across all classes.
- **CSV & PDF Exports:**
  - Export Attendance (class register or school-wide compliance) and Class/Teacher Weekly Schedules as UTF-8 `.csv` and landscape print-ready `.pdf`.

---

## Quick Start (Local Development)

### Prerequisites
- Node.js `18+`
- Local MongoDB running on `mongodb://127.0.0.1:27017`

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Seed Demo Data (`school_studio_db`)
```bash
npm run seed
```

### 3. Start Backend & Frontend
```bash
# Terminal 1 — Express API (http://localhost:5000)
npm run dev:server

# Terminal 2 — Vite Studio UI (http://localhost:5173)
npm run dev:client
```

### 4. Run Automated Tests & Build
```bash
npm test
npm run typecheck
npm run build
```

---

## Demo Login Credentials

| Role | Email / Login ID | Password | Scope |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@oakridge.edu` (`ADM-001`) | `Admin@123` | Full school, faculty, schedule canvas, compliance & exports |
| **Class Teacher (Grade 1-A)** | `rohan.sharma@oakridge.edu` (`TCH-101`) | `Teacher@123` | View own schedule + take Grade 1-A attendance |
| **Class Teacher (Grade 2-A)** | `priya.nair@oakridge.edu` (`TCH-102`) | `Teacher@123` | View own schedule + take Grade 2-A attendance |
| **Subject Teacher Only** | `vikram.joshi@oakridge.edu` (`TCH-105`) | `Teacher@123` | View own schedule only (attendance blocked by design) |

---

## Architecture & Design Docs
- [ROADMAP.md](./ROADMAP.md) — Approved project roadmap, ER diagram, API contract & conflict engine specification
- [PRODUCT.md](./PRODUCT.md) — Product scope & RBAC rules
- [DESIGN.md](./DESIGN.md) — Architectural Academic Studio design tokens & motion craft floor
