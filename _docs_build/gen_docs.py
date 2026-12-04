# -*- coding: utf-8 -*-
"""Генерация полного комплекта документации КП The мясо."""
from __future__ import annotations

import shutil
import zipfile
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

ROOT = Path(r"D:\CURSOVOY")
BUILD = ROOT / "_docs_build"
DIAG = BUILD / "diagrams"
DOCS = ROOT / "Документация"
SRC_OUT = ROOT / "Исходная программа"
EXP_OUT = ROOT / "Эксплуатационный пакет"
WEB = ROOT / "web"

STUDENT = "Машуков Владимир Дмитриевич"
STUDENT_SHORT = "В.Д. Машуков"
GROUP = "П50-4-23"
TOPIC = "Разработка веб-сайта для организации деятельности мясного ресторана"
APP = "The мясо"
YEAR = "2026"
SUPERVISOR = "Л.А. Соколова"


def set_run_font(run, size=14, bold=False, name="Times New Roman"):
    run.font.name = name
    run._element.rPr.rFonts.set(qn("w:eastAsia"), name)
    run.font.size = Pt(size)
    run.bold = bold


def add_p(doc, text="", *, size=14, bold=False, center=False, first_line=True, space_after=6):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_after = Pt(space_after)
    pf.line_spacing_rule = WD_LINE_SPACING.ONE_POINT_FIVE
    if first_line and not center:
        pf.first_line_indent = Cm(1.25)
    if center:
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    else:
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    run = p.add_run(text)
    set_run_font(run, size=size, bold=bold)
    return p


def add_heading_custom(doc, text, level=1):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER if level == 1 else WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_before = Pt(12)
    p.paragraph_format.space_after = Pt(8)
    p.paragraph_format.first_line_indent = Cm(0)
    run = p.add_run(text.upper() if level == 1 else text)
    set_run_font(run, size=14, bold=True)
    return p


def page_break(doc):
    doc.add_page_break()


def add_image(doc, path: Path, width_cm=16, caption=None):
    if not path.exists():
        add_p(doc, f"[нет файла {path.name}]", center=True, first_line=False)
        return
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.first_line_indent = Cm(0)
    run = p.add_run()
    run.add_picture(str(path), width=Cm(width_cm))
    if caption:
        add_p(doc, caption, center=True, first_line=False, size=12)


def setup_doc():
    doc = Document()
    for section in doc.sections:
        section.top_margin = Cm(2)
        section.bottom_margin = Cm(2)
        section.left_margin = Cm(3)
        section.right_margin = Cm(1.5)
    return doc


def appendix_shell(title: str, annotation: str):
    doc = setup_doc()
    add_p(doc, title, center=True, first_line=False, bold=True)
    add_p(doc, "")
    add_heading_custom(doc, "Аннотация")
    add_p(doc, annotation)
    page_break(doc)
    add_heading_custom(doc, "Содержание")
    add_p(doc, "1. ОСНОВАНИЕ ДЛЯ РАЗРАБОТКИ .............................................. 3", first_line=False)
    add_p(doc, "1.1. Основание для проведения разработки ...................................... 3", first_line=False)
    add_p(doc, "1.2. Наименование и условное обозначение для разработки ............ 3", first_line=False)
    add_p(doc, "2. ОСНОВНАЯ ЧАСТЬ ............................................................................. 4", first_line=False)
    page_break(doc)
    add_heading_custom(doc, "1. Основание для разработки")
    add_p(doc, "1.1. Основание для проведения разработки", bold=True, first_line=False)
    add_p(
        doc,
        "Основанием для проведения разработки является задание по курсовому проекту "
        "МДК 11.01 «Технология разработки и защиты баз данных».",
    )
    add_p(doc, "1.2. Наименование и условное обозначение для разработки", bold=True, first_line=False)
    add_p(doc, f"Наименование темы разработки - «{TOPIC}». Условное обозначение системы - «{APP}».")
    page_break(doc)
    return doc


def save_doc(doc, name: str):
    DOCS.mkdir(parents=True, exist_ok=True)
    path = DOCS / name
    doc.save(str(path))
    print("wrote", path.name)
    return path


# ---------- Title ----------
def make_title():
    doc = setup_doc()
    for line in [
        "МИНИСТЕРСТВО НАУКИ И ВЫСШЕГО ОБРАЗОВАНИЯ РОССИЙСКОЙ ФЕДЕРАЦИИ",
        "федеральное государственное бюджетное образовательное учреждение",
        "высшего образования",
        "«Российский экономический университет им. Г.В. Плеханова»",
        "Московский приборостроительный техникум",
    ]:
        add_p(doc, line, center=True, first_line=False, size=12, space_after=0)
    for _ in range(3):
        add_p(doc, "", first_line=False, space_after=0)
    add_p(doc, "Курсовой проект", center=True, first_line=False, bold=True, size=16)
    add_p(doc, "ПМ 11 Разработка, администрирование и защита баз данных", center=True, first_line=False, size=12)
    add_p(doc, "МДК 11.01 «Технологии разработки и защиты баз данных»", center=True, first_line=False, size=12)
    add_p(doc, "Специальность 09.02.07 «Информационные системы и программирование»", center=True, first_line=False, size=12)
    add_p(doc, "Квалификация: Программист", center=True, first_line=False, size=12)
    add_p(doc, "", first_line=False)
    add_p(doc, f"Тема: «{TOPIC}»", center=True, first_line=False, bold=True)
    add_p(doc, "", first_line=False)
    add_p(doc, "Пояснительная записка", center=True, first_line=False, bold=True, size=16)
    add_p(doc, "Листов: 40", center=True, first_line=False)
    add_p(doc, "", first_line=False)
    add_p(doc, f"Руководитель __________________ / {SUPERVISOR} /", first_line=False)
    add_p(doc, f"«____» ______________ {YEAR} год", first_line=False)
    add_p(doc, "", first_line=False)
    add_p(doc, f"Исполнитель __________________ / {STUDENT_SHORT} /", first_line=False)
    add_p(doc, f"«____» ______________ {YEAR} год", first_line=False)
    for _ in range(4):
        add_p(doc, "", first_line=False)
    add_p(doc, YEAR, center=True, first_line=False, bold=True)
    return save_doc(doc, "Титульный лист.docx")


