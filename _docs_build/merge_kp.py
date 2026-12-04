"""Собрать единый PDF курсового проекта как в примере."""
from pathlib import Path
import fitz

docs = Path(r"D:\CURSOVOY\Документация")
order = [
    "Титульный лист.pdf",
    "Бланк задания.pdf",
    "Пояснительная записка.pdf",
    "Приложение A. Текст программы.pdf",
    "Приложение Б. Сценарий и результаты тестовых испытаний.pdf",
    "Приложение В. Руководство пользователя.pdf",
    "Приложение Г. Диаграмма классов.pdf",
    "Приложение Д. Скрипт базы данных.pdf",
    "Приложение Е. Входные и выходные данные.pdf",
    "Приложение Ж. Структурная схема.pdf",
    "Приложение З. Контроль целостности данных.pdf",
    "Приложение И. Диаграмма прецедентов.pdf",
    "Приложение К. Схема пользовательского интерфейса.pdf",
    "Антиплагиат.pdf",
]
out = docs / "09.02.07 П50-4-23 Машуков Владимир Дмитриевич КП ТРЗБД.pdf"
merged = fitz.open()
for name in order:
    path = docs / name
    if not path.exists():
        print("skip", name)
        continue
    src = fitz.open(path)
    merged.insert_pdf(src)
    src.close()
    print("add", name)
merged.save(out)
merged.close()
print("saved", out, out.stat().st_size)
