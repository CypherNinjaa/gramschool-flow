import os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patches as patches
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch

OUT_DIR = r"D:\gramschool-flow\docs\amity-submission\assets\diagrams"
os.makedirs(OUT_DIR, exist_ok=True)

# Academic Navy / Cobalt / Slate Palette
NAVY = "#0F2942"
COBALT = "#1D4ED8"
COBALT_LIGHT = "#EFF6FF"
TEAL = "#0F766E"
TEAL_LIGHT = "#F0FDFA"
GOLD = "#B45309"
GOLD_LIGHT = "#FFFBEB"
CRIMSON = "#BE123C"
CRIMSON_LIGHT = "#FFF1F2"
PLUM = "#6D28D9"
PLUM_LIGHT = "#F5F3FF"
SLATE_DARK = "#0F172A"
SLATE_MID = "#475569"
SLATE_BORDER = "#CBD5E1"
BG_SOFT = "#F8FAFC"
WHITE = "#FFFFFF"

plt.rcParams["font.family"] = "DejaVu Sans"
plt.rcParams["axes.edgecolor"] = SLATE_BORDER


def draw_box(ax, x, y, w, h, title, body="", fc=WHITE, ec=COBALT, title_color=NAVY,
             body_color=SLATE_MID, title_size=10, body_size=8.2, lw=1.6, radius=0.02, header_fill=None):
    box = FancyBboxPatch(
        (x, y), w, h,
        boxstyle=f"round,pad=0.008,rounding_size={radius}",
        facecolor=fc, edgecolor=ec, linewidth=lw, zorder=3
    )
    ax.add_patch(box)
    if header_fill:
        hh = min(h * 0.30, 0.065)
        hdr = FancyBboxPatch(
            (x, y + h - hh), w, hh,
            boxstyle=f"round,pad=0.008,rounding_size={radius}",
            facecolor=header_fill, edgecolor=ec, linewidth=lw, zorder=4
        )
        ax.add_patch(hdr)
        ax.text(x + w / 2, y + h - hh / 2, title, ha="center", va="center",
                fontsize=title_size, fontweight="bold", color=WHITE, zorder=5)
        if body:
            ax.text(x + w / 2, y + (h - hh) / 2, body, ha="center", va="center",
                    fontsize=body_size, color=body_color, linespacing=1.35, zorder=5)
    else:
        if body:
            ax.text(x + w / 2, y + h * 0.68, title, ha="center", va="center",
                    fontsize=title_size, fontweight="bold", color=title_color, zorder=5)
            ax.text(x + w / 2, y + h * 0.32, body, ha="center", va="center",
                    fontsize=body_size, color=body_color, linespacing=1.3, zorder=5)
        else:
            ax.text(x + w / 2, y + h / 2, title, ha="center", va="center",
                    fontsize=title_size, fontweight="bold", color=title_color, zorder=5)


def draw_arrow(ax, x1, y1, x2, y2, label="", color=SLATE_MID, lw=1.5, rad=0.0,
               label_offset=(0, 0.015), fontsize=7.8, style="-|>"):
    arrow = FancyArrowPatch(
        (x1, y1), (x2, y2),
        arrowstyle=style,
        mutation_scale=13,
        linewidth=lw,
        color=color,
        connectionstyle=f"arc3,rad={rad}",
        zorder=6
    )
    ax.add_patch(arrow)
    if label:
        mx = (x1 + x2) / 2 + label_offset[0]
        my = (y1 + y2) / 2 + label_offset[1]
        ax.text(mx, my, label, ha="center", va="center", fontsize=fontsize,
                color=SLATE_DARK, fontweight="medium",
                bbox=dict(boxstyle="round,pad=0.18", fc=WHITE, ec="none", alpha=0.88),
                zorder=7)