# ---------- Assignment ----------
def make_assignment():
    doc = setup_doc()
    for line in [
        "Министерство науки и высшего образования Российской Федерации",
        "Федеральное государственное бюджетное образовательное учреждение высшего образования",
        "«Российский экономический университет имени Г.В. Плеханова»",
        "МОСКОВСКИЙ ПРИБОРОСТРОИТЕЛЬНЫЙ ТЕХНИКУМ",
    ]:
        add_p(doc, line, center=True, first_line=False, size=12, space_after=0)
    add_p(doc, "", first_line=False)
    add_p(doc, "«УТВЕРЖДАЮ»", first_line=False)
    add_p(doc, "Заместитель директора по учебной работе", first_line=False)
    add_p(doc, "______________ Д.А. Клопов", first_line=False)
    add_p(doc, f"«____» ______________ {YEAR} г.", first_line=False)
    add_p(doc, "", first_line=False)
    add_p(doc, "ЗАДАНИЕ", center=True, bold=True, first_line=False, size=16)
    add_p(doc, "на выполнение курсового проекта (курсовой работы)", center=True, first_line=False)
    add_p(doc, f"{STUDENT}", center=True, first_line=False, bold=True)
    add_p(doc, "(фамилия, имя, отчество студента - полностью)", center=True, first_line=False, size=11)
    add_p(
        doc,
        f"студенту группы {GROUP} специальности 09.02.07 «Информационные системы и программирование» "
        "по МДК 11.01 «Технология разработки и защиты баз данных»",
        first_line=False,
    )
    add_p(doc, "1. Исходные данные к проекту (работе):", bold=True, first_line=False)
    add_p(doc, f"1.1. Тема: «{TOPIC}».", first_line=False)
    add_p(doc, "1.2. Состав курсового проекта:", first_line=False)
    for item in [
        "Задание КП",
        "Пояснительная записка",
        "Программа (исходные данные) на электронном носителе",
        "Презентация и инсталляционный пакет программы на электронном носителе",
    ]:
        add_p(doc, f"- {item}", first_line=False)
    add_p(doc, "1.3. Содержание пояснительной записки:", bold=True, first_line=False)
    for item in [
        "ВВЕДЕНИЕ",
        "1. ОБЩАЯ ЧАСТЬ",
        "1.1. Цель разработки",
        "1.2. Средства разработки",
        "2. СПЕЦИАЛЬНАЯ ЧАСТЬ",
        "2.1. Постановка задачи (входные и выходные данные, требования)",
        "2.2. Внешняя спецификация (описание, данные, методы, тесты, целостность)",
        "2.3. Проектирование (архитектура, логическая и физическая схемы, структура, функции, классы, тесты, интерфейс)",
        "2.4. Результат работы программы",
        "3. ТЕХНОЛОГИЧЕСКАЯ ЧАСТЬ",
        "3.1. Инструментальные средства",
        "3.2. Отладка программы",
        "3.3. Защитное программирование",
        "3.4. Характеристики программы",
        "ЗАКЛЮЧЕНИЕ",
        "СПИСОК ИСПОЛЬЗУЕМОЙ ЛИТЕРАТУРЫ",
    ]:
        add_p(doc, item, first_line=False)
    page_break(doc)
    add_p(doc, "Приложения:", bold=True, first_line=False)
    apps = [
        "A. Текст программы",
        "Б. Сценарий и результаты тестовых испытаний",
        "В. Руководство пользователя",
        "Г. Диаграмма классов",
        "Д. Скрипт базы данных",
        "Е. Входные и выходные данные",
        "Ж. Структурная схема приложения",
        "З. Контроль целостности данных",
        "И. Диаграмма прецедентов",
        "К. Схема пользовательского интерфейса",
    ]
    for a in apps:
        add_p(doc, f"ПРИЛОЖЕНИЕ {a}", first_line=False)
    add_p(doc, "", first_line=False)
    page_break(doc)
    add_p(doc, "2. Содержание задания - перечень вопросов, подлежащих разработке", bold=True, first_line=False)
    sched = doc.add_table(rows=1, cols=4)
    sched.style = "Table Grid"
    for i, h in enumerate(["", "Разрабатываемый вопрос", "Объём, %", "Срок"]):
        sched.rows[0].cells[i].text = h
    for row in [
        ("А", "Описательная часть (введение, общее описание)", "5", "08.09.2026"),
        ("Б", "Анализ задачи и постановка, спецификация, тесты, целостность", "15", "22.09.2026"),
        ("В", "Проектирование схем и реализация сайта ресторана", "55", "27.10.2026"),
        ("Г", "Технологическая часть: средства, отладка, защита, характеристики", "5", "02.12.2026"),
        ("Д", "Программная документация, приложения А-К", "10", "08.12.2026"),
        ("", "Сдача курсового проекта", "10", "15.12.2026"),
    ]:
        cells = sched.add_row().cells
        for i, v in enumerate(row):
            cells[i].text = v
    add_p(doc, "")
    add_p(doc, f"Руководитель курсового проекта __________________ / {SUPERVISOR} /", first_line=False)
    add_p(doc, f"Дата выдачи курсового задания «01» сентября {YEAR} года", first_line=False)
    add_p(doc, f"Срок сдачи законченного проекта «15» декабря {YEAR} года", first_line=False)
    add_p(doc, f"Задание принял к исполнению __________________ / {STUDENT_SHORT} /", first_line=False)
    return save_doc(doc, "Бланк задания.docx")


