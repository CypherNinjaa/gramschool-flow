import os
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
from PIL import Image

BASE_DIR = r"D:\gramschool-flow\docs\amity-submission"
LOGO_PATH = os.path.join(BASE_DIR, "assets", "brand", "amity_logo_ppt.png")
DIAG_DIR = os.path.join(BASE_DIR, "assets", "diagrams")
SHOT_DIR = os.path.join(BASE_DIR, "assets", "screenshots")
OUT_PPTX = os.path.join(BASE_DIR, "School_Studio_OS_Presentation_Amity_AIIT.pptx")

# Amity Academic Palette
NAVY = RGBColor(0x0F, 0x29, 0x42)
COBALT = RGBColor(0x1D, 0x4E, 0xD8)
GOLD = RGBColor(0xD9, 0x77, 0x06)
AMITY_YELLOW = RGBColor(0xF5, 0x9E, 0x0B)
TEAL = RGBColor(0x0F, 0x76, 0x6E)
CRIMSON = RGBColor(0xBE, 0x12, 0x3C)
PLUM = RGBColor(0x6D, 0x28, 0xD9)
INK = RGBColor(0x0F, 0x17, 0x2A)
MUTED = RGBColor(0x47, 0x55, 0x69)
BORDER = RGBColor(0xCB, 0xD5, 0xE1)
BG_SOFT = RGBColor(0xF8, 0xFA, 0xFC)
COBALT_SOFT = RGBColor(0xEF, 0xF6, 0xFF)
TEAL_SOFT = RGBColor(0xF0, 0xFD, 0xFA)
GOLD_SOFT = RGBColor(0xFF, 0xFB, 0xEB)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)

STUDENTS = [
    ("ALOK RAJ", "A45304824116"),
    ("KESHAV RAJ", "A45304824149"),
    ("DIVYA PRAKASH", "A45304824137"),
    ("HARSH RAJ", "A45304824107"),
]

TOTAL_SLIDES = 15


def add_rect(slide, x, y, w, h, fill_rgb=WHITE, border_rgb=None, border_pt=1.0, rounded=False):
    shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if rounded else MSO_SHAPE.RECTANGLE
    shp = slide.shapes.add_shape(shape_type, Inches(x), Inches(y), Inches(w), Inches(h))
    if rounded:
        shp.adjustments[0] = 0.05
    if fill_rgb is not None:
        shp.fill.solid()
        shp.fill.fore_color.rgb = fill_rgb
    else:
        shp.fill.background()
    if border_rgb is not None:
        shp.line.color.rgb = border_rgb
        shp.line.width = Pt(border_pt)
    else:
        shp.line.fill.background()
    return shp


def add_textbox(slide, x, y, w, h, text="", font_size=14, bold=False, italic=False,
                color=INK, align=PP_ALIGN.LEFT, font_name="Calibri", valign=MSO_ANCHOR.TOP):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = valign
    tf.margin_left = Inches(0.06)
    tf.margin_right = Inches(0.06)
    tf.margin_top = Inches(0.04)
    tf.margin_bottom = Inches(0.04)
    if text:
        p = tf.paragraphs[0]
        p.alignment = align
        r = p.add_run()
        r.text = text
        r.font.name = font_name
        r.font.size = Pt(font_size)
        r.font.bold = bold
        r.font.italic = italic
        r.font.color.rgb = color
    return tb


def add_bullets(slide, x, y, w, h, items, font_size=13.5, color=INK, space_after=8):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = Inches(0.06)
    tf.margin_right = Inches(0.06)
    tf.margin_top = Inches(0.04)
    tf.margin_bottom = Inches(0.04)
    for idx, item in enumerate(items):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.space_after = Pt(space_after)
        p.line_spacing = 1.18
        if isinstance(item, tuple):
            lead, rest = item
            r0 = p.add_run()
            r0.text = "▪  "
            r0.font.name = "Calibri"
            r0.font.size = Pt(font_size)
            r0.font.bold = True
            r0.font.color.rgb = COBALT
            r1 = p.add_run()
            r1.text = lead
            r1.font.name = "Calibri"
            r1.font.size = Pt(font_size)
            r1.font.bold = True
            r1.font.color.rgb = NAVY
            r2 = p.add_run()
            r2.text = rest
            r2.font.name = "Calibri"
            r2.font.size = Pt(font_size)
            r2.font.color.rgb = color
        else:
            r0 = p.add_run()
            r0.text = "▪  "
            r0.font.name = "Calibri"
            r0.font.size = Pt(font_size)
            r0.font.bold = True
            r0.font.color.rgb = COBALT
            r1 = p.add_run()
            r1.text = item
            r1.font.name = "Calibri"
            r1.font.size = Pt(font_size)
            r1.font.color.rgb = color
    return tb


