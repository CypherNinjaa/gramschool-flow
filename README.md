# GramSchool Flow · ग्रामस्कूल फ़्लो

**Automated Lesson Scheduling, Offline-First Attendance, School Administration & Bilingual Feedback Platform for Rural Educators**

GramSchool Flow is an offline-first MERN + n8n agentic platform built for rural primary and upper-primary schools facing intermittent connectivity, multi-grade classrooms, and heavy manual paperwork. It operates natively in **Hindi (`hi` / हिन्दी)** and **English (`en`)** and follows the Warm Ledger design system documented in [PRODUCT.md](./PRODUCT.md) and [DESIGN.md](./DESIGN.md).

---

## Core Capabilities

1. **Automated Bilingual Lesson Plans (`/lessons` + `n8n WF-1`):** Generates 6-day (Mon–Sat) single- and multi-grade lesson schedules in both Hindi and English using low-cost local teaching aids (pebbles, neem sticks, slate and chalk), with built-in deterministic NCERT curriculum fallback when n8n/AI is offline.
2. **Offline-First Attendance & Sync (`/attendance` + `Dexie.js` + `n8n WF-2`):** One-tap `48px` mobile attendance marking saved locally to IndexedDB offline and batch-synced automatically on reconnect (`POST /api/sync/batch`, `GET /api/sync/pull`) with UUID idempotency, Last-Write-Wins conflict auditing, and `>= 3`-day consecutive absence alerts.
3. **Headmaster Attendance Analytics (`/analytics`):** Daily attendance trend (`AreaChart`), ranked class attendance breakdown, chronic absentee contact cards with direct `tel:` links, and Excel-ready UTF-8 CSV export.
4. **Feedback & Reminder Bot (`/feedback`, `/notifications` + `n8n WF-3`):** Offline-capable teacher reflections, Mon–Sat bilingual feedback reminders, and an In-App Notification Inbox with 1-tap acknowledgment and sync conflict review.
5. **Role-Based School Administration (`/admin`):** Dedicated management panel for **Admins** and **Headmasters** to edit bilingual school metadata, create/deactivate teachers & staff, add single or multi-grade classrooms, enroll students, and inspect recent device sync audit logs.
6. **Native Hindi & English Interface (`react-i18next`):** Instant `हिन्दी / EN` segmented switcher persisted both locally and to `PATCH /api/auth/language`.

---

## Fresh Machine Setup Guide (Windows / macOS / Linux)

Follow these steps to install and run **GramSchool Flow** on any new computer from scratch.

### 1. Prerequisites
- **Node.js** `20+` (verified with `v26.13.0`) and **npm** (`10+`)
- **MongoDB** — choose any **one** option below:
  - **Option A (Local MongoDB Community):** Install MongoDB locally and ensure the `MongoDB` service is running on `mongodb://127.0.0.1:27017`
  - **Option B (Docker):** Run MongoDB 7 + n8n together via Docker Compose:
    ```bash
    docker compose --profile with-mongo up -d
    ```
  - **Option C (MongoDB Atlas Cloud):** Create a free M0 cluster and keep its `mongodb+srv://...` connection string ready
- *(Optional)* **Docker Desktop** if you want to run the local **n8n** workflow container on `http://localhost:5678`

### 2. Configure Environment Variables
From the project root (`gramschool-flow/`), copy `.env.example` to `.env` (and optionally `server/.env` if running commands directly inside `server/`):

```bash
# macOS / Linux
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

Update `.env` if your MongoDB URI or ports differ from the defaults:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/gramschool_flow
JWT_SECRET=gramschool-dev-jwt-secret-change-in-prod
JWT_EXPIRES_IN=7d
CLIENT_ORIGIN=http://localhost:5173

# Optional n8n integration (built-in NCERT fallback runs automatically if n8n is stopped)
N8N_WEBHOOK_SECRET=gramschool-dev-n8n-secret-2026
N8N_LESSON_WEBHOOK_URL=http://localhost:5678/webhook/lesson-generate
N8N_ATTENDANCE_WEBHOOK_URL=http://localhost:5678/webhook/attendance-sync
```