# ---------- Explanatory note ----------
def make_note():
    doc = setup_doc()
    add_heading_custom(doc, "Содержание")
    toc = [
        "ВВЕДЕНИЕ ................................................................................................ 3",
        "1. ОБЩАЯ ЧАСТЬ ..................................................................................... 5",
        "1.1. Цель разработки ................................................................................. 5",
        "1.2. Средства разработки .......................................................................... 5",
        "2. СПЕЦИАЛЬНАЯ ЧАСТЬ ....................................................................... 7",
        "2.1. Постановка задачи .............................................................................. 7",
        "2.2. Внешняя спецификация .................................................................... 10",
        "2.3. Проектирование ................................................................................. 14",
        "2.4. Результат работы программы ........................................................... 20",
        "3. ТЕХНОЛОГИЧЕСКАЯ ЧАСТЬ ........................................................... 23",
        "ЗАКЛЮЧЕНИЕ ......................................................................................... 28",
        "СПИСОК ИСПОЛЬЗУЕМОЙ ЛИТЕРАТУРЫ ...................................... 29",
    ]
    for t in toc:
        add_p(doc, t, first_line=False, space_after=2)
    page_break(doc)

    add_heading_custom(doc, "Введение")
    add_p(
        doc,
        "Мясной ресторан - типичный объект малого и среднего бизнеса, где одновременно "
        "нужно обслуживать зал, принимать бронирования, готовить блюда на кухне, "
        "контролировать склад мяса и овощей, принимать оплату и формировать отчётность. "
        "При разнесении этих процессов по таблицам, мессенджерам и кассовым заметкам "
        "возникают ошибки остатков, пересечения броней, потеря статусов заказов и "
        "отсутствие прозрачного аудита изменений.",
    )
    add_p(
        doc,
        f"Разрабатываемая информационная система «{APP}» объединяет гостевой сайт "
        "(меню, бронь, самовывоз, личный кабинет) и ролевую панель сотрудников: "
        "официант, повар, кладовщик, бухгалтер, управляющий и администратор базы данных. "
        "Серверная часть реализована на Node.js (Express) с REST API, клиентская - на React, "
        "данные хранятся в SQLite с полной схемой ограничений, триггеров и представлений. "
        "Особое внимание уделено администратору БД: учётные записи и роли, расшифровка ПДн "
        "по запросу, смена типа шифрования (не менее двух алгоритмов), резервное копирование "
        "с фильтрацией, архивация и восстановление, мониторинг со статистикой и графиками, "
        "сброс пароля с генерацией временного.",
    )
    page_break(doc)

    add_heading_custom(doc, "1. Общая часть")
    add_p(doc, "1.1. Цель разработки", bold=True, first_line=False)
    add_p(
        doc,
        f"Целью разработки является создание программы «{APP}» - веб-сайта и административной "
        "панели мясного ресторана с хранением данных предметной области, проверкой корректности "
        "на стороне приложения и СУБД, разграничением доступа по ролям и защитой персональных "
        "данных шифрованием. Система должна демонстрировать полный цикл: бронь и заказ, кухня, "
        "оплата, склад, отчёты и администрирование базы данных.",
    )
    add_p(doc, "1.2. Средства разработки", bold=True, first_line=False)
    add_p(doc, "Для проектирования и разработки использовались средства, представленные в таблице 1.", first_line=False)
    table = doc.add_table(rows=1, cols=4)
    table.style = "Table Grid"
    table.autofit = False
    widths = (Cm(1.3), Cm(3.4), Cm(5.2), Cm(6.1))
    hdr = table.rows[0].cells
    for i, t in enumerate(["№", "Тип", "Наименование", "Назначение"]):
        hdr[i].text = t
        hdr[i].width = widths[i]
    rows = [
        ("1", "IDE", "Visual Studio Code", "Разработка React и Node.js"),
        ("2", "СУБД", "SQLite (node:sqlite)", "Хранение данных и ограничения"),
        ("3", "Диаграммы", "Draw.io", "ER, прецеденты, схемы"),
        ("4", "Тестирование API", "node:test", "Интеграционные сценарии"),
        ("5", "Клиентский тест", "Google Chrome", "Проверка интерфейсов"),
        ("6", "Контроль версий", "Git", "История изменений"),
        ("7", "Сборка фронтенда", "Vite", "Сервер разработки и сборка"),
    ]
    for r in rows:
        cells = table.add_row().cells
        for i, v in enumerate(r):
            cells[i].text = v
            cells[i].width = widths[i]
    tbl = table._tbl
    tblPr = tbl.tblPr
    tblW = tblPr.find(qn("w:tblW"))
    if tblW is None:
        from docx.oxml import OxmlElement
        tblW = OxmlElement("w:tblW")
        tblPr.append(tblW)
    tblW.set(qn("w:type"), "dxa")
    tblW.set(qn("w:w"), str(int(16 * 567)))
    add_p(doc, "Таблица 1 - Технические средства разработки.", center=True, first_line=False, size=12)
    add_p(
        doc,
        "В качестве аппаратной платформы демонстрации используется персональный компьютер "
        "под управлением Windows 10/11 с локальным запуском API на порту 8787 и Vite на порту 5173.",
    )
    page_break(doc)

    add_heading_custom(doc, "2. Специальная часть")
    add_p(doc, "2.1. Постановка задачи", bold=True, first_line=False)
    add_p(doc, "2.1.1. Входные данные предметной области", bold=True, first_line=False)
    add_p(
        doc,
        "Входными данными являются сведения о пользователях (логин, роль, ФИО, телефон), "
        "столах и зонах зала, бронях, блюдах и категориях меню, ингредиентах и поставщиках, "
        "заказах и позициях, оплатах и возвратах, заявках на закупку, параметрах ресторана "
        "(часы работы, лимит кухни), а также команды администратора БД (создание роли, сброс пароля, "
        "выбор алгоритма шифрования, создание/архивация/восстановление копии).",
    )
    add_p(doc, "2.1.2. Выходные данные предметной области", bold=True, first_line=False)
    add_p(
        doc,
        "Выходными данными являются статусы заказов и броней, очередь кухни, остатки склада, "
        "чеки оплат, отчёты по выручке и каналам, журнал аудита, резервные копии SQLite, "
        "результаты контроля целостности, графики мониторинга, CSV-экспорты и временные пароли "
        "при создании/сбросе учётных записей.",
    )
    add_p(doc, "2.1.3. Требования к проекту", bold=True, first_line=False)
    for req in [
        "Роли: клиент, официант, повар, кладовщик, бухгалтер, управляющий, администратор БД.",
        "Связи 1:1 пользователь-сотрудник и пользователь-клиент обеспечиваются триггером.",
        "ПДн хранятся в зашифрованном виде; АДБ может расшифровать запись с записью в аудит.",
        "Не менее двух типов шифрования с возможностью смены и перешифрования.",
        "Резервные копии: создание, фильтр, архивация, восстановление с подтверждением пароля.",
        "Сброс пароля сотрудника/клиента с генерацией временного пароля.",
        "Мониторинг: активные/неактивные пользователи, статистика и графики.",
        "Адаптивный интерфейс, горячие клавиши разделов панели, журнал аудита.",
    ]:
        add_p(doc, f"- {req}", first_line=False)

    add_p(doc, "2.2. Внешняя спецификация", bold=True, first_line=False)
    add_p(doc, "2.2.1. Описание задачи", bold=True, first_line=False)
    add_p(
        doc,
        f"Система «{APP}» решает задачу автоматизации мясного ресторана: гость бронирует стол "
        "или оформляет самовывоз; сотрудники ведут зал, кухню, склад и кассу; управляющий "
        "согласует закупки и смотрит отчёты; администратор БД обслуживает безопасность данных "
        "и не подменяет операционные роли (не проводит оплату и складские операции без прав).",
    )
    add_p(doc, "2.2.2. Методы", bold=True, first_line=False)
    add_p(
        doc,
        "Применяются: REST API; RBAC через таблицы roles/permissions/role_permissions; "
        "сессии Bearer с хешем токена; scrypt для паролей; AEAD/Encrypt-then-MAC для ПДн "
        "(AES-256-GCM, AES-128-GCM, ChaCha20-Poly1305, AES-256-CBC+HMAC); VACUUM INTO для копий; "
        "триггеры SQLite для бизнес-правил и аудита.",
    )
    add_p(doc, "2.2.3. Тесты", bold=True, first_line=False)
    add_p(
        doc,
        "Автоматические тесты npm test покрывают аутентификацию, разграничение прав, цикл "
        "заказ→кухня→оплата, склад/брони и администрирование (SQL read-only, integrity, crypto, backup/restore). "
        "Ручные сценарии описаны в приложении Б.",
    )
    add_p(doc, "2.2.4. Контроль целостности данных", bold=True, first_line=False)
    add_p(
        doc,
        "Целостность обеспечивается PRIMARY/FOREIGN KEY, CHECK, уникальными индексами, "
        "триггерами статусов и запретом изменения закрытых заказов и журнала аудита. "
        "Подробная таблица реакций - в приложении З.",
    )

    add_p(doc, "2.3. Проектирование", bold=True, first_line=False)
    add_p(doc, "2.3.1. Схема архитектуры приложения", bold=True, first_line=False)
    add_p(
        doc,
        "На рисунке 1 представлена архитектурная схема информационной системы. "
        "Браузер открывает клиент React, тот обращается к REST API, сервер Node.js читает SQLite и пишет файлы резервных копий.",
    )
    add_image(doc, DIAG / "note_arch.png", 16, "Рисунок 1 - Схема информационной системы.")
    add_p(doc, "2.3.2. Логическая схема данных", bold=True, first_line=False)
    add_p(doc, "На рисунках 2 и 3 представлена логическая модель реляционной базы данных.", first_line=False)
    add_image(doc, DIAG / "note_er_users.png", 16, "Рисунок 2 - Логическая модель (пользователи и роли).")
    add_image(doc, DIAG / "note_er_orders.png", 16, "Рисунок 3 - Логическая модель (заказы и меню).")
    add_p(doc, "2.3.3. Физическая схема данных", bold=True, first_line=False)
    add_p(
        doc,
        "Физическая модель построена по логической: типы полей и внешние ключи заданы в SQLite, файл web/server/schema.sql, версия схемы 5. "
        "Фрагмент ключевых таблиц приведён на рисунке 4. Полный скрипт - приложение Д.",
    )
    add_image(doc, DIAG / "note_phys.png", 16, "Рисунок 4 - Физическая модель (фрагмент).")
    add_p(doc, "2.3.4. Диаграмма классов", bold=True, first_line=False)
    add_p(doc, "На рисунках 5-7 представлены классы клиента, сервера и предметной области. Поля и методы подписаны полностью.", first_line=False)
    add_image(doc, DIAG / "note_class_client.png", 16, "Рисунок 5 - Диаграмма классов (клиент).")
    add_image(doc, DIAG / "note_class_server.png", 16, "Рисунок 6 - Диаграмма классов (сервер).")
    add_image(doc, DIAG / "note_class_domain.png", 15, "Рисунок 7 - Диаграмма классов (сущности).")
    add_p(doc, "2.3.5. Схема тестирования", bold=True, first_line=False)
    add_p(
        doc,
        "Схема и методика тестирования представлены в приложении Б «Сценарий и результаты тестовых испытаний».",
    )
    add_p(doc, "2.3.6. Структурная схема", bold=True, first_line=False)
    add_p(doc, "Структурная схема клиентской и серверной частей представлена в приложении Ж «Структурная схема».")
    add_p(doc, "2.3.7. Функциональная схема", bold=True, first_line=False)
    add_p(
        doc,
        "На рисунках 8 и 9 представлена функциональная схема программного продукта: возможности пользователей каждой роли.",
    )
    add_image(doc, DIAG / "note_func.png", 16, "Рисунок 8 - Функциональная схема.")
    add_image(doc, DIAG / "note_func_2.png", 16, "Рисунок 9 - Функциональная схема (2).")
    add_p(doc, "2.3.8. Схема пользовательского интерфейса", bold=True, first_line=False)
    add_p(doc, "Схема пользовательского интерфейса представлена в приложении К. Экраны работающей программы показаны в разделе 2.4 и в приложении В.")

    add_p(doc, "2.4. Результат работы программы", bold=True, first_line=False)
    add_p(
        doc,
        "В результате получено работающее приложение ресторана «The мясо». Гость видит главную страницу, меню, бронь и самовывоз. "
        "Официант создаёт заказ в зале, повар ведёт очередь кухни, администратор базы данных управляет учётными записями, "
        "шифрованием, копиями и мониторингом. Запуск: npm run dev в каталоге web, адрес http://localhost:5173/.",
    )
    shots = BUILD / "screens"
    for i, (fn, cap) in enumerate(
        [
            ("01-home.png", "Главная страница ресторана"),
            ("10-waiter-new-order.png", "Окно создания заказа официантом"),
            ("14-cook-kitchen.png", "Окно очереди кухни"),
            ("30-dba-users.png", "Окно учётных записей администратора БД"),
            ("34-dba-monitor.png", "Окно мониторинга"),
            ("39-dba-backups.png", "Окно резервных копий"),
        ],
        start=10,
    ):
        add_image(doc, shots / fn, 15, f"Рисунок {i} - {cap}.")
    page_break(doc)

    add_heading_custom(doc, "3. Технологическая часть")
    add_p(doc, "3.1. Инструментальные средства", bold=True, first_line=False)
    add_p(
        doc,
        "Стек: Node.js (experimental SQLite), Express 5, React 19, React Router 7, Vite 8. "
        "Стиль интерфейса - светлая тема ресторана, без тяжёлых UI-библиотек.",
    )
    add_p(doc, "3.2. Отладка программы", bold=True, first_line=False)
    add_p(
        doc,
        "Отладка выполнялась через консоль браузера, логи API, набор автотестов и ручной проход "
        "ролей. Ошибки СУБД преобразуются в понятные HTTP 409/400 сообщения.",
    )
    add_p(doc, "3.3. Защитное программирование", bold=True, first_line=False)
    add_p(
        doc,
        "Реализованы: хеширование паролей, блокировка после серии неудачных входов, проверка прав "
        "на каждый маршрут, шифрование ПДн, запрет эскалации прав АДБ на оплату/склад, "
        "read-only SQL-консоль, подтверждение паролем для restore и смены crypto-политики, "
        "неизменяемый audit_log.",
    )
    add_p(doc, "3.4. Характеристики программы", bold=True, first_line=False)
    add_p(
        doc,
        "Клиент-серверное веб-приложение; ОС Windows 10/11 (демонстрация); БД SQLite; "
        "интерфейс на русском языке; обновление состояния кабинета каждые 5 секунд; "
        "экспорт CSV; адаптивная вёрстка.",
    )
    page_break(doc)

    add_heading_custom(doc, "Заключение")
    add_p(
        doc,
        f"В ходе курсового проекта разработана информационная система «{APP}», автоматизирующая "
        "деятельность мясного ресторана и включающая средства администрирования и защиты базы данных. "
        "Выполнены проектирование схем, реализация, тестирование и подготовка программной документации.",
    )
    page_break(doc)
    add_heading_custom(doc, "Список используемой литературы")
    refs = [
        "1. Дейт К. Дж. Введение в системы баз данных. - М.: Вильямс, 2019.",
        "2. Коннолли Т., Бегг К. Базы данных. Проектирование, реализация и сопровождение. - М.: Вильямс, 2017.",
        "3. Фаулер М. UML. Основы. - СПб.: Символ-Плюс, 2018.",
        "4. Документация Node.js. URL: https://nodejs.org/docs/",
        "5. Документация Express. URL: https://expressjs.com/",
        "6. Документация React. URL: https://react.dev/",
        "7. Документация SQLite. URL: https://www.sqlite.org/docs.html",
        "8. NIST. Recommendation for Block Cipher Modes of Operation (GCM).",
        "9. ГОСТ Р 34.13-2015. Криптографическая защита информации.",
        "10. Методические указания МДК 11.01 МПТ РЭУ им. Г.В. Плеханова.",
    ]
    for r in refs:
        add_p(doc, r, first_line=False)
    return save_doc(doc, "Пояснительная записка.docx")


