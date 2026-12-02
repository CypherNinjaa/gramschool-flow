# GramSchool Flow · ग्रामस्कूल फ़्लो
### Automated Lesson Scheduling, Offline Attendance & Bilingual Feedback Platform for Rural Educators

> **Mode:** Solo End-to-End Build · **Track:** Certificate in Agentic AI & Automation (InternNexus)  
> **Native Languages:** Hindi (`hi` / हिन्दी) & English (`en`) · **Architecture:** Offline-First MERN PWA + n8n Agentic Workflows + Primary In-App Notification Inbox + Vercel

---

## 1. Executive Overview & Rural Context

Rural primary and upper-primary schools across India frequently operate with **1 to 3 teachers handling multi-grade classrooms (Grades 1–8)**, paper attendance registers, intermittent 2G/3G mobile data, and minimal administrative support. Standard urban EdTech tools break down when connectivity drops mid-morning or when interfaces assume fluent English and desktop keyboards.

**GramSchool Flow** solves this with a mobile-first, offline-capable web app (**PWA**) backed by **Node.js/Express + MongoDB** and **n8n agentic workflows**:

1. **Automated Lesson Plan Generation (`n8n WF-1`):** Generates structured 5-to-6-day bilingual (`EN` + `HI`) lesson plans tailored to single or multi-grade rural classrooms using locally available, low-cost teaching aids—with deterministic template fallback if an LLM API is offline or throttled.
2. **Offline-First Attendance Workflow (`Dexie.js` + `n8n WF-2`):** Teachers mark attendance in under 30 seconds with zero internet; mutations queue in IndexedDB and batch-sync automatically when signal returns, triggering automated weekly school digests and chronic absenteeism alerts (`>= 3` consecutive absences).
3. **Feedback Reminder Bot (`n8n WF-3` + In-App Notification Inbox):** Scheduled agentic checks detect pending lesson/student feedback and deliver bilingual reminders directly into the teacher's **In-App Notification Inbox** (synced offline to Dexie with unread badges, 1-tap acknowledgment, and 24-hour Headmaster escalation—with zero third-party messaging API dependency; optional Telegram/WhatsApp adapters can plug in later).
4. **Native Hindi & English Interface (`react-i18next`):** Instant one-tap switching (`हिन्दी / EN`) across all screens, dates, numerals, error prompts, and generated educational content.
5. **Reliable Offline Data Sync:** Idempotent `clientMutationId`-keyed batch outbox + delta pull + conflict audit logging so no rural teacher loses classroom records.

---

## 2. Tech Stack Specification

| Layer | Selected Technology | Role & Rural-First Rationale |
| :--- | :--- | :--- |
| **Frontend UI** | React 18, TypeScript, Vite, Tailwind CSS | Fast mobile bundle (`< 250 KB` gzipped core), strict component contracts, responsive down to `360px` Android screens |
| **Offline Storage & PWA** | `vite-plugin-pwa` (Workbox), `Dexie.js` (IndexedDB) | Caches app shell & static locale bundles offline; stores rosters, lesson schedules, notifications, and pending sync outbox reliably |
| **Bilingual i18n** | `react-i18next`, `i18next`, `Intl` APIs | Native Hindi (`hi`) & English (`en`) UI namespaces + Devanagari-safe typography (`Noto Sans Devanagari` + `Plus Jakarta Sans`) |
| **Data Viz & Icons** | `recharts`, `lucide-react` | Lightweight attendance trend charts & universally recognizable icons paired with bilingual labels |
| **Backend API** | Node.js 20 LTS, Express.js, `zod`, `jsonwebtoken`, `bcryptjs` | Clean REST architecture, schema validation before DB/sync writes, stateless JWT + RBAC (`teacher`, `headmaster`, `admin`) |
| **Security & Observability** | `helmet`, `express-rate-limit`, `cors`, `pino`, `swagger-ui-express` | Rate limiting, HTTP security headers, structured JSON logs, interactive OpenAPI docs |
| **Database** | MongoDB Atlas (M0) + Mongoose 8 ODM (Local: Installed MongoDB / Docker option) | Flexible bilingual subdocuments (`{ en, hi }`), compound indexes for `(classId, date)`, sparse unique `clientMutationId` |
| **Agentic Automation** | **n8n** (Docker locally; Render / Railway / n8n Cloud hosted) | Visual, auditable workflow orchestration for AI lesson generation, cron reminders, and reporting pipelines |
| **Notifications (Primary)** | **In-App Notification Inbox** (MongoDB `reminderLogs` + Dexie cache + `/api/sync/pull`) | Bilingual alerts with unread badges, 1-tap acknowledge, and offline access—zero external paid API keys required (Telegram/WhatsApp optional) |
| **Hosting & CI** | Vercel (Static PWA + Express serverless `api/index.js`), GitHub Actions | Zero-config PR previews, automated lint/test checks, single-command production deploy |

