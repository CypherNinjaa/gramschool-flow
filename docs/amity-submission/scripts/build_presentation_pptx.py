import os
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
from pptx.oxml.ns import qn
from pptx.oxml import parse_xml
from PIL import Image

TEMPLATE_PPTX = r"C:\Users\Vikash\Downloads\amity official synopsis rule docx\PPT Guidelines.pptx"
BASE_DIR = r"D:\gramschool-flow\docs\amity-submission"
DIAG_DIR = os.path.join(BASE_DIR, "assets", "diagrams")
SHOT_DIR = os.path.join(BASE_DIR, "assets", "screenshots")
OUT_PPTX = os.path.join(BASE_DIR, "Gram_School_Official_Amity_PPT.pptx")

BLACK = RGBColor(0x00, 0x00, 0x00)
NAVY = RGBColor(0x0F, 0x29, 0x42)
DARK_TEXT = RGBColor(0x1E, 0x29, 0x3B)
MUTED = RGBColor(0x47, 0x55, 0x69)
BORDER = RGBColor(0xCB, 0xD5, 0xE1)
ROW_ALT = RGBColor(0xF8, 0xFA, 0xFC)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
GREEN = RGBColor(0x04, 0x78, 0x57)

STUDENTS = [
    "ALOK RAJ (A45304824116)",
    "KESHAV RAJ (A45304824149)",
    "DIVYA PRAKASH (A45304824137)",
    "HARSH RAJ (A45304824107)",
]


def delete_slide(prs, slide_index):
    rId = prs.slides._sldIdLst[slide_index].rId
    prs.part.drop_rel(rId)
    del prs.slides._sldIdLst[slide_index]


def enable_bullet(p):
    pPr = p._p.get_or_add_pPr()
    for tag in ("a:buNone", "a:buChar", "a:buAutoNum"):
        el = pPr.find(qn(tag))
        if el is not None:
            pPr.remove(el)
    pPr.set("marL", "342900")
    pPr.set("indent", "-228600")
    pPr.append(parse_xml('<a:buFont xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" typeface="Arial"/>'))
    pPr.append(parse_xml('<a:buChar xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" char="•"/>'))


def disable_bullet(p):
    pPr = p._p.get_or_add_pPr()
    for tag in ("a:buChar", "a:buAutoNum", "a:buNone"):
        el = pPr.find(qn(tag))
        if el is not None:
            pPr.remove(el)
    pPr.append(parse_xml('<a:buNone xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"/>'))


def add_title_heading(slide, text, top=1.32, size=24):
    """Exact Amity PPT Guidelines centered bold heading below yellow/black rule."""
    tb = slide.shapes.add_textbox(Inches(0.85), Inches(top), Inches(11.63), Inches(0.58))
    tf = tb.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    disable_bullet(p)
    r = p.add_run()
    r.text = text
    r.font.name = "Calibri"
    r.font.size = Pt(size)
    r.font.bold = True
    r.font.color.rgb = BLACK
    return tb


def add_bullet_box(slide, x, y, w, h, items, font_size=16, space_after=10, line_spacing=1.22):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = Inches(0.06)
    tf.margin_right = Inches(0.06)
    tf.margin_top = Inches(0.04)
    tf.margin_bottom = Inches(0.04)
    for idx, item in enumerate(items):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.alignment = PP_ALIGN.LEFT
        p.space_after = Pt(space_after)
        p.line_spacing = line_spacing
        enable_bullet(p)
        if isinstance(item, tuple):
            lead, rest = item
            r1 = p.add_run()
            r1.text = lead
            r1.font.name = "Calibri"
            r1.font.size = Pt(font_size)
            r1.font.bold = True
            r1.font.color.rgb = BLACK
            r2 = p.add_run()
            r2.text = rest
            r2.font.name = "Calibri"
            r2.font.size = Pt(font_size)
            r2.font.color.rgb = DARK_TEXT
        else:
            r = p.add_run()
            r.text = item
            r.font.name = "Calibri"
            r.font.size = Pt(font_size)
            r.font.color.rgb = DARK_TEXT
    return tb