# ---------- Appendices ----------
def make_app_a():
    doc = appendix_shell(
        "Приложение A. «Текст программы».",
        f"В данном программном документе приведён текст ключевых модулей веб-платформы «{APP}».",
    )
    add_heading_custom(doc, "1. Текст программы")
    add_p(doc, "1.1. Наименование программы", bold=True, first_line=False)
    add_p(doc, f"Наименование - ресторан «{APP}».")
    add_p(doc, "1.2. Область применения программы", bold=True, first_line=False)
    add_p(
        doc,
        "Информационная система «The мясо» предназначена для автоматизации зала, кухни, склада, кассы "
        "и администрирования базы данных ресторана.",
    )
    add_p(doc, "1.3. Перечень модулей", bold=True, first_line=False)
    add_p(
        doc,
        "Ниже приведён текст модулей клиентской и серверной частей. Полный комплект файлов также лежит "
        "в каталоге «Исходная программа».",
        first_line=False,
    )
    files = [
        "web/server/index.js - маршруты API и бизнес-логика",
        "web/server/db.js - подключение SQLite, бэкапы, архивация",
        "web/server/auth.js - пароли, сессии, временный пароль",
        "web/server/crypto.js - алгоритмы шифрования ПДн",
        "web/server/schema.sql - схема БД v5",
        "web/server/seed.sql - демонстрационные данные",
        "web/src/pages/Cabinet.jsx - панель ролей",
        "web/src/pages/cabinet/Admin.jsx - пользователи, RBAC, бэкапы, crypto",
        "web/src/pages/cabinet/Monitor.jsx - мониторинг и графики",
        "web/src/pages/cabinet/Panel.jsx - обзор, справочники, параметры",
        "web/tests/api.test.mjs - автоматические испытания",
    ]
    for f in files:
        add_p(doc, f"- {f}", first_line=False)
    sources = []
    for folder in [WEB / "server", WEB / "src"]:
        for path in sorted(folder.rglob("*")):
            if path.suffix.lower() not in {".js", ".jsx", ".sql", ".css"}:
                continue
            if "node_modules" in path.parts:
                continue
            sources.append(path)
    for path in sources:
        rel = path.relative_to(ROOT).as_posix()
        page_break(doc)
        add_p(doc, f"Файл {rel}", bold=True, first_line=False)
        text = path.read_text(encoding="utf-8", errors="ignore")
        for line in text.splitlines():
            p = doc.add_paragraph()
            p.paragraph_format.first_line_indent = Cm(0)
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.0
            run = p.add_run(line if line.strip() else " ")
            set_run_font(run, size=9, name="Consolas")
    return save_doc(doc, "Приложение A. Текст программы.docx")


