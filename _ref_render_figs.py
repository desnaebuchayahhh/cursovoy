from pathlib import Path
import fitz

docs = Path(r"D:\пример\Документация-20261204T114743Z-1-001\Документация")
out = Path(r"D:\CURSOVOY\_ref_extract\figs")
out.mkdir(parents=True, exist_ok=True)

# page indices that usually contain figures (0-based)
targets = {
    "Приложение И. Диаграмма прецедентов.pdf": [3, 4, 5],
    "Приложение Ж. Структурная схема.pdf": [3, 4, 5, 6, 7],
    "Приложение Г. Диаграмма классов.pdf": [3, 4],
    "Приложение К. Схема пользовательского интерфейса.pdf": [3, 4],
    "Приложение З. Контроль целостности данных.pdf": [3],
}

for name, pages in targets.items():
    pdf = docs / name
    doc = fitz.open(pdf)
    for i in pages:
        if i >= len(doc):
            continue
        pix = doc[i].get_pixmap(matrix=fitz.Matrix(1.6, 1.6))
        dest = out / f"{pdf.stem}_p{i+1}.png"
        pix.save(str(dest))
        print(dest.name, pix.width, "x", pix.height)
    doc.close()