def add_fitted_image(slide, img_path, x, y, max_w, max_h, border=True):
    if not os.path.exists(img_path):
        add_rect(slide, x, y, max_w, max_h, fill_rgb=BG_SOFT, border_rgb=BORDER)
        add_textbox(slide, x, y + max_h / 2 - 0.2, max_w, 0.4, f"[Missing: {os.path.basename(img_path)}]",
                    font_size=11, color=MUTED, align=PP_ALIGN.CENTER)
        return
    with Image.open(img_path) as im:
        iw, ih = im.size
    ratio = iw / ih
    box_ratio = max_w / max_h
    if ratio > box_ratio:
        w = max_w
        h = max_w / ratio
    else:
        h = max_h
        w = max_h * ratio
    px = x + (max_w - w) / 2
    py = y + (max_h - h) / 2
    if border:
        add_rect(slide, px - 0.03, py - 0.03, w + 0.06, h + 0.06, fill_rgb=WHITE, border_rgb=BORDER, border_pt=1.0)
    slide.shapes.add_picture(img_path, Inches(px), Inches(py), width=Inches(w), height=Inches(h))


def add_chrome(slide, title, subtitle, slide_num):
    # Clean white canvas
    add_rect(slide, 0, 0, 13.333, 7.5, fill_rgb=WHITE)
    # Top navy band + thin Amity gold accent rule
    add_rect(slide, 0, 0, 13.333, 0.96, fill_rgb=NAVY)
    add_rect(slide, 0, 0.96, 13.333, 0.055, fill_rgb=AMITY_YELLOW)

    add_textbox(slide, 0.55, 0.14, 10.20, 0.42, title, font_size=22, bold=True, color=WHITE, font_name="Georgia")
    add_textbox(slide, 0.55, 0.58, 10.20, 0.28, subtitle, font_size=11.2, italic=True,
                color=RGBColor(0xCB, 0xD5, 0xE1))

    # Compact Amity logo pill top-right
    if os.path.exists(LOGO_PATH):
        add_rect(slide, 10.95, 0.14, 1.95, 0.68, fill_rgb=WHITE, rounded=True)
        add_fitted_image(slide, LOGO_PATH, 11.03, 0.19, 1.79, 0.58, border=False)

    # Bottom footer bar
    add_rect(slide, 0, 7.08, 13.333, 0.42, fill_rgb=BG_SOFT, border_rgb=BORDER, border_pt=0.6)
    add_textbox(slide, 0.55, 7.14, 9.5, 0.28,
                "School Studio OS  |  Amity Institute of Information Technology (AIIT), Patna  |  BCA (Hons. with Research) 2024–27",
                font_size=9.5, color=MUTED)
    add_textbox(slide, 11.2, 7.14, 1.65, 0.28, f"Slide {slide_num} / {TOTAL_SLIDES}",
                font_size=9.5, bold=True, color=NAVY, align=PP_ALIGN.RIGHT)


def add_card(slide, x, y, w, h, title, body_lines, accent=COBALT, bg=BG_SOFT, title_size=13.5, body_size=11.5):
    add_rect(slide, x, y, w, h, fill_rgb=bg, border_rgb=BORDER, border_pt=1.0, rounded=True)
    # Left 0.08" accent strip
    add_rect(slide, x, y + 0.06, 0.08, h - 0.12, fill_rgb=accent)
    add_textbox(slide, x + 0.18, y + 0.10, w - 0.26, 0.34, title,
                font_size=title_size, bold=True, color=NAVY)
    if isinstance(body_lines, list):
        add_bullets(slide, x + 0.16, y + 0.44, w - 0.24, h - 0.50, body_lines,
                    font_size=body_size, color=INK, space_after=4)
    else:
        add_textbox(slide, x + 0.18, y + 0.46, w - 0.26, h - 0.54, body_lines,
                    font_size=body_size, color=MUTED)