def add_plain_text(slide, x, y, w, h, lines, font_size=16, bold=False, color=BLACK, align=PP_ALIGN.CENTER, space_after=6):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    for idx, entry in enumerate(lines):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.alignment = align
        p.space_after = Pt(space_after)
        disable_bullet(p)
        if isinstance(entry, tuple):
            txt, sz, bld, col = entry
        else:
            txt, sz, bld, col = entry, font_size, bold, color
        r = p.add_run()
        r.text = txt
        r.font.name = "Calibri"
        r.font.size = Pt(sz)
        r.font.bold = bld
        r.font.color.rgb = col
    return tb


def add_fitted_image(slide, img_path, x, y, max_w, max_h, caption=None):
    if not os.path.exists(img_path):
        return
    cap_h = 0.34 if caption else 0.0
    avail_h = max_h - cap_h
    with Image.open(img_path) as im:
        iw, ih = im.size
    ratio = iw / ih
    box_ratio = max_w / avail_h
    if ratio > box_ratio:
        w = max_w
        h = max_w / ratio
    else:
        h = avail_h
        w = avail_h * ratio
    px = x + (max_w - w) / 2
    py = y + (avail_h - h) / 2

    frame = slide.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, Inches(px - 0.025), Inches(py - 0.025), Inches(w + 0.05), Inches(h + 0.05)
    )
    frame.fill.solid()
    frame.fill.fore_color.rgb = WHITE
    frame.line.color.rgb = BORDER
    frame.line.width = Pt(0.9)

    slide.shapes.add_picture(img_path, Inches(px), Inches(py), width=Inches(w), height=Inches(h))
    if caption:
        add_plain_text(slide, x, py + h + 0.06, max_w, 0.30, [(caption, 11.5, True, NAVY)], align=PP_ALIGN.CENTER, space_after=0)


def add_slide_number(slide, idx, total):
    add_plain_text(slide, 11.4, 6.96, 1.35, 0.32, [(f"{idx} / {total}", 11, False, MUTED)], align=PP_ALIGN.RIGHT, space_after=0)


def add_table(slide, x, y, w, h, headers, rows, col_widths, font_size=12):
    tbl_shape = slide.shapes.add_table(1 + len(rows), len(headers), Inches(x), Inches(y), Inches(w), Inches(h))
    tbl = tbl_shape.table
    for i, cw in enumerate(col_widths):
        tbl.columns[i].width = Inches(cw)

    for c, h_txt in enumerate(headers):
        cell = tbl.cell(0, c)
        cell.fill.solid()
        cell.fill.fore_color.rgb = NAVY
        cell.vertical_anchor = MSO_ANCHOR.MIDDLE
        p = cell.text_frame.paragraphs[0]
        p.alignment = PP_ALIGN.LEFT
        r = p.add_run()
        r.text = h_txt
        r.font.name = "Calibri"
        r.font.size = Pt(font_size)
        r.font.bold = True
        r.font.color.rgb = WHITE

    for r_i, row in enumerate(rows, start=1):
        for c_i, val in enumerate(row):
            cell = tbl.cell(r_i, c_i)
            cell.fill.solid()
            cell.fill.fore_color.rgb = ROW_ALT if r_i % 2 == 0 else WHITE
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            p = cell.text_frame.paragraphs[0]
            p.alignment = PP_ALIGN.CENTER if val == "PASS" else PP_ALIGN.LEFT
            r = p.add_run()
            r.text = str(val)
            r.font.name = "Calibri"
            r.font.size = Pt(font_size - 0.5)
            r.font.bold = (c_i == 0 or val == "PASS")
            r.font.color.rgb = GREEN if val == "PASS" else (BLACK if c_i == 0 else DARK_TEXT)
    return tbl_shape


