"""Render first pages of diagram PDFs to PNG for style reference."""
from pathlib import Path
import fitz

docs = Path(r"D:\пример\Документация-20261204T114743Z-1-001\Документация")
out = Path(r"D:\CURSOVOY\_ref_extract\pages")
out.mkdir(parents=True, exist_ok=True)

targets = [
    "Приложение Г. Диаграмма классов.pdf",
    "Приложение Ж. Структурная схема.pdf",
    "Приложение З. Контроль целостности данных.pdf",
    "Приложение И. Диаграмма прецедентов.pdf",
    "Приложение К. Схема пользовательского интерфейса.pdf",
    "Титульный лист.pdf",
    "Бланк задания.pdf",
    "Пояснительная записка.pdf",
]

for name in targets:
    pdf = docs / name
    if not pdf.exists():
        print("missing", name)
        continue
    doc = fitz.open(pdf)
    for i in range(min(2, len(doc))):
        page = doc[i]
        pix = page.get_pixmap(matrix=fitz.Matrix(1.5, 1.5))
        dest = out / f"{pdf.stem}_p{i+1}.png"
        pix.save(str(dest))
        print("saved", dest.name, pix.width, pix.height)
    doc.close()