### 3. Install Dependencies & Seed Demo Data
Run from the repository root (`gramschool-flow/`):

```bash
npm run install:all
npm run seed
```

`npm run seed` idempotently populates **Prathmik Vidyalaya Rampur (प्राथमिक विद्यालय रामपुर)** with:
- **4 user accounts** (`2` Teachers, `1` Headmaster, `1` Admin)
- **3 classrooms** (`Grades 1–2 Combined`, `Grade 3`, `Grades 4–5 Combined`) and **24 students**
- **4 bilingual weekly lesson plans**, **15 attendance records** (5 days), **2 chronic absentee flags** (`Priya Maurya`, `Rohan Yadav`), sample feedback, and in-app notifications.

### 4. Start Backend & Frontend Dev Servers
Open **two separate terminals** in the repository root (`gramschool-flow/`):

```bash
# Terminal 1 — Start Express API on http://localhost:5000
npm run dev:server

# Terminal 2 — Start React + Vite PWA on http://localhost:5173
npm run dev:client
```

Open **`http://localhost:5173`** in Chrome, Edge, or a mobile browser. Vite automatically proxies `/api/*` requests to `http://localhost:5000`.

### 5. Optional: Run n8n Workflows Locally
If Docker Desktop is running:
```bash
docker compose up -d
```
Then open `http://localhost:5678` and import the 3 workflows from `n8n/workflows/` following [n8n/README.md](./n8n/README.md).

---

## How to Sign In (All 3 Roles)

Visit **`http://localhost:5173/login`**. You can sign in either by **clicking any 1-tap Demo Account card** on the right side of the login page or by entering the **Mobile Number + Password** in the sign-in form.

### Demo Credentials (Seeded by `npm run seed`)

| Role | Name | Mobile Number | Password | Default Language | Access & Panels |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Admin (`admin`)** | Anjali Sharma | `9876543299` | `Admin@123` | English (`en`) | **Full access** including **Admin Panel (`/admin`)**: edit school profile, create/deactivate teachers & headmasters (and other admins), create classrooms, enroll students, view device sync audit logs, plus `/analytics` and classroom tools |
| **Headmaster (`headmaster`)** | Dr. Mahendra Singh | `9876543200` | `Headmaster@123` | Hindi (`hi`) | School oversight across **Analytics (`/analytics`)**, chronic absentee follow-up, **Inbox/Sync Review (`/notifications`)**, classroom panels, and **Admin (`/admin`)** staff/class management *(cannot create/promote `admin` accounts)* |
| **Teacher (`teacher`)** | Sunita Devi | `9876543210` | `Teacher@123` | Hindi (`hi`) | Daily offline **Attendance (`/attendance`)**, **Weekly Lesson Plans (`/lessons`)**, **Feedback (`/feedback`)**, **Inbox (`/notifications`)**, and **Reports (`/analytics`)**. `/admin` is hidden in navigation and blocked (`403`) by RBAC |
| **Teacher (`teacher`)** | Rajesh Verma | `9876543211` | `Teacher@123` | English (`en`) | Same classroom teacher access as above, defaulting to English UI (`Grade 3`) |

### Creating New Accounts on a Live System
- **New Teacher / Headmaster via Login Screen:** On `/login`, click **"New teacher? Register"** (`नए शिक्षक हैं? पंजीकरण करें`), enter Full Name, 10-digit Mobile Number, Password (`>= 6` chars), and Role (`Teacher` or `Headmaster`).
- **Creating Staff as Admin:** Sign in as **Anjali Sharma (`9876543299`)** -> open **Admin (`/admin`)** -> **Staff** tab -> fill **"Add teacher or staff"**. You can also deactivate/reactivate existing accounts there.

---

## Verification & Production Readiness

Run these commands from the repository root to verify everything after changes:

```bash
# 1. Backend API & offline sync integration suite (9 test suites against local MongoDB)
npm run test:server

# 2. Frontend TypeScript check + production PWA build (generates client/dist + Workbox sw.js)
npm --prefix client run typecheck && npm run build
```

### Vercel Deployment Notes
The root [vercel.json](./vercel.json) configures static PWA output (`client/dist`), `no-cache` headers for `/sw.js` and `/manifest.webmanifest`, and `/api/*` serverless routing to `server/api/index.js`. Before deploying on Vercel, set these environment variables in your Vercel Project Settings:
- `MONGODB_URI` (MongoDB Atlas connection string)
- `JWT_SECRET` (strong random secret, minimum 8 characters)
- `N8N_WEBHOOK_SECRET` (shared secret matching your hosted n8n instance)
- *(Optional)* `N8N_LESSON_WEBHOOK_URL`, `N8N_ATTENDANCE_WEBHOOK_URL`, `CLIENT_ORIGIN`

---

## Tech Stack & Repository Structure

| Category | Technologies |
| :--- | :--- |
| **Frontend PWA** | React 18, TypeScript, Vite, Tailwind CSS, `vite-plugin-pwa` (Workbox), `Dexie.js`, `react-i18next`, `recharts`, `lucide-react` |
| **Backend API** | Node.js 20+ (ESM), Express.js, Mongoose 8 ODM, `zod`, JWT (`jsonwebtoken` + `bcryptjs`), `helmet`, `express-rate-limit`, `pino` |
| **Database** | MongoDB (Local `mongodb://127.0.0.1:27017/gramschool_flow`, Docker, or MongoDB Atlas M0) |
| **Automation** | n8n (`wf1-lesson-plan-generator.json`, `wf2-attendance-report-pipeline.json`, `wf3-feedback-reminder-bot.json`) |
| **Deployment** | Vercel (Static PWA `client/dist` + Serverless Express `server/api/index.js`) |

```text
gramschool-flow/
├── client/                 # React 18 + Vite + TS offline-first PWA (EN/HI)
├── server/                 # Node.js + Express + Mongoose API, Sync Engine & Vercel handler
├── n8n/
│   ├── workflows/          # Exported importable n8n JSON workflows (WF-1, WF-2, WF-3)
│   └── README.md           # n8n Docker + webhook setup instructions
├── docs/
│   ├── ROADMAP_AND_ARCHITECTURE.md
│   └── API_CONTRACTS.md
├── PRODUCT.md              # Product context & audience rules
├── DESIGN.md               # Warm Ledger visual design system
├── docker-compose.yml      # Local n8n container (plus optional mongo profile)
├── vercel.json             # Vercel static + serverless routing config
└── package.json            # Monorepo convenience scripts
```

---

## Documentation Index

- **Roadmap, Tech Stack, System Design & Architecture:** [docs/ROADMAP_AND_ARCHITECTURE.md](./docs/ROADMAP_AND_ARCHITECTURE.md)
- **Shared REST & Sync API Contracts:** [docs/API_CONTRACTS.md](./docs/API_CONTRACTS.md)
- **Product Context & Design System:** [PRODUCT.md](./PRODUCT.md) · [DESIGN.md](./DESIGN.md)
- **n8n Workflows Guide:** [n8n/README.md](./n8n/README.md)

---

## Team A2 (20-Story Ownership)

- **Divya:** System Architecture, JWT/RBAC, Offline Sync Engine (`Dexie` + `/api/sync/*`), Vercel Deployment
- **Harsh:** Native Hindi/English `i18n`, Multi-Grade Curriculum Seed, Lesson Calendar UI & `n8n WF-1`
- **Alok:** Student Rosters, Mobile Offline Attendance UI, Absenteeism Detection, `n8n WF-2` & Analytics
- **Keshav:** Docker n8n Provisioning, Feedback Module, `n8n WF-3` Reminder Bot, In-App Inbox & E2E QA