def fig_1_1_gantt():
    fig, ax = plt.subplots(figsize=(11, 5.4), dpi=300)
    fig.patch.set_facecolor(WHITE)
    ax.set_facecolor(BG_SOFT)

    tasks = [
        ("Phase 1: Requirement Analysis & Literature Study", 1, 2, NAVY),
        ("Phase 2: System Architecture, DFD & ER Schema Design", 2, 2.5, COBALT),
        ("Phase 3: Backend Core APIs (Auth, RBAC, Schools, Staff)", 4, 3, TEAL),
        ("Phase 4: Visual Schedule Canvas & Conflict Engine", 6.5, 3, COBALT),
        ("Phase 5: Fast O(1) Auto-Scheduler & Lunch Break Engine", 8.5, 2, PLUM),
        ("Phase 6: Attendance RBAC & Admin Compliance Radar", 9.5, 2, TEAL),
        ("Phase 7: Student Portal, Table Profiles & Resizable Shell", 11, 2, GOLD),
        ("Phase 8: Class Promotion, Graduation & Year Rollover", 12.5, 1.8, CRIMSON),
        ("Phase 9: Integration Testing (11 Suites) & Browser Audit", 13.8, 1.5, NAVY),
        ("Phase 10: Documentation, Synopsis & Final Presentation", 14.8, 1.2, SLATE_MID),
    ]

    y_pos = list(range(len(tasks) - 1, -1, -1))
    for idx, (label, start, dur, color) in enumerate(tasks):
        y = y_pos[idx]
        ax.barh(y, dur, left=start, height=0.56, color=color, edgecolor=WHITE, linewidth=1.2, alpha=0.92, zorder=3)
        ax.text(start + dur + 0.14, y, f"W{start:g}–W{start + dur:g}", va="center", ha="left",
                fontsize=8, fontweight="bold", color=SLATE_DARK, zorder=4)

    ax.set_yticks(y_pos)
    ax.set_yticklabels([t[0] for t in tasks], fontsize=9, fontweight="medium", color=SLATE_DARK)
    ax.set_xlim(0.5, 17.6)
    ax.set_xticks(range(1, 17))
    ax.set_xticklabels([f"W{i}" for i in range(1, 17)], fontsize=8.5, color=SLATE_MID)
    ax.set_xlabel("NTCC Project Timeline (Weeks 1 – 16)", fontsize=9.5, fontweight="bold", color=NAVY, labelpad=8)
    ax.set_title("School Studio OS — 16-Week Project Work Plan & Gantt Chart", fontsize=12.5, fontweight="bold", color=NAVY, pad=14)
    ax.grid(axis="x", linestyle="--", alpha=0.55, color=SLATE_BORDER, zorder=0)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)

    plt.tight_layout()
    plt.savefig(os.path.join(OUT_DIR, "fig_1_1_gantt_chart.png"), dpi=300, bbox_inches="tight")
    plt.close(fig)