---

## 3. UI & Frontend Design System (Anthropic `frontend-design` Principles)

Rather than a generic dark-mode or glossy SaaS card template, the GramSchool Flow UI follows a purposeful **"Rural Slate & Register"** visual identity built for bright outdoor classrooms and entry-level Android phones:

- **Color System:**
  - Warm Chalk Paper `#FAF7F2` (primary light canvas — reduces glare outdoors)
  - Blackboard Deep Green `#18362B` (primary brand & structural anchors)
  - Marigold Ochre `#D97706` (warm highlights, offline-queued badges, reminders)
  - River Teal `#0F766E` (active navigation, synced indicators)
  - Terracotta Alert `#C2410C` / Vermilion `#DC2626` (absenteeism flags & validation errors)
  - Slate Ink `#1F2937` & Muted Stone `#57534E` (high-contrast readable body text)
- **Typography & Bilingual Legibility:**
  - Headings: `Plus Jakarta Sans` (English) / `Noto Sans Devanagari` (Hindi)
  - Body: `16px` base (`12px` minimum for metadata); Devanagari blocks enforce `line-height: 1.65` and generous vertical padding so top/bottom vowel *matras* never clip.
- **Tactile Rural Ergonomics:**
  - Minimum `48px × 48px` touch targets for one-handed thumb attendance marking (`Present / उपस्थित`, `Absent / अनुपस्थित`, `Late / विलंबित`).
  - Clear active-voice bilingual microcopy (e.g., *"Save Offline / ऑफ़लाइन सहेजें"*, *"Sync 3 Records / 3 रिकॉर्ड सिंक करें"* instead of generic *"Submit"*).
  - Persistent top connectivity strip showing **Online**, **Offline (Saved Locally)**, **Syncing**, or **Needs Review** with exact record counts.

---

## 4. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["Rural Teacher Mobile PWA (React + Vite + Workbox)"]
        UI["Bilingual UI (Hindi / English via i18next)"]
        SW["Workbox Service Worker (App Shell & Asset Cache)"]
        IDB["Dexie.js IndexedDB (Classes, Students, Lessons)"]
        OUTBOX["Offline Sync Outbox Queue (UUID clientMutationId)"]
        UI --> IDB
        UI --> OUTBOX
        SW --> UI
    end

    subgraph API["Vercel Serverless / Node.js + Express API"]
        AUTH["JWT Auth & RBAC Middleware"]
        CTRL["REST Controllers (Lessons, Attendance, Feedback)"]
        SYNC["Batch Sync Engine (/api/sync/batch & /pull)"]
        WH["Signed n8n Webhook Gateway (x-n8n-secret)"]
        AUTH --> CTRL
        AUTH --> SYNC
    end

    subgraph Data["MongoDB Atlas (Primary Store)"]
        CORE["schools, users, classes, students, lessonPlans"]
        OPS["attendanceRecords, feedbackEntries, reminderLogs, syncLogs"]
    end

    subgraph Agentic["n8n Agentic Automation Server"]
        WF1["WF-1: Bilingual Lesson Plan Generator (Webhook + LLM/Template)"]
        WF2["WF-2: Attendance Digest & Absenteeism Alert (Webhook + Cron)"]
        WF3["WF-3: Feedback Reminder Bot (Cron + Escalation)"]
    end

    subgraph Channels["External Services & Delivery"]
        LLM["LLM Provider (Gemini / OpenAI) + NCERT Fallback"]
        MSG["Telegram Bot / Email SMTP / WhatsApp + In-App Inbox"]
    end

    OUTBOX -->|"HTTPS Batch Sync on Reconnect"| AUTH
    CTRL --> CORE
    SYNC --> OPS
    SYNC -->|"Async Trigger"| WH
    CTRL -->|"Trigger Plan Generation"| WH
    WH <-->|"Signed Webhooks"| WF1
    WH <-->|"Signed Webhooks"| WF2
    WH <-->|"Signed Webhooks"| WF3
    WF1 --> LLM
    WF2 --> MSG
    WF3 --> MSG