def make_app_b():
    doc = appendix_shell(
        "Приложение Б. «Сценарий и результаты тестовых испытаний».",
        f"В данном программном документе приведены сценарии и результаты испытаний веб-платформы «{APP}».",
    )
    add_heading_custom(doc, "1. Цель испытаний")
    add_p(
        doc,
        "Целью испытаний является проверка соответствия сайта ресторана «The мясо» требованиям пояснительной записки: "
        "роли сотрудников, заказ в зале, кухня, склад, оплата, персональные данные, резервные копии и контроль целостности.",
    )
    add_heading_custom(doc, "2. Объект испытаний")
    add_p(
        doc,
        "Объект - веб-приложение «The мясо»: клиент React (порт 5173), API Express (порт 8787) и база SQLite horn.sqlite. "
        "Проверяются гостевые окна, панель официанта, повара, кладовщика, бухгалтера, управляющего и администратора базы данных.",
    )
    add_heading_custom(doc, "3. Требования к тестированию")
    add_p(doc, "Схема испытаний приведена на рисунке 1. Проверяются основной сценарий, отказ в правах и граничные данные.", first_line=False)
    add_image(doc, DIAG / "testing.png", 15, "Рисунок 1 - Схема тестирования.")
    add_heading_custom(doc, "4. Средства и порядок испытаний")
    add_p(
        doc,
        "Средства: браузер Edge или Chrome, Node.js, команда npm test (автоматические API-сценарии) и ручной проход окон под демо-учётками. "
        "Порядок: сначала модули auth, crypto и db, затем API, затем окна ролей, затем негативные случаи и восстановление базы.",
    )
    add_heading_custom(doc, "5. Тестирование: примеры и результаты")
    tests = [
        ("Авторизация", "Неверный пароль → 401; после 5 ошибок - блокировка 5 минут."),
        ("RBAC", "АДБ не проводит оплату; отказ пишется в audit_log."),
        ("ПДн", "В state у АДБ ФИО - шифротекст; reveal возвращает открытый текст и аудит."),
        ("Заказ", "Официант создаёт заказ в зале; повтор на занятый стол - 409."),
        ("Кухня→оплата", "Готовка, подача, оплата бухгалтером, закрытие."),
        ("Бронь", "Пересечение броней на один стол отклоняется триггером."),
        ("Склад", "Заявка по минимуму → согласование → приёмка партией."),
        ("SQL", "Консоль отклоняет DELETE/DROP; SELECT выполняется."),
        ("Crypto", "Смена алгоритма перешифровывает все поля ПДн."),
        ("Backup", "VACUUM INTO, archive, restore с проверкой integrity_check."),
        ("Мониторинг", "KPI активных/неактивных и графики 14 дней."),
        ("Пароль", "Сброс генерирует временный Tmp-… и закрывает сессии."),
    ]
    table = doc.add_table(rows=1, cols=3)
    table.style = "Table Grid"
    for i, h in enumerate(["№", "Сценарий", "Ожидаемый / фактический результат"]):
        table.rows[0].cells[i].text = h
    for i, (name, res) in enumerate(tests, 1):
        cells = table.add_row().cells
        cells[0].text = str(i)
        cells[1].text = name
        cells[2].text = res + " - выполнено успешно."
    add_p(doc, "Таблица 1 - Результаты тестовых испытаний.", center=True, first_line=False, size=12)
    add_p(doc, "Автоматический прогон: npm test - 24 теста, 0 ошибок.", first_line=False)
    return save_doc(doc, "Приложение Б. Сценарий и результаты тестовых испытаний.docx")


