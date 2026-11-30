"""Build the checked-in printable rulebooks. Run with Python 3 and ReportLab."""

from html import escape
import json
from pathlib import Path
import re

from reportlab.lib.colors import HexColor, white
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Table, TableStyle

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "rules" / "tabletop-rulebooks.md"
OUTPUT = ROOT / "public" / "rulebooks"
CATALOG = ROOT / "src" / "lib" / "rulebooks.json"
WIDTH, HEIGHT = letter
MARGIN = 48
INK = HexColor("#172c2b")
ACCENT = HexColor("#275653")
GOLD = HexColor("#997127")
LINE = HexColor("#d2dcd7")

TITLE = ParagraphStyle("Title", fontName="Times-Bold", fontSize=32, leading=35, textColor=INK, spaceAfter=13)
HEADING = ParagraphStyle("Heading", fontName="Helvetica-Bold", fontSize=13, leading=16, textColor=ACCENT, spaceBefore=8, spaceAfter=3, keepWithNext=True)
BODY = ParagraphStyle("Body", fontName="Helvetica", fontSize=11.5, leading=15.5, textColor=INK, spaceAfter=6, allowWidows=False, allowOrphans=False)
CELL = ParagraphStyle("Cell", fontName="Helvetica", fontSize=9.5, leading=12, textColor=INK, alignment=TA_LEFT)
TABLE_HEADER = ParagraphStyle("Table header", parent=CELL, fontName="Helvetica-Bold", textColor=white)


def paragraph(text, style=BODY):
    return Paragraph(escape(text.replace("–", "-").replace("—", " - ")), style)


def rule_table(rows):
    col_count = len(rows[0])
    if len(rows) < 2 or any(len(row) != col_count for row in rows):
        raise ValueError(f"Inconsistent table: {rows}")
    styles = [
        ("BACKGROUND", (0, 0), (-1, 0), ACCENT),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [white, HexColor("#f0f5f2")]),
        ("LINEBELOW", (0, 0), (-1, -1), .4, LINE),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]
    available = WIDTH - 2 * MARGIN
    ratios = [0.38, 0.62] if col_count == 2 else [0.29, 0.57, 0.14] if col_count == 3 else [1 / col_count] * col_count
    table = Table(
        [[paragraph(text, TABLE_HEADER if i == 0 else CELL) for text in row] for i, row in enumerate(rows)],
        colWidths=[available * ratio for ratio in ratios],
        repeatRows=1,
        style=TableStyle(styles),
        hAlign="LEFT",
    )
    table.spaceBefore = 2
    table.spaceAfter = 6
    return table


def sections(source):
    story = []
    table = None
    for raw_line in source.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if line == "@table":
            if table is not None:
                raise ValueError("Table already open")
            table = []
        elif line == "@end":
            story.append(rule_table(table))
            table = None
        elif table is not None:
            table.append([text.strip() for text in line.split("|")])
        elif line == "@page":
            story.append(PageBreak())
        elif line.startswith("## "):
            story.append(paragraph(line[3:], HEADING))
        else:
            story.append(paragraph(line))
    if table is not None:
        raise ValueError("Unclosed table")
    return story


def write_book(slug, title, content):
    def page_frame(canvas, document):
        canvas.setFont("Helvetica-Bold", 8.5)
        canvas.setFillColor(ACCENT)
        canvas.drawString(MARGIN, HEIGHT - 31, "CAYEA'S GAME CLUBHOUSE")
        canvas.drawRightString(WIDTH - MARGIN, HEIGHT - 31, "TABLETOP RULEBOOK")
        canvas.setStrokeColor(GOLD)
        canvas.line(MARGIN, HEIGHT - 39, WIDTH - MARGIN, HEIGHT - 39)
        canvas.setStrokeColor(LINE)
        canvas.line(MARGIN, 40, WIDTH - MARGIN, 40)
        canvas.setFont("Helvetica", 8.5)
        canvas.setFillColor(INK)
        canvas.drawString(MARGIN, 26, "cayeasgameclubhouse.site/rulebooks")
        canvas.drawRightString(WIDTH - MARGIN, 26, f"{title}  |  {document.page}")

    document = SimpleDocTemplate(
        str(OUTPUT / f"{slug}.pdf"), pagesize=letter,
        leftMargin=MARGIN - 6, rightMargin=MARGIN - 6, topMargin=48, bottomMargin=42,
        title=title + " - Tabletop Rulebook", author="Cayea's Game Clubhouse",
        subject="Equipment, setup, turns and scoring for physical play", invariant=True,
    )
    document.build([paragraph(title, TITLE), *sections(content)], onFirstPage=page_frame, onLaterPages=page_frame)


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    chunks = re.split(r"^# (.+ \| .+ \| .+)\s*$", SOURCE.read_text(), flags=re.MULTILINE)
    books = []
    for header, content in zip(chunks[1::2], chunks[2::2], strict=True):
        slug, title, category = header.split(" | ")
        if not re.fullmatch(r"[a-z0-9-]+", slug) or any(book["slug"] == slug for book in books):
            raise ValueError(f"Invalid or duplicate rulebook slug: {slug}")
        write_book(slug, title, content)
        books.append({"slug": slug, "title": title, "category": category})
    if not books:
        raise ValueError("No rulebooks found")
    CATALOG.write_text(json.dumps(books, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    main()