```

### Target Monorepo Structure (`D:\gramschool-flow\`)

```text
gramschool-flow/
├── client/                         # React + Vite + TypeScript PWA
│   ├── public/                     # PWA icons, manifest assets
│   ├── src/
│   │   ├── components/             # Layout, ConnectivityBanner, LanguageToggle, Charts
│   │   ├── db/                     # Dexie IndexedDB schema & outbox queue helpers
│   │   ├── locales/
│   │   │   ├── en/                 # common.json, lessons.json, attendance.json, feedback.json
│   │   │   └── hi/                 # Native Hindi translations for all namespaces
│   │   ├── pages/                  # Dashboard, Lessons, Attendance, Feedback, Notifications, Admin
│   │   ├── services/               # Axios/fetch wrapper, syncManager.ts, authStore
│   │   └── types/                  # Shared TS interfaces matching backend contracts
│   └── vite.config.ts              # Vite + vite-plugin-pwa configuration
├── server/                         # Node.js + Express + Mongoose API
│   ├── api/                        # Vercel serverless entry point (api/index.js)
│   ├── src/
│   │   ├── config/                 # env validation (zod), cached MongoDB connector
│   │   ├── controllers/            # auth, school, class, lesson, attendance, feedback, sync, webhook
│   │   ├── middleware/             # authJwt, requireRole, validateZod, verifyN8nSecret, errorHandler
│   │   ├── models/                 # 9 Mongoose schemas + indexes
│   │   ├── routes/                 # Modular Express routers
│   │   ├── services/               # syncService, lessonFallbackGenerator, absenteeismDetector, n8nClient
│   │   └── seed/                   # Realistic rural UP/Bihar/MP bilingual demo dataset
│   └── tests/                      # Vitest / Supertest unit & integration tests
├── n8n/
│   └── workflows/                  # Exported, version-controlled JSON workflows
│       ├── wf1-lesson-plan-generator.json
│       ├── wf2-attendance-report-pipeline.json
│       └── wf3-feedback-reminder-bot.json
├── docs/
│   └── ROADMAP_AND_ARCHITECTURE.md # This master specification
├── docker-compose.yml              # Local MongoDB 7 + n8n container stack
└── README.md
```

---

## 5. System Design Deep Dive

### 5.1 Native Bilingual Architecture (`hi` & `en`)

1. **Two-Tier Translation Strategy:**
   - **Static UI Chrome (`react-i18next`):** Every button, form label, validation hint, empty state, and navigation item lives in versioned JSON namespaces (`common`, `auth`, `lessons`, `attendance`, `feedback`, `sync`) under `client/src/locales/{en,hi}/`. Zero hardcoded English strings in components.
   - **Dynamic Domain Content (`{ en, hi }` subdocuments):** School names, multi-grade class names, subject labels (e.g., *Mathematics / गणित*, *Environmental Studies / पर्यावरण अध्ययन*), lesson activities, and reminder notifications store both languages in MongoDB so teachers see coherent educational content regardless of which language they toggle to.
2. **Persistence & Offline Continuity:**
   - User preference (`preferredLanguage: 'hi' | 'en'`) saves in `users.preferredLanguage` on the server and mirrors immediately to `localStorage` + IndexedDB so offline sessions retain the teacher's chosen language across reloads.
   - Switching `हिन्दी / EN` updates UI strings instantly without network calls and formats dates/numbers via `Intl.DateTimeFormat('hi-IN' | 'en-IN')`.
3. **Extensibility:** Regional languages (Marathi `mr`, Bengali `bn`, Tamil `ta`) can be added later simply by adding a new `locales/<lang>/` folder and optional key in bilingual subdocuments.

---

### 5.2 Offline-First & Sync Engine Design

```mermaid
sequenceDiagram
    actor Teacher
    participant UI as React PWA UI
    participant Dexie as Dexie IndexedDB + Outbox
    participant Express as Express /api/sync/batch
    participant DB as MongoDB Atlas
    participant N8N as n8n Webhook Engine

    Teacher->>UI: Mark Grade 4-5 Attendance (Offline)
    UI->>Dexie: Save local attendance + enqueue mutation (clientMutationId=uuid)
    Dexie-->>UI: Confirm "Saved Locally (1 pending)"

    Note over UI,Express: Connectivity returns (online event / manual Sync button)
    UI->>Dexie: Read pending outbox mutations (ordered by deviceTimestamp)
    Dexie->>Express: POST /api/sync/batch { deviceId, mutations[] }
    Express->>DB: Idempotent upsert by clientMutationId / (classId, date)
    DB-->>Express: Result (accepted / conflict / duplicate)
    Express--)N8N: Fire async webhook (Attendance Synced)
    Express-->>UI: 200 OK { results[], serverTime }
    UI->>Dexie: Remove accepted items; flag conflicts if any
    UI->>Express: GET /api/sync/pull?since=lastSyncedAt
    Express-->>UI: Delta updates (new n8n lesson plans, reminders)
    UI->>Dexie: Merge server deltas into local cache