def build_presentation():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    # ==========================================================
    # SLIDE 1: OFFICIAL AMITY TITLE SLIDE
    # ==========================================================
    s1 = prs.slides.add_slide(blank)
    add_rect(s1, 0, 0, 13.333, 7.5, fill_rgb=WHITE)
    add_rect(s1, 0, 0, 13.333, 0.22, fill_rgb=NAVY)
    add_rect(s1, 0, 0.22, 13.333, 0.08, fill_rgb=AMITY_YELLOW)
    add_rect(s1, 0, 7.22, 13.333, 0.28, fill_rgb=NAVY)

    if os.path.exists(LOGO_PATH):
        add_fitted_image(s1, LOGO_PATH, 4.95, 0.44, 3.43, 1.00, border=False)

    add_textbox(s1, 0.8, 1.54, 11.73, 0.54,
                "SCHOOL STUDIO OS",
                font_size=28, bold=True, color=NAVY, align=PP_ALIGN.CENTER, font_name="Georgia")
    add_textbox(s1, 0.8, 2.08, 11.73, 0.48,
                "Academic Operations, Conflict-Free Visual Scheduling & Tripartite Portal System",
                font_size=18.5, bold=True, color=NAVY, align=PP_ALIGN.CENTER, font_name="Georgia")

    add_textbox(s1, 1.2, 2.68, 10.93, 0.38,
                "NTCC Project Presentation  ·  Bachelor of Computer Application (Hons. with Research)  ·  Session 2024–27",
                font_size=12.5, bold=True, color=COBALT, align=PP_ALIGN.CENTER)

    # Subtle divider
    add_rect(s1, 4.4, 3.18, 4.53, 0.035, fill_rgb=AMITY_YELLOW)

    # Two side-by-side info cards: Presented By & Supervision
    add_rect(s1, 0.95, 3.52, 5.55, 2.52, fill_rgb=BG_SOFT, border_rgb=BORDER, border_pt=1.1, rounded=True)
    add_rect(s1, 0.95, 3.52, 5.55, 0.42, fill_rgb=NAVY)
    add_textbox(s1, 1.10, 3.56, 5.25, 0.34, "Presented By (Project Group)",
                font_size=13.5, bold=True, color=WHITE, align=PP_ALIGN.CENTER)
    team_text = "\n".join([f"{n}   ({e})" for n, e in STUDENTS])
    add_textbox(s1, 1.15, 4.06, 5.15, 1.85, team_text,
                font_size=14, bold=True, color=INK, align=PP_ALIGN.CENTER)

    add_rect(s1, 6.83, 3.52, 5.55, 2.52, fill_rgb=BG_SOFT, border_rgb=BORDER, border_pt=1.1, rounded=True)
    add_rect(s1, 6.83, 3.52, 5.55, 0.42, fill_rgb=COBALT)
    add_textbox(s1, 6.98, 3.56, 5.25, 0.34, "Under the Supervision of",
                font_size=13.5, bold=True, color=WHITE, align=PP_ALIGN.CENTER)
    add_textbox(s1, 7.03, 4.10, 5.15, 1.75,
                "Mr. Arvind Kumar Mishra\nAssociate Professor, Department of AIIT\n\nAmity Institute of Information Technology\nAmity University, Patna – 801503",
                font_size=13.5, bold=False, color=INK, align=PP_ALIGN.CENTER)

    add_textbox(s1, 0.8, 6.32, 11.73, 0.55,
                "Amity Institute of Information Technology (AIIT), Amity University Patna\nMERN + TypeScript Full-Stack Academic Operating System",
                font_size=12, italic=True, color=MUTED, align=PP_ALIGN.CENTER)

    # ==========================================================
    # SLIDE 2: OUTLINE (Official 11-Topic Amity Outline)
    # ==========================================================
    s2 = prs.slides.add_slide(blank)
    add_chrome(s2, "Presentation Outline", "Structured in compliance with AIIT, Amity University Patna PPT Guidelines", 2)

    left_topics = [
        ("01  Introduction", "Background, motivation, and Academic Studio vision"),
        ("02  Problem Statement", "Timetable clashes, attendance gaps & year-end rollover risks"),
        ("03  Objectives & Roles", "Tripartite Admin, Teacher & Student portal governance"),
        ("04  Methodology & Stack", "MERN + TypeScript architecture & 16-week work plan"),
        ("05  Data Model & Schema", "7 MongoDB collections, ER diagram & partial unique indexes"),
        ("06  System Architecture", "Three-tier design, DFD Level 0/1 & algorithmic flowcharts"),
    ]
    right_topics = [
        ("07  Core Algorithms", "O(1) bitmap Auto-Scheduler & Atomic Top-Down Year Rollover"),
        ("08  Live Results & UI", "Schedule Studio, Attendance, Promotion & Student Portal"),
        ("09  Testing & Validation", "11/11 automated API tests, TypeScript & live browser audit"),
        ("10  Advantages & Limitations", "Strengths, boundaries, and operational trade-offs"),
        ("11  Future Scope & Conclusion", "Next-phase enhancements, outcomes & key references"),
    ]

    for idx, (head, desc) in enumerate(left_topics):
        y = 1.24 + idx * 0.92
        add_card(s2, 0.60, y, 5.85, 0.78, head, desc, accent=COBALT if idx % 2 == 0 else NAVY,
                 title_size=13.5, body_size=11)
    for idx, (head, desc) in enumerate(right_topics):
        y = 1.24 + idx * 1.08
        add_card(s2, 6.85, y, 5.88, 0.90, head, desc, accent=TEAL if idx % 2 == 0 else GOLD,
                 title_size=13.5, body_size=11)

    # ==========================================================
    # SLIDE 3: INTRODUCTION
    # ==========================================================
    s3 = prs.slides.add_slide(blank)
    add_chrome(s3, "Introduction", "Modernizing daily school operations into one cohesive Academic Studio", 3)

    add_bullets(s3, 0.60, 1.28, 6.65, 5.45, [
        ("Operational Reality: ", "Schools manage tightly coupled workflows across classes, faculty, subjects, weekly timetables, attendance registers, and annual student promotions."),
        ("Unified Studio OS: ", "School Studio OS replaces error-prone spreadsheets and paper logs with a fast, full-stack MERN + TypeScript operating system."),
        ("Tripartite Role Governance: ", "Dedicated workspaces for Administrators, Teaching Faculty (Class Teachers & Subject Teachers), and Enrolled Students."),
        ("Mathematical Reliability: ", "Enforces zero timetable overlaps via atomic server checks, an O(1) auto-scheduler, strict 1-Class-Teacher attendance ownership, and collision-free top-down grade promotion."),
        ("Audit-Ready Deliverables: ", "Instant UTF-8 CSV and print-ready landscape PDF exports for compliance sheets and weekly schedules."),
    ], font_size=14, space_after=12)

    add_card(s3, 7.55, 1.32, 5.18, 1.22, "Multi-School Architecture",
             "Switch between multiple schools from the top header with isolated rosters, hours, period lengths & Lunch Break configs.", accent=NAVY, bg=COBALT_SOFT)
    add_card(s3, 7.55, 2.74, 5.18, 1.22, "Architectural Academic Studio UI",
             "Collapsible (64px) & drag-resizable (188–340px) sidebar, Ctrl+K Command Palette, paginated tables & password eye toggles.", accent=COBALT, bg=BG_SOFT)
    add_card(s3, 7.55, 4.16, 5.18, 1.22, "Zero-Clash Scheduling & Rollover",
             "Drag-and-drop Mon–Sun visual canvas paired with sub-500ms auto-generation and atomic year-end cohort advancement.", accent=TEAL, bg=TEAL_SOFT)
    add_card(s3, 7.55, 5.58, 5.18, 1.22, "Verified Production Engineering",
             "Backed by 11 automated API integration tests (100% pass), strict TypeScript checks, and live 1280×800 browser audits.", accent=GOLD, bg=GOLD_SOFT)

    # ==========================================================
    # SLIDE 4: PROBLEM STATEMENT
    # ==========================================================
    s4 = prs.slides.add_slide(blank)
    add_chrome(s4, "Problem Statement", "Five critical gaps in manual registers and legacy school management tools", 4)

    cards_s4 = [
        ("1. Unchecked Timetable Double-Booking",
         ["Manual grid edits allow one teacher to be assigned to two parallel classes simultaneously.",
          "Lacks break-window enforcement and real-time conflict feedback during schedule updates."], CRIMSON),
        ("2. Weak Attendance Accountability",
         ["Absence of homeroom ownership rules lets unauthorized staff overwrite another class's roll-call.",
          "Leadership lacks a live daily radar showing submitted vs. pending classes."], GOLD),
        ("3. Fragmented Portals & Password Control",
         ["Students cannot independently inspect verified routines, Class Teachers, or attendance history.",
          "Incomplete password self-service and delayed revocation for blocked/inactive faculty."], COBALT),
        ("4. Collision-Prone Annual Grade Promotion",
         ["Promoting Grade 1 -> 2 while Grade 2 still holds roll numbers causes E11000 crashes & cohort mixing.",
          "Graduating final-year students often erases historical attendance or leaves orphan records."], PLUM),
    ]
    coords = [(0.60, 1.32), (6.80, 1.32), (0.60, 4.15), (6.80, 4.15)]
    for (ct, cb, col), (cx, cy) in zip(cards_s4, coords):
        add_card(s4, cx, cy, 5.93, 2.52, ct, cb, accent=col, bg=BG_SOFT, title_size=15, body_size=13)

    # ==========================================================
    # SLIDE 5: OBJECTIVES & TARGET ROLES
    # ==========================================================
    s5 = prs.slides.add_slide(blank)
    add_chrome(s5, "Project Objectives & Role Hierarchy", "Strict server-enforced RBAC across four institutional personas", 5)

    roles = [
        ("School Admin", NAVY, COBALT_SOFT, [
            "Governs schools, classes, subjects, staff & rosters",
            "Builds & auto-generates conflict-free timetables",
            "Monitors daily attendance compliance & trends",
            "Runs individual/batch promotions & Year Rollover",
            "Resets Teacher/Student passwords & blocks staff",
        ]),
        ("Class Teacher", TEAL, TEAL_SOFT, [
            "Assigned to at most ONE homeroom class (DB unique)",
            "Exclusive authority to mark daily roll-call",
            "Inspects own class student profiles & history",
            "Views weekly teaching grid & exports class CSV/PDF",
            "Manages personal contact & self-changes password",
        ]),
        ("Subject Teacher", GOLD, GOLD_SOFT, [
            "Authenticates via Admin-issued email/Employee ID",
            "Views personal weekly schedule across all classes",
            "Exports personal timetable in CSV & PDF formats",
            "Blocked (403) from taking class attendance",
            "Manages unified table-view Profile & password",
        ]),
        ("Student Portal", PLUM, BG_SOFT, [
            "Signs in via auto-issued Student ID or email",
            "Views class details, Class Teacher & room info",
            "Views filterable Class Routine + CSV/PDF export",
            "Tracks complete personal Attendance History",
            "Graduated Alumni cleanly blocked (403) post-passout",
        ]),
    ]
    for i, (rname, rcol, rbg, rlist) in enumerate(roles):
        x = 0.55 + i * 3.12
        add_rect(s5, x, 1.30, 2.94, 5.45, fill_rgb=rbg, border_rgb=BORDER, border_pt=1.0, rounded=True)
        add_rect(s5, x, 1.30, 2.94, 0.52, fill_rgb=rcol)
        add_textbox(s5, x + 0.08, 1.38, 2.78, 0.36, rname, font_size=14.5, bold=True, color=WHITE, align=PP_ALIGN.CENTER)
        add_bullets(s5, x + 0.12, 1.94, 2.70, 4.65, rlist, font_size=11.5, space_after=8)

    # ==========================================================
    # SLIDE 6: METHODOLOGY, TECH STACK & GANTT TIMELINE
    # ==========================================================
    s6 = prs.slides.add_slide(blank)
    add_chrome(s6, "Proposed Methodology & Work Plan", "Full-stack MERN + TypeScript engineering executed over a 16-week iterative lifecycle", 6)

    add_card(s6, 0.55, 1.25, 4.65, 1.72, "Frontend Studio Stack",
             ["React 18.3 + TypeScript 5.7 + Vite 6.2",
              "Tailwind CSS + Radix UI + cmdk + Sonner",
              "@dnd-kit + GSAP Flip + Motion + jsPDF"], accent=COBALT, title_size=13.5, body_size=11.5)
    add_card(s6, 0.55, 3.12, 4.65, 1.72, "Backend API & Domain Services",
             ["Node.js ESM + Express 4.21 + Zod 3.24",
              "JWT Auth + bcryptjs + Helmet + RBAC Guards",
              "Conflict, Auto-Schedule & Rollover Services"], accent=NAVY, title_size=13.5, body_size=11.5)
    add_card(s6, 0.55, 4.99, 4.65, 1.72, "Database & QA Methodology",
             ["MongoDB + Mongoose 8.13 Partial Indexes",
              "Node Native Test Runner (11 Integration Suites)",
              "Strict tsc --noEmit + Live E2E Browser Audits"], accent=TEAL, title_size=13.5, body_size=11.5)

    add_fitted_image(s6, os.path.join(DIAG_DIR, "fig_1_1_gantt_chart.png"), 5.40, 1.25, 7.38, 5.46)

    # ==========================================================
    # SLIDE 7: THREE-TIER SYSTEM ARCHITECTURE
    # ==========================================================
    s7 = prs.slides.add_slide(blank)
    add_chrome(s7, "System Architecture", "Decoupled three-tier client-server design isolating domain solvers and RBAC guards", 7)
    add_fitted_image(s7, os.path.join(DIAG_DIR, "fig_4_1_system_architecture.png"), 0.55, 1.18, 12.23, 5.72)

    # ==========================================================
    # SLIDE 8: DATA FLOW DIAGRAMS (LEVEL 0 & LEVEL 1)
    # ==========================================================
    s8 = prs.slides.add_slide(blank)
    add_chrome(s8, "Data Flow Diagrams (Level 0 & Level 1)", "Context boundary and process decomposition across seven persistent data stores", 8)
    add_fitted_image(s8, os.path.join(DIAG_DIR, "fig_4_2_dfd_level0.png"), 0.45, 1.24, 5.85, 5.10)
    add_textbox(s8, 0.45, 6.42, 5.85, 0.36, "Fig. 4.2 — Level 0 Context Diagram (4 External Actors)",
                font_size=11, bold=True, color=NAVY, align=PP_ALIGN.CENTER)

    add_fitted_image(s8, os.path.join(DIAG_DIR, "fig_4_3_dfd_level1.png"), 6.50, 1.24, 6.38, 5.10)
    add_textbox(s8, 6.50, 6.42, 6.38, 0.36, "Fig. 4.3 — Level 1 Process Decomposition (Processes 1.0–7.0 & Stores D1–D7)",
                font_size=11, bold=True, color=NAVY, align=PP_ALIGN.CENTER)

    # ==========================================================
    # SLIDE 9: DATABASE SCHEMA & ER DIAGRAM
    # ==========================================================
    s9 = prs.slides.add_slide(blank)
    add_chrome(s9, "Database Design & ER Diagram", "7 normalized MongoDB collections enforced with compound and partial unique indexes", 9)

    add_fitted_image(s9, os.path.join(DIAG_DIR, "fig_4_4_er_diagram.png"), 0.50, 1.20, 8.75, 5.65)
    add_card(s9, 9.45, 1.24, 3.35, 2.65, "Key Integrity Invariants",
             ["1 Class Teacher per class via partial unique index on ClassRoom",
              "Active-only roll index on Student so Alumni never block roll #s",
              "Unique AttendanceRecord per (classId, date)"], accent=TEAL, title_size=13, body_size=11)
    add_card(s9, 9.45, 4.10, 3.35, 2.75, "Lifetime History & Security",
             ["Attendance queried by entries.studentId across all years",
              "Embedded promotionHistory[] records every grade shift",
              "passwordHash excluded by default (select: false)"], accent=CRIMSON, title_size=13, body_size=11)

    # ==========================================================
    # SLIDE 10: ALGORITHMIC INNOVATIONS
    # ==========================================================
    s10 = prs.slides.add_slide(blank)
    add_chrome(s10, "Core Algorithmic Innovations", "Sub-second O(1) Auto-Scheduling and Collision-Free Atomic Academic Year Rollover", 10)

    add_fitted_image(s10, os.path.join(DIAG_DIR, "fig_4_5_algorithm_flowchart.png"), 0.50, 1.18, 8.75, 5.70)
    add_card(s10, 9.45, 1.24, 3.35, 2.68, "Auto-Scheduler Highlights",
             ["Interval overlap rule: A_start < B_end AND B_start < A_end",
              "Dense Uint8Array bitmaps -> O(1) clash test",
              "MRV ordering + 1-hop swap repair (< 500 ms)",
              "Custom hours, 15–180 min slots & Lunch Break"], accent=COBALT, bg=COBALT_SOFT, title_size=13, body_size=10.8)
    add_card(s10, 9.45, 4.12, 3.35, 2.75, "Year Rollover Highlights",
             ["Snapshots all cohorts upfront -> zero double-jump",
              "Temporary __STAGE_<id> rolls prevent E11000",
              "Final class graduates cleanly to Alumni archive",
              "Auto-advances academicSession (2026-27 -> 27-28)"], accent=CRIMSON, bg=BG_SOFT, title_size=13, body_size=10.8)

    # ==========================================================
    # SLIDE 11: LIVE RESULTS (1/3) — OVERVIEW & SCHEDULE STUDIO
    # ==========================================================
    s11 = prs.slides.add_slide(blank)
    add_chrome(s11, "Live Results (1/3): Overview & Schedule Studio",
               "Real-time attendance compliance radar paired with visual drag-and-drop weekly timetabling", 11)

    add_fitted_image(s11, os.path.join(SHOT_DIR, "fig_7_2_overview.png"), 0.50, 1.24, 6.05, 4.35)
    add_card(s11, 0.50, 5.72, 6.05, 1.15, "Admin Command Overview",
             "Tracks active classes, teachers, students, 7-day attendance trends, and paginated daily Class Teacher compliance.", accent=NAVY, title_size=12.5, body_size=10.8)

    add_fitted_image(s11, os.path.join(SHOT_DIR, "fig_7_3_schedule.png"), 6.78, 1.24, 6.05, 4.35)
    add_card(s11, 6.78, 5.72, 6.05, 1.15, "Visual Schedule Studio Canvas",
             "Mon–Sun calendar dates, draggable teacher dock with weekly loads, live crimson conflict alerts, Auto-Generate & CSV/PDF export.", accent=COBALT, title_size=12.5, body_size=10.8)

    # ==========================================================
    # SLIDE 12: LIVE RESULTS (2/3) — ATTENDANCE & CLASS PROMOTION
    # ==========================================================
    s12 = prs.slides.add_slide(blank)
    add_chrome(s12, "Live Results (2/3): Attendance & Class Promotion",
               "Streamlined daily roll-call inspection alongside individual, batch & year-end student promotion", 12)

    add_fitted_image(s12, os.path.join(SHOT_DIR, "fig_7_4_attendance.png"), 0.50, 1.24, 6.05, 4.35)
    add_card(s12, 0.50, 5.72, 6.05, 1.15, "Attendance Command Center",
             "Consolidated class selector showing Taken/Pending counts, accurate pending 0-present summaries, and UTF-8 CSV export.", accent=TEAL, title_size=12.5, body_size=10.8)

    add_fitted_image(s12, os.path.join(SHOT_DIR, "fig_7_5_students_roster.png"), 6.78, 1.24, 6.05, 4.35)
    add_card(s12, 6.78, 5.72, 6.05, 1.15, "Students Roster, Alumni & Year Rollover",
             "Active/Alumni tabs, multi-select batch promotion bar, per-row Promote action, overflow menu & header Year Rollover button.", accent=CRIMSON, title_size=12.5, body_size=10.8)

    # ==========================================================
    # SLIDE 13: LIVE RESULTS (3/3) — STUDENT PORTAL & AUTH/PROFILE
    # ==========================================================
    s13 = prs.slides.add_slide(blank)
    add_chrome(s13, "Live Results (3/3): Student Portal & Auth",
               "Dedicated student academic portal and unified table-view profile & password management", 13)

    add_fitted_image(s13, os.path.join(SHOT_DIR, "fig_7_6_student_portal.png"), 0.50, 1.24, 6.05, 4.35)
    add_card(s13, 0.50, 5.72, 6.05, 1.15, "Dedicated Student Dashboard",
             "Table-view overview showing Class & Room, Class Teacher contact, Attendance Summary, filterable Routine & History.", accent=PLUM, title_size=12.5, body_size=10.8)

    add_fitted_image(s13, os.path.join(SHOT_DIR, "fig_7_1_login.png"), 6.78, 1.24, 6.05, 4.35)
    add_card(s13, 6.78, 5.72, 6.05, 1.15, "Multi-Role Auth & Password Self-Service",
             "Supports Email, Employee ID & Student ID login with password visibility toggles; all 5 password change/reset flows verified.", accent=GOLD, title_size=12.5, body_size=10.8)

    # ==========================================================
    # SLIDE 14: TESTING, VERIFICATION & PERFORMANCE BENCHMARKS
    # ==========================================================
    s14 = prs.slides.add_slide(blank)
    add_chrome(s14, "Testing, Verification & Benchmarks", "Automated backend regression suite, strict TypeScript checks, and live browser audits", 14)

    kpis = [
        ("11 / 11", "Backend Integration Tests", "0 failed · 0 skipped", TEAL),
        ("< 500 ms", "School Auto-Schedule", "0 hard overlaps verified", COBALT),
        ("0 Errors", "TypeScript & Vite Build", "2,765 modules bundled", NAVY),
        ("0 px", "Desktop Table Overflow", "0 JS / HTTP >= 400 errors", PLUM),
    ]
    for i, (val, lbl, sub, col) in enumerate(kpis):
        x = 0.55 + i * 3.12
        add_rect(s14, x, 1.26, 2.94, 1.48, fill_rgb=BG_SOFT, border_rgb=BORDER, border_pt=1.0, rounded=True)
        add_rect(s14, x, 1.26, 2.94, 0.10, fill_rgb=col)
        add_textbox(s14, x + 0.1, 1.46, 2.74, 0.52, val, font_size=26, bold=True, color=col, align=PP_ALIGN.CENTER)
        add_textbox(s14, x + 0.1, 2.02, 2.74, 0.30, lbl, font_size=12.5, bold=True, color=NAVY, align=PP_ALIGN.CENTER)
        add_textbox(s14, x + 0.1, 2.34, 2.74, 0.28, sub, font_size=10.5, color=MUTED, align=PP_ALIGN.CENTER)

    # Compact verified coverage matrix
    tbl_shape = s14.shapes.add_table(7, 3, Inches(0.55), Inches(3.00), Inches(12.23), Inches(3.82))
    tbl = tbl_shape.table
    tbl.columns[0].width = Inches(3.20)
    tbl.columns[1].width = Inches(7.23)
    tbl.columns[2].width = Inches(1.80)

    headers = ["Verification Domain", "Validated Scenarios & Invariants", "Result"]
    rows = [
        ("Auth & Password Flows", "Email/ID login, blocked/deactivated/graduated 403, all 5 change/reset flows", "PASS"),
        ("Schedule Conflict & Auto-Gen", "Cross-class teacher 409, intra-class 409, 45-min slots & Lunch Break exclusion", "PASS"),
        ("Strict Attendance RBAC", "1-class-per-teacher enforcement, Subject Teacher & Student 403 blocks", "PASS"),
        ("Student Portal & Profile", "Dedicated Student Dashboard API, table-view profiles & strict staff-route RBAC", "PASS"),
        ("Class Promotion & Rollover", "Roll conflict auto-fix, batch graduate, Alumni archive, top-down rollover & session++", "PASS"),
        ("Exports & Live Browser UI", "UTF-8 BOM CSV, jsPDF timetables, collapsible/resizable sidebar, 1280×800 audit", "PASS"),
    ]
    for c, h in enumerate(headers):
        cell = tbl.cell(0, c)
        cell.fill.solid()
        cell.fill.fore_color.rgb = NAVY
        cell.vertical_anchor = MSO_ANCHOR.MIDDLE
        p = cell.text_frame.paragraphs[0]
        p.alignment = PP_ALIGN.CENTER if c == 2 else PP_ALIGN.LEFT
        r = p.add_run()
        r.text = h
        r.font.name = "Calibri"
        r.font.size = Pt(12)
        r.font.bold = True
        r.font.color.rgb = WHITE

    for r_idx, row in enumerate(rows, start=1):
        for c, val in enumerate(row):
            cell = tbl.cell(r_idx, c)
            cell.fill.solid()
            cell.fill.fore_color.rgb = BG_SOFT if r_idx % 2 == 0 else WHITE
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            p = cell.text_frame.paragraphs[0]
            p.alignment = PP_ALIGN.CENTER if c == 2 else PP_ALIGN.LEFT
            r = p.add_run()
            r.text = val
            r.font.name = "Calibri"
            r.font.size = Pt(11.5)
            r.font.bold = (c in (0, 2))
            r.font.color.rgb = TEAL if c == 2 else (NAVY if c == 0 else INK)

    # ==========================================================
    # SLIDE 15: ADVANTAGES, LIMITATIONS, FUTURE SCOPE & CONCLUSION
    # ==========================================================
    s15 = prs.slides.add_slide(blank)
    add_chrome(s15, "Advantages, Future Scope, Conclusion & References",
               "Institutional impact, roadmap ahead, and key academic citations", 15)

    add_card(s15, 0.55, 1.24, 3.90, 3.65, "Key Advantages",
             ["Mathematically clash-free visual & automated scheduling",
              "Strict Class Teacher attendance accountability",
              "Zero-collision top-down Year Rollover & Alumni archive",
              "Clean tripartite portals with unified Profile & CSV/PDF exports"],
             accent=TEAL, bg=TEAL_SOFT, title_size=14, body_size=11.5)

    add_card(s15, 4.70, 1.24, 3.90, 3.65, "Limitations & Future Scope",
             ["Fee billing & payroll deferred to v2 microservice",
              "Exam marks entry & automated PDF report cards",
              "Real-time SMS / WhatsApp absence alerts for parents",
              "Biometric/RFID integration & offline-first PWA sync"],
             accent=COBALT, bg=COBALT_SOFT, title_size=14, body_size=11.5)

    add_card(s15, 8.85, 1.24, 3.93, 3.65, "Key References",
             ["Pillay, N.: School Timetabling Research, Ann. OR (2014)",
              "Sandhu, R.S. et al.: RBAC Models, IEEE Computer (1996)",
              "Russell & Norvig: AI — A Modern Approach, 4th edn.",
              "RFC 7519 (JWT), bcrypt (USENIX), MongoDB & React Docs"],
             accent=GOLD, bg=GOLD_SOFT, title_size=14, body_size=11.0)

    # Conclusion & Thank You Banner
    add_rect(s15, 0.55, 5.10, 12.23, 1.78, fill_rgb=NAVY, rounded=True)
    add_rect(s15, 0.55, 5.10, 12.23, 0.08, fill_rgb=AMITY_YELLOW)
    add_textbox(s15, 0.85, 5.26, 8.50, 1.48,
                "Conclusion\nSchool Studio OS unifies academic governance, conflict-free timetabling, verifiable daily attendance, student self-service, and annual promotion into one tested, deployment-ready platform.",
                font_size=13.5, bold=False, color=WHITE)
    add_textbox(s15, 9.45, 5.36, 3.10, 1.30,
                "THANK YOU\nQuestions & Live Demo",
                font_size=20, bold=True, color=AMITY_YELLOW, align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)

    prs.save(OUT_PPTX)
    print("Saved Amity Presentation PPTX:", OUT_PPTX)


if __name__ == "__main__":
    build_presentation()