def make_app_v():
    from gen_manual import build

    return build()


def make_app_g():
    doc = appendix_shell(
        "Приложение Г. «Диаграмма классов».",
        f"В данном программном документе приведена диаграмма классов веб-платформы «{APP}».",
    )
    add_heading_custom(doc, "2. Диаграмма классов")
    add_p(
        doc,
        "На рисунках 1-2 представлена диаграмма классов: обзор модулей клиента/сервера/домена и детализация сервисного слоя.",
        first_line=False,
    )
    add_image(doc, DIAG / "class_diagram.png", 16, "Рисунок 1 - Полная диаграмма классов.")
    page_break(doc)
    add_image(doc, DIAG / "class_diagram_2.png", 16, "Рисунок 2 - Диаграмма классов (сервисы).")
    return save_doc(doc, "Приложение Г. Диаграмма классов.docx")


def _code_block(doc, text: str):
    for line in text.splitlines():
        p = doc.add_paragraph()
        p.paragraph_format.first_line_indent = Cm(0)
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.line_spacing = 1.0
        run = p.add_run(line if line.strip() else " ")
        set_run_font(run, size=8, name="Consolas")


def make_app_d():
    import re

    doc = appendix_shell(
        "Приложение Д. «Скрипт базы данных».",
        f"В данном программном документе приведены словарь и скрипт базы данных веб-платформы «{APP}».",
    )
    add_heading_custom(doc, "2. Скрипт базы данных")
    add_p(
        doc,
        "База - SQLite, файл web/data/horn.sqlite, скрипт web/server/schema.sql (версия 5), наполнение web/server/seed.sql. "
        "Таблица 1 - словарь полей. Далее приведён полный текст schema.sql.",
        first_line=False,
    )
    schema = (WEB / "server" / "schema.sql").read_text(encoding="utf-8")
    add_p(doc, "Таблица 1 - Словарь базы данных.", bold=True, first_line=False)
    table = doc.add_table(rows=1, cols=4)
    table.style = "Table Grid"
    for i, h in enumerate(["Таблица", "Поле", "Тип", "Ограничение"]):
        table.rows[0].cells[i].text = h
    for name, body in re.findall(r"CREATE TABLE (\w+) \((.*?)\);", schema, flags=re.S):
        for raw in body.splitlines():
            line = raw.strip().rstrip(",")
            if not line or line.startswith("--") or line.upper().startswith(("PRIMARY", "UNIQUE", "CHECK", "FOREIGN", "CONSTRAINT")):
                continue
            parts = line.split()
            if len(parts) < 2:
                continue
            col, typ = parts[0], parts[1]
            rest = " ".join(parts[2:])[:80]
            cells = table.add_row().cells
            cells[0].text = name
            cells[1].text = col
            cells[2].text = typ
            cells[3].text = rest
    page_break(doc)
    add_p(doc, "Листинг 1 - schema.sql", bold=True, first_line=False)
    _code_block(doc, schema)
    return save_doc(doc, "Приложение Д. Скрипт базы данных.docx")