```

#### Conflict Resolution & Idempotency Rules
- **Attendance Records:** Keyed uniquely by `(classId, date)` and deduplicated via `clientMutationId`. If two teachers submit attendance for the same class and date offline, **Last-Write-Wins** based on `deviceTimestamp` applies, while the overwritten snapshot is recorded in `syncLogs.conflicts[]` so the Headmaster can review it under *Needs Review*.
- **Lesson Plan Status:** Uses **monotonic progression** (`draft` → `scheduled` → `in_progress` → `completed`). An older offline device syncing `scheduled` cannot regress a lesson already marked `completed` on the server.
- **Feedback Entries:** **Append-only** per `clientMutationId`. Retrying an interrupted network request is 100% safe and never creates duplicate feedback rows.

---

### 5.3 MongoDB Database Schema (9 Collections)

```mermaid
erDiagram
    SCHOOLS ||--o{ USERS : employs
    SCHOOLS ||--o{ CLASSES : hosts
    CLASSES ||--o{ STUDENTS : enrolls
    USERS ||--o{ CLASSES : teaches
    CLASSES ||--o{ LESSON_PLANS : schedules
    CLASSES ||--o{ ATTENDANCE_RECORDS : tracks
    STUDENTS ||--o{ FEEDBACK_ENTRIES : receives
    LESSON_PLANS ||--o{ FEEDBACK_ENTRIES : references
    USERS ||--o{ REMINDER_LOGS : notified_by
    USERS ||--o{ SYNC_LOGS : syncs

    SCHOOLS {
        ObjectId _id PK
        object name "{en, hi}"
        string udiseCode UK
        string village
        string block
        string district
        string state
    }
    USERS {
        ObjectId _id PK
        ObjectId schoolId FK
        string name
        string phone UK
        string role "teacher|headmaster|admin"
        string preferredLanguage "hi|en"
        string telegramChatId
    }
    CLASSES {
        ObjectId _id PK
        ObjectId schoolId FK
        object name "{en, hi}"
        int grade
        bool isMultiGrade
        array gradesCovered
        ObjectId primaryTeacherId FK
    }
    STUDENTS {
        ObjectId _id PK
        ObjectId schoolId FK
        ObjectId classId FK
        int rollNo
        string name
        string guardianPhone
        bool isActive
    }
    LESSON_PLANS {
        ObjectId _id PK
        ObjectId schoolId FK
        ObjectId classId FK
        ObjectId teacherId FK
        date weekStartDate
        object subject "{en, hi}"
        array days "Mon-Sat bilingual plans"
        string status "draft|scheduled|completed"
        string generatedBy "n8n-agent|template|manual"
    }
    ATTENDANCE_RECORDS {
        ObjectId _id PK
        ObjectId schoolId FK
        ObjectId classId FK
        string date "YYYY-MM-DD"
        array entries "studentId, status, note"
        object summary "present, absent, late, total"
        string clientMutationId UK
        date deviceTimestamp
    }
    FEEDBACK_ENTRIES {
        ObjectId _id PK
        ObjectId schoolId FK
        ObjectId classId FK
        ObjectId studentId FK
        ObjectId lessonPlanId FK
        ObjectId teacherId FK
        int engagementScore "1-5"
        string comprehensionLevel
        string notes
        string clientMutationId UK
    }
    REMINDER_LOGS {
        ObjectId _id PK
        ObjectId schoolId FK
        ObjectId teacherId FK
        ObjectId classId FK
        string type "feedback|attendance|lesson"
        string channel "in_app|telegram|email|whatsapp"
        object message "{en, hi}"
        string status "queued|sent|acknowledged|completed"
    }
    SYNC_LOGS {
        ObjectId _id PK
        ObjectId userId FK
        string deviceId
        string batchId
        int acceptedCount
        int conflictCount
        array conflicts
    }
```

#### Critical Indexes
- `attendanceRecords`: `{ classId: 1, date: 1 }` (unique), `{ clientMutationId: 1 }` (unique, sparse), `{ schoolId: 1, date: -1 }`
- `lessonPlans`: `{ schoolId: 1, classId: 1, weekStartDate: -1 }`, `{ teacherId: 1, status: 1 }`
- `feedbackEntries`: `{ clientMutationId: 1 }` (unique, sparse), `{ classId: 1, submittedAt: -1 }`
- `students`: `{ classId: 1, rollNo: 1 }`
- `reminderLogs`: `{ teacherId: 1, status: 1, sentAt: -1 }`

---

### 5.4 REST API Contract Summary

| Domain | Method & Path | Access | Purpose |
| :--- | :--- | :--- | :--- |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PATCH /api/auth/language` | Public / JWT | Registration, login, profile & `hi`/`en` preference update |
| **School & Roster** | `GET /api/classes`, `POST /api/classes`, `GET /api/students`, `POST /api/students` | JWT (`teacher`/`headmaster`) | Multi-grade class metadata & student roster CRUD |
| **Lesson Plans** | `GET /api/lessons`, `POST /api/lessons/generate`, `PATCH /api/lessons/:id/status` | JWT | Fetch weekly plans, trigger n8n WF-1 AI generation (with template fallback), mark lessons completed |
| **Attendance** | `GET /api/attendance`, `POST /api/attendance`, `GET /api/attendance/report` | JWT | Single/bulk attendance entry, weekly/monthly aggregation & 3-day absenteeism alerts |
| **Feedback** | `GET /api/feedback`, `POST /api/feedback`, `GET /api/feedback/pending` | JWT / `n8n-secret` | Record bilingual class/student feedback; expose pending-feedback list to n8n WF-3 |
| **Offline Sync** | `GET /api/sync/bootstrap`, `POST /api/sync/batch`, `GET /api/sync/pull?since=` | JWT | Initial device hydration, idempotent batch mutation processing, delta pull |
| **Notifications** | `GET /api/notifications`, `PATCH /api/notifications/:id/ack` | JWT | Teacher in-app reminder inbox and acknowledgment tracking |
| **n8n Callbacks** | `POST /api/webhooks/n8n/lesson-ready`, `/attendance-report`, `/reminder-log` | `x-n8n-secret` | Signed callbacks from n8n persisting generated plans, digests, and reminder audit trails |

---

### 5.5 Agentic n8n Workflow Architecture

```mermaid
flowchart LR
    subgraph WF1["WF-1: Bilingual Lesson Plan Generator"]
        T1["Webhook Trigger (/lesson-generate)"] --> N1["Fetch Class & NCERT Context"]
        N1 --> A1["AI Agent (Strict JSON: en + hi)"]
        A1 -->|"Success"| CB1["POST /api/webhooks/n8n/lesson-ready"]
        A1 -->|"Timeout / API Error"| FB1["Deterministic Rural Template Builder"]
        FB1 --> CB1
    end

    subgraph WF2["WF-2: Attendance Digest & Alerting"]
        T2["Webhook (On Sync) + Friday 16:00 Cron"] --> N2["Aggregate School % & 3-Day Absences"]
        N2 --> B2{"Consecutive Absences >= 3?"}
        B2 -->|"Yes"| AL2["Dispatch Bilingual Headmaster In-App Alert"]
        B2 -->|"No"| DG2["Save Weekly Digest"]
        AL2 --> CB2["POST /api/webhooks/n8n/attendance-report"]
        DG2 --> CB2
    end

    subgraph WF3["WF-3: Feedback Reminder Bot"]
        T3["Daily Mon-Sat 15:30 IST Cron"] --> N3["GET /api/feedback/pending"]
        N3 --> L3{"Teacher preferredLanguage"}
        L3 -->|"hi"| HI3["Render Hindi Reminder Template"]
        L3 -->|"en"| EN3["Render English Reminder Template"]
        HI3 --> SND3["Persist to In-App Inbox (+ Optional Push)"]
        EN3 --> SND3
        SND3 --> CB3["POST /api/webhooks/n8n/reminder-log"]
    end
```

---

## 6. Recommended `skills.sh` & Installed Agent Skills

Verified against the `skills.sh` registry (`npx skills find`) and local `.agents/skills` (filtering for official sources and 1K+ installs):

| Skill Package | Source / Installs | Install / Local Path | Applied To |
| :--- | :--- | :--- | :--- |
| **`frontend-design`** | Anthropic (Installed locally) | `C:\Users\Vikash\.agents\skills\frontend-design\SKILL.md` | Distinctive Rural Slate & Register UI, Devanagari typography, zero-clutter layout |
| **`vercel-react-best-practices`** | `vercel-labs/agent-skills` (951.5K installs) | `npx skills add vercel-labs/agent-skills@vercel-react-best-practices` | React 18 bundle optimization, lazy loading, low-end mobile performance |
| **`vercel-composition-patterns`** | `vercel-labs/agent-skills` (484.5K installs) | `npx skills add vercel-labs/agent-skills@vercel-composition-patterns` | Clean scalable React component architecture without prop drilling |
| **`deploy-to-vercel`** | `vercel-labs/agent-skills` (212.8K installs) | `npx skills add vercel-labs/agent-skills@deploy-to-vercel` | Production Vercel PWA + Express serverless deployment |
| **`n8n-workflow-lifecycle-official`** | `n8n-io/skills` (3.3K installs) | `npx skills add n8n-io/skills@n8n-workflow-lifecycle-official` | Building, exporting, and maintaining `WF-1`, `WF-2`, and `WF-3` JSON flows |
| **`n8n-agents-official`** / **`n8n-error-handling-official`** / **`n8n-expressions-official`** | `n8n-io/skills` (2.6K–2.9K installs) | `npx skills add n8n-io/skills@n8n-agents-official` | AI lesson planner prompts, safe webhook expressions, retry/fallback branches |
| **`mongodb-query-optimizer`** & **`mongodb-connection`** | `mongodb/agent-skills` (6K–8K installs) | `npx skills add mongodb/agent-skills@mongodb-query-optimizer` | Compound indexes, attendance aggregation, serverless Mongoose pooling |
| **`nodejs-express-server`** | `aj-geddes/useful-ai-prompts` (3.3K installs) | `npx skills add aj-geddes/useful-ai-prompts@nodejs-express-server` | Modular Express routes, middleware, validation, error handling |
| **`pwa-development`** | `alinaqi/maggy` (4.9K installs) | `npx skills add alinaqi/maggy@pwa-development` | Workbox offline caching, installable rural Android PWA manifest |
| **`i18n-sync`** & **`i18n-expert`** | `affaan-m/ecc` (3.5K) / `daymade/claude-code-skills` (2.9K) | `npx skills add affaan-m/ecc@i18n-sync` | Keeping Hindi (`hi`) and English (`en`) translation keys synchronized |

---

## 7. Solo Build Roadmap (Milestones M1–M8)

### Phase Timeline (Aligned to Project Brief)

| Phase | Target Window | Core Milestones & Exit Criteria |
| :--- | :---: | :--- |
| **Phase 1: Research & System Design** | **Days 1–2** | Finalize 9 MongoDB schemas, REST + Sync contracts, bilingual NCERT rural seed dataset, monorepo skeleton, Docker Compose (`n8n` + host/local MongoDB), CI lint/build checks |
| **Phase 2: Core Development** | **Days 3–9** | Implement Auth + EN/HI `i18next` UI shell, Dexie IndexedDB + Workbox PWA + `/api/sync/*`, Lesson Plan Generator + `WF-1`, Offline Attendance + `WF-2`, Feedback & In-App Reminder Inbox + `WF-3` |
| **Phase 3: Integration & Testing** | **Days 10–12** | Simulate airplane mode & throttled 2G sync cycles, verify conflict resolution logs, audit Hindi/English rendering on `360px` mobile screens, test n8n webhook fallbacks |
| **Phase 4: Polish, Deploy & Present** | **Days 13–14** | Deploy PWA + Express API to Vercel + MongoDB Atlas, wire hosted n8n workflows, finalize `README.md`, record end-to-end bilingual offline demo video, prepare deck |

### Solo Implementation Milestones (M1–M8)

| Milestone | Scope | Key Deliverables & Exit Gate |
| :--- | :--- | :--- |
| **M1 — Workspace & Infrastructure** | Repo, Docker & CI | Monorepo (`client/`, `server/`, `n8n/`, `docs/`), `docker-compose.yml` for n8n (connecting to local MongoDB), `.env.example`, GitHub Actions CI |
| **M2 — Auth, DB & Seed** | Backend Foundation | 9 Mongoose schemas + indexes, JWT Auth + RBAC (`teacher`, `headmaster`, `admin`), `/api/health`, realistic UP/Bihar bilingual seed script |
| **M3 — Bilingual PWA Shell** | Design & i18n | React + Vite + Workbox PWA using `frontend-design` ("Rural Slate & Register"), complete `en`/`hi` JSON namespaces, instant `हिन्दी / EN` switcher |
| **M4 — Offline Sync Engine** | Local-First Core | `Dexie.js` IndexedDB store, UUID `clientMutationId` outbox queue, `/api/sync/bootstrap`, idempotent `/api/sync/batch`, `/api/sync/pull`, Connectivity Banner |
| **M5 — Automated Lesson Plans** | `n8n WF-1` + Calendar | Weekly bilingual calendar UI, multi-grade support, `n8n` `WF-1` AI generator webhook + deterministic rural NCERT template fallback, monotonic completion status |
| **M6 — Offline Attendance & Reports** | `n8n WF-2` + Analytics | 1-tap `48px` mobile attendance UI (offline-capable), `>= 3` consecutive absence detector, `WF-2` digest webhook, Recharts analytics & CSV export |
| **M7 — Feedback & In-App Inbox** | `n8n WF-3` + Alerts | Offline-capable feedback form, `n8n` `WF-3` daily Cron reminder bot, primary bilingual In-App Notification Inbox with 1-tap acknowledgment & 24h escalation |
| **M8 — QA, Vercel Deploy & Demo** | Verification & Ship | Offline/2G & bilingual E2E verification, Vercel production deploy (PWA + Express serverless `api/index.js` + MongoDB Atlas), walkthrough video & final submission |

---

## 8. Grading Rubric Alignment Checklist

- **Technical Implementation (Weight 3):** Full offline attendance + sync loop works end-to-end without losing data; all 3 n8n workflows imported cleanly in `n8n/workflows/` with deterministic fallback; zero broken routes.
- **Code Quality (Weight 2):** Modular TypeScript + Zod validation; shared sync & bilingual helpers without duplicated controller logic; clean error boundaries.
- **Problem Relevance (Weight 2):** Authentic rural Indian school scenarios (multi-grade classes, low-cost local teaching aids, native Hindi/English UX, 2G-resilient payloads).
- **Documentation & Demo (Weight 2):** Complete `README.md`, Mermaid architecture diagrams, Postman/Swagger reference, live Vercel URL, and clear video walkthrough.
- **Innovation & Depth (Weight 1):** Idempotent UUID outbox sync + monotonic status conflict protection + hybrid AI/rule-based bilingual n8n orchestration.