def fig_4_1_architecture():
    fig, ax = plt.subplots(figsize=(11.5, 6.4), dpi=300)
    fig.patch.set_facecolor(WHITE)
    ax.set_facecolor(WHITE)
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")

    ax.text(0.5, 0.965, "School Studio OS — Three-Tier Full-Stack System Architecture",
            ha="center", va="center", fontsize=13.5, fontweight="bold", color=NAVY)

    # Layer 1: Presentation Tier
    l1 = FancyBboxPatch((0.02, 0.67), 0.96, 0.25, boxstyle="round,pad=0.01,rounding_size=0.018",
                        fc=COBALT_LIGHT, ec=COBALT, lw=1.6, zorder=1)
    ax.add_patch(l1)
    ax.text(0.04, 0.895, "PRESENTATION TIER — React 18 + TypeScript + Vite 6 + Tailwind CSS + Radix UI + GSAP + @dnd-kit",
            ha="left", va="center", fontsize=9.2, fontweight="bold", color=COBALT, zorder=2)

    draw_box(ax, 0.04, 0.695, 0.21, 0.16, "Admin Portal",
             "Overview & Compliance\nSchedule Studio Canvas\nTeachers, Academics, Roster",
             fc=WHITE, ec=COBALT, header_fill=NAVY, title_size=9, body_size=7.8)
    draw_box(ax, 0.28, 0.695, 0.21, 0.16, "Teacher Portal",
             "Personal Weekly Grid\nClass Teacher Attendance\nTable Profile & Self-Reset",
             fc=WHITE, ec=TEAL, header_fill=TEAL, title_size=9, body_size=7.8)
    draw_box(ax, 0.52, 0.695, 0.21, 0.16, "Student Portal",
             "Student Dashboard\nClass Routine & Teacher\nAttendance History & Profile",
             fc=WHITE, ec=PLUM, header_fill=PLUM, title_size=9, body_size=7.8)
    draw_box(ax, 0.76, 0.695, 0.20, 0.16, "Studio UX & Exports",
             "Collapsible/Resizable Sidebar\nCtrl+K Command Palette\nUTF-8 CSV & jsPDF Reports",
             fc=WHITE, ec=GOLD, header_fill=GOLD, title_size=9, body_size=7.8)

    # Layer 2: Application / API Tier
    l2 = FancyBboxPatch((0.02, 0.34), 0.96, 0.26, boxstyle="round,pad=0.01,rounding_size=0.018",
                        fc=BG_SOFT, ec=NAVY, lw=1.6, zorder=1)
    ax.add_patch(l2)
    ax.text(0.04, 0.575, "APPLICATION & SECURITY TIER — Node.js ESM + Express 4.21 + Zod Validation + JWT / bcryptjs RBAC",
            ha="left", va="center", fontsize=9.2, fontweight="bold", color=NAVY, zorder=2)

    draw_box(ax, 0.04, 0.365, 0.20, 0.17, "Auth & RBAC Middleware",
             "JWT Verification\nAdmin / Staff / Student Guards\nBlocked & Graduated Blocks",
             fc=WHITE, ec=NAVY, title_size=8.8, body_size=7.6)
    draw_box(ax, 0.27, 0.365, 0.22, 0.17, "Schedule & Auto-Gen Engine",
             "Interval Overlap Conflict Guard\nO(1) Typed-Array Bitmaps\nMRV + 1-Hop Swap + Breaks",
             fc=WHITE, ec=COBALT, title_size=8.8, body_size=7.6)
    draw_box(ax, 0.52, 0.365, 0.21, 0.17, "Attendance & Compliance",
             "Strict 1-Class-Per-Teacher Rule\nDaily Roll-Call & Summaries\nMulti-Class Compliance Radar",
             fc=WHITE, ec=TEAL, title_size=8.8, body_size=7.6)
    draw_box(ax, 0.76, 0.365, 0.20, 0.17, "Promotion & Rollover Engine",
             "Individual / Batch Promotion\nAuto Roll-Conflict Resolution\nAtomic Top-Down Rollover",
             fc=WHITE, ec=CRIMSON, title_size=8.8, body_size=7.6)

    # Layer 3: Data Tier
    l3 = FancyBboxPatch((0.02, 0.04), 0.96, 0.22, boxstyle="round,pad=0.01,rounding_size=0.018",
                        fc=TEAL_LIGHT, ec=TEAL, lw=1.6, zorder=1)
    ax.add_patch(l3)
    ax.text(0.04, 0.235, "DATA PERSISTENCE TIER — MongoDB + Mongoose 8.13 ODM (Partial Unique Indexes & Referential Integrity)",
            ha="left", va="center", fontsize=9.2, fontweight="bold", color=TEAL, zorder=2)

    collections = [
        ("Schools", "Hours, Breaks,\nSession"),
        ("Users", "Admins &\nTeachers"),
        ("ClassRooms", "1 Class Teacher\nConstraint"),
        ("Subjects", "Codes, Targets,\nColor Tokens"),
        ("Students", "Active/Alumni,\nHistory"),
        ("ScheduleSlots", "Mon–Sun\nstartMin–endMin"),
        ("Attendance", "Daily Entries &\nSummaries"),
    ]
    cw = 0.12
    gap = 0.016
    start_x = 0.04
    for i, (cname, cdesc) in enumerate(collections):
        cx = start_x + i * (cw + gap)
        draw_box(ax, cx, 0.065, cw, 0.135, cname, cdesc, fc=WHITE, ec=TEAL,
                 title_color=NAVY, title_size=8.3, body_size=7.1, radius=0.012)

    # Vertical Arrows between tiers
    for x_arrow, lbl in [(0.14, "HTTPS / JSON + JWT"), (0.38, "REST CRUD / Auto-Gen"),
                         (0.62, "Attendance & Portal API"), (0.86, "Rollover & Exports")]:
        draw_arrow(ax, x_arrow, 0.67, x_arrow, 0.60, label=lbl, color=COBALT, lw=1.6, label_offset=(0, 0.002), fontsize=7.3, style="<|-|>")
        draw_arrow(ax, x_arrow, 0.34, x_arrow, 0.26, label="Mongoose ODM", color=TEAL, lw=1.6, label_offset=(0, 0.002), fontsize=7.2, style="<|-|>")

    plt.tight_layout()
    plt.savefig(os.path.join(OUT_DIR, "fig_4_1_system_architecture.png"), dpi=300, bbox_inches="tight")
    plt.close(fig)


