# PRODUCT.md — School Studio OS

## Core Identity
**School Studio OS** is an operational School Management System engineered around precision academic scheduling, clean administrative governance, and strict Class Teacher attendance accountability.

## Roles (Admin & Teacher Only — Zero Student Login)
1. **Admin (Top Authority)**
   - Creates and manages Schools (name, code, board, academic session, working hours, active days Mon–Sun).
   - Creates, edits, and deletes Classes, Subjects, and Students.
   - Assigns at most one Class Teacher per class (and ensures any Teacher is Class Teacher of at most one class).
   - Creates Teacher login credentials (email/ID + password), resets passwords, and controls lifecycle states (`active`, `blocked`, `deactivated`, or permanent `delete`).
   - Builds and edits every class's weekly (`Mon`–`Sun`) calendar-dated timetable on a visual drag-and-drop canvas with real-time cross-class teacher conflict prevention and intra-class overlap blocking.
   - Monitors real-time Attendance Compliance across all classes (who took attendance vs. who has not yet submitted) and exports Attendance & Class Schedule reports in CSV and PDF.
2. **Teacher**
   - Authenticates with Admin-issued credentials (blocked or deactivated accounts are immediately denied access).
   - Views personal weekly teaching schedule across all assigned classes and subjects.
   - **Class Teacher Rule:** Only the designated Class Teacher of a class can mark, save, or edit daily attendance for that class. Subject-only teachers cannot mark attendance.
   - Exports own class attendance (if Class Teacher) and personal weekly schedule.

## Primary Mode (Impeccable)
**Operate** — Every screen prioritizes immediate legibility, fast execution of daily administrative workflows, unambiguous state feedback, and zero visual noise.
