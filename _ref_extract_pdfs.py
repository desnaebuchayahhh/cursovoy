from pathlib import Path
from pypdf import PdfReader

docs = Path(r"D:\пример\Документация-20261204T114743Z-1-001\Документация")
out = Path(r"D:\CURSOVOY\_ref_extract")
out.mkdir(exist_ok=True)

for pdf in sorted(docs.glob("*.pdf")):
    reader = PdfReader(str(pdf))
    text = []
    for i, page in enumerate(reader.pages):
        t = page.extract_text() or ""
        text.append(f"\n===== PAGE {i+1}/{len(reader.pages)} =====\n{t}")
    dest = out / (pdf.stem + ".txt")
    dest.write_text("\n".join(text), encoding="utf-8")
    print(f"{pdf.name}: {len(reader.pages)} pages, {dest.stat().st_size} bytes")