def fig_4_2_dfd_level0():
    fig, ax = plt.subplots(figsize=(11.0, 5.8), dpi=300)
    fig.patch.set_facecolor(WHITE)
    ax.set_facecolor(WHITE)
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")

    ax.text(0.5, 0.95, "Level 0 Data Flow Diagram (Context Diagram) — School Studio OS",
            ha="center", va="center", fontsize=13, fontweight="bold", color=NAVY)

    # Central Process Circle
    circle = patches.Circle((0.5, 0.48), 0.145, facecolor=COBALT_LIGHT, edgecolor=COBALT, linewidth=2.4, zorder=4)
    ax.add_patch(circle)
    ax.plot([0.365, 0.635], [0.535, 0.535], color=COBALT, lw=1.3, zorder=5)
    ax.text(0.5, 0.57, "Process 0.0", ha="center", va="center", fontsize=9.2, fontweight="bold", color=COBALT, zorder=5)
    ax.text(0.5, 0.455, "SCHOOL STUDIO OS\nAcademic Operations,\nScheduling & Portal\nManagement System",
            ha="center", va="center", fontsize=8.5, fontweight="bold", color=NAVY, linespacing=1.3, zorder=5)

    # 4 External Entities (pushed cleanly to edges with open label corridors)
    draw_box(ax, 0.02, 0.70, 0.18, 0.16, "School Admin", "External Entity\n(Governance)",
             fc=NAVY, ec=NAVY, title_color=WHITE, body_color="#CBD5E1", title_size=9.6, body_size=7.6)
    draw_box(ax, 0.80, 0.70, 0.18, 0.16, "Class Teacher", "External Entity\n(Homeroom Lead)",
             fc=TEAL, ec=TEAL, title_color=WHITE, body_color="#CCFBF1", title_size=9.6, body_size=7.6)
    draw_box(ax, 0.02, 0.10, 0.18, 0.16, "Subject Teacher", "External Entity\n(Faculty)",
             fc=GOLD, ec=GOLD, title_color=WHITE, body_color="#FEF3C7", title_size=9.6, body_size=7.6)
    draw_box(ax, 0.80, 0.10, 0.18, 0.16, "Student", "External Entity\n(Enrolled Learner)",
             fc=PLUM, ec=PLUM, title_color=WHITE, body_color="#EDE9FE", title_size=9.6, body_size=7.6)

    # Arrows Admin <-> System
    draw_arrow(ax, 0.20, 0.81, 0.40, 0.59, label="Setup, Schedules,\nRollover & Resets",
               color=NAVY, rad=-0.14, label_offset=(0.015, 0.055), fontsize=7.5)
    draw_arrow(ax, 0.36, 0.51, 0.20, 0.72, label="Compliance, Conflict\nAlerts & CSV/PDF",
               color=COBALT, rad=-0.14, label_offset=(-0.035, -0.055), fontsize=7.5)

    # Arrows Class Teacher <-> System
    draw_arrow(ax, 0.80, 0.81, 0.60, 0.59, label="Daily Attendance\nMarks & Remarks",
               color=TEAL, rad=0.14, label_offset=(-0.015, 0.055), fontsize=7.5)
    draw_arrow(ax, 0.64, 0.51, 0.80, 0.72, label="Class Roster, Own\nSchedule & Exports",
               color=COBALT, rad=0.14, label_offset=(0.035, -0.055), fontsize=7.5)

    # Arrows Subject Teacher <-> System
    draw_arrow(ax, 0.20, 0.24, 0.37, 0.42, label="Login, Profile &\nPassword Updates",
               color=GOLD, rad=-0.14, label_offset=(-0.03, 0.05), fontsize=7.5)
    draw_arrow(ax, 0.40, 0.37, 0.20, 0.15, label="Personal Weekly\nTimetable & Load",
               color=COBALT, rad=-0.14, label_offset=(0.02, -0.05), fontsize=7.5)

    # Arrows Student <-> System
    draw_arrow(ax, 0.80, 0.24, 0.63, 0.42, label="Student Login &\nProfile Updates",
               color=PLUM, rad=0.14, label_offset=(0.03, 0.05), fontsize=7.5)
    draw_arrow(ax, 0.60, 0.37, 0.80, 0.15, label="Class Routine, Teacher\nInfo & History",
               color=COBALT, rad=0.14, label_offset=(-0.02, -0.05), fontsize=7.5)

    plt.tight_layout()
    plt.savefig(os.path.join(OUT_DIR, "fig_4_2_dfd_level0.png"), dpi=300, bbox_inches="tight")
    plt.close(fig)


