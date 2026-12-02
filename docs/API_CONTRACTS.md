# GramSchool Flow — Shared API & Sync Contracts

All endpoints under `/api` return JSON. Authenticated routes require `Authorization: Bearer <jwt>`. Webhook routes require header `x-n8n-secret: <N8N_WEBHOOK_SECRET>`.

## 1. Bilingual String Shape
```json
{ "en": "Grade 4-5 Combined", "hi": "कक्षा 4-5 संयुक्त" }
```

## 2. Auth Endpoints
- `POST /api/auth/register` -> `{ name, phone, password, role?, schoolId?, preferredLanguage?: "hi"|"en" }` -> `{ token, user }`
- `POST /api/auth/login` -> `{ phone, password }` -> `{ token, user }`
- `GET /api/auth/me` -> `{ user }`
- `PATCH /api/auth/language` -> `{ preferredLanguage: "hi"|"en" }` -> `{ user }`

User object:
```json
{
  "_id": "...",
  "name": "Sunita Devi",
  "phone": "9876543210",
  "role": "teacher",
  "schoolId": "...",
  "assignedClassIds": ["..."],
  "preferredLanguage": "hi",
  "telegramChatId": ""
}
```

## 3. Master Data (`school`, `classes`, `students`)
- `GET /api/classes` -> `{ classes: [...] }`
- `POST /api/classes` -> `{ name: {en, hi}, grade, isMultiGrade, gradesCovered, subjects }` -> `{ class }`
- `GET /api/students?classId=...` -> `{ students: [...] }`
- `POST /api/students` -> `{ classId, rollNo, name, guardianName, guardianPhone, preferredLanguage }` -> `{ student }`

## 4. Lesson Plans
- `GET /api/lessons?classId=...&weekStartDate=YYYY-MM-DD` -> `{ lessons: [...] }`
- `POST /api/lessons/generate` -> `{ classId, weekStartDate, subject: {en, hi}, curriculumUnit: {en, hi}, focusNotes? }`
  - Calls n8n `WF-1` webhook if `N8N_LESSON_WEBHOOK_URL` is set & reachable; otherwise immediately builds rich bilingual rural NCERT fallback lesson plan (`generatedBy: "template"` vs `"n8n-agent"`).
  - Returns `201 { lesson, source: "n8n-agent" | "template" }`
- `PATCH /api/lessons/:id/status` -> `{ status: "draft" | "scheduled" | "in_progress" | "completed" }`
  - Monotonic guard: cannot downgrade `"completed"` to an earlier stage (`409` or preserved with `monotonicPreserved: true`).

## 5. Attendance
- `GET /api/attendance?classId=...&date=YYYY-MM-DD` -> `{ record }` (or `{ records }` if no `date`)
- `POST /api/attendance` -> `{ classId, date, entries: [{ studentId, status: "present"|"absent"|"late"|"half_day", note? }], clientMutationId?, deviceTimestamp? }` -> `200 { record, alertsTriggered }`
- `GET /api/attendance/report?schoolId=...&days=7` -> `{ summary, classBreakdown, chronicAbsentees }` (students with `>= 3` consecutive absences)

## 6. Feedback
- `GET /api/feedback?classId=...&lessonPlanId=...` -> `{ feedback: [...] }`
- `POST /api/feedback` -> `{ classId, studentId?, lessonPlanId?, language: "hi"|"en", engagementScore: 1..5, comprehensionLevel: "low"|"medium"|"high", notes, tags?, clientMutationId? }` -> `201 { entry }`
- `GET /api/feedback/pending` (JWT or `x-n8n-secret`) -> `{ pending: [{ teacherId, teacherName, preferredLanguage, telegramChatId, classId, className, lessonPlanId, weekStartDate }] }`

## 7. Offline Sync Engine
- `GET /api/sync/bootstrap` -> `{ school, classes, students, lessons, attendance, feedback, notifications, serverTime }`
- `POST /api/sync/batch` ->
  Request:
  ```json
  {
    "deviceId": "dev-...",
    "mutations": [
      {
        "clientMutationId": "uuid-v4",
        "entity": "attendance" | "feedback" | "lessonStatus",
        "deviceTimestamp": "2026-12-02T10:15:00.000Z",
        "payload": {}
      }
    ]
  }
  ```
  Response:
  ```json
  {
    "batchId": "...",
    "serverTime": "2026-12-02T10:20:00.000Z",
    "results": [
      { "clientMutationId": "uuid-v4", "status": "accepted" | "duplicate" | "conflict" | "error", "entityId": "...", "message": "..." }
    ]
  }
  ```
- `GET /api/sync/pull?since=ISO_TIMESTAMP` -> `{ serverTime, lessons, attendance, feedback, notifications, syncConflicts }`

## 8. Notifications & n8n Webhooks
- `GET /api/notifications` -> `{ notifications: [...] }`
- `PATCH /api/notifications/:id/ack` -> `{ notification }`
- `POST /api/webhooks/n8n/lesson-ready` (`x-n8n-secret`) -> `{ lessonPlanId?, schoolId, classId, teacherId, weekStartDate, subject, days, n8nExecutionId }`
- `POST /api/webhooks/n8n/attendance-report` (`x-n8n-secret`) -> `{ schoolId, teacherId?, classId?, digest: {en, hi}, chronicAbsentees[], n8nExecutionId }`
- `POST /api/webhooks/n8n/reminder-log` (`x-n8n-secret`) -> `{ schoolId, teacherId, classId, type, channel, language, message: {en, hi}, status, n8nExecutionId }`
