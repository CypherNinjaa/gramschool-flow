import json
import os
import docx
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import qn, nsdecls

BASE_DIR = r"D:\gramschool-flow\docs\amity-submission"
LOGO_PATH = os.path.join(BASE_DIR, "assets", "brand", "amity_logo_doc.png")
DIAG_DIR = os.path.join(BASE_DIR, "assets", "diagrams")
SHOT_DIR = os.path.join(BASE_DIR, "assets", "screenshots")
PAGE_MAP_PATH = os.path.join(BASE_DIR, "assets", "page_map.json")
OUT_DOCX = os.path.join(BASE_DIR, "School_Studio_OS_Synopsis_Amity_AIIT.docx")

NAVY_HEX = "0F2942"
COBALT_HEX = "1D4ED8"
LIGHT_BG_HEX = "EEF4FB"
ALT_ROW_HEX = "F8FAFC"
BORDER_HEX = "CBD5E1"

NAVY_RGB = RGBColor(0x0F, 0x29, 0x42)
BLACK_RGB = RGBColor(0x11, 0x18, 0x27)
MUTED_RGB = RGBColor(0x47, 0x55, 0x69)

PROJECT_TITLE = (
    "SCHOOL STUDIO OS: AN ACADEMIC OPERATIONS, CONFLICT-FREE VISUAL "
    "SCHEDULING & TRIPARTITE PORTAL SYSTEM"
)
DEGREE_NAME = "BACHELOR OF COMPUTER APPLICATION (Hons. with Research)"
SESSION = "2024–27"
STUDENTS = [
    ("ALOK RAJ", "A45304824116"),
    ("KESHAV RAJ", "A45304824149"),
    ("DIVYA PRAKASH", "A45304824137"),
    ("HARSH RAJ", "A45304824107"),
]

# Load exact page numbers if computed by Word COM pass
DEFAULT_PAGES = {
    "abstract": "v",
    "lot": "vii",
    "lof": "viii",
    "ch1": "1",
    "ch2": "5",
    "ch3": "8",
    "ch4": "11",
    "ch5": "17",
    "ch6": "19",
    "ch7": "24",
    "ch8": "29",
    "refs": "31",
    "t1_1": "4",
    "t2_1": "7",
    "t3_1": "10",
    "t4_1": "14",
    "t4_2": "16",
    "t5_1": "17",
    "t5_2": "18",
    "t6_1": "22",
    "t6_2": "23",
    "t7_1": "28",
    "t8_1": "30",
    "f1_1": "4",
    "f4_1": "11",
    "f4_2": "12",
    "f4_3": "13",
    "f4_4": "14",
    "f4_5": "15",
    "f7_1": "24",
    "f7_2": "25",
    "f7_3": "25",
    "f7_4": "26",
    "f7_5": "27",
    "f7_6": "27",
}
if os.path.exists(PAGE_MAP_PATH):
    with open(PAGE_MAP_PATH, "r", encoding="utf-8") as f:
        PAGES = {**DEFAULT_PAGES, **json.load(f)}
else:
    PAGES = DEFAULT_PAGES


def set_cell_shading(cell, fill_hex):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    tcPr.append(shd)


def set_cell_margins(cell, top=80, bottom=80, left=120, right=120):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement("w:tcMar")
    for side, val in [("top", top), ("bottom", bottom), ("left", left), ("right", right)]:
        node = OxmlElement(f"w:{side}")
        node.set(qn("w:w"), str(val))
        node.set(qn("w:type"), "dxa")
        tcMar.append(node)
    tcPr.append(tcMar)


def set_table_borders(table, color=BORDER_HEX, sz="4"):
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:left w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:bottom w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:right w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:insideH w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:insideV w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f"</w:tblBorders>"
    )
    tblPr.append(borders)


def remove_table_borders(table):
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        '<w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/>'
        '<w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/>'
        "</w:tblBorders>"
    )
    tblPr.append(borders)


def add_page_number_field(run):
    fldChar1 = parse_xml(r'<w:fldChar %s w:fldCharType="begin"/>' % nsdecls("w"))
    instrText = parse_xml(r'<w:instrText %s xml:space="preserve"> PAGE </w:instrText>' % nsdecls("w"))
    fldChar2 = parse_xml(r'<w:fldChar %s w:fldCharType="separate"/>' % nsdecls("w"))
    fldChar3 = parse_xml(r'<w:fldChar %s w:fldCharType="end"/>' % nsdecls("w"))
    run._r.append(fldChar1)
    run._r.append(instrText)
    run._r.append(fldChar2)
    run._r.append(fldChar3)


def format_run(run, size=12, bold=False, italic=False, color=BLACK_RGB, font="Times New Roman"):
    run.font.name = font
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
    run.font.color.rgb = color
    rPr = run._r.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.insert(0, rFonts)
    rFonts.set(qn("w:ascii"), font)
    rFonts.set(qn("w:hAnsi"), font)
    rFonts.set(qn("w:cs"), font)