def build_official_amity_ppt():
    # Load official Amity PPT Guidelines template directly so Slide Master, Amity Logo,
    # Half-Yellow/Half-Black header line, and Navy bottom line are 100% authentic!
    prs = Presentation(TEMPLATE_PPTX)

    # Remove the 4 sample slides cleanly while preserving the official Slide Master & Layouts
    while len(prs.slides) > 0:
        delete_slide(prs, len(prs.slides) - 1)

    # Layout 1 ('1_Title Slide') inherits the official Amity Master (logo + yellow/black bar + bottom navy rule)
    # with zero stray sample placeholders!
    amity_layout = prs.slide_layouts[1]

    def new_slide():
        return prs.slides.add_slide(amity_layout)

    # ==============================================================
    # SLIDE 1: TITLE SLIDE (Exact Amity PPT Guidelines Slide 1 Layout)
    # ==============================================================
    s1 = new_slide()
    add_plain_text(
        s1, 0.85, 1.65, 11.63, 0.90,
        [
            ("Gram School", 40, True, BLACK),
        ],
        align=PP_ALIGN.CENTER,
        space_after=4,
    )

    # Left: Presented By (exact position matching tpl_slide_01)
    add_plain_text(
        s1, 0.50, 2.95, 5.20, 2.35,
        [("Presented By", 20, True, BLACK)] + [(st, 17.5, False, BLACK) for st in STUDENTS],
        align=PP_ALIGN.CENTER,
        space_after=6,
    )

    # Right: Under the Supervision of (exact position matching tpl_slide_01)
    add_plain_text(
        s1, 7.60, 2.95, 5.10, 2.10,
        [
            ("Under the Supervision of", 20, True, BLACK),
            ("Mr. Arvind Kumar Mishra", 18.5, False, BLACK),
            ("Associate Professor", 17.5, False, BLACK),
        ],
        align=PP_ALIGN.CENTER,
        space_after=8,
    )

    # Bottom Center: Department, University, Program & Date (exact position matching tpl_slide_01)
    add_plain_text(
        s1, 1.40, 5.55, 10.53, 1.15,
        [
            ("Amity Institute Of Information Technology, Patna", 20, False, BLACK),
            ("BCA (Hons. with Research)  |  Session 2024–27", 17, False, DARK_TEXT),
            ("05 December, 2026", 16, False, MUTED),
        ],
        align=PP_ALIGN.CENTER,
        space_after=4,
    )

    # ==============================================================
    # SLIDE 2: OUTLINE (Exact 11 Topics from PPT Guidelines.pptx)
    # ==============================================================
    s2 = new_slide()
    add_title_heading(s2, "Outline", top=1.28)
    add_bullet_box(
        s2, 1.10, 2.08, 11.10, 4.75,
        [
            "Introduction",
            "Problem Statement",
            "Objectives",
            "Methodology",
            "Dataset Description",
            "System Architecture (DFD, ER, Activity Diagram)",
            "Results and Discussion",
            "Advantages and Limitations",
            "Future Scope",
            "Conclusion",
            "References",
        ],
        font_size=16.5,
        space_after=6,
        line_spacing=1.15,
    )

    # ==============================================================
    # SLIDE 3: INTRODUCTION
    # ==============================================================
    s3 = new_slide()
    add_title_heading(s3, "Introduction")
    add_bullet_box(
        s3, 0.95, 2.15, 11.40, 4.65,
        [
            ("Academic Operations Challenge: ", "K–12 schools and academies coordinate daily classes, faculty schedules, attendance registers, student profiles, and annual grade promotions across dozens of sections."),
            ("Current Reality: ", "Most institutions rely on disconnected spreadsheets, paper attendance logs, and manual timetable drafts that break easily whenever a teacher or class changes."),
            ("Proposed Solution — Gram School: ", "A full-stack MERN + TypeScript academic operating system built around precision scheduling, verified daily attendance, and clean institutional governance."),
            ("Tripartite Role Design: ", "Provides dedicated, JWT-secured workspaces for Administrators, Teachers (Class Teachers & Subject Faculty), and Enrolled Students."),
            ("Audit-Ready Outputs: ", "Delivers one-click UTF-8 CSV and print-ready landscape PDF exports for attendance registers, compliance logs, and weekly timetables."),
        ],
        font_size=16,
        space_after=12,
    )

    # ==============================================================
    # SLIDE 4: INTRODUCTION CONTD.. (Exact Amity Contd.. Convention)
    # ==============================================================
    s4 = new_slide()
    add_title_heading(s4, "Introduction Contd..")
    add_bullet_box(
        s4, 0.95, 2.15, 11.40, 4.65,
        [
            ("Conflict-Proof Visual Scheduling: ", "Interactive Mon–Sun drag-and-drop Schedule Studio Canvas paired with an atomic 409 Conflict Engine and sub-500ms O(1) bitmap Auto-Schedule Generator."),
            ("Strict Class Teacher Attendance Rule: ", "Database and API enforce a maximum of one homeroom class per Class Teacher; only that designated teacher can submit or update class roll-call."),
            ("Dedicated Student Dashboard & Table Profiles: ", "Students inspect class details, Class Teacher contacts, class routines, and personal attendance history; all 3 roles manage contact details and passwords on a unified Profile page."),
            ("Collision-Free Annual Grade Promotion: ", "Supports individual promotion, checkbox batch promotion/graduation, Alumni archiving, and atomic top-down school-wide Academic Year Rollover."),
            ("Modern Studio Ergonomics: ", "Collapsible (64 px) and drag-resizable (188–340 px) sidebar, Ctrl+K Command Palette, pagination across all tables, and password visibility toggles."),
        ],
        font_size=16,
        space_after=12,
    )

    # ==============================================================
    # SLIDE 5: PROBLEM STATEMENT
    # ==============================================================
    s5 = new_slide()
    add_title_heading(s5, "Problem Statement")
    add_bullet_box(
        s5, 0.95, 2.15, 11.40, 4.65,
        [
            ("1. Timetable Double-Booking Clashes: ", "Manual scheduling permits assigning one teacher to two classes during overlapping periods or scheduling two subjects simultaneously inside the same class."),
            ("2. Unverified Attendance & Poor Compliance Visibility: ", "Without strict homeroom RBAC, unauthorized staff can overwrite registers, while principals lack a real-time view of submitted versus pending classes."),
            ("3. Lack of Student Self-Service & Password Lifecycle Control: ", "Students lack direct visibility into routines, Class Teachers, and attendance records; legacy tools often fail to revoke blocked or graduated accounts immediately."),
            ("4. Collision-Prone Academic Year Transitions: ", "Promoting Grade 1 to Grade 2 while Grade 2 still holds roll numbers causes duplicate-key (E11000) failures, accidental double-jumping, or erased attendance history."),
            ("5. Cluttered & Rigid Interfaces: ", "Traditional school ERPs lack fast pagination, break-aware scheduling, keyboard shortcuts, and clean print-ready PDF/CSV reporting."),
        ],
        font_size=16,
        space_after=12,
    )

    # ==============================================================
    # SLIDE 6: OBJECTIVES
    # ==============================================================
    s6 = new_slide()
    add_title_heading(s6, "Objectives")
    add_bullet_box(
        s6, 0.95, 2.15, 11.40, 4.65,
        [
            ("Multi-Role Security & Governance: ", "Enforce server-side JWT + bcrypt + Zod RBAC across Admin, Class Teacher, Subject Teacher, and Student roles with all 5 password change and Admin reset flows."),
            ("Zero-Overlap Timetable Studio: ", "Implement drag-and-drop Mon–Sun scheduling with real-time clash alerts, atomic HTTP 409 server validation, custom period lengths (15–180 min), and Lunch Break exclusion."),
            ("Sub-Second Automated Timetable Generation: ", "Design an O(1) typed-array occupancy bitmap solver using MRV ordering and 1-hop intra-class swap repair."),
            ("Accountable Daily Attendance & Compliance Radar: ", "Enforce the 1-Class-Teacher invariant, track daily submission status (Taken vs. Pending), and compute 7-day attendance rates."),
            ("Atomic Class Promotion & Alumni Archival: ", "Build individual/batch promotion and top-down Academic Year Rollover with automatic roll-conflict resolution and lifetime cross-class attendance retention."),
        ],
        font_size=16,
        space_after=12,
    )

    # ==============================================================
    # SLIDE 7: METHODOLOGY
    # ==============================================================
    s7 = new_slide()
    add_title_heading(s7, "Methodology")
    add_bullet_box(
        s7, 0.65, 2.05, 5.55, 4.70,
        [
            ("Frontend Architecture: ", "React 18.3, TypeScript 5.7, Vite 6.2, Tailwind CSS, Radix UI primitives, @dnd-kit, GSAP Flip, Motion, cmdk, and jsPDF."),
            ("Backend & Security: ", "Node.js ESM, Express 4.21, Zod 3.24 validation, JWT bearer tokens, bcryptjs hashing, and live DB status guards."),
            ("Database & Indexing: ", "MongoDB + Mongoose 8.13 with partial unique indexes on ClassRoom (1 Class Teacher) and Student (active-only roll #)."),
            ("Algorithmic Solvers: ", "Interval overlap rule (A_start < B_end AND B_start < A_end), Uint8Array bitmaps, and temporary roll-staging bulkWrites."),
            ("Verification Strategy: ", "11 automated backend integration tests, strict tsc --noEmit, Vite build, and live 1280×800 browser E2E audits."),
        ],
        font_size=14,
        space_after=9,
    )
    add_fitted_image(s7, os.path.join(DIAG_DIR, "fig_1_1_gantt_chart.png"), 6.35, 2.05, 6.45, 4.65,
                     caption="16-Week NTCC Project Work Plan & Gantt Chart")

    # ==============================================================
    # SLIDE 8: DATASET DESCRIPTION
    # ==============================================================
    s8 = new_slide()
    add_title_heading(s8, "Dataset Description")
    add_bullet_box(
        s8, 0.95, 2.02, 11.40, 1.45,
        [
            ("Operational Database & Seeded Campus Dataset: ", "MongoDB database (gram_school_db) structured into 7 normalized collections seeded with multi-school academic records (Oakridge Academy & Riverside Public School) for deterministic validation."),
            ("Referential Integrity: ", "Compound and partial unique indexes guarantee zero duplicate roll numbers among active students while preserving graduated Alumni and historical attendance records."),
        ],
        font_size=14.5,
        space_after=6,
    )
    add_table(
        s8, 0.95, 3.52, 11.40, 3.20,
        ["Collection", "Seeded Scope (Oakridge)", "Key Attributes & Enforced Constraints"],
        [
            ("Schools", "2 Institutions", "Working hours, slot duration (15–180m), Lunch Break window, academicSession"),
            ("Users", "1 Admin + 6 Teachers", "Email/Employee ID, bcrypt passwordHash, role, status (active/blocked/deactivated)"),
            ("ClassRooms", "4 Classes (Grade 1-A..4-A)", "Unique (schoolId, name, section); Partial Unique 1 Class Teacher per class"),
            ("Subjects", "6 Core Subjects", "Unique code, 6-color spectrum token, weeklyTargetPeriods quota"),
            ("Students", "36 Active (9 per class)", "Auto studentCode (OAK-GRADE1A-01), Active-only unique roll #, Alumni & promotionHistory[]"),
            ("ScheduleSlots", "Recurring Mon–Sun Grid", "startMin/endMin integers, room, indexed by (schoolId, dayOfWeek, teacherId/classId)"),
            ("AttendanceRecords", "Multi-day Roll Logs", "Unique (classId, date), entries[{studentId, status, note}], cross-class student history"),
        ],
        col_widths=[1.75, 2.35, 7.30],
        font_size=11.5,
    )

    # ==============================================================
    # SLIDE 9: SYSTEM ARCHITECTURE
    # ==============================================================
    s9 = new_slide()
    add_title_heading(s9, "System Architecture")
    add_fitted_image(s9, os.path.join(DIAG_DIR, "fig_4_1_system_architecture.png"), 0.70, 1.98, 11.93, 4.92,
                     caption="Three-Tier Full-Stack System Architecture (React/TS -> Express/RBAC Services -> MongoDB)")

    # ==============================================================
    # SLIDE 10: SYSTEM ARCHITECTURE CONTD.. (DFD)
    # ==============================================================
    s10 = new_slide()
    add_title_heading(s10, "System Architecture Contd.. (DFD)")
    add_fitted_image(s10, os.path.join(DIAG_DIR, "fig_4_2_dfd_level0.png"), 0.50, 2.02, 5.95, 4.82,
                     caption="Level 0 DFD (Context Diagram — 4 External Actors)")
    add_fitted_image(s10, os.path.join(DIAG_DIR, "fig_4_3_dfd_level1.png"), 6.65, 2.02, 6.18, 4.82,
                     caption="Level 1 DFD (Processes 1.0–7.0 & Data Stores D1–D7)")

    # ==============================================================
    # SLIDE 11: SYSTEM ARCHITECTURE CONTD.. (ER & Activity Diagram)
    # ==============================================================
    s11 = new_slide()
    add_title_heading(s11, "System Architecture Contd.. (ER & Activity Flow)")
    add_fitted_image(s11, os.path.join(DIAG_DIR, "fig_4_4_er_diagram.png"), 0.50, 2.02, 6.10, 4.82,
                     caption="Entity-Relationship Diagram (7 MongoDB Collections)")
    add_fitted_image(s11, os.path.join(DIAG_DIR, "fig_4_5_algorithm_flowchart.png"), 6.75, 2.02, 6.08, 4.82,
                     caption="Activity / Process Flow: Auto-Scheduler & Atomic Rollover")

    # ==============================================================
    # SLIDE 12: RESULTS AND DISCUSSION (Admin Overview & Schedule Studio)
    # ==============================================================
    s12 = new_slide()
    add_title_heading(s12, "Results and Discussion")
    add_fitted_image(s12, os.path.join(SHOT_DIR, "fig_7_2_overview.png"), 0.55, 2.00, 6.00, 3.85,
                     caption="Admin Command Overview & Attendance Compliance Radar")
    add_fitted_image(s12, os.path.join(SHOT_DIR, "fig_7_3_schedule.png"), 6.78, 2.00, 6.00, 3.85,
                     caption="Visual Drag-and-Drop Schedule Studio with Lunch Break")
    add_bullet_box(
        s12, 0.70, 5.95, 11.90, 0.95,
        [
            "Admin Overview aggregates live school compliance (2/4 classes submitted, 7-day trend) while Schedule Canvas enforces zero overlaps and supports sub-500ms Auto-Generation with Lunch Break exclusion.",
        ],
        font_size=13.5,
        space_after=2,
    )

    # ==============================================================
    # SLIDE 13: RESULTS AND DISCUSSION CONTD.. (Attendance & Promotion)
    # ==============================================================
    s13 = new_slide()
    add_title_heading(s13, "Results and Discussion Contd..")
    add_fitted_image(s13, os.path.join(SHOT_DIR, "fig_7_4_attendance.png"), 0.55, 2.00, 6.00, 3.85,
                     caption="Attendance Command Center (Consolidated Class Selector)")
    add_fitted_image(s13, os.path.join(SHOT_DIR, "fig_7_5_students_roster.png"), 6.78, 2.00, 6.00, 3.85,
                     caption="Students Roster: Individual/Batch Promotion, Alumni & Rollover")
    add_bullet_box(
        s13, 0.70, 5.95, 11.90, 0.95,
        [
            "Consolidated Attendance selector eliminates duplicate class cards and reports exact pending counts; Students Roster enables 1-click promotion, checkbox batch graduation, and atomic top-down Year Rollover with 0 px overflow.",
        ],
        font_size=13.5,
        space_after=2,
    )

    # ==============================================================
    # SLIDE 14: RESULTS AND DISCUSSION CONTD.. (Student Portal & Verification)
    # ==============================================================
    s14 = new_slide()
    add_title_heading(s14, "Results and Discussion Contd..")
    add_fitted_image(s14, os.path.join(SHOT_DIR, "fig_7_6_student_portal.png"), 0.55, 2.02, 5.95, 4.70,
                     caption="Dedicated Student Dashboard (Class Teacher, Routine & History)")
    add_table(
        s14, 6.72, 2.08, 6.05, 4.45,
        ["Verification Suite", "Observed Benchmark", "Status"],
        [
            ("Backend API Tests", "11 / 11 passed (0 failed, 0 skipped)", "PASS"),
            ("Password Flows (All 5)", "Admin/Teacher/Student self + Admin resets", "PASS"),
            ("Auto-Schedule Speed", "< 500 ms school-wide, 0 clashes", "PASS"),
            ("Class Promotion / Rollover", "Roll auto-fix, Alumni 403, session++", "PASS"),
            ("TypeScript & Vite Build", "0 TS errors · 2,765 modules bundled", "PASS"),
            ("Live 1280×800 E2E Audit", "0 JS errors · 0 HTTP >= 400 · 0 px clip", "PASS"),
        ],
        col_widths=[2.05, 3.10, 0.90],
        font_size=11.5,
    )

    # ==============================================================
    # SLIDE 15: ADVANTAGES AND LIMITATIONS
    # ==============================================================
    s15 = new_slide()
    add_title_heading(s15, "Advantages and Limitations")

    add_plain_text(s15, 0.70, 2.02, 5.70, 0.42, [("Advantages", 18, True, NAVY)], align=PP_ALIGN.LEFT, space_after=0)
    add_bullet_box(
        s15, 0.70, 2.50, 5.75, 4.25,
        [
            "Mathematically eliminates cross-class teacher and intra-class timetable overlaps on both client and server.",
            "Enforces strict 1-Class-Teacher attendance ownership with real-time Admin Compliance Radar.",
            "Handles complete student lifecycle: enrollment, Student Portal, individual/batch promotion, Alumni graduation, and atomic Year Rollover.",
            "Unified table-view Profile management and all 5 password change/reset flows across Admin, Teacher & Student.",
            "Clean, fast UI with collapsible/resizable sidebar, Ctrl+K Command Palette, pagination, and UTF-8 CSV / landscape PDF exports.",
        ],
        font_size=14.5,
        space_after=9,
    )

    # Subtle vertical separator line between columns
    sep = s15.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(6.62), Inches(2.05), Inches(0.015), Inches(4.55))
    sep.fill.solid()
    sep.fill.fore_color.rgb = BORDER
    sep.line.fill.background()

    add_plain_text(s15, 6.85, 2.02, 5.75, 0.42, [("Limitations", 18, True, NAVY)], align=PP_ALIGN.LEFT, space_after=0)
    add_bullet_box(
        s15, 6.85, 2.50, 5.75, 4.25,
        [
            "Financial accounting modules (fee invoicing, receipts, and staff payroll) are outside the current release boundary.",
            "Automated external SMS / WhatsApp guardian alerts for student absences are not yet integrated.",
            "Requires an active LAN or internet connection to communicate with the Express API and MongoDB server.",
            "Biometric / RFID classroom hardware attendance readers are not natively linked in v1.",
            "Examination mark-sheet grading and digital report-card generation are scheduled for the next phase.",
        ],
        font_size=14.5,
        space_after=9,
    )

    # ==============================================================
    # SLIDE 16: FUTURE SCOPE
    # ==============================================================
    s16 = new_slide()
    add_title_heading(s16, "Future Scope")
    add_bullet_box(
        s16, 0.95, 2.15, 11.40, 4.65,
        [
            ("Examination & Digital Report Cards: ", "Add exam timetables, subject-wise faculty gradebooks, automated GPA calculation, and printable PDF report cards linked to promotion eligibility."),
            ("Real-Time Guardian Notifications: ", "Integrate SMS, WhatsApp, and email alerts triggered automatically when a student is marked Absent or Late, or when schedules change."),
            ("Fee Collection & Financial Ledger: ", "Introduce class-wise fee structures, installment tracking, online payment links, and automated receipt generation."),
            ("Biometric / RFID & Smart-Card Attendance: ", "Sync physical classroom attendance terminals directly with the Attendance API to reduce daily roll-call effort further."),
            ("Offline-First PWA & Multi-Language Support: ", "Add Service Worker + IndexedDB offline synchronization for low-connectivity regions alongside bilingual Hindi/English UI support."),
        ],
        font_size=16,
        space_after=12,
    )

    # ==============================================================
    # SLIDE 17: CONCLUSION
    # ==============================================================
    s17 = new_slide()
    add_title_heading(s17, "Conclusion")
    add_bullet_box(
        s17, 0.95, 2.15, 11.40, 4.65,
        [
            ("Unified Academic Operating System: ", "Gram School consolidates multi-school governance, visual & automated timetabling, daily attendance compliance, student self-service, and annual class progression into one cohesive platform."),
            ("Proven Algorithmic & Database Integrity: ", "Interval overlap checks, O(1) typed-array auto-scheduling, partial unique indexes, and temporary roll-staging guarantee zero double-bookings and collision-free Academic Year Rollovers."),
            ("End-to-End Verification: ", "Validated across 11/11 automated backend integration tests, strict TypeScript compilation, production Vite builds (2,765 modules), and clean live desktop browser audits."),
            ("Institutional Impact: ", "Reduces administrative scheduling time from hours to milliseconds while providing verifiable attendance accountability and transparent student access."),
        ],
        font_size=16,
        space_after=14,
    )

    # ==============================================================
    # SLIDE 18: REFERENCES
    # ==============================================================
    s18 = new_slide()
    add_title_heading(s18, "References", top=1.28)
    add_bullet_box(
        s18, 0.90, 1.98, 11.53, 4.25,
        [
            "Pillay, N.: A survey of school timetabling research. Annals of Operations Research 218(1), 261–293 (2014).",
            "Post, G., Kingston, J.H., et al.: XHSTT: an XML archive for high school timetabling problems in different countries. Annals of Operations Research 218(1), 295–301 (2014).",
            "Sandhu, R.S., Coyne, E.J., Feinstein, H.L., Youman, C.E.: Role-based access control models. IEEE Computer 29(2), 38–47 (1996).",
            "Russell, S., Norvig, P.: Artificial Intelligence: A Modern Approach. 4th edn. Pearson, Hoboken (2020).",
            "Jones, M., Bradley, J., Sakimura, N.: JSON Web Token (JWT). RFC 7519, IETF (2015).",
            "Provos, N., Mazieres, D.: A future-adaptable password scheme (bcrypt). USENIX Annual Technical Conference, pp. 81–91 (1999).",
            "MongoDB & Mongoose Documentation: Partial Indexes & Aggregation Pipelines. https://www.mongodb.com/docs/manual/.",
            "React 18, TypeScript, Express.js, Tailwind CSS, Radix UI & GSAP Official Documentation.",
        ],
        font_size=13.5,
        space_after=7,
        line_spacing=1.15,
    )
    add_plain_text(s18, 0.90, 6.28, 11.53, 0.50, [("Thank You — Questions & Live Demo", 20, True, NAVY)], align=PP_ALIGN.CENTER, space_after=0)

    # Stamp clean slide numbers on Slides 2..N (keeping Slide 1 pure like official Amity template)
    total = len(prs.slides)
    for idx in range(2, total + 1):
        add_slide_number(prs.slides[idx - 1], idx, total)

    prs.save(OUT_PPTX)
    print(f"Saved official Amity-template PPTX ({total} slides):", OUT_PPTX)


if __name__ == "__main__":
    build_official_amity_ppt()