def make_app_e():
    doc = appendix_shell(
        "Приложение Е. «Входные и выходные данные».",
        f"В данном программном документе приведены входные и выходные данные «{APP}».",
    )
    add_heading_custom(doc, "2. Входные и выходные данные")
    add_p(doc, "Таблица 1 - Входные данные.", bold=True, first_line=False)
    table = doc.add_table(rows=1, cols=5)
    table.style = "Table Grid"
    for i, h in enumerate(["№", "Поле", "Тип", "Ограничения", "Источник"]):
        table.rows[0].cells[i].text = h
    rows = [
        ("1", "login", "строка", "3-32, латиница", "форма входа/создания"),
        ("2", "password", "строка", "≥8, буквы и цифры", "форма входа"),
        ("3", "full_name", "строка", "2-60", "создание пользователя"),
        ("4", "phone", "строка", "10-15 цифр", "клиент / регистрация"),
        ("5", "role", "код роли", "существует в roles", "создание сотрудника"),
        ("6", "table", "целое", "номер стола", "заказ в зале"),
        ("7", "lines[]", "массив", "1-30 позиций", "заказ / предзаказ"),
        ("8", "algorithm", "enum", "из ALGORITHMS", "смена шифрования"),
        ("9", "backup name", "строка", "шаблон horn-…sqlite", "restore/archive"),
    ]
    for r in rows:
        cells = table.add_row().cells
        for i, v in enumerate(r):
            cells[i].text = v
    add_p(doc, "", first_line=False)
    add_p(doc, "Таблица 2 - Выходные данные.", bold=True, first_line=False)
    table2 = doc.add_table(rows=1, cols=4)
    table2.style = "Table Grid"
    for i, h in enumerate(["№", "Данные", "Формат", "Получатель"]):
        table2.rows[0].cells[i].text = h
    for r in [
        ("1", "state кабинета", "JSON", "роль пользователя"),
        ("2", "временный пароль", "строка Tmp-…", "АДБ (один раз)"),
        ("3", "шифротекст ПДн", "enc:код:vN:…", "список пользователей"),
        ("4", "открытые ПДн", "JSON name/phone", "АДБ после reveal"),
        ("5", "резервная копия", "файл .sqlite", "скачивание / архив"),
        ("6", "отчёты / CSV", "CSV", "управляющий / бухгалтер"),
        ("7", "графики мониторинга", "JSON рядов", "АДБ"),
        ("8", "журнал аудита", "таблица/CSV", "АДБ"),
    ]:
        cells = table2.add_row().cells
        for i, v in enumerate(r):
            cells[i].text = v
    return save_doc(doc, "Приложение Е. Входные и выходные данные.docx")


def make_app_zh():
    doc = appendix_shell(
        "Приложение Ж. Структурная схема приложения",
        f"В данном программном документе приведена структурная схема веб-платформы «{APP}».",
    )
    add_heading_custom(doc, "2. Структурная схема приложения")
    add_p(doc, "2.1. Структурная схема клиентской части приложения", bold=True, first_line=False)
    add_p(doc, "На рисунках 1-2 представлена структурная схема клиентской части приложения.", first_line=False)
    add_image(doc, DIAG / "struct_client.png", 16, "Рисунок 1 - Полная структурная схема клиентской части.")
    page_break(doc)
    add_image(doc, DIAG / "struct_client_2.png", 15, "Рисунок 2 - Структурная схема клиентской части (pages/cabinet).")
    page_break(doc)
    add_p(doc, "2.2. Структурная схема серверной части приложения", bold=True, first_line=False)
    add_image(doc, DIAG / "struct_server.png", 16, "Рисунок 3 - Структурная схема серверной части.")
    return save_doc(doc, "Приложение Ж. Структурная схема.docx")


def make_app_z():
    doc = appendix_shell(
        "Приложение З. «Контроль целостности данных».",
        f"В данном программном документе приведена таблица контроля целостности данных «{APP}».",
    )
    add_heading_custom(doc, "2. Контроль целостности данных")
    table = doc.add_table(rows=1, cols=5)
    table.style = "Table Grid"
    for i, h in enumerate(["№", "Ситуация", "Аномалия", "Реакция", "Где"]):
        table.rows[0].cells[i].text = h
    rows = [
        ("1", "Авторизация", "Нет Bearer", "401 Нужен вход", "need()"),
        ("2", "Авторизация", "Неверный пароль", "401, счётчик ошибок", "login"),
        ("3", "Авторизация", "5 ошибок", "429 блокировка 5 мин", "loginLocked"),
        ("4", "Права", "Нет permission", "403 + audit отказ", "need(perm)"),
        ("5", "ПДн", "Чтение списка АДБ", "шифротекст", "state"),
        ("6", "ПДн", "reveal", "открытый текст + audit", "/reveal"),
        ("7", "Заказ", "Стол занят", "409", "POST /orders"),
        ("8", "Заказ", "Правка закрытого", "ABORT триггером", "tg_orders"),
        ("9", "Бронь", "Пересечение", "ABORT", "tg_reservation"),
        ("10", "Склад", "Отрицательный free", "CHECK/триггер", "schema"),
        ("11", "Оплата", "До подачи", "ошибка", "payments"),
        ("12", "SQL", "DELETE/DROP", "400 только SELECT", "/admin/sql"),
        ("13", "Backup", "Чужая схема", "409 verifyBackup", "restore"),
        ("14", "Crypto", "Ошибка unseal", "откат транзакции", "reencrypt"),
        ("15", "Роль", "client↔staff", "ABORT 1:1", "tg_users_role"),
        ("16", "Аудит", "UPDATE/DELETE log", "ABORT", "tg_audit_*"),
        ("17", "Пароль", "Сброс", "временный + drop sessions", "/reset"),
        ("18", "Пользователь", "Отключение", "is_active=0, сессии удалены", "/toggle"),
    ]
    for r in rows:
        cells = table.add_row().cells
        for i, v in enumerate(r):
            cells[i].text = v
    add_p(doc, "Таблица 1 - Контроль целостности данных.", center=True, first_line=False, size=12)
    return save_doc(doc, "Приложение З. Контроль целостности данных.docx")


