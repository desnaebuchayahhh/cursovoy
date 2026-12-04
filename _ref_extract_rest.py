from pathlib import Path
from pypdf import PdfReader

docs = Path(r"D:\пример\Документация-20261204T114743Z-1-001\Документация")
out = Path(r"D:\CURSOVOY\_ref_extract")
out.mkdir(exist_ok=True)

remaining = [
    "Приложение Е. Входные и выходные данные.pdf",
    "Приложение Ж. Структурная схема.pdf",
    "Приложение З. Контроль целостности данных.pdf",
    "Приложение И. Диаграмма прецедентов.pdf",
    "Приложение К. Схема пользовательского интерфейса.pdf",
    "Титульный лист.pdf",
]

for name in remaining:
    pdf = docs / name
    if not pdf.exists():
        print("missing", name)
        continue
    dest = out / (pdf.stem + ".txt")
    if dest.exists() and dest.stat().st_size > 100:
        print("skip", name)
        continue
    reader = PdfReader(str(pdf))
    text = []
    for i, page in enumerate(reader.pages):
        t = page.extract_text() or ""
        text.append(f"\n===== PAGE {i+1}/{len(reader.pages)} =====\n{t}")
    dest.write_text("\n".join(text), encoding="utf-8")
    print(f"ok {name}: {len(reader.pages)} pages")