def fig_4_3_dfd_level1():
    fig, ax = plt.subplots(figsize=(11.5, 7.2), dpi=300)
    fig.patch.set_facecolor(WHITE)
    ax.set_facecolor(WHITE)
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")

    ax.text(0.5, 0.968, "Level 1 Data Flow Diagram (Process Decomposition) — School Studio OS",
            ha="center", va="center", fontsize=13, fontweight="bold", color=NAVY)

    # Left External Actors
    draw_box(ax, 0.015, 0.72, 0.145, 0.16, "Admin", "Governance &\nScheduling", fc=NAVY, ec=NAVY, title_color=WHITE, body_color="#CBD5E1", title_size=9.4, body_size=7.6)
    draw_box(ax, 0.015, 0.41, 0.145, 0.16, "Teacher", "Class / Subject\nFaculty", fc=TEAL, ec=TEAL, title_color=WHITE, body_color="#CCFBF1", title_size=9.4, body_size=7.6)
    draw_box(ax, 0.015, 0.10, 0.145, 0.16, "Student", "Learner Portal\nUser", fc=PLUM, ec=PLUM, title_color=WHITE, body_color="#EDE9FE", title_size=9.4, body_size=7.6)

    # Single clean central column of 7 Processes (zero line crossings through boxes!)
    procs = [
        (0.825, "1.0 Authentication & Profile", "JWT Login, Role Guards, All 5 Password Change/Reset Flows", COBALT),
        (0.700, "2.0 Academic Master Setup", "Schools, Classes, Subjects, Faculty & 1-Class-Teacher Binding", NAVY),
        (0.575, "3.0 Visual Timetable & Auto-Gen", "Drag-Drop Canvas, 409 Conflict Guard & O(1) Bitmap Solver", COBALT),
        (0.450, "4.0 Attendance & Compliance", "Strict Class-Teacher Roll-Call & Admin Compliance Radar", TEAL),
        (0.325, "5.0 Student Portal & Profiles", "Class Routine, Class Teacher Info & Lifetime History View", PLUM),
        (0.200, "6.0 Class Promotion & Rollover", "Individual/Batch Promote, Alumni Archive & Roll Staging", CRIMSON),
        (0.075, "7.0 Reporting & Exports", "UTF-8 BOM CSV & Landscape Print-Ready jsPDF Documents", GOLD),
    ]
    for py, ptitle, pbody, pcol in procs:
        draw_box(ax, 0.24, py, 0.38, 0.095, ptitle, pbody, fc=WHITE, ec=pcol, title_color=pcol,
                 body_color=SLATE_MID, title_size=8.6, body_size=7.2, lw=1.6, radius=0.014)

    # Right Data Stores (D1–D7) aligned symmetrically with processes
    stores = [
        ("D1 | Schools", 0.832),
        ("D2 | Users (Staff)", 0.707),
        ("D3 | ClassRooms", 0.582),
        ("D4 | Subjects", 0.457),
        ("D5 | Students & Alumni", 0.332),
        ("D6 | ScheduleSlots", 0.207),
        ("D7 | AttendanceRecords", 0.082),
    ]
    for sname, sy in stores:
        sx, sw, sh = 0.77, 0.21, 0.082
        ax.plot([sx, sx + sw], [sy + sh, sy + sh], color=NAVY, lw=1.6, zorder=4)
        ax.plot([sx, sx + sw], [sy, sy], color=NAVY, lw=1.6, zorder=4)
        ax.plot([sx, sx], [sy, sy + sh], color=NAVY, lw=1.6, zorder=4)
        rect = patches.Rectangle((sx, sy), sw, sh, facecolor=BG_SOFT, edgecolor="none", zorder=2)
        ax.add_patch(rect)
        ax.text(sx + sw / 2, sy + sh / 2, sname, ha="center", va="center",
                fontsize=8.3, fontweight="bold", color=NAVY, zorder=5)

    # Clean Left Actor -> Process flows
    draw_arrow(ax, 0.16, 0.84, 0.24, 0.87, color=NAVY, lw=1.3)
    draw_arrow(ax, 0.16, 0.80, 0.24, 0.75, color=NAVY, lw=1.3)
    draw_arrow(ax, 0.16, 0.77, 0.24, 0.62, color=NAVY, lw=1.3)
    draw_arrow(ax, 0.16, 0.74, 0.24, 0.25, color=CRIMSON, lw=1.1, rad=0.12)
    draw_arrow(ax, 0.16, 0.53, 0.24, 0.86, color=TEAL, lw=1.1, rad=-0.08)
    draw_arrow(ax, 0.16, 0.49, 0.24, 0.50, color=TEAL, lw=1.4)
    draw_arrow(ax, 0.16, 0.45, 0.24, 0.13, color=GOLD, lw=1.1, rad=0.10)
    draw_arrow(ax, 0.16, 0.20, 0.24, 0.37, color=PLUM, lw=1.4)
    draw_arrow(ax, 0.16, 0.16, 0.24, 0.11, color=PLUM, lw=1.1)

    # Clean Process -> Data Store flows (all in open corridor x=0.62..0.77)
    flows = [
        (0.87, 0.748, COBALT, "Credentials", (0.022, -0.025)),
        (0.76, 0.872, NAVY, "School Config", (-0.015, 0.028)),
        (0.74, 0.623, NAVY, "Classes/Leads", (0.0, 0.0)),
        (0.62, 0.498, COBALT, "Subject Targets", (0.0, 0.0)),
        (0.60, 0.248, COBALT, "Clash-Free Slots", (0.0, 0.0)),
        (0.49, 0.123, TEAL, "Daily Roll-Call", (0.0, -0.015)),
        (0.37, 0.373, PLUM, "Student Profile", (0.0, 0.0)),
        (0.25, 0.365, CRIMSON, "Promote/Alumni", (0.0, 0.0)),
        (0.12, 0.118, GOLD, "CSV / PDF Data", (0.0, 0.0)),
    ]
    for y1, y2, col, lbl, off in flows:
        draw_arrow(ax, 0.62, y1, 0.77, y2, label=lbl, color=col, lw=1.25, fontsize=6.8, label_offset=off)

    plt.tight_layout()
    plt.savefig(os.path.join(OUT_DIR, "fig_4_3_dfd_level1.png"), dpi=300, bbox_inches="tight")
    plt.close(fig)