class AmityDocBuilder:
    def __init__(self):
        self.doc = Document()
        self.after_block = True  # First paragraph after heading/table/figure -> NO indent
        self._setup_styles_and_page()

    def _setup_styles_and_page(self):
        normal = self.doc.styles["Normal"]
        normal.font.name = "Times New Roman"
        normal.font.size = Pt(12)
        normal.font.color.rgb = BLACK_RGB
        normal.paragraph_format.line_spacing = 1.15
        normal.paragraph_format.space_after = Pt(6)

        sec = self.doc.sections[0]
        sec.page_width = Inches(8.27)   # A4
        sec.page_height = Inches(11.69) # A4
        sec.top_margin = Inches(1.0)
        sec.bottom_margin = Inches(1.0)
        sec.left_margin = Inches(1.25)
        sec.right_margin = Inches(1.0)
        sec.different_first_page_header_footer = True

        # Running header (non-first pages)
        hdr = sec.header
        hp = hdr.paragraphs[0]
        hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        hrun = hp.add_run("School Studio OS — NTCC Project Synopsis (AIIT, Amity University Patna)")
        format_run(hrun, size=9.5, italic=True, color=MUTED_RGB)
        pBdr = parse_xml(
            f'<w:pBdr {nsdecls("w")}><w:bottom w:val="single" w:sz="4" w:space="4" w:color="{BORDER_HEX}"/></w:pBdr>'
        )
        hp._p.get_or_add_pPr().append(pBdr)

        # Running footer with centered page number
        ftr = sec.footer
        fp = ftr.paragraphs[0]
        fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        fr1 = fp.add_run("Page ")
        format_run(fr1, size=10, color=MUTED_RGB)
        fr_num = fp.add_run()
        format_run(fr_num, size=10, bold=True, color=NAVY_RGB)
        add_page_number_field(fr_num)

    def page_break(self):
        self.doc.add_page_break()
        self.after_block = True

    def add_chapter(self, num_str, title):
        """Amity Rule: Times New Roman 16pt, Bold, CAPITAL CASE, Centered."""
        p_num = self.doc.add_paragraph()
        p_num.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_num.paragraph_format.space_before = Pt(6)
        p_num.paragraph_format.space_after = Pt(2)
        p_num.paragraph_format.keep_with_next = True
        r1 = p_num.add_run(f"CHAPTER {num_str}")
        format_run(r1, size=16, bold=True, color=NAVY_RGB)

        p_title = self.doc.add_paragraph()
        p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_title.paragraph_format.space_before = Pt(0)
        p_title.paragraph_format.space_after = Pt(14)
        p_title.paragraph_format.keep_with_next = True
        r2 = p_title.add_run(title.upper())
        format_run(r2, size=16, bold=True, color=NAVY_RGB)
        # Subtle bottom accent line under chapter banner
        pBdr = parse_xml(
            f'<w:pBdr {nsdecls("w")}><w:bottom w:val="single" w:sz="8" w:space="6" w:color="{NAVY_HEX}"/></w:pBdr>'
        )
        p_title._p.get_or_add_pPr().append(pBdr)
        self.after_block = True

    def add_front_title(self, title):
        p = self.doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(6)
        p.paragraph_format.space_after = Pt(14)
        p.paragraph_format.keep_with_next = True
        r = p.add_run(title.upper())
        format_run(r, size=16, bold=True, color=NAVY_RGB)
        pBdr = parse_xml(
            f'<w:pBdr {nsdecls("w")}><w:bottom w:val="single" w:sz="6" w:space="6" w:color="{NAVY_HEX}"/></w:pBdr>'
        )
        p._p.get_or_add_pPr().append(pBdr)
        self.after_block = True

    def add_heading1(self, text):
        """Amity Rule: Times New Roman 14pt, Bold, Sentence Case, Left Margin."""
        p = self.doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.space_before = Pt(12)
        p.paragraph_format.space_after = Pt(5)
        p.paragraph_format.keep_with_next = True
        r = p.add_run(text)
        format_run(r, size=14, bold=True, color=NAVY_RGB)
        self.after_block = True

    def add_heading2(self, text):
        """Amity Rule: Sub-heading Times New Roman 12pt, Bold, Left Margin."""
        p = self.doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.space_before = Pt(8)
        p.paragraph_format.space_after = Pt(3)
        p.paragraph_format.keep_with_next = True
        r = p.add_run(text)
        format_run(r, size=12, bold=True, color=NAVY_RGB)
        self.after_block = True

    def add_body(self, text, line_spacing=1.15, force_no_indent=False):
        """
        Amity Rule: Times New Roman 12pt, Justified.
        First paragraph after heading/table/figure is NOT indented; subsequent paragraphs indented 0.5 in.
        """
        p = self.doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.paragraph_format.line_spacing = line_spacing
        p.paragraph_format.space_after = Pt(6)
        if not self.after_block and not force_no_indent:
            p.paragraph_format.first_line_indent = Inches(0.5)
        else:
            p.paragraph_format.first_line_indent = Inches(0)
        r = p.add_run(text)
        format_run(r, size=12)
        self.after_block = False
        return p

    def add_bullet(self, lead_bold, text, line_spacing=1.15):
        p = self.doc.add_paragraph(style="List Bullet")
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.paragraph_format.line_spacing = line_spacing
        p.paragraph_format.space_after = Pt(3.5)
        if lead_bold:
            rb = p.add_run(lead_bold)
            format_run(rb, size=12, bold=True)
        rt = p.add_run(text)
        format_run(rt, size=12)
        self.after_block = True

    def add_table_with_caption(self, caption, headers, rows, col_widths=None, font_size=10.0):
        """Amity Rule: Table captions MUST be placed ABOVE tables."""
        pc = self.doc.add_paragraph()
        pc.alignment = WD_ALIGN_PARAGRAPH.LEFT
        pc.paragraph_format.space_before = Pt(8)
        pc.paragraph_format.space_after = Pt(4)
        pc.paragraph_format.keep_with_next = True
        rc = pc.add_run(caption)
        format_run(rc, size=11, bold=True, color=NAVY_RGB)

        table = self.doc.add_table(rows=1 + len(rows), cols=len(headers))
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        table.autofit = False
        set_table_borders(table)

        # Header Row
        hdr_cells = table.rows[0].cells
        trPr = table.rows[0]._tr.get_or_add_trPr()
        trPr.append(parse_xml(f'<w:tblHeader {nsdecls("w")}/>'))
        trPr.append(parse_xml(f'<w:cantSplit {nsdecls("w")}/>'))
        for idx, h in enumerate(headers):
            cell = hdr_cells[idx]
            if col_widths:
                cell.width = Inches(col_widths[idx])
            set_cell_shading(cell, NAVY_HEX)
            set_cell_margins(cell, top=80, bottom=80, left=100, right=100)
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            p = cell.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.05
            r = p.add_run(str(h))
            format_run(r, size=font_size, bold=True, color=RGBColor(0xFF, 0xFF, 0xFF))

        # Data Rows
        for r_idx, row_vals in enumerate(rows):
            row = table.rows[r_idx + 1]
            rPr = row._tr.get_or_add_trPr()
            rPr.append(parse_xml(f'<w:cantSplit {nsdecls("w")}/>'))
            for c_idx, val in enumerate(row_vals):
                cell = row.cells[c_idx]
                if col_widths:
                    cell.width = Inches(col_widths[c_idx])
                if r_idx % 2 == 1:
                    set_cell_shading(cell, ALT_ROW_HEX)
                set_cell_margins(cell, top=65, bottom=65, left=100, right=100)
                cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
                p = cell.paragraphs[0]
                p.alignment = WD_ALIGN_PARAGRAPH.LEFT
                p.paragraph_format.space_after = Pt(0)
                p.paragraph_format.line_spacing = 1.08
                r = p.add_run(str(val))
                format_run(r, size=font_size, bold=(c_idx == 0))

        sp = self.doc.add_paragraph()
        sp.paragraph_format.space_before = Pt(0)
        sp.paragraph_format.space_after = Pt(4)
        self.after_block = True

    def add_figure(self, image_path, caption, width_in=5.8):
        """Amity Rule: Figure caption is ALWAYS placed BELOW the illustration, centered."""
        if not os.path.exists(image_path):
            self.add_body(f"[Image missing: {os.path.basename(image_path)}]", force_no_indent=True)
            return
        p_img = self.doc.add_paragraph()
        p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_img.paragraph_format.space_before = Pt(8)
        p_img.paragraph_format.space_after = Pt(4)
        p_img.paragraph_format.keep_with_next = True
        run = p_img.add_run()
        run.add_picture(image_path, width=Inches(width_in))

        p_cap = self.doc.add_paragraph()
        p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_cap.paragraph_format.space_before = Pt(0)
        p_cap.paragraph_format.space_after = Pt(10)
        rc = p_cap.add_run(caption)
        format_run(rc, size=10.5, bold=True, color=NAVY_RGB)
        self.after_block = True

    def build_title_page(self):
        if os.path.exists(LOGO_PATH):
            p_logo = self.doc.add_paragraph()
            p_logo.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p_logo.paragraph_format.space_before = Pt(4)
            p_logo.paragraph_format.space_after = Pt(16)
            p_logo.add_run().add_picture(LOGO_PATH, width=Inches(2.7))

        p_title = self.doc.add_paragraph()
        p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_title.paragraph_format.line_spacing = 1.25
        p_title.paragraph_format.space_after = Pt(16)
        rt = p_title.add_run(PROJECT_TITLE)
        format_run(rt, size=16.5, bold=True, color=NAVY_RGB)

        p_sub = self.doc.add_paragraph()
        p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_sub.paragraph_format.space_after = Pt(8)
        rs = p_sub.add_run(
            "Synopsis submitted in partial fulfilment of the requirements for the award of the Degree of"
        )
        format_run(rs, size=12, italic=True)

        p_deg = self.doc.add_paragraph()
        p_deg.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_deg.paragraph_format.space_after = Pt(18)
        rd = p_deg.add_run(DEGREE_NAME)
        format_run(rd, size=14, bold=True, color=NAVY_RGB)

        p_by = self.doc.add_paragraph()
        p_by.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_by.paragraph_format.space_after = Pt(6)
        rb = p_by.add_run("Submitted by")
        format_run(rb, size=12, bold=True)

        for name, enrol in STUDENTS:
            ps = self.doc.add_paragraph()
            ps.alignment = WD_ALIGN_PARAGRAPH.CENTER
            ps.paragraph_format.space_after = Pt(3)
            r_stu = ps.add_run(f"{name}  ({enrol})")
            format_run(r_stu, size=12, bold=True, color=BLACK_RGB)

        p_sp = self.doc.add_paragraph()
        p_sp.paragraph_format.space_after = Pt(14)

        p_sup = self.doc.add_paragraph()
        p_sup.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_sup.paragraph_format.space_after = Pt(8)
        rsup = p_sup.add_run("Under the Supervision of")
        format_run(rsup, size=12, italic=True)

        p_grole = self.doc.add_paragraph()
        p_grole.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_grole.paragraph_format.space_after = Pt(2)
        format_run(p_grole.add_run("Internal Guide"), size=12, bold=True, color=NAVY_RGB)

        p_gname = self.doc.add_paragraph()
        p_gname.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_gname.paragraph_format.space_after = Pt(2)
        format_run(p_gname.add_run("Mr. Arvind Kumar Mishra"), size=12.5, bold=True, color=BLACK_RGB)

        p_gdesig = self.doc.add_paragraph()
        p_gdesig.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_gdesig.paragraph_format.space_after = Pt(6)
        format_run(p_gdesig.add_run("Associate Professor, AIIT"), size=11.5, italic=True, color=MUTED_RGB)

        p_sp2 = self.doc.add_paragraph()
        p_sp2.paragraph_format.space_after = Pt(24)

        for line, sz, col in [
            ("AMITY INSTITUTE OF INFORMATION TECHNOLOGY", 13, NAVY_RGB),
            ("AMITY UNIVERSITY, PATNA – 801503", 13, NAVY_RGB),
            (f"Session {SESSION}", 12, BLACK_RGB),
        ]:
            pf = self.doc.add_paragraph()
            pf.alignment = WD_ALIGN_PARAGRAPH.CENTER
            pf.paragraph_format.space_after = Pt(3)
            rf = pf.add_run(line)
            format_run(rf, size=sz, bold=True, color=col)

        self.page_break()

    def build_certificates(self):
        team_inline = ", ".join([f"{n} ({e})" for n, e in STUDENTS])

        # 1. Project Certificate
        self.add_front_title("Project Certificate")
        self.add_body(
            f"This is to certify that the project synopsis entitled “{PROJECT_TITLE}” submitted to "
            f"Amity Institute of Information Technology (AIIT), Amity University Patna in partial "
            f"fulfillment of the requirement for the award of the degree of {DEGREE_NAME}, is original "
            f"work carried out by {team_inline} under the supervision of Mr. Arvind Kumar Mishra "
            f"(Associate Professor).",
            line_spacing=1.5,
            force_no_indent=True,
        )
        self.add_body(
            "The matter embodied in this project is genuine work done by us and has not been submitted "
            "to this University or to any other University / Institute for the fulfillment of the "
            "requirement of any course of study.",
            line_spacing=1.5,
        )
        self._add_signature_block(include_guide=True)
        self.page_break()

        # 2. Acknowledgement
        self.add_front_title("Acknowledgement")
        self.add_body(
            "This project being an enormous piece of work happens to be the outcome of time, hard work, "
            "and patience of a multitude and was unfeasible to accomplish single-handed. We feel and "
            "express our gratitude for AMITY UNIVERSITY, PATNA for giving us a strong foundation and "
            "infinite opportunities to harness our skills. This esteemed institute, under the proficient "
            "administration of Honorable Vice Chancellor, Dr. Vivekanand Pandey, has been providing a "
            "nurturing environment to all its disciples for growing.",
            line_spacing=1.5,
            force_no_indent=True,
        )
        self.add_body(
            "We took on this task with assurance coming from our Assistant Director, Dr. Rashmi Shekhar, "
            "and the unremitting guidance and support of our Project Guide, Mr. Arvind Kumar Mishra "
            "(Associate Professor). Their "
            "direction and tutorial skills were the stimuli behind the completion of this project. We "
            "thank all the faculty members of Amity Institute of Information Technology (AIIT), Amity "
            "University Patna for entrusting our potential.",
            line_spacing=1.5,
        )
        self.add_body(
            "Our parents, being the source of inspiration and encouragement all the time, deserve our "
            "deepest indebtedness. We must also mention our friends and family who stood beside us as "
            "a backbone throughout the design, engineering, and testing of School Studio OS.",
            line_spacing=1.5,
        )
        self._add_signature_block(include_guide=False)
        self.page_break()

        # 3. Self-Certificate
        self.add_front_title("Self-Certificate")
        self.add_body(
            f"This is to certify that the Project Synopsis entitled “{PROJECT_TITLE}” is prepared by "
            f"{team_inline}, and it is authentic work carried out for the partial fulfillment of the "
            f"requirements for the award of the degree of {DEGREE_NAME} under the guidance of "
            f"Mr. Arvind Kumar Mishra (Associate Professor). The matter and software embodied in this project have not been "
            f"submitted earlier for the award of any degree or diploma to the best of our knowledge "
            f"and belief.",
            line_spacing=1.5,
            force_no_indent=True,
        )
        self._add_signature_block(include_guide=False)
        self.page_break()

    def _add_signature_block(self, include_guide=False):
        p_dt = self.doc.add_paragraph()
        p_dt.paragraph_format.space_before = Pt(18)
        p_dt.paragraph_format.space_after = Pt(10)
        r = p_dt.add_run("Date: ________________________")
        format_run(r, size=12, bold=True)

        p_hdr = self.doc.add_paragraph()
        p_hdr.paragraph_format.space_after = Pt(6)
        rh = p_hdr.add_run("Name, Enrolment No. & Signature of the Students:")
        format_run(rh, size=12, bold=True)

        for idx, (name, enrol) in enumerate(STUDENTS, start=1):
            p = self.doc.add_paragraph()
            p.paragraph_format.space_after = Pt(8)
            r = p.add_run(f"{idx}.  {name} ({enrol})     ________________________________________")
            format_run(r, size=11.5)

        if include_guide:
            p_g = self.doc.add_paragraph()
            p_g.paragraph_format.space_before = Pt(18)
            p_g.paragraph_format.space_after = Pt(4)
            rg = p_g.add_run("Verified by the Project Guide")
            format_run(rg, size=12, bold=True, color=NAVY_RGB)

            for line in [
                "Name & Designation: Mr. Arvind Kumar Mishra (Associate Professor)",
                "Signature: ____________________________________________",
                "Amity Institute of Information Technology, Amity University Patna",
                "Date: ________________________",
            ]:
                pl = self.doc.add_paragraph()
                pl.paragraph_format.space_after = Pt(4)
                rl = pl.add_run(line)
                format_run(rl, size=11.5)

    def build_abstract_and_toc(self):
        # Abstract (Times New Roman 12pt, 1.5 line spacing per 3. ABSTRACT_Table of content.docx)
        self.add_front_title("Abstract")
        self.add_body(
            "Academic institutions across primary, secondary, and senior-secondary levels routinely rely on "
            "fragmented spreadsheets, paper registers, and disconnected communication channels to coordinate "
            "weekly timetables, daily classroom attendance, faculty workloads, student records, and annual "
            "grade transitions. These manual workflows routinely cause teacher double-booking across parallel "
            "sections, unverified attendance tampering, poor visibility for school leadership, and error-prone "
            "roll-number collisions when promoting entire student cohorts at the close of an academic session.",
            line_spacing=1.5,
            force_no_indent=True,
        )
        self.add_body(
            "School Studio OS is a full-stack, studio-grade Academic Operations and Visual Scheduling platform "
            "engineered on the MERN + TypeScript stack (MongoDB, Mongoose 8.13, Express.js 4.21 ESM, React 18.3, "
            "TypeScript 5.7, Vite 6.2, Tailwind CSS, Radix UI, GSAP, and @dnd-kit). The platform unifies three "
            "strictly separated operational portals—Administrator, Teacher (Class Teacher and Subject Faculty), "
            "and Student—governed by stateless JWT authentication, bcrypt password hashing, Zod request schema "
            "validation, and server-enforced Role-Based Access Control (RBAC). A signature Class Teacher "
            "accountability constraint ensures that each teacher leads at most one homeroom class and only the "
            "designated Class Teacher can record or modify that class's daily roll-call, while Administrators "
            "monitor real-time compliance across every section.",
            line_spacing=1.5,
        )
        self.add_body(
            "To eliminate timetable clashes mathematically, School Studio OS combines an interactive "
            "drag-and-drop Mon–Sun Schedule Studio Canvas with an atomic interval-overlap Conflict Engine "
            "and a sub-second O(1) typed-array bitmap Auto-Schedule Generator utilizing Minimum Remaining "
            "Values (MRV) ordering, 1-hop intra-class swap repair, customizable period durations (15–180 min), "
            "and dedicated Lunch Break exclusion windows. Furthermore, an atomic Top-Down Academic Year "
            "Rollover and Individual/Batch Class Promotion Engine manages multi-grade student advancement, "
            "automatic roll-number conflict resolution, final-year Alumni graduation, and lifelong attendance "
            "history preservation. Verified through an automated 11-test backend integration suite (11/11 passing), "
            "strict TypeScript compilation, production Vite bundling, and live end-to-end browser audits, School "
            "Studio OS delivers an audit-ready, export-enabled (UTF-8 CSV and landscape PDF) institutional operating system.",
            line_spacing=1.5,
        )
        p_kw = self.doc.add_paragraph()
        p_kw.paragraph_format.space_before = Pt(8)
        p_kw.paragraph_format.line_spacing = 1.5
        rk1 = p_kw.add_run("Keywords: ")
        format_run(rk1, size=12, bold=True, color=NAVY_RGB)
        rk2 = p_kw.add_run(
            "School Management System, Visual Timetable Scheduling, Constraint Satisfaction, "
            "Role-Based Access Control, MERN Stack, Academic Year Rollover, Attendance Compliance, Student Portal."
        )
        format_run(rk2, size=12, italic=True)
        self.page_break()

        # Table of Contents
        self.add_front_title("Table of Contents")
        toc_rows = [
            ("—", "Abstract", PAGES["abstract"]),
            ("—", "List of Tables", PAGES["lot"]),
            ("—", "List of Figures", PAGES["lof"]),
            ("1", "INTRODUCTION (Background, Problem Statement, Objectives, Scope, Gantt Chart)", PAGES["ch1"]),
            ("2", "LITERATURE STUDY (SMIS Evolution, Timetabling CSP, RBAC, Comparative Study)", PAGES["ch2"]),
            ("3", "SYSTEM ANALYSIS (Feasibility, Functional/Non-Functional Reqs, RBAC Matrix)", PAGES["ch3"]),
            ("4", "SYSTEM DESIGN AND ARCHITECTURE (Architecture, DFD L0/L1, ERD, Schema, Algorithms, APIs)", PAGES["ch4"]),
            ("5", "SYSTEM REQUIREMENTS (Software Stack Features & Hardware Specifications)", PAGES["ch5"]),
            ("6", "IMPLEMENTATION AND TESTING (Module-Wise Architecture & Automated Verification)", PAGES["ch6"]),
            ("7", "RESULTS AND SCREENSHOTS (Live UI Outputs & Performance Metrics)", PAGES["ch7"]),
            ("8", "CONCLUSION AND FUTURE ENHANCEMENT (Outcomes, Limitations & Roadmap)", PAGES["ch8"]),
            ("—", "REFERENCES (Springer LNCS Citation Format)", PAGES["refs"]),
        ]
        self.add_table_with_caption(
            "Table of Contents Overview",
            ["S. No.", "Topic / Chapter", "Page No."],
            toc_rows,
            col_widths=[0.75, 4.45, 0.82],
            font_size=10.5,
        )
        self.page_break()

        # List of Tables
        self.add_front_title("List of Tables")
        lot_rows = [
            ("Table 1.1", "16-Week NTCC Project Phase Plan and Milestone Deliverables", PAGES["t1_1"]),
            ("Table 2.1", "Comparative Analysis of Existing School Management Systems vs. School Studio OS", PAGES["t2_1"]),
            ("Table 3.1", "Four-Tier Role-Based Access Control (RBAC) Permission Matrix", PAGES["t3_1"]),
            ("Table 4.1", "MongoDB Collections, Core Attributes, and Partial Unique Index Constraints", PAGES["t4_1"]),
            ("Table 4.2", "Core RESTful API Endpoint Contract and Access Guards", PAGES["t4_2"]),
            ("Table 5.1", "Verified Software Stack, Frameworks, and Package Versions", PAGES["t5_1"]),
            ("Table 5.2", "Minimum and Recommended Hardware & Runtime Environment Specifications", PAGES["t5_2"]),
            ("Table 6.1", "Automated Backend Integration Test Suite Verification Summary (11/11 Passing)", PAGES["t6_1"]),
            ("Table 6.2", "Frontend Static Type-Check, Production Build, and Live Browser Audit Results", PAGES["t6_2"]),
            ("Table 7.1", "Observed System Performance Benchmarks and Deliverables Metrics", PAGES["t7_1"]),
            ("Table 8.1", "Key Advantages, Operational Limitations, and Mitigation Roadmap", PAGES["t8_1"]),
        ]
        self.add_table_with_caption(
            "Summary of Tables",
            ["Table No.", "Title", "Page"],
            lot_rows,
            col_widths=[1.0, 4.3, 0.72],
            font_size=10.2,
        )

        # List of Figures
        self.add_front_title("List of Figures")
        lof_rows = [
            ("Fig. 1.1", "16-Week NTCC Project Work Plan and Gantt Chart", PAGES["f1_1"]),
            ("Fig. 4.1", "School Studio OS — Three-Tier Full-Stack System Architecture", PAGES["f4_1"]),
            ("Fig. 4.2", "Level 0 Data Flow Diagram (Context Diagram)", PAGES["f4_2"]),
            ("Fig. 4.3", "Level 1 Data Flow Diagram (Process Decomposition & Data Stores D1–D7)", PAGES["f4_3"]),
            ("Fig. 4.4", "Entity-Relationship Diagram (7 MongoDB Collections & Cardinalities)", PAGES["f4_4"]),
            ("Fig. 4.5", "Process Logic Flowcharts: O(1) Auto-Scheduler & Atomic Year Rollover", PAGES["f4_5"]),
            ("Fig. 7.1", "Multi-Role Authentication Portal with Password Visibility Toggle", PAGES["f7_1"]),
            ("Fig. 7.2", "Admin Command Overview & Daily Attendance Compliance Radar", PAGES["f7_2"]),
            ("Fig. 7.3", "Visual Drag-and-Drop Weekly Schedule Canvas & Teacher Load Matrix", PAGES["f7_3"]),
            ("Fig. 7.4", "Attendance Command Center with Consolidated Class Selector Dropdown", PAGES["f7_4"]),
            ("Fig. 7.5", "Students Roster with Batch Promotion, Alumni Archive & Year Rollover", PAGES["f7_5"]),
            ("Fig. 7.6", "Dedicated Student Dashboard Portal & Unified Table-View Profile", PAGES["f7_6"]),
        ]
        self.add_table_with_caption(
            "Summary of Figures",
            ["Figure No.", "Title", "Page"],
            lof_rows,
            col_widths=[1.0, 4.3, 0.72],
            font_size=10.2,
        )
        self.page_break()

    def build_chapter_1(self):
        self.add_chapter("1", "Introduction")

        self.add_heading1("1.1 Background and Motivation")
        self.add_body(
            "Educational institutions depend on tight synchronization across academic scheduling, faculty "
            "allocation, student enrollment, daily attendance tracking, and annual grade progression. "
            "Despite rapid digitization in enterprise software, a large proportion of K–12 schools and "
            "mid-sized academies continue to operate through disconnected tools: spreadsheets for weekly "
            "timetables, physical registers for daily roll-call, informal messaging groups for schedule "
            "changes, and manual file copying when promoting students from one grade to the next."
        )
        self.add_body(
            "When these operational pillars are decoupled, minor changes cascade into administrative "
            "failures. Reassigning a single mathematics teacher on a Tuesday morning can silently create "
            "a cross-class clash in another section; school principals lack real-time visibility into "
            "which Class Teachers have submitted morning attendance; students and guardians cannot inspect "
            "verified routines or personal attendance logs independently; and annual promotion of students "
            "frequently introduces duplicate roll numbers, lost attendance records, or accidental double-promotion."
        )
        self.add_body(
            "School Studio OS was conceived to resolve these real-world academic management bottlenecks "
            "within a unified, high-craft web application. Designed around an 'Architectural Academic Studio' "
            "interface philosophy, it provides institutional administrators, teaching staff, and enrolled "
            "students with role-tailored workspaces backed by mathematical conflict prevention, strict "
            "server-side access control, and deterministic database integrity."
        )

        self.add_heading1("1.2 Problem Statement")
        self.add_body(
            "Existing low-cost school management tools suffer from five structural deficiencies that "
            "directly impede day-to-day academic governance:"
        )
        self.add_bullet(
            "1. Unchecked Timetable Conflicts: ",
            "Manual timetable creation lacks atomic server validation, allowing the same teacher to be "
            "scheduled into two classes simultaneously or permitting overlapping subjects inside one class."
        )
        self.add_bullet(
            "2. Weak Attendance Accountability: ",
            "Systems without homeroom ownership checks allow unauthorized staff to alter another class's "
            "attendance sheet, while school leadership lacks a live compliance dashboard showing submitted "
            "versus pending classes for any chosen date."
        )
        self.add_bullet(
            "3. Fragmented Portal Experience & Password Governance: ",
            "Many legacy systems exclude dedicated student self-service portals or lack unified profile "
            "and password management (self-service updates for all roles plus immediate Admin resets and "
            "account blocking/deactivation)."
        )
        self.add_bullet(
            "4. Collision-Prone Academic Year Transitions: ",
            "Promoting Class 1 into Class 2 while Class 2 still occupies its roll numbers triggers database "
            "duplicate-key failures, mixes cohorts, or erases historical attendance records when students "
            "move grades or graduate from the final class."
        )
        self.add_bullet(
            "5. Slow, Cluttered Administrative Interfaces: ",
            "Heavy legacy dashboards lack pagination, keyboard command navigation, collapsible/resizable "
            "navigation layouts, and clean one-click CSV/PDF document exports."
        )

        self.add_heading1("1.3 Objectives of the Project")
        self.add_body(
            "The primary engineering objectives of School Studio OS are:"
        )
        self.add_bullet(
            "Tripartite Multi-Role Governance: ",
            "Deliver dedicated, JWT-secured portals for Administrators, Teachers (distinguishing Class "
            "Teachers from Subject-Only Teachers), and Students, with immediate token invalidation for "
            "blocked, deactivated, or graduated accounts."
        )
        self.add_bullet(
            "Conflict-Proof Visual Scheduling & Fast Auto-Generation: ",
            "Build an interactive Mon–Sun drag-and-drop Schedule Canvas coupled with an atomic overlap "
            "detector and an O(1) typed-array bitmap Auto-Schedule Generator supporting custom class hours, "
            "period lengths (15–180 minutes), and dedicated Lunch Break exclusion windows."
        )
        self.add_bullet(
            "Strict Class Teacher Attendance & Compliance Radar: ",
            "Enforce a 1-class-per-Class-Teacher invariant at both database and API layers so only the "
            "designated Class Teacher can mark or edit class attendance, while Admins track daily compliance."
        )
        self.add_bullet(
            "Collision-Free Class Promotion & Alumni Archival: ",
            "Support individual promotion, checkbox batch promotion, final-class graduation to Alumni, "
            "and atomic top-down school-wide Academic Year Rollover with automatic roll-number conflict "
            "resolution and cross-class historical attendance preservation."
        )
        self.add_bullet(
            "Unified Table-View Profiles, Exports & Verified Reliability: ",
            "Provide structured table-view profile management across all roles, UTF-8 CSV and print-ready "
            "landscape PDF exports, pagination across all data tables, and automated integration tests."
        )

        self.add_heading1("1.4 Scope, Boundaries, and Limitations")
        self.add_body(
            "The project encompasses multi-school academic configuration, faculty credential lifecycle "
            "management, subject and classroom registries, student roster administration, interactive and "
            "automated weekly timetable creation, daily attendance marking and compliance analytics, "
            "student portal access (class details, Class Teacher info, routine, and attendance history), "
            "unified profile and password management, class promotion and graduation archival, and CSV/PDF "
            "report exports."
        )
        self.add_body(
            "To keep the system focused and reliable within the NTCC timeframe, financial fee billing, "
            "payroll accounting, external SMS/WhatsApp gateway integration, biometric hardware attendance "
            "capture, and online examination proctoring are explicitly positioned outside the current release "
            "boundary and documented under Future Enhancements in Chapter 8."
        )

        self.add_heading1("1.5 Project Work Plan and Gantt Chart")
        self.add_body(
            "The project was executed over a structured 16-week engineering lifecycle spanning requirement "
            "analysis, architectural specification, iterative full-stack implementation, automated API "
            "verification, visual browser auditing, and final documentation. Table 1.1 summarizes the "
            "phase-wise deliverables and Figure 1.1 presents the corresponding Gantt Chart timeline."
        )
        self.add_table_with_caption(
            "Table 1.1. 16-Week NTCC Project Phase Plan and Milestone Deliverables.",
            ["Phase", "Duration", "Core Activities", "Key Deliverable"],
            [
                ("Phase 1", "Weeks 1–3", "Stakeholder study, problem definition, literature review", "Requirements & Scope Spec"),
                ("Phase 2", "Weeks 2–4.5", "3-Tier architecture, DFD L0/L1, ER schema, RBAC rules", "System Design Blueprint"),
                ("Phase 3", "Weeks 4–7", "Express ESM API, Mongoose models, JWT/bcrypt, Zod", "Core Auth & Master APIs"),
                ("Phase 4", "Weeks 6.5–9.5", "Visual Schedule Canvas (@dnd-kit + GSAP), Conflict Engine", "Interactive Timetable Studio"),
                ("Phase 5", "Weeks 8.5–10.5", "O(1) Bitmap Auto-Generator, custom hours & Lunch Break", "Sub-Second Auto-Scheduler"),
                ("Phase 6", "Weeks 9.5–11.5", "Class Teacher Attendance RBAC, Compliance Radar, CSV/PDF", "Attendance & Export Suite"),
                ("Phase 7", "Weeks 11–13", "Student Portal, Table Profiles, Password Flows, Resizable UI", "Tripartite Portals & Shell"),
                ("Phase 8", "Weeks 12.5–14.3", "Individual/Batch Promotion, Alumni Archive, Year Rollover", "Promotion & Rollover Engine"),
                ("Phase 9", "Weeks 13.8–15.3", "11-suite backend tests, TS check, Vite build, Browser E2E", "Verified Production Build"),
                ("Phase 10", "Weeks 14.8–16", "GitHub deployment, official Amity Synopsis & PPT deck", "Final Submission Artifacts"),
            ],
            col_widths=[0.75, 0.95, 2.52, 1.80],
            font_size=9.5,
        )
        self.add_figure(
            os.path.join(DIAG_DIR, "fig_1_1_gantt_chart.png"),
            "Fig. 1.1. School Studio OS — 16-Week NTCC Project Work Plan and Gantt Chart.",
            width_in=5.9,
        )
        self.page_break()

    def build_chapter_2(self):
        self.add_chapter("2", "Literature Study")

        self.add_heading1("2.1 Evolution of School Management Information Systems (SMIS)")
        self.add_body(
            "School Management Information Systems have evolved through three distinct generations. "
            "First-generation systems (late 1990s–2000s) were desktop-bound relational databases installed "
            "on a single administrative workstation, primarily handling fee receipts and static admission "
            "ledgers. Second-generation web portals introduced browser-based forms for marks entry and "
            "basic attendance, yet suffered from monolithic server-rendered templates, weak mobile "
            "responsiveness, and rigid administrative workflows."
        )
        self.add_body(
            "Third-generation academic operating systems emphasize responsive Single-Page Applications "
            "(SPAs), RESTful API separation, fine-grained Role-Based Access Control, real-time validation "
            "feedback, and algorithmic decision support. Studies in educational administration highlight "
            "that institutional adoption hinges less on the total count of peripheral modules and more on "
            "zero-friction daily workflows—specifically attendance capture speed, timetable clarity, "
            "transparent student/faculty access, and reliable year-end administrative continuity."
        )

        self.add_heading1("2.2 Automated Timetabling and Constraint Satisfaction Approaches")
        self.add_body(
            "The School Timetabling Problem (STP) is a well-established NP-complete combinatorial "
            "optimization challenge involving hard constraints (no teacher in two rooms simultaneously, "
            "no two lessons in one class at the same time, blocked faculty exclusion, mandatory break "
            "windows) and soft constraints (subject weekly period quotas, balanced daily subject spread, "
            "and equitable teacher workload distribution)."
        )
        self.add_body(
            "Classical literature explores Integer Linear Programming (ILP), Genetic Algorithms (GA), "
            "Simulated Annealing, and Constraint Satisfaction heuristics such as Minimum Remaining Values "
            "(MRV) combined with local search repair. While heavy meta-heuristics often require tens of "
            "seconds to converge, web-interactive school tools benefit dramatically from deterministic "
            "typed-array occupancy bitmaps paired with scarcest-subject-first (MRV) ordering and 1-hop "
            "swap repair. This hybrid heuristic guarantees zero hard-constraint violations while executing "
            "in sub-second wall-clock time inside Node.js, making real-time interactive regeneration viable."
        )

        self.add_heading1("2.3 Role-Based Access Control (RBAC) in Educational Portals")
        self.add_body(
            "Security research in institutional web systems stresses defense-in-depth: UI-level button "
            "hiding alone is insufficient because direct API calls can bypass client checks. Effective "
            "academic RBAC enforces least-privilege authorization inside server middleware using signed "
            "JSON Web Tokens (JWT), salted bcrypt password hashes, strict input schema validation (Zod), "
            "and live database account-state verification on every request so revoked, blocked, deactivated, "
            "or graduated credentials fail closed immediately."
        )

        self.add_heading1("2.4 Comparative Analysis of Existing Systems vs. School Studio OS")
        self.add_body(
            "Table 2.1 contrasts widely observed manual/legacy approaches and commercial ERP suites "
            "against the architectural capabilities implemented in School Studio OS."
        )
        self.add_table_with_caption(
            "Table 2.1. Comparative Analysis of Existing School Management Approaches vs. School Studio OS.",
            ["Evaluation Parameter", "Manual / Spreadsheets", "Generic Legacy ERP", "School Studio OS (Proposed)"],
            [
                ("Timetable Conflict Detection", "Manual error-prone check", "Post-save warning only", "Real-time UI radar + atomic 409 server check"),
                ("Automated Timetable Generation", "Not available", "Slow batch or paid add-on", "Sub-500ms O(1) bitmap MRV + Lunch Break support"),
                ("Attendance Ownership RBAC", "Paper sign-off only", "Loose staff permissions", "Strict 1-Class-Teacher invariant + Compliance Radar"),
                ("Student Self-Service Portal", "None", "Often cluttered/slow", "Dedicated table-view Dashboard, Routine & History"),
                ("Academic Year Rollover", "Manual copy/re-entry", "Risk of roll collisions", "Atomic top-down rollover + roll staging + Alumni archive"),
                ("UI Ergonomics & Navigation", "Static tables", "Fixed legacy sidebar", "Collapsible/resizable sidebar + Ctrl+K palette + pagination"),
                ("Document & Data Exports", "Manual formatting", "Limited CSV only", "UTF-8 BOM CSV + landscape print-ready jsPDF reports"),
            ],
            col_widths=[1.45, 1.25, 1.35, 1.97],
            font_size=9.2,
        )
        self.page_break()

    def build_chapter_3(self):
        self.add_chapter("3", "System Analysis")

        self.add_heading1("3.1 Feasibility Study")
        self.add_heading2("3.1.1 Technical Feasibility")
        self.add_body(
            "School Studio OS is engineered using mature, open-source JavaScript/TypeScript technologies "
            "(Node.js ESM, Express 4.21, MongoDB/Mongoose 8.13, React 18.3, Vite 6.2, Tailwind CSS, and "
            "Radix UI). All scheduling, conflict-checking, PDF rendering (jsPDF), and year-end rollover "
            "algorithms run natively without external paid APIs or proprietary runtime dependencies, "
            "confirming high technical feasibility on commodity school hardware or cloud containers."
        )
        self.add_heading2("3.1.2 Operational Feasibility")
        self.add_body(
            "The interface follows an 'Operate' design paradigm: frequent tasks—marking daily roll-call, "
            "dragging a teacher onto a timetable cell, auto-generating a conflict-free schedule, inspecting "
            "a student's profile, or promoting a class—require minimal clicks and provide immediate toast "
            "and visual feedback. Role separation guarantees that Teachers and Students see only screens "
            "relevant to their responsibilities, reducing training overhead to under 15 minutes."
        )
        self.add_heading2("3.1.3 Economic and Security Feasibility")
        self.add_body(
            "Because the entire technology stack is MIT/open-source and runs cleanly on a single local "
            "server or modest cloud VPS, licensing costs are zero. From a security standpoint, bcrypt "
            "cost-10 password hashing, JWT bearer tokens, Helmet HTTP headers, strict Zod payload parsing, "
            "and active-status verification ensure institutional student and faculty data remain protected."
        )

        self.add_heading1("3.2 Functional Requirements")
        self.add_bullet(
            "FR-1 Multi-School & Academic Configuration: ",
            "Administrators create, edit, and switch between multiple schools, configuring board, academic "
            "session (e.g., 2026-27), working hours, period duration (15–180 min), active weekdays (Mon–Sun), "
            "and optional Lunch Break windows."
        )
        self.add_bullet(
            "FR-2 Faculty Lifecycle & Subject Governance: ",
            "Admins onboard teachers with Employee ID, email, password, specialization, and qualified "
            "subjects; reset passwords; and toggle status among active, blocked, deactivated, or deleted."
        )
        self.add_bullet(
            "FR-3 Visual Schedule Canvas & Fast Auto-Generator: ",
            "Admins build weekly class timetables via drag-and-drop or click-to-assign, switch to a "
            "Teacher Load Matrix, and trigger single-class or whole-school auto-generation respecting "
            "custom hours, Lunch Breaks, teacher subject eligibility, and zero-overlap invariants."
        )
        self.add_bullet(
            "FR-4 Strict Class Teacher Attendance & Admin Compliance: ",
            "Each class has at most one Class Teacher, and each teacher leads at most one class. Only "
            "that Class Teacher can record Present/Absent/Late status with remarks; Admins monitor "
            "submitted vs. pending classes and 7-day school attendance trends."
        )
        self.add_bullet(
            "FR-5 Dedicated Student Dashboard & Unified Profile Management: ",
            "Students sign in using auto-issued Student IDs (e.g., OAK-GRADE1A-01) or email to inspect "
            "their class, Class Teacher contact details, weekly routine, and personal attendance history. "
            "All three roles manage contact info and self-change passwords on a table-view My Profile page."
        )
        self.add_bullet(
            "FR-6 Class Promotion, Alumni Graduation & Atomic Year Rollover: ",
            "Admins promote individual students, batch-promote/graduate checkbox-selected students, or "
            "execute a top-down whole-school Academic Year Rollover with automatic roll-number conflict "
            "resolution, Alumni archival, academic session advancement, and preserved attendance logs."
        )
        self.add_bullet(
            "FR-7 Audit-Ready Reports & Navigation Ergonomics: ",
            "Export class/school attendance and timetables as UTF-8 BOM CSV or landscape PDF; navigate "
            "rapidly with a collapsible/drag-resizable sidebar, pagination bars, and Ctrl+K command palette."
        )

        self.add_heading1("3.3 Non-Functional Requirements")
        self.add_bullet(
            "Performance: ",
            "Whole-school timetable auto-generation completes in under 500 ms; paginated tables render "
            "smoothly with O(1) client-side slicing and indexed MongoDB queries."
        )
        self.add_bullet(
            "Data Integrity & Concurrency: ",
            "MongoDB partial unique indexes enforce unique active roll numbers per class, unique Class "
            "Teacher ownership, unique student login IDs, and unique daily attendance sheets per class/date."
        )
        self.add_bullet(
            "Usability & Accessibility: ",
            "Keyboard-accessible Radix UI dialogs, dropdowns, and tooltips; password visibility toggles "
            "on every password input; tabular-nums alignment on metrics; and prefers-reduced-motion support."
        )

        self.add_heading1("3.4 Role-Based Access Control (RBAC) Matrix")
        self.add_body(
            "Table 3.1 defines the exact permission boundaries enforced across all four operational "
            "personas at both Express route middleware and React route guard layers."
        )
        self.add_table_with_caption(
            "Table 3.1. Four-Tier Role-Based Access Control (RBAC) Permission Matrix.",
            ["System Capability", "Admin", "Class Teacher", "Subject Teacher", "Student"],
            [
                ("Manage Schools, Classes & Subjects", "Full CRUD", "Read-only", "Read-only", "Own class only"),
                ("Create/Block/Deactivate/Reset Teachers", "Full CRUD", "Denied (403)", "Denied (403)", "Denied (403)"),
                ("Manage Students & Reset Student Passwords", "Full CRUD", "Own class roster", "Denied (403)", "Denied (403)"),
                ("Promote / Graduate / Academic Year Rollover", "Full Control", "Denied (403)", "Denied (403)", "Denied (403)"),
                ("Drag-Drop Schedule Canvas & Auto-Generate", "Full Control", "View own grid", "View own grid", "Own class routine"),
                ("Mark / Edit Daily Class Attendance", "Read / Audit", "Own class ONLY", "Denied (403)", "Own history only"),
                ("Admin Attendance Compliance Radar", "Full School", "Denied (403)", "Denied (403)", "Denied (403)"),
                ("Unified Profile Edit & Self Password Change", "Yes", "Yes", "Yes", "Yes"),
                ("Export CSV / Landscape PDF Reports", "All School", "Own class & grid", "Own grid only", "Own routine only"),
            ],
            col_widths=[2.12, 0.96, 1.0, 0.98, 0.96],
            font_size=9.0,
        )
        self.page_break()

    def build_chapter_4(self):
        self.add_chapter("4", "System Design and Architecture")

        self.add_heading1("4.1 High-Level Three-Tier System Architecture")
        self.add_body(
            "School Studio OS adopts a decoupled three-tier client-server architecture separating "
            "presentation, domain orchestration, and data persistence. The React 18 + TypeScript SPA "
            "communicates with the Node.js Express ESM backend exclusively over JSON REST endpoints "
            "authenticated by Bearer JWT headers. Domain logic—specifically timetable conflict detection, "
            "O(1) bitmap auto-generation, attendance compliance aggregation, and top-down student rollover—is "
            "isolated inside dedicated service modules above Mongoose 8.13 models."
        )
        self.add_figure(
            os.path.join(DIAG_DIR, "fig_4_1_system_architecture.png"),
            "Fig. 4.1. School Studio OS — Three-Tier Full-Stack System Architecture.",
            width_in=5.9,
        )

        self.add_heading1("4.2 Data Flow Diagrams (Level 0 and Level 1)")
        self.add_body(
            "Figure 4.2 depicts the Level 0 Context Diagram establishing system boundaries and primary "
            "information exchanges between the four external actors (School Admin, Class Teacher, Subject "
            "Teacher, and Student) and Process 0.0 (School Studio OS)."
        )
        self.add_figure(
            os.path.join(DIAG_DIR, "fig_4_2_dfd_level0.png"),
            "Fig. 4.2. Level 0 Data Flow Diagram (Context Diagram) of School Studio OS.",
            width_in=5.8,
        )
        self.add_body(
            "Expanding Process 0.0 into its operational subsystems, Figure 4.3 presents the Level 1 "
            "Process Decomposition DFD illustrating how authentication, master governance, visual "
            "scheduling, attendance compliance, student portal queries, academic year rollover, and "
            "CSV/PDF reporting interact with the seven persistent MongoDB data stores (D1–D7)."
        )
        self.add_figure(
            os.path.join(DIAG_DIR, "fig_4_3_dfd_level1.png"),
            "Fig. 4.3. Level 1 Data Flow Diagram (Process Decomposition & Data Stores D1–D7).",
            width_in=5.95,
        )

        self.add_heading1("4.3 Entity-Relationship (ER) Modeling")
        self.add_body(
            "The underlying MongoDB database is structured around seven normalized collections linked "
            "through ObjectId references and protected by compound and partial unique indexes. Notably, "
            "ClassRoom enforces a partial unique index on (schoolId, classTeacherId) so no teacher can "
            "be assigned as Class Teacher of more than one class, while Student enforces an active-only "
            "partial unique index on (classId, rollNumber) so graduated Alumni (status='graduated', "
            "classId=null) never block roll numbers for incoming cohorts. Figure 4.4 illustrates all "
            "entities, attributes, and cardinalities."
        )
        self.add_figure(
            os.path.join(DIAG_DIR, "fig_4_4_er_diagram.png"),
            "Fig. 4.4. Entity-Relationship Diagram of School Studio OS (7 MongoDB Collections).",
            width_in=5.95,
        )

        self.add_heading1("4.4 Database Schema and Indexing Specification")
        self.add_body(
            "Table 4.1 details every Mongoose collection, its key domain fields, and the database-level "
            "indexes guaranteeing zero duplicate conflicts across normal operations and year-end rollovers."
        )
        self.add_table_with_caption(
            "Table 4.1. MongoDB Collections, Core Attributes, and Partial Unique Index Constraints.",
            ["Collection", "Key Attributes", "Enforced Indexes & Integrity Rules"],
            [
                ("School", "name, code, board, academicSession, workStartTime, workEndTime, defaultSlotMinutes, breakEnabled, breakLabel, breakStartTime, breakEndTime, activeDays", "Unique: { code: 1 }. Break window validated strictly inside working hours."),
                ("User", "schoolId, fullName, email, employeeCode, passwordHash (select:false), role (admin|teacher), status (active|blocked|deactivated), phone, specialization, subjectIds[]", "Unique: { email: 1 }, { employeeCode: 1 }. Immediate 403 rejection when blocked/deactivated."),
                ("ClassRoom", "schoolId, name, section, roomNumber, academicYear, classTeacherId (nullable ref User)", "Unique: { schoolId, name, section }. Partial Unique: { schoolId, classTeacherId } where ObjectId."),
                ("Subject", "schoolId, name, code, colorToken (6-color spectrum), weeklyTargetPeriods", "Unique: { schoolId: 1, code: 1 }. Drives visual color bars & auto-schedule period quotas."),
                ("Student", "schoolId, classId (nullable when graduated), rollNumber, studentCode, email, passwordHash, fullName, guardianName/Phone, status (active|graduated|inactive), graduatedAt/Session/FromClass, promotionHistory[]", "Partial Unique: { classId, rollNumber } where status='active' & classId ObjectId; Partial Unique on { schoolId, studentCode } & { email }."),
                ("ScheduleSlot", "schoolId, classId, teacherId, subjectId, dayOfWeek (0–6), startTime, endTime, startMin, endMin, room, notes", "Compound indexes on { schoolId, dayOfWeek, teacherId } & { schoolId, dayOfWeek, classId } for O(log N) overlap queries."),
                ("AttendanceRecord", "schoolId, classId, date (YYYY-MM-DD), takenByTeacherId, entries[{ studentId, status, note }], summary{ total, present, absent, late }, submittedAt", "Unique: { classId: 1, date: 1 }. Indexed on entries.studentId for cross-class lifetime student history."),
            ],
            col_widths=[1.12, 2.58, 2.32],
            font_size=8.8,
        )

        self.add_heading1("4.5 Process Logic and Algorithmic Flowcharts")
        self.add_body(
            "Two core algorithmic engines distinguish School Studio OS from standard CRUD applications: "
            "(A) the Conflict-Free O(1) Auto-Schedule Engine and (B) the Atomic Top-Down Academic Year "
            "Rollover Engine. All timetable slots store integer minute offsets (startMin, endMin) so any "
            "two periods [A_start, A_end) and [B_start, B_end) overlap if and only if A_start < B_end and "
            "B_start < A_end, permitting exact back-to-back transitions (e.g., 09:00–10:00 followed by 10:00–11:00)."
        )
        self.add_body(
            "During auto-generation, the solver constructs non-break period rows from custom class start/end "
            "hours, period duration, and Lunch Break bounds, allocates dense Uint8Array occupancy bitmaps "
            "for O(1) clash testing, orders subject demand by Minimum Remaining Values (fewest eligible "
            "active teachers first), balances daily teacher loads, and runs a 1-hop intra-class swap repair "
            "pass for tight constraints. Similarly, during Academic Year Rollover, active rosters are "
            "snapshotted before mutation, moving students are staged onto temporary unique roll tokens "
            "(__STAGE_<id>) via bulkWrite to prevent E11000 collisions, final-year students graduate first "
            "(status='graduated', classId=null), and promoted cohorts receive non-conflicting roll numbers "
            "with complete promotionHistory entries. Figure 4.5 traces both pipelines step by step."
        )
        self.add_figure(
            os.path.join(DIAG_DIR, "fig_4_5_algorithm_flowchart.png"),
            "Fig. 4.5. Process Logic Flowcharts: (A) O(1) Auto-Scheduler and (B) Atomic Top-Down Year Rollover.",
            width_in=5.95,
        )

        self.add_heading1("4.6 REST API Architecture and Report Generation Formats")
        self.add_body(
            "Table 4.2 enumerates the RESTful API surface organized by functional module, along with "
            "role authorization guards and export deliverables. All CSV exports prepend a UTF-8 Byte Order "
            "Mark (BOM) for seamless Microsoft Excel rendering, while PDF exports generate crisp landscape "
            "A4 documents via jsPDF and jsPDF-AutoTable including dedicated Lunch Break rows and metadata."
        )
        self.add_table_with_caption(
            "Table 4.2. Core RESTful API Endpoint Contract and Access Guards.",
            ["Module", "Endpoint & HTTP Method", "Access Guard", "Functional Responsibility"],
            [
                ("Auth & Profile", "POST /api/auth/login, GET /api/auth/me, PATCH /api/auth/profile", "Public / Any Authenticated", "Admin/Teacher/Student login, session load, contact & password self-update."),
                ("Schools", "GET/POST /api/schools, PATCH /api/schools/:id", "Auth / Admin", "Multi-school setup, hours, slot minutes, Lunch Break & active counts."),
                ("Teachers", "GET/POST/PATCH/DELETE /api/teachers, PATCH /:id/status, /:id/reset-password", "Admin Only", "Faculty credentials, subjects, block/deactivate/activate, password reset."),
                ("Classes & Subjects", "CRUD /api/classes, PATCH /api/classes/:id/class-teacher, CRUD /api/subjects", "Auth / Admin", "Classrooms, strict 1-class-per-teacher lead binding, subject targets."),
                ("Students & Portal", "CRUD /api/students, GET /me/dashboard, GET /:id/profile, PATCH /:id/reset-password", "Staff / Admin / Self", "Student roster, auto Login IDs, dedicated Student Portal & profile sheet."),
                ("Promotion Engine", "POST /api/students/promote, POST /api/students/rollover", "Admin Only", "Individual/batch promotion, Alumni graduation & atomic top-down rollover."),
                ("Schedule Studio", "CRUD /api/schedules, PATCH /move, POST /auto-generate, GET /export", "Admin / Scoped Read", "Conflict-guarded drag-drop slots, O(1) auto-scheduler, CSV export."),
                ("Attendance", "GET/POST /api/attendance, GET /compliance, GET /summary, GET /export", "Class Teacher / Admin", "Daily roll-call submission, school compliance radar, trends & CSV export."),
            ],
            col_widths=[1.05, 1.98, 1.05, 1.94],
            font_size=8.8,
        )
        self.page_break()

    def build_chapter_5(self):
        self.add_chapter("5", "System Requirements")

        self.add_heading1("5.1 Programming Platform and Software Stack Features")
        self.add_body(
            "School Studio OS is constructed on a unified TypeScript/JavaScript ecosystem that shares "
            "clean JSON contracts between the browser and Express API. Strict TypeScript compilation "
            "prevents type mismatches across domain interfaces (School, AuthUser, ClassRoom, StudentRecord, "
            "ScheduleSlot, and AttendanceRecord), while Zod enforces runtime schema validation at every "
            "server boundary. Table 5.1 documents every verified library and platform component."
        )
        self.add_table_with_caption(
            "Table 5.1. Verified Software Stack, Frameworks, and Package Versions.",
            ["Layer", "Technology / Library", "Version", "Architectural Purpose"],
            [
                ("Frontend Core", "React + React Router DOM", "18.3.1 / 7.2.0", "Component UI architecture and role-guarded SPA routing"),
                ("Language & Build", "TypeScript + Vite", "5.7.3 / 6.2.0", "Static type safety, instant HMR, and optimized production bundles"),
                ("Styling & Primitives", "Tailwind CSS + Radix UI", "3.4.17 / 1.x–2.x", "Architectural Academic Studio tokens and accessible overlays"),
                ("Interaction & Motion", "@dnd-kit + GSAP + Motion", "6.3.1 / 3.12.7 / 12.4", "Drag-and-drop scheduling, Flip reflow, conflict shake & spring tabs"),
                ("UX Utilities", "cmdk, Sonner, Vaul, Lucide, Recharts", "Latest", "Ctrl+K command palette, toast feedback, drawers, icons & charts"),
                ("Client PDF Export", "jsPDF + jsPDF-AutoTable", "2.5.2 / 3.8.4", "Landscape print-ready weekly timetables and attendance registers"),
                ("Backend Runtime", "Node.js (ESM) + Express.js", "v22+ / 4.21.2", "Non-blocking REST API with Helmet security and Morgan logging"),
                ("Database & ODM", "MongoDB + Mongoose", "7+ / 8.13.2", "Document persistence, aggregation pipelines & partial unique indexes"),
                ("Security & Validation", "jsonwebtoken, bcryptjs, Zod", "9.0.2 / 3.0.2 / 3.24", "JWT stateless auth, salted password hashes & schema validation"),
                ("Automated Testing", "Node Native Test Runner (node --test)", "Built-in", "11 end-to-end API integration test suites against isolated test DB"),
            ],
            col_widths=[1.15, 1.65, 0.95, 2.27],
            font_size=9.1,
        )

        self.add_heading1("5.2 Hardware and Deployment Requirements")
        self.add_body(
            "Because both the Vite frontend bundle and the Express API maintain a small memory footprint, "
            "the platform deploys comfortably on local campus servers, developer laptops, or cloud PaaS "
            "environments. Table 5.2 specifies minimum and recommended hardware parameters."
        )
        self.add_table_with_caption(
            "Table 5.2. Minimum and Recommended Hardware & Runtime Environment Specifications.",
            ["Component", "Minimum Specification (Dev / Small School)", "Recommended Specification (Production Campus)"],
            [
                ("Processor (CPU)", "Dual-Core 2.0 GHz x64 / ARM64", "Quad-Core 2.5 GHz+ x64 / Cloud vCPU"),
                ("Memory (RAM)", "4 GB RAM", "8 GB – 16 GB RAM"),
                ("Storage", "10 GB Free Disk Space (SSD/HDD)", "50 GB+ NVMe SSD with automated MongoDB backups"),
                ("Operating System", "Windows 10/11, macOS 13+, or Ubuntu 22.04 LTS", "Ubuntu 22.04/24.04 LTS Server or Windows Server"),
                ("Database Engine", "MongoDB Community Server (Local 127.0.0.1:27017)", "MongoDB Replica Set / MongoDB Atlas Cluster"),
                ("Client Browser", "Modern Chrome, Edge, Firefox, or Safari (1024px+)", "Desktop 1280×800+ or Tablet/Mobile modern browser"),
                ("Network", "Local LAN or Standard Broadband", "HTTPS (TLS 1.3) Reverse Proxy + Reliable Broadband"),
            ],
            col_widths=[1.35, 2.30, 2.37],
            font_size=9.3,
        )
        self.page_break()

    def build_chapter_6(self):
        self.add_chapter("6", "Implementation and Testing")

        self.add_heading1("6.1 Module-Wise System Implementation")
        self.add_body(
            "In accordance with Amity University documentation guidelines, this section describes the "
            "architectural responsibilities, data flows, and behavioral safeguards of each implemented "
            "software module without raw source-code listings."
        )

        self.add_heading2("6.1.1 Multi-Role Authentication, Security & Password Governance Module")
        self.add_body(
            "The authentication module supports unified sign-in across Administrators, Teachers, and "
            "Students via email address, Employee ID (e.g., ADM-001, TCH-101), or auto-issued Student ID "
            "(e.g., OAK-GRADE1A-01). Upon credential verification against bcrypt hashes, the server issues "
            "a signed JWT carrying user identity, role, and school scope. Every protected request passes "
            "through server-side authentication middleware that reloads live account state from MongoDB, "
            "immediately blocking tokens belonging to blocked teachers, deactivated accounts, or graduated "
            "Alumni (403 ACCOUNT_GRADUATED). All password inputs include accessible show/hide eye toggles, "
            "all three roles can verify their current password to set a new password, and Admins can reset "
            "any Teacher or Student password on demand."
        )

        self.add_heading2("6.1.2 Multi-School, Faculty & Academic Master Governance Module")
        self.add_body(
            "Administrators manage multiple schools from a top-bar switcher while maintaining complete "
            "tenant isolation across classes, subjects, faculty, timetables, and students. The Academics "
            "module manages classrooms, rooms, subject color tokens, weekly period quotas, and Class Teacher "
            "binding under a strict one-class-per-teacher rule. The Teachers module displays real-time "
            "weekly teaching loads (periods and hours) computed via MongoDB aggregation pipelines alongside "
            "status tabs (Active, Blocked, Deactivated) and instant lifecycle controls."
        )

        self.add_heading2("6.1.3 Visual Schedule Canvas, Conflict Guard & Fast Auto-Scheduler Module")
        self.add_body(
            "The Schedule Studio renders a Mon–Sun weekly grid stamped with real calendar dates and "
            "supports both drag-and-drop placement (@dnd-kit with GSAP Flip transitions) and click-to-assign "
            "popovers. While dragging a teacher card, busy intervals glow crimson in real time; if a stale "
            "drop reaches the server, the atomic Conflict Engine rejects it with HTTP 409 and detailed clash "
            "context. The Auto-Generate dialog lets Admins choose single-class or whole-school scope, replace "
            "or fill-empty mode, weekday presets, custom start/end times, period durations (15–180 min), and "
            "an optional Lunch Break band, generating guaranteed clash-free schedules in milliseconds. A "
            "dedicated Teacher Load Matrix tab displays any faculty member's complete weekly schedule."
        )

        self.add_heading2("6.1.4 Strict Class Teacher Attendance & Admin Compliance Radar Module")
        self.add_body(
            "On the Attendance Command Center, Administrators select any class from a consolidated header "
            "dropdown showing live status (e.g., Grade 1-A · Taken (7/9) vs. Grade 4-A · Pending) and inspect "
            "school-wide daily compliance without redundant selection clutter. Unsubmitted classes accurately "
            "report 0 Present, 0 Absent, 0 Late (N unmarked) until roll-call is filed. Designated Class "
            "Teachers mark Present, Absent, or Late with per-student remarks and submit atomic upserts; "
            "Subject-Only Teachers and Students receive strict HTTP 403 rejections on attendance write paths."
        )

        self.add_heading2("6.1.5 Dedicated Student Portal & Unified Table-View Profile Module")
        self.add_body(
            "Enrolled students authenticate into a dedicated portal comprising Student Overview, Class "
            "Routine (both filterable table and Mon–Sun visual grid with Lunch Break band plus CSV/PDF "
            "export), and Personal Attendance History (status filters and pagination). Across all three "
            "portals, My Profile presents complete identity, institutional metrics, academic assignments, "
            "or Class Teacher information strictly in structured table views, paired with Edit Contact "
            "and Change Password modals. Staff can also click any student's name in Roster or Attendance "
            "to inspect a full table-view Student Profile modal including attendance and promotion logs."
        )

        self.add_heading2("6.1.6 Collapsible & Resizable Studio Shell, Pagination & Command Palette")
        self.add_body(
            "The desktop application shell supports toggling the navigation sidebar between full width "
            "(236 px) and a compact icon rail (64 px with Radix tooltips) via button or Ctrl+B, plus "
            "horizontal drag-resizing between 188 px and 340 px (double-click to reset). A reusable "
            "PaginationBar governs all primary data tables (Overview, Attendance, Teachers, Academics, "
            "Students, and Student Portal), while Ctrl+K launches a role-aware Command Palette."
        )

        self.add_heading2("6.1.7 Class Promotion, Alumni Graduation & Atomic Academic Year Rollover")
        self.add_body(
            "On the Students Roster page, Administrators can promote any student individually via the "
            "row action button, select multiple students via checkboxes to invoke a contextual batch bar "
            "(Promote selected / Graduate selected), or open the Academic Year Rollover dialog. The "
            "Rollover dialog automatically sorts classes top-down (highest grade first -> Graduate/Alumni, "
            "Grade N -> Grade N+1) and executes a staged bulk update that prevents double-jumping and roll "
            "collisions, optionally advances the school academic session, archives graduates under the "
            "Graduated / Alumni tab, and preserves cross-class historical attendance records indefinitely."
        )

        self.add_heading1("6.2 Testing Methodology and Automated Verification")
        self.add_body(
            "Quality assurance combined three independent verification layers: (1) an automated backend "
            "integration test suite executing 11 multi-assertion scenarios against an isolated MongoDB test "
            "database via Node's native test runner; (2) strict frontend TypeScript compilation (tsc --noEmit) "
            "and production Vite bundling; and (3) live browser end-to-end audits across desktop viewports "
            "(1280×800) verifying visual alignment, accessibility, console cleanliness, and zero HTTP failures."
        )
        self.add_table_with_caption(
            "Table 6.1. Automated Backend Integration Test Suite Verification Summary (11/11 Passing).",
            ["#", "Integration Test Suite Scenario", "Key Assertions Verified", "Status"],
            [
                ("1", "API Health Endpoint Check", "GET /api/health returns 200 OK with service metadata", "PASS"),
                ("2", "Admin Login (Email & Code) & /auth/me", "JWT issuance, email/ADM code auth, profile fetch", "PASS"),
                ("3", "Full CRUD: Schools, Subjects, Teachers, Classes, Students", "All creates/updates/deletes + 409 on 2nd class per teacher", "PASS"),
                ("4", "Teacher Account Blocking & Deactivation", "Blocked/deactivated login & active JWT immediately return 403", "PASS"),
                ("5", "Strict Attendance RBAC & Compliance Radar", "Class Teacher allowed; Subject Teacher & wrong class 403", "PASS"),
                ("6", "Schedule Conflict Prevention Engine", "Cross-class teacher overlap & intra-class overlap blocked (409)", "PASS"),
                ("7", "UTF-8 BOM CSV Exports (Schedule & Attendance)", "Valid BOM prefix, headers, row fidelity & teacher RBAC", "PASS"),
                ("8", "Fast O(1) Auto-Schedule & Lunch Break Engine", "Sub-500ms school-wide solve, 0 conflicts, 11:30–12:00 break gap", "PASS"),
                ("9", "Student Login, Student Dashboard & RBAC", "Student ID login, class/teacher/history payload, 403 on staff APIs", "PASS"),
                ("10", "All 5 Password Change & Admin Reset Flows", "Admin/Teacher/Student self-change + Admin reset Teacher & Student", "PASS"),
                ("11", "Individual/Batch Promotion, Alumni & Top-Down Rollover", "Roll conflict auto-fix, history preserved, Alumni 403, session++", "PASS"),
            ],
            col_widths=[0.40, 2.15, 2.75, 0.72],
            font_size=8.8,
        )

        self.add_table_with_caption(
            "Table 6.2. Frontend Static Type-Check, Production Build, and Live Browser Audit Results.",
            ["Verification Check", "Command / Environment", "Observed Result"],
            [
                ("Backend Integration Suite", "npm --prefix server test (node --test)", "11/11 passed, 0 failed, 0 skipped (15.5 s)"),
                ("TypeScript Static Check", "npm --prefix client run typecheck (tsc --noEmit)", "Exit code 0 — zero type or interface errors"),
                ("Production Bundle Build", "npm --prefix client run build (Vite 6.4.6)", "Exit code 0 — 2,765 modules transformed cleanly"),
                ("Live E2E Browser Audit", "http://localhost:5173 (1280×800 viewport)", "0 console errors, 0 HTTP >= 400 errors across all 3 portals"),
                ("Responsive Layout Audit", "Students Roster, Attendance, Profile, Sidebar", "0 px horizontal overflow; collapse (64 px) & drag-resize verified"),
            ],
            col_widths=[1.55, 2.15, 2.32],
            font_size=9.1,
        )
        self.page_break()

    def build_chapter_7(self):
        self.add_chapter("7", "Results and Screenshots")

        self.add_heading1("7.1 Live Application Outputs and Interface Walkthrough")
        self.add_body(
            "All system modules were deployed locally against a seeded MongoDB instance (Oakridge Academy: "
            "4 classes, 6 teachers, 6 subjects, 36 active students, recurring weekly timetable slots, and "
            "daily attendance records) and captured directly at 1280×800 desktop resolution. Figures 7.1 "
            "through 7.6 demonstrate the operational user interfaces across Administrator and Student roles."
        )

        self.add_figure(
            os.path.join(SHOT_DIR, "fig_7_1_login.png"),
            "Fig. 7.1. Multi-Role Authentication Portal with Password Visibility Toggle and Demo Role Cards.",
            width_in=5.75,
        )
        self.add_body(
            "Figure 7.1 displays the unified authentication portal supporting email, Employee ID, or Student "
            "ID sign-in with an accessible password eye toggle and quick-fill demo credentials across Admin, "
            "Class Teacher, Subject Teacher, and Student personas."
        )

        self.add_figure(
            os.path.join(SHOT_DIR, "fig_7_2_overview.png"),
            "Fig. 7.2. Admin Command Overview Displaying School Pulse Metrics and Attendance Compliance Radar.",
            width_in=5.75,
        )
        self.add_body(
            "Figure 7.2 illustrates the Admin Command Overview featuring active school metrics, multi-day "
            "attendance trend visualization, and the paginated Attendance Compliance table showing submitted "
            "versus pending classes for the selected date."
        )

        self.add_figure(
            os.path.join(SHOT_DIR, "fig_7_3_schedule.png"),
            "Fig. 7.3. Visual Drag-and-Drop Schedule Studio Canvas with Faculty Dock and Auto-Generate Controls.",
            width_in=5.75,
        )
        self.add_body(
            "Figure 7.3 showcases the Visual Schedule Canvas with color-coded 6-spectrum subject blocks, "
            "calendar-dated Mon–Sun headers, draggable faculty dock cards displaying live weekly loads, "
            "and one-click Auto-Generate and CSV/PDF export menus."
        )

        self.add_figure(
            os.path.join(SHOT_DIR, "fig_7_4_attendance.png"),
            "Fig. 7.4. Attendance Command Center with Consolidated Class Selector Dropdown and Status Summary.",
            width_in=5.75,
        )
        self.add_body(
            "Figure 7.4 highlights the streamlined Attendance Command Center where Administrators switch "
            "classes from a single header dropdown indicating live submission status (Taken vs. Pending) "
            "while inspecting daily student roll-call logs."
        )

        self.add_figure(
            os.path.join(SHOT_DIR, "fig_7_5_students_roster.png"),
            "Fig. 7.5. Students Roster Featuring Batch Checkboxes, Promote Actions, Alumni Tab & Year Rollover.",
            width_in=5.75,
        )
        self.add_body(
            "Figure 7.5 demonstrates the enhanced Students Roster integrating Active and Graduated/Alumni "
            "tabs, left selection checkboxes for batch promotion/graduation, per-row direct Profile and "
            "Promote buttons, a clean overflow menu (Edit, Reset Password, Delete), and the header Promote / "
            "Year Rollover button fitting cleanly with zero horizontal clipping."
        )

        self.add_figure(
            os.path.join(SHOT_DIR, "fig_7_6_student_portal.png"),
            "Fig. 7.6. Dedicated Student Dashboard Portal Presenting Class, Class Teacher, Routine & Attendance.",
            width_in=5.75,
        )
        self.add_body(
            "Figure 7.6 confirms the dedicated Student Portal presenting Class and Class Teacher contact "
            "details, attendance summary rate, filterable weekly class routine, and personal roll-call "
            "history in structured, accessible tables."
        )

        self.add_heading1("7.2 Quantitative Performance and Deliverables Discussion")
        self.add_body(
            "Table 7.1 summarizes the quantitative engineering metrics observed during automated testing "
            "and production build evaluation."
        )
        self.add_table_with_caption(
            "Table 7.1. Observed System Performance Benchmarks and Deliverables Metrics.",
            ["Metric Category", "Measured Benchmark", "Engineering Significance"],
            [
                ("Auto-Schedule Execution Time", "< 500 ms (school-wide replace mode)", "Real-time interactive timetable regeneration via O(1) bitmaps"),
                ("Hard Timetable Clashes", "0 overlaps verified mathematically", "Guaranteed teacher & class non-overlap across all days/breaks"),
                ("Backend API Integration Suite", "11 / 11 passing (0 failed, 0 skipped)", "Full regression coverage across RBAC, passwords, rollover & exports"),
                ("Frontend Type Safety", "0 TypeScript compiler errors", "Strict compile-time contract integrity across 2,765 Vite modules"),
                ("Browser Console & Network Health", "0 JS errors, 0 failed HTTP (>= 400)", "Verified clean rendering across Admin, Teacher & Student portals"),
                ("Table Overflow at 1280×800", "0 px overflow (971.2 px in 1028.8 px)", "Clean desktop ergonomics with collapsible (64 px) & resizable sidebar"),
            ],
            col_widths=[1.75, 1.85, 2.42],
            font_size=9.2,
        )
        self.page_break()

    def build_chapter_8(self):
        self.add_chapter("8", "Conclusion and Future Enhancement")

        self.add_heading1("8.1 Conclusion and Expected Institutional Outcomes")
        self.add_body(
            "School Studio OS successfully demonstrates how modern full-stack software engineering, "
            "combinatorial scheduling heuristics, and strict Role-Based Access Control can transform "
            "everyday school administration from fragile manual spreadsheets into a unified, trustworthy "
            "operating platform. By combining conflict-proof visual scheduling, sub-second break-aware "
            "auto-generation, strict Class Teacher attendance governance, tripartite Admin/Teacher/Student "
            "portals, unified table-view profile management, and atomic top-down Academic Year Rollover, "
            "the platform solves the complete annual academic lifecycle end to end."
        )
        self.add_body(
            "Institutions adopting School Studio OS gain immediate administrative deliverables: zero "
            "double-booked classes or teachers, verifiable morning attendance compliance within seconds, "
            "transparent routine and attendance visibility for students, instant password and account "
            "lifecycle control, print-ready CSV/PDF reports, and risk-free annual grade promotion with "
            "permanent Alumni and attendance history retention."
        )

        self.add_heading1("8.2 Advantages and Current Limitations")
        self.add_body(
            "Table 8.1 objectively outlines the system's operational advantages alongside its current "
            "release boundaries and planned mitigation strategies."
        )
        self.add_table_with_caption(
            "Table 8.1. Key Advantages, Operational Limitations, and Mitigation Roadmap.",
            ["Dimension", "Current Strength / Limitation", "Planned Enhancement"],
            [
                ("Advantage — Zero-Clash Scheduling", "Client radar + atomic 409 server guard + O(1) bitmap solver", "Add room-capacity & specialized lab constraints"),
                ("Advantage — Governance Integrity", "Strict 1-class-teacher rule, partial unique indexes & Alumni archive", "Add granular audit-trail log viewer for admins"),
                ("Advantage — Modern Ergonomics", "Collapsible/resizable sidebar, Ctrl+K palette & clean CSV/PDF exports", "Add dark/high-contrast theme toggle & i18n"),
                ("Limitation — Financial Modules", "Fee collection, invoicing & staff payroll are outside current scope", "Build Fees & Payroll microservice in v2"),
                ("Limitation — External Messaging", "Absence alerts currently rely on portal visibility and exports", "Integrate SMS / WhatsApp / Email notifications"),
                ("Limitation — Connectivity", "Requires active network link to Express API and MongoDB", "Add PWA Service Worker & IndexedDB offline sync"),
            ],
            col_widths=[1.55, 2.30, 2.17],
            font_size=9.1,
        )

        self.add_heading1("8.3 Future Scope and Enhancements")
        self.add_bullet(
            "1. Examination, Grading & Digital Report Cards: ",
            "Extend the academic model with exam schedules, subject-wise marks entry by assigned faculty, "
            "GPA/grade computation, and one-click PDF report cards linked to annual promotion eligibility."
        )
        self.add_bullet(
            "2. Automated Guardian Notifications (SMS / WhatsApp / Email): ",
            "Trigger real-time guardian alerts when a Class Teacher marks a student Absent or Late, "
            "and broadcast timetable or holiday revisions automatically."
        )
        self.add_bullet(
            "3. Fee Management & Institutional Analytics: ",
            "Introduce fee structures, installment tracking, receipt PDF generation, and longitudinal "
            "multi-year cohort analytics comparing attendance against academic outcomes."
        )
        self.add_bullet(
            "4. Biometric / RFID Attendance & Offline-First PWA Mode: ",
            "Integrate smart-card/biometric classroom scanners with the attendance API and enable offline "
            "attendance capture with automatic background conflict-free synchronization."
        )
        self.page_break()

    def build_references(self):
        self.add_front_title("References")
        refs = [
            "1. Pillay, N.: A survey of school timetabling research. Annals of Operations Research 218(1), 261–293 (2014).",
            "2. Post, G., Kingston, J.H., Ahmadi, S., Daskalaki, S., Gogos, C., Kyngas, J., Nurmi, C., Musliu, N., Pillay, N., Santos, H., Schaerf, A.: XHSTT: an XML archive for high school timetabling problems in different countries. Annals of Operations Research 218(1), 295–301 (2014).",
            "3. Sandhu, R.S., Coyne, E.J., Feinstein, H.L., Youman, C.E.: Role-based access control models. IEEE Computer 29(2), 38–47 (1996).",
            "4. Russell, S., Norvig, P.: Artificial Intelligence: A Modern Approach. 4th edn. Pearson, Hoboken (2020).",
            "5. Jones, M., Bradley, J., Sakimura, N.: JSON Web Token (JWT). RFC 7519, Internet Engineering Task Force (IETF) (2015).",
            "6. Provos, N., Mazieres, D.: A future-adaptable password scheme (bcrypt). In: Proceedings of the USENIX Annual Technical Conference, FREENIX Track, pp. 81–91. USENIX Association, Monterey (1999).",
            "7. MongoDB Documentation: Indexes, Partial Indexes, and Aggregation Pipelines. MongoDB Inc., https://www.mongodb.com/docs/manual/, last accessed 2026/12/05.",
            "8. Mongoose ODM Documentation: Schema Validation, Middleware, and Indexing. Automattic, https://mongoosejs.com/docs/, last accessed 2026/12/05.",
            "9. Express.js Guide: Routing, Middleware, and Security Best Practices. OpenJS Foundation, https://expressjs.com/, last accessed 2026/12/05.",
            "10. React Documentation: Building Declarative User Interfaces with React 18 & TypeScript. Meta Open Source, https://react.dev/, last accessed 2026/12/05.",
            "11. Tailwind CSS & Radix UI Primitives Documentation: Accessible Design Systems for Web Applications. https://www.radix-ui.com/, last accessed 2026/12/05.",
            "12. GSAP (GreenSock Animation Platform) & @dnd-kit Documentation: Performant Layout Flip Transitions and Accessible Drag-and-Drop. https://gsap.com/docs/, last accessed 2026/12/05.",
        ]
        for ref in refs:
            p = self.doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            p.paragraph_format.line_spacing = 1.15
            p.paragraph_format.left_indent = Inches(0.35)
            p.paragraph_format.first_line_indent = Inches(-0.35)
            p.paragraph_format.space_after = Pt(5)
            r = p.add_run(ref)
            format_run(r, size=11.5)

    def save(self, path=OUT_DOCX):
        self.doc.save(path)
        print("Saved Amity Synopsis DOCX:", path)


def main():
    b = AmityDocBuilder()
    b.build_title_page()
    b.build_certificates()
    b.build_abstract_and_toc()
    b.build_chapter_1()
    b.build_chapter_2()
    b.build_chapter_3()
    b.build_chapter_4()
    b.build_chapter_5()
    b.build_chapter_6()
    b.build_chapter_7()
    b.build_chapter_8()
    b.build_references()
    b.save()


if __name__ == "__main__":
    main()
