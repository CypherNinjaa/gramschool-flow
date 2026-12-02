# GramSchool Flow — n8n Agentic Automation Setup

This directory contains the 3 importable **n8n** workflows powering GramSchool Flow's bilingual (`EN` / `HI`) rural education automation:

| Workflow | File | Triggers | Backend Endpoints Used | Fallback / Delivery |
| :--- | :--- | :--- | :--- | :--- |
| **WF-1** | [`wf1-lesson-plan-generator.json`](./workflows/wf1-lesson-plan-generator.json) | `POST /webhook/lesson-generate` | `POST /api/webhooks/n8n/lesson-ready` | Deterministic 6-day bilingual rural NCERT template (pebbles, chalk, sticks, leaf flashcards) if AI LLM fails or is unconfigured |
| **WF-2** | [`wf2-attendance-report-pipeline.json`](./workflows/wf2-attendance-report-pipeline.json) | `POST /webhook/attendance-sync` + Friday 16:00 IST Cron (`0 16 * * 5`) | `GET /api/attendance/report` → `POST /api/webhooks/n8n/attendance-report` | Branches on `chronicAbsentees.length > 0` to dispatch urgent Headmaster & guardian follow-up alerts |
| **WF-3** | [`wf3-feedback-reminder-bot.json`](./workflows/wf3-feedback-reminder-bot.json) | Mon–Sat 15:30 IST Cron (`30 15 * * 1-6`) + `POST /webhook/trigger-feedback-reminders` | `GET /api/feedback/pending` → `POST /api/webhooks/n8n/reminder-log` | Primary **In-App Notification Inbox** in MongoDB (+ optional disabled Telegram Bot node) |

---

## 1. Environment Variables & Docker Compose

From the repository root (`D:\gramschool-flow`), `docker-compose.yml` runs `docker.n8n.io/n8nio/n8n:latest` on port `5678` in `Asia/Kolkata` timezone with persistent storage in the `n8n_data` volume.

Key container environment variables configured in `docker-compose.yml`:
- `BACKEND_BASE_URL=http://host.docker.internal:5000` — reaches the local Express API on port `5000` from inside Docker.
- `N8N_WEBHOOK_SECRET=gramschool-dev-n8n-secret-2026` — must match `N8N_WEBHOOK_SECRET` in your root/server `.env`.
- `N8N_BLOCK_ENV_ACCESS_IN_NODE=false` — allows workflows to resolve `{{$env.BACKEND_BASE_URL}}`, `{{$env.N8N_WEBHOOK_SECRET}}`, and optional `{{$env.LLM_API_URL}}` cleanly.
- Optional AI variables (when omitted, WF-1 automatically executes its deterministic rural template fallback):
  - `LLM_API_URL` (e.g., `https://api.openai.com/v1/chat/completions` or any OpenAI-compatible endpoint)
  - `LLM_API_KEY`
  - `LLM_MODEL` (defaults to `gpt-4o-mini`)

### Start n8n (with local Windows MongoDB already running on port 27017)

```powershell
docker compose up -d
```

### Optional: Start both n8n and Dockerized MongoDB

If you do not have MongoDB running locally on Windows port `27017`:

```powershell
docker compose --profile with-mongo up -d
```

Check container status:

```powershell
docker compose ps
```

---

## 2. Import & Publish the 3 Workflows

1. Open **`http://localhost:5678`** in your browser and complete the initial local owner setup (first launch only).
2. Import each JSON file from `D:\gramschool-flow\n8n\workflows\`:
   - Click **Create Workflow** (or **+** → **Workflow**) → **`...`** menu (top right) → **Import from File...**
   - Import in order:
     1. `wf1-lesson-plan-generator.json`
     2. `wf2-attendance-report-pipeline.json`
     3. `wf3-feedback-reminder-bot.json`
3. Open each imported workflow and toggle it **Active / Published** (top-right switch) so production webhook URLs (`/webhook/...`) and IST schedules are live.

> **Alternative CLI import** (the workflows folder is mounted read-only at `/home/node/gramschool-workflows`):
> ```powershell
> docker exec gramschool-n8n n8n import:workflow --input=/home/node/gramschool-workflows/wf1-lesson-plan-generator.json
> docker exec gramschool-n8n n8n import:workflow --input=/home/node/gramschool-workflows/wf2-attendance-report-pipeline.json
> docker exec gramschool-n8n n8n import:workflow --input=/home/node/gramschool-workflows/wf3-feedback-reminder-bot.json
> ```
> Then open `http://localhost:5678` and activate/publish each workflow.

---

## 3. Optional Telegram Bot Setup (WF-3)

By default, **WF-3** delivers every reminder directly to the teacher's primary **In-App Notification Inbox** in MongoDB (`channel: "in_app"`), requiring zero external messaging keys.

To also send Telegram alerts:
1. Create a bot via `@BotFather` and copy the bot token.
2. Open **WF-3** in n8n and click **`Optional: Send Telegram Bot Message`** (disabled by default).
3. Create/select a **Telegram API** credential with your bot token.
4. Enable the node, ensure teacher records have `telegramChatId` populated, and save/publish the workflow.

---

## 4. Test Webhook Commands

Ensure the Express backend is running on `http://localhost:5000` (and seeded) and all 3 workflows are **Active** in n8n.

### Test WF-1: Bilingual Lesson Plan Generator (works even without an LLM key via deterministic fallback)

```powershell
curl.exe -X POST http://localhost:5678/webhook/lesson-generate `
  -H "Content-Type: application/json" `
  -d '{
    "schoolId": "674d00000000000000000001",
    "classId": "674d00000000000000000010",
    "teacherId": "674d00000000000000000020",
    "weekStartDate": "2026-12-07",
    "className": { "en": "Grade 4-5 Combined", "hi": "कक्षा 4-5 संयुक्त" },
    "gradesCovered": [4, 5],
    "isMultiGrade": true,
    "subject": { "en": "Mathematics", "hi": "गणित" },
    "curriculumUnit": { "en": "Fractions & Equal Sharing", "hi": "भिन्न और बराबर बाँट" },
    "focusNotes": "Include visual pebble & leaf activities"
  }'
```

Expected response shape: `{ "ok": true, "source": "template" | "n8n-agent", "lesson": { ...6 Mon-Sat bilingual days... } }`.

### Test WF-2: Attendance Digest & Chronic Absenteeism Pipeline

```powershell
curl.exe -X POST http://localhost:5678/webhook/attendance-sync `
  -H "Content-Type: application/json" `
  -d '{ "days": 7 }'
```

### Test WF-3: Feedback Reminder Bot

```powershell
curl.exe -X POST http://localhost:5678/webhook/trigger-feedback-reminders `
  -H "Content-Type: application/json" `
  -d '{}'
```

Inspect execution details and payloads anytime in the n8n UI under **Executions**.