def fig_4_4_er_diagram():
    fig, ax = plt.subplots(figsize=(12, 7.2), dpi=300)
    fig.patch.set_facecolor(WHITE)
    ax.set_facecolor(BG_SOFT)
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")

    ax.text(0.5, 0.965, "Entity-Relationship Diagram — School Studio OS (MongoDB Collections)",
            ha="center", va="center", fontsize=13.5, fontweight="bold", color=NAVY)

    def draw_entity(x, y, w, h, name, fields, color):
        box = FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.005,rounding_size=0.012",
                             fc=WHITE, ec=color, lw=1.7, zorder=3)
        ax.add_patch(box)
        hh = 0.044
        hdr = FancyBboxPatch((x, y + h - hh), w, hh, boxstyle="round,pad=0.005,rounding_size=0.012",
                             fc=color, ec=color, lw=1.5, zorder=4)
        ax.add_patch(hdr)
        ax.text(x + w / 2, y + h - hh / 2, name, ha="center", va="center",
                fontsize=9.2, fontweight="bold", color=WHITE, zorder=5)
        body_y = y + h - hh - 0.016
        step = (h - hh - 0.02) / max(len(fields), 1)
        for idx, line in enumerate(fields):
            ax.text(x + 0.012, body_y - idx * step, line, ha="left", va="top",
                    fontsize=7.3, color=SLATE_DARK, family="DejaVu Sans Mono", zorder=5)

    # Top Center: SCHOOL
    draw_entity(0.35, 0.72, 0.30, 0.21, "SCHOOL", [
        "PK  _id : ObjectId",
        "UK  code : String",
        "    name, board, academicSession",
        "    workStartTime, workEndTime",
        "    defaultSlotMinutes : Number",
        "    breakEnabled, breakStart/End",
    ], NAVY)

    # Middle Left: USER
    draw_entity(0.03, 0.39, 0.27, 0.24, "USER (Admin / Teacher)", [
        "PK  _id : ObjectId",
        "FK  schoolId -> School._id",
        "UK  email, employeeCode",
        "    fullName, passwordHash",
        "    role: admin | teacher",
        "    status: active|blocked|deact",
        "FK  subjectIds[] -> Subject",
    ], COBALT)

    # Middle Center: CLASSROOM
    draw_entity(0.37, 0.39, 0.26, 0.23, "CLASSROOM", [
        "PK  _id : ObjectId",
        "FK  schoolId -> School._id",
        "UK  (schoolId, name, section)",
        "    roomNumber, academicYear",
        "FK  classTeacherId -> User._id",
        "UK  (schoolId, classTeacherId)",
    ], TEAL)

    # Middle Right: SUBJECT
    draw_entity(0.70, 0.42, 0.27, 0.20, "SUBJECT", [
        "PK  _id : ObjectId",
        "FK  schoolId -> School._id",
        "UK  (schoolId, code)",
        "    name, colorToken",
        "    weeklyTargetPeriods : Num",
    ], PLUM)

    # Bottom Left: SCHEDULESLOT
    draw_entity(0.03, 0.05, 0.28, 0.24, "SCHEDULESLOT", [
        "PK  _id : ObjectId",
        "FK  schoolId, classId",
        "FK  teacherId, subjectId",
        "    dayOfWeek (0=Mon..6=Sun)",
        "    startTime, endTime",
        "    startMin, endMin (minutes)",
        "    room, notes",
    ], GOLD)

    # Bottom Center: STUDENT
    draw_entity(0.36, 0.04, 0.28, 0.26, "STUDENT (Active / Alumni)", [
        "PK  _id : ObjectId",
        "FK  schoolId, classId (nullable)",
        "UK  (classId, rollNumber) [active]",
        "UK  (schoolId, studentCode), email",
        "    fullName, passwordHash",
        "    status: active|graduated|inact",
        "    graduatedSession, history[]",
    ], CRIMSON)

    # Bottom Right: ATTENDANCERECORD
    draw_entity(0.69, 0.05, 0.28, 0.24, "ATTENDANCERECORD", [
        "PK  _id : ObjectId",
        "FK  schoolId, classId",
        "FK  takenByTeacherId -> User",
        "UK  (classId, date)",
        "    entries[]: {studentId, status}",
        "    summary: {total,pres,abs,late}",
        "    submittedAt : Date",
    ], TEAL)

    # Relationship connectors with cardinalities
    draw_arrow(ax, 0.35, 0.78, 0.17, 0.63, label="1 : N  employs", color=NAVY, lw=1.4, label_offset=(-0.02, 0.015), fontsize=7.4)
    draw_arrow(ax, 0.50, 0.72, 0.50, 0.62, label="1 : N  contains", color=NAVY, lw=1.4, label_offset=(0.06, 0.0), fontsize=7.4)
    draw_arrow(ax, 0.65, 0.78, 0.83, 0.62, label="1 : N  defines", color=NAVY, lw=1.4, label_offset=(0.02, 0.015), fontsize=7.4)

    draw_arrow(ax, 0.30, 0.51, 0.37, 0.51, label="1 : 0..1\nleads", color=TEAL, lw=1.5, label_offset=(0, 0.034), fontsize=7.2)
    draw_arrow(ax, 0.16, 0.39, 0.16, 0.29, label="1 : N  teaches", color=GOLD, lw=1.4, label_offset=(-0.06, 0.0), fontsize=7.3)
    draw_arrow(ax, 0.40, 0.39, 0.24, 0.29, label="1 : N  periods", color=GOLD, lw=1.3, label_offset=(-0.03, 0.018), fontsize=7.2)
    # Orthogonal corridor route for SUBJECT -> SCHEDULESLOT (zero box overlap!)
    ax.plot([0.76, 0.76, 0.28, 0.28], [0.42, 0.345, 0.345, 0.295], color=PLUM, lw=1.35, zorder=5)
    draw_arrow(ax, 0.28, 0.31, 0.28, 0.29, color=PLUM, lw=1.35)
    ax.text(0.56, 0.345, "1 : N  subject assigned", ha="center", va="center", fontsize=7.2,
            color=PLUM, fontweight="bold",
            bbox=dict(boxstyle="round,pad=0.18", fc=BG_SOFT, ec="none", alpha=0.95), zorder=7)

    draw_arrow(ax, 0.48, 0.39, 0.48, 0.30, label="1 : N", color=CRIMSON, lw=1.5, label_offset=(-0.032, -0.018), fontsize=7.3)
    draw_arrow(ax, 0.62, 0.39, 0.82, 0.29, label="1 : N  daily roll", color=TEAL, lw=1.4, label_offset=(0.055, 0.022), fontsize=7.3)
    draw_arrow(ax, 0.64, 0.16, 0.69, 0.16, label="M : N", color=CRIMSON, lw=1.3, label_offset=(0, 0.022), fontsize=7.2)

    plt.tight_layout()
    plt.savefig(os.path.join(OUT_DIR, "fig_4_4_er_diagram.png"), dpi=300, bbox_inches="tight")
    plt.close(fig)