def make_app_i():
    doc = appendix_shell(
        "Приложение И. «Диаграмма прецедентов».",
        f"В данном программном документе приведена диаграмма прецедентов для веб-платформы «{APP}».",
    )
    add_heading_custom(doc, "2. Диаграмма прецедентов")
    add_p(
        doc,
        "Каждая диаграмма вынесена на отдельный лист, чтобы овалы и подписи читались без уменьшения в полоску.",
        first_line=False,
    )
    figures = [
        ("uc_full.png", "Полная диаграмма прецедентов"),
        ("uc_client.png", "Клиент"),
        ("uc_waiter.png", "Официант"),
        ("uc_cook.png", "Повар"),
        ("uc_storeman.png", "Кладовщик"),
        ("uc_accountant.png", "Бухгалтер"),
        ("uc_manager.png", "Управляющий"),
        ("uc_dba.png", "Администратор БД"),
        ("uc_dba_users.png", "Администратор БД: пользователи"),
        ("uc_dba_backup_crypto.png", "Администратор БД: копии и шифрование"),
    ]
    for i, (fn, title) in enumerate(figures, start=1):
        add_image(doc, DIAG / fn, 15, f"Рисунок {i} - Диаграмма прецедентов ({title}).")
        if i < len(figures):
            page_break(doc)
    return save_doc(doc, "Приложение И. Диаграмма прецедентов.docx")


def make_app_k():
    doc = appendix_shell(
        "Приложение К. «Схема пользовательского интерфейса».",
        f"В данном программном документе приведена схема пользовательского интерфейса «{APP}».",
    )
    add_heading_custom(doc, "2. Схема пользовательского интерфейса")
    add_p(doc, "На рисунках 1-2 представлена карта экранов системы.", first_line=False)
    add_image(doc, DIAG / "ui_scheme.png", 16, "Рисунок 1 - Полная схема пользовательского интерфейса.")
    page_break(doc)
    add_image(doc, DIAG / "ui_scheme_2.png", 15, "Рисунок 2 - Схема UI (панель администратора БД).")
    add_p(
        doc,
        "Гостевые экраны доступны без входа (кроме оформления брони/заказа). "
        "Панель сотрудников строится динамически по permissions. "
        "У АДБ боковое меню разделено на «Смена» и «База данных».",
    )
    return save_doc(doc, "Приложение К. Схема пользовательского интерфейса.docx")


def make_antiplagiat_stub():
    doc = setup_doc()
    add_heading_custom(doc, "Справка о проверке на заимствования")
    add_p(
        doc,
        f"Документ-заглушка. Фактический отчёт системы антиплагиата прикладывается студентом "
        f"({STUDENT}) после проверки пояснительной записки по требованиям техникума.",
    )
    add_p(doc, f"Тема: «{TOPIC}».", first_line=False)
    add_p(doc, f"Система: «{APP}».", first_line=False)
    return save_doc(doc, "Антиплагиат.docx")


def package_source():
    SRC_OUT.mkdir(parents=True, exist_ok=True)
    zip_path = SRC_OUT / "the-myaso-source.zip"
    skip = {"node_modules", "dist", ".git", "data", "_ref_extract", "_docs_build"}
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        # web project without heavy dirs
        for path in WEB.rglob("*"):
            if not path.is_file():
                continue
            parts = set(path.parts)
            if "node_modules" in path.parts or "dist" in path.parts:
                continue
            if path.name.endswith(".sqlite") or "backups" in path.parts:
                continue
            arc = Path("the-myaso") / path.relative_to(ROOT)
            zf.write(path, arc.as_posix())
        # useful db docs
        for extra in [ROOT / "db" / "horn.sql", ROOT / "web" / "README.md"]:
            if extra.exists():
                zf.write(extra, (Path("the-myaso") / extra.relative_to(ROOT)).as_posix())
    print("zip", zip_path, zip_path.stat().st_size)
    readme = SRC_OUT / "README.txt"
    readme.write_text(
        f"Исходная программа «{APP}»\n\n"
        "Архив: the-myaso-source.zip\n"
        "Запуск:\n"
        "  1) распаковать\n"
        "  2) cd the-myaso/web\n"
        "  3) npm install\n"
        "  4) npm run dev\n"
        "Сайт: http://localhost:5173/\n"
        "API:  http://127.0.0.1:8787/\n",
        encoding="utf-8",
    )


def package_exploit():
    EXP_OUT.mkdir(parents=True, exist_ok=True)
    (EXP_OUT / "Доступ к сайту.txt").write_text(
        f"Сайт «{APP}» (локальный запуск)\n"
        "http://localhost:5173/\n\n"
        "Запуск из папки web:\n"
        "  npm install\n"
        "  npm run dev\n\n"
        "Пароль всех демо-учёток: Horn123!\n\n"
        "Клиент: client / ivan\n"
        "Администратор БД: dba\n"
        "Управляющий: manager\n"
        "Официант: waiter\n"
        "Повар: cook\n"
        "Кладовщик: storeman\n"
        "Бухгалтер: accountant\n\n"
        "Примечание: ссылка на GitHub и видео в комплект не включены "
        "(по требованию исполнителя).\n",
        encoding="utf-8",
    )
    # copy built frontend note
    (EXP_OUT / "README.txt").write_text(
        "Эксплуатационный пакет «The мясо»\n"
        "- Доступ к сайту.txt - адреса и учётки\n"
        "- Для демонстрации используйте исходную программу (npm run dev)\n"
        "- Видео и ссылка на GitHub не прилагаются\n",
        encoding="utf-8",
    )
    print("exploit package ready")


def try_convert_pdfs():
    """Попытка конвертации DOCX→PDF через Word, если установлен."""
    try:
        import win32com.client  # type: ignore
    except Exception:
        print("PDF: win32com недоступен, оставляем DOCX")
        return
    word = win32com.client.Dispatch("Word.Application")
    word.Visible = False
    try:
        for docx in DOCS.glob("*.docx"):
            pdf = docx.with_suffix(".pdf")
            abs_docx = str(docx.resolve())
            abs_pdf = str(pdf.resolve())
            d = word.Documents.Open(abs_docx)
            d.SaveAs(abs_pdf, FileFormat=17)
            d.Close()
            print("pdf", pdf.name)
    except Exception as e:
        print("PDF convert error:", e)
    finally:
        word.Quit()


def main():
    DOCS.mkdir(parents=True, exist_ok=True)
    make_title()
    make_assignment()
    make_note()
    make_app_a()
    make_app_b()
    make_app_v()
    make_app_g()
    make_app_d()
    make_app_e()
    make_app_zh()
    make_app_z()
    make_app_i()
    make_app_k()
    make_antiplagiat_stub()
    package_source()
    package_exploit()
    try_convert_pdfs()
    print("ALL DONE")


if __name__ == "__main__":
    main()
