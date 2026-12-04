# -*- coding: utf-8 -*-
import zipfile
import re
from pathlib import Path
import xml.etree.ElementTree as ET

NS = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}


def para_text(p):
    texts = []
    for t in p.findall(".//w:t", NS):
        texts.append(t.text or "")
    return "".join(texts)


def cell_text(cell):
    parts = [para_text(p) for p in cell.findall(".//w:p", NS)]
    return " / ".join(x.strip() for x in parts if x.strip())


def extract(path: Path) -> str:
    with zipfile.ZipFile(path) as z:
        xml = z.read("word/document.xml")
    root = ET.fromstring(xml)
    body = root.find("w:body", NS)
    lines = []
    for child in list(body):
        tag = child.tag.split("}")[-1]
        if tag == "p":
            t = para_text(child).strip()
            if t:
                lines.append(t)
        elif tag == "tbl":
            lines.append("\n===== TABLE =====")
            for row in child.findall("w:tr", NS):
                cells = [cell_text(c) for c in row.findall("w:tc", NS)]
                lines.append(" | ".join(cells))
            lines.append("===== END TABLE =====\n")
    return "\n".join(lines)


folder = Path(r"C:\Users\avang\OneDrive\Desktop\КУРСОВАЯ Соколова")
out = Path(r"D:\CURSOVOY\_tz_extract.txt")
chunks = []
for f in sorted(folder.glob("*.docx")):
    if f.name.startswith("~$"):
        continue
    chunks.append("=" * 70)
    chunks.append(f.name)
    chunks.append("=" * 70)
    try:
        chunks.append(extract(f))
    except Exception as e:
        chunks.append(f"ERROR {e}")
out.write_text("\n".join(chunks), encoding="utf-8")
print("wrote", out, "chars", out.stat().st_size)