def fig_4_5_flowcharts():
    fig, ax = plt.subplots(figsize=(11.5, 6.8), dpi=300)
    fig.patch.set_facecolor(WHITE)
    ax.set_facecolor(WHITE)
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")

    ax.text(0.5, 0.968, "Core Process Logic Flowcharts — Auto-Scheduler & Atomic Year Rollover",
            ha="center", va="center", fontsize=13, fontweight="bold", color=NAVY)

    # Left panel container: Auto-Scheduler
    lp = FancyBboxPatch((0.02, 0.03), 0.46, 0.90, boxstyle="round,pad=0.01,rounding_size=0.018",
                        fc=COBALT_LIGHT, ec=COBALT, lw=1.5, zorder=1)
    ax.add_patch(lp)
    ax.text(0.25, 0.905, "(A) Conflict-Free O(1) Auto-Schedule Engine",
            ha="center", va="center", fontsize=10.2, fontweight="bold", color=COBALT, zorder=2)

    left_steps = [
        ("1. Parse Hours, Period Length & Break Window", "Build non-break period rows (startMin, endMin)"),
        ("2. Initialize O(1) Typed-Array Occupancy Bitmaps", "classBusy[c][d][p] & teacherBusy[t][d][p]"),
        ("3. Pre-load Existing / Locked Slots", "Skip blocked or deactivated faculty automatically"),
        ("4. MRV Scarcest-Subject-First Demand Queue", "Prioritize subjects with fewest eligible teachers"),
        ("5. Greedy Placement + Load Balancing", "Verify 0 teacher/class overlap & min daily repeat"),
        ("6. 1-Hop Intra-Class Swap Repair Pass", "Resolve tight slots by relocating conflicting periods"),
        ("7. Persist Slots & Return Conflict-Free Summary", "Sub-500ms execution + optional school timing save"),
    ]
    y_curr = 0.79
    for i, (t, b) in enumerate(left_steps):
        col = NAVY if i in (0, 6) else (PLUM if i in (3, 5) else COBALT)
        draw_box(ax, 0.055, y_curr, 0.39, 0.075, t, b, fc=WHITE, ec=col, title_color=col, title_size=8.2, body_size=7.2, radius=0.012)
        if i < len(left_steps) - 1:
            draw_arrow(ax, 0.25, y_curr, 0.25, y_curr - 0.036, color=COBALT, lw=1.4)
        y_curr -= 0.114

    # Right panel container: Atomic Top-Down Rollover
    rp = FancyBboxPatch((0.52, 0.03), 0.46, 0.90, boxstyle="round,pad=0.01,rounding_size=0.018",
                        fc=CRIMSON_LIGHT, ec=CRIMSON, lw=1.5, zorder=1)
    ax.add_patch(rp)
    ax.text(0.75, 0.905, "(B) Atomic Top-Down Academic Year Rollover",
            ha="center", va="center", fontsize=10.2, fontweight="bold", color=CRIMSON, zorder=2)

    right_steps = [
        ("1. Validate School & Class Promotion Mappings", "Reject same-class loops; auto-map Grade N -> N+1"),
        ("2. Snapshot Active Students Before Mutation", "Separate retained (excludeStudentIds) vs moving"),
        ("3. Stage Temporary Unique Roll Numbers", "Set __STAGE_<studentId> via bulkWrite (0 E11000)"),
        ("4. Graduate Final-Year Classes First", "status='graduated', classId=null, Alumni history"),
        ("5. Initialize Destination Roll-Number Trackers", "Seed usedRolls from retained/unmoved students"),
        ("6. Allocate Clean Rolls & Commit Moves", "Keep roll if free else next padded # + log history"),
        ("7. Advance Academic Session & Preserve Logs", "Update School & ClassRooms (e.g. 2026-27 -> 27-28)"),
    ]
    y_curr = 0.79
    for i, (t, b) in enumerate(right_steps):
        col = NAVY if i in (0, 6) else (TEAL if i in (3, 5) else CRIMSON)
        draw_box(ax, 0.555, y_curr, 0.39, 0.075, t, b, fc=WHITE, ec=col, title_color=col, title_size=8.2, body_size=7.2, radius=0.012)
        if i < len(right_steps) - 1:
            draw_arrow(ax, 0.75, y_curr, 0.75, y_curr - 0.036, color=CRIMSON, lw=1.4)
        y_curr -= 0.114

    plt.tight_layout()
    plt.savefig(os.path.join(OUT_DIR, "fig_4_5_algorithm_flowchart.png"), dpi=300, bbox_inches="tight")
    plt.close(fig)


if __name__ == "__main__":
    fig_1_1_gantt()
    fig_4_1_architecture()
    fig_4_2_dfd_level0()
    fig_4_3_dfd_level1()
    fig_4_4_er_diagram()
    fig_4_5_flowcharts()
    print("Generated all 6 diagrams in:", OUT_DIR)
