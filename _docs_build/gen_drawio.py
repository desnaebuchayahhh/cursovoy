# -*- coding: utf-8 -*-
"""Диаграммы Draw.io в оформлении примера: веер прецедентов, дерево сверху вниз, UML-классы."""
from __future__ import annotations

import html
import subprocess
import uuid
from pathlib import Path

OUT = Path(__file__).resolve().parent / "drawio"
PNG = Path(__file__).resolve().parent / "diagrams"
DOCS = Path(r"D:\CURSOVOY\Документация\Диаграммы")
DOCS_DRAWIO = Path(r"D:\CURSOVOY\Документация\DrawIO")
DRAWIO_EXE = Path(r"C:\Program Files\draw.io\draw.io.exe")

for p in (OUT, PNG, DOCS, DOCS_DRAWIO):
    p.mkdir(parents=True, exist_ok=True)

FONT = "Arial"


def esc(s: str) -> str:
    return html.escape(str(s), quote=True)


def bw(text: str, pad: int = 22, min_w: int = 90) -> int:
    return max(min_w, int(len(str(text)) * 7.2) + pad)


class Diagram:
    def __init__(self, name: str):
        self.name = name
        self.page_w = 800
        self.page_h = 600
        self.cells: list[str] = []
        self._n = 2
        self.max_x = 40
        self.max_y = 40

    def nid(self) -> str:
        i = self._n
        self._n += 1
        return str(i)

    def _track(self, x, y, w, h):
        self.max_x = max(self.max_x, x + w)
        self.max_y = max(self.max_y, y + h)

    def add(self, xml: str):
        self.cells.append(xml)

    def rect(self, x, y, w, h, text, *, fill="#ffffff", bold=False, font=11, align="center"):
        i = self.nid()
        x, y, w, h = int(x), int(y), int(w), int(h)
        self._track(x, y, w, h)
        fs = "1" if bold else "0"
        style = (
            f"rounded=0;whiteSpace=wrap;html=1;fillColor={fill};strokeColor=#000000;"
            f"fontFamily={FONT};fontSize={font};fontStyle={fs};align={align};verticalAlign=middle;strokeWidth=1;"
        )
        self.add(
            f'<mxCell id="{i}" value="{esc(text)}" style="{style}" vertex="1" parent="1">'
            f'<mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>'
        )
        return i, x, y, w, h

    def oval(self, x, y, w, h, text, *, font=11, bold=False):
        i = self.nid()
        x, y, w, h = int(x), int(y), int(w), int(h)
        self._track(x, y, w, h)
        fs = "1" if bold else "0"
        style = (
            f"ellipse;whiteSpace=wrap;html=1;fillColor=#ffffff;strokeColor=#000000;"
            f"fontFamily={FONT};fontSize={font};fontStyle={fs};align=center;verticalAlign=middle;strokeWidth=1;"
        )
        self.add(
            f'<mxCell id="{i}" value="{esc(text)}" style="{style}" vertex="1" parent="1">'
            f'<mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>'
        )
        return i, x, y, w, h

    def actor(self, cx, y, label):
        i = self.nid()
        w, h = 40, 60
        x = int(cx - w / 2)
        y = int(y)
        self._track(x - 40, y, w + 80, h + 36)
        style = (
            f"shape=umlActor;verticalLabelPosition=top;verticalAlign=bottom;html=1;"
            f"outlineConnect=0;fillColor=#ffffff;strokeColor=#000000;strokeWidth=1;"
            f"fontFamily={FONT};fontSize=12;fontStyle=1;"
        )
        self.add(
            f'<mxCell id="{i}" value="{esc(label)}" style="{style}" vertex="1" parent="1">'
            f'<mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>'
        )
        return i, x, y, w, h

    def uml(self, x, y, w, title, attrs, methods):
        """Класс как в Draw.io: зелёный значок, имя, поля, методы."""
        i = self.nid()
        line_h = 16
        attr_h = max(22, 8 + line_h * max(len(attrs), 1))
        meth_h = max(22, 8 + line_h * max(len(methods), 1))
        header = 28
        total = header + attr_h + 8 + meth_h
        x, y, w = int(x), int(y), int(w)
        self._track(x, y, w, total)
        head = (
            f"swimlane;fontStyle=1;align=center;startSize={header};html=1;whiteSpace=wrap;"
            f"fillColor=#ffffff;strokeColor=#000000;fontFamily={FONT};fontSize=12;"
            f"collapsible=0;horizontal=1;"
        )
        self.add(
            f'<mxCell id="{i}" value="{esc(title)}" style="{head}" vertex="1" parent="1">'
            f'<mxGeometry x="{x}" y="{y}" width="{w}" height="{total}" as="geometry"/></mxCell>'
        )
        body = (
            f"text;strokeColor=none;fillColor=none;align=left;verticalAlign=top;"
            f"spacingLeft=8;spacingRight=4;overflow=hidden;rotatable=0;"
            f"points=[[0,0.5],[1,0.5]];portConstraint=eastwest;whiteSpace=wrap;html=1;"
            f"fontFamily={FONT};fontSize=11;"
        )
        attr_txt = "&#xa;".join(esc(a) for a in (attrs or [" "]))
        meth_txt = "&#xa;".join(esc(m) for m in (methods or [" "]))
        ia = self.nid()
        self.add(
            f'<mxCell id="{ia}" value="{attr_txt}" style="{body}" vertex="1" parent="{i}">'
            f'<mxGeometry y="{header}" width="{w}" height="{attr_h}" as="geometry"/></mxCell>'
        )
        il = self.nid()
        self.add(
            f'<mxCell id="{il}" value="" style="line;strokeWidth=1;fillColor=none;rotatable=0;'
            f'points=[];portConstraint=eastwest;strokeColor=#000000;" vertex="1" parent="{i}">'
            f'<mxGeometry y="{header + attr_h}" width="{w}" height="8" as="geometry"/></mxCell>'
        )
        im = self.nid()
        self.add(
            f'<mxCell id="{im}" value="{meth_txt}" style="{body}" vertex="1" parent="{i}">'
            f'<mxGeometry y="{header + attr_h + 8}" width="{w}" height="{meth_h}" as="geometry"/></mxCell>'
        )
        return i, x, y, w, total

    def frame(self, x, y, w, h, title):
        i = self.nid()
        x, y, w, h = int(x), int(y), int(w), int(h)
        self._track(x, y, w, h)
        style = (
            f"rounded=0;whiteSpace=wrap;html=1;fillColor=none;strokeColor=#666666;"
            f"verticalAlign=top;align=left;spacingLeft=8;spacingTop=2;"
            f"fontFamily={FONT};fontSize=12;fontStyle=1;strokeWidth=1;"
        )
        self.add(
            f'<mxCell id="{i}" value="{esc(title)}" style="{style}" vertex="1" parent="1">'
            f'<mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>'
        )
        return i

    def link(self, src, dst, *, dashed=False, label="", arrow=False, straight=False, side=False):
        i = self.nid()
        dash = "dashed=1;dashPattern=6 4;" if dashed else ""
        end = "open" if arrow else "none"
        if side:
            edge = "edgeStyle=orthogonalEdgeStyle;rounded=0;"
            exits = "exitX=0;exitY=0.5;entryX=0;entryY=0.5;"
        elif straight:
            edge = ""
            exits = "exitX=0.5;exitY=1;entryX=0.5;entryY=0;"
        else:
            edge = "edgeStyle=orthogonalEdgeStyle;rounded=0;orthogonalLoop=1;jettySize=auto;"
            exits = "exitX=0.5;exitY=1;entryX=0.5;entryY=0;"
        style = (
            f"{edge}html=1;strokeColor=#000000;strokeWidth=1;endArrow={end};startArrow=none;{dash}"
            f"fontFamily={FONT};fontSize=10;{exits}exitDx=0;exitDy=0;entryDx=0;entryDy=0;"
        )
        self.add(
            f'<mxCell id="{i}" value="{esc(label)}" style="{style}" edge="1" parent="1" source="{src}" target="{dst}">'
            f'<mxGeometry relative="1" as="geometry"/></mxCell>'
        )
        return i

    def rail(self, src, dst, src_box, dst_box, spine_x=24):
        """Вертикаль слева от овалов, короткая полка в левый край. Линия не пересекает текст."""
        i = self.nid()
        sx, sy, sw, sh = src_box
        dx, dy, dw, dh = dst_box
        y1 = int(sy + sh)
        y2 = int(dy + dh / 2)
        style = (
            "edgeStyle=orthogonalEdgeStyle;rounded=0;html=1;endArrow=none;startArrow=none;"
            "strokeColor=#000000;strokeWidth=1;exitX=0.5;exitY=1;entryX=0;entryY=0.5;"
            f"fontFamily={FONT};fontSize=10;"
        )
        pts = (
            f'<mxPoint x="{int(sx + sw / 2)}" y="{y1}"/>'
            f'<mxPoint x="{int(spine_x)}" y="{y1}"/>'
            f'<mxPoint x="{int(spine_x)}" y="{y2}"/>'
        )
        self.add(
            f'<mxCell id="{i}" value="" style="{style}" edge="1" parent="1" source="{src}" target="{dst}">'
            f'<mxGeometry relative="1" as="geometry"><Array as="points">{pts}</Array></mxGeometry></mxCell>'
        )
        return i

    def spine(self, src, dst, src_box, dst_box):
        """Хребет слева от столбика файлов, короткая полка в каждый файл — как в примере."""
        i = self.nid()
        sx, sy, sw, sh = src_box
        dx, dy, dw, dh = dst_box
        spine_x = int(dx - 12)
        y1 = int(sy + sh)
        y2 = int(dy + dh / 2)
        style = (
            f"edgeStyle=orthogonalEdgeStyle;rounded=0;html=1;strokeColor=#000000;strokeWidth=1;"
            f"endArrow=none;startArrow=none;exitX=0.5;exitY=1;exitDx=0;exitDy=0;"
            f"entryX=0;entryY=0.5;entryDx=0;entryDy=0;fontFamily={FONT};fontSize=10;"
        )
        pts = (
            f'<mxPoint x="{int(sx + sw / 2)}" y="{y1}"/>'
            f'<mxPoint x="{spine_x}" y="{y1}"/>'
            f'<mxPoint x="{spine_x}" y="{y2}"/>'
        )
        self.add(
            f'<mxCell id="{i}" value="" style="{style}" edge="1" parent="1" source="{src}" target="{dst}">'
            f'<mxGeometry relative="1" as="geometry"><Array as="points">{pts}</Array></mxGeometry></mxCell>'
        )
        return i

    def save(self, filename: str) -> Path:
        self.page_w = int(self.max_x + 40)
        self.page_h = int(self.max_y + 40)
        xml = f'''<?xml version="1.0" encoding="UTF-8"?>
<mxfile host="app.diagrams.net">
  <diagram id="{uuid.uuid4().hex[:8]}" name="{esc(self.name)}">
    <mxGraphModel dx="1400" dy="900" grid="1" gridSize="10" guides="1" page="1" pageScale="1" pageWidth="{self.page_w}" pageHeight="{self.page_h}" math="0" shadow="0">
      <root>
        <mxCell id="0"/>
        <mxCell id="1" parent="0"/>
{chr(10).join(self.cells)}
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>
'''
        path = OUT / filename
        path.write_text(xml, encoding="utf-8")
        (DOCS_DRAWIO / filename).write_text(xml, encoding="utf-8")
        print("drawio", filename, self.page_w, "x", self.page_h)
        return path


# ---------- дерево сверху вниз (структура и UI) ----------

def draw_tree(d: Diagram, node, x, y, gap=18, row=64):
    """node: str | (title, [children]). Файлы — столбик, папки — ряд. Возвращает (id, box, width, bottom)."""
    if isinstance(node, str):
        w = bw(node)
        i, *box = d.rect(x, y, w, 26, node, font=11)
        return i, (x, y, w, 26), w, y + 26

    title, children = node
    if not children:
        w = bw(title, min_w=110)
        i, *box = d.rect(x, y, w, 26, title, fill="#f7f7f7", bold=True, font=11)
        return i, (x, y, w, 26), w, y + 26

    files_only = all(isinstance(c, str) for c in children)
    if files_only:
        fw = max(bw(c, min_w=100) for c in children)
        title_w = bw(title, min_w=110)
        w = max(title_w, fw + 28)
        pid, px, py, pw, ph = d.rect(x + (w - title_w) / 2, y, title_w, 26, title, fill="#f7f7f7", bold=True, font=11)
        file_x = x + 28
        yy = py + ph + 16
        bottom = yy
        for ch in children:
            cid, cx, cy, cw, chh = d.rect(file_x, yy, fw, 24, ch, font=10)
            d.spine(pid, cid, (px, py, pw, ph), (cx, cy, cw, chh))
            yy = cy + chh + 6
            bottom = yy
        return pid, (px, py, pw, ph), w, bottom

    # папки в ряд, ширина по поддеревьям
    sizes = []
    for ch in children:
        if isinstance(ch, str):
            sizes.append(bw(ch))
        else:
            sizes.append(_tree_width(ch, gap))
    total = sum(sizes) + gap * (len(children) - 1)
    tw = max(bw(title, min_w=110), total)
    # центрируем заголовок над детьми
    pid, px, py, pw, ph = d.rect(x + (tw - bw(title, min_w=110)) / 2, y, bw(title, min_w=110), 26, title, fill="#f7f7f7", bold=True, font=11)
    cx0 = x
    child_y = y + row
    bottom = child_y
    for ch, sw in zip(children, sizes):
        cid, box, used, bot = draw_tree(d, ch, cx0, child_y, gap, row)
        d.link(pid, cid)
        cx0 += sw + gap
        bottom = max(bottom, bot)
    return pid, (px, py, pw, ph), tw, bottom


def _tree_width(node, gap=18) -> int:
    if isinstance(node, str):
        return bw(node)
    title, children = node
    if not children:
        return bw(title, min_w=110)
    if all(isinstance(c, str) for c in children):
        fw = max(bw(c, min_w=100) for c in children)
        return max(bw(title, min_w=110), fw + 28)
    sizes = [_tree_width(c, gap) if not isinstance(c, str) else bw(c) for c in children]
    return max(bw(title, min_w=110), sum(sizes) + gap * (len(sizes) - 1))


# ---------- прецеденты: прямые линии от актёра ----------

def uc_fan(filename, actor, items):
    """items: list[str] | list[(str, list[str])]. Один уровень или два, без пересечений."""
    d = Diagram(actor)
    nested = any(isinstance(it, tuple) for it in items)
    leaves = []
    if nested:
        groups = []
        for it in items:
            if isinstance(it, tuple):
                groups.append(it)
            else:
                groups.append((it, []))
        # ширина группы
        def gw(label, kids):
            if not kids:
                return bw(label, pad=36, min_w=120)
            return max(bw(label, pad=36, min_w=140), sum(bw(k, pad=36, min_w=120) for k in kids) + 16 * (len(kids) - 1))

        widths = [gw(a, b) for a, b in groups]
        gap = 28
        total = sum(widths) + gap * (len(widths) - 1)
        aid, *_ = d.actor(40 + total / 2, 20, actor)
        x = 40
        y1 = 150
        for (label, kids), w in zip(groups, widths):
            ow = bw(label, pad=36, min_w=140)
            ox = x + (w - ow) / 2
            oid, *_ = d.oval(ox, y1, ow, 40, label, font=11, bold=True)
            d.link(aid, oid, straight=True)
            if kids:
                kx = x
                for k in kids:
                    kw = bw(k, pad=36, min_w=120)
                    kid, *_ = d.oval(kx + (w - sum(bw(t, pad=36, min_w=120) for t in kids) - 16 * (len(kids) - 1)) / 2 if False else kx, 270, kw, 36, k, font=10)
                    # place sequentially
                    kx_place = None
            # redo kids placement cleanly
            x += w + gap
        # second pass kids — rebuild properly below
    # Rebuild cleanly in a fresh diagram for correctness
    return _uc_fan(filename, actor, items)


def _chunks(items, n):
    return [items[i : i + n] for i in range(0, len(items), n)]


def _hline(d, src, dst):
    """Горизонтальная связь: из правого края в левый, без пересечения текста."""
    i = d.nid()
    style = (
        f"endArrow=none;html=1;rounded=0;strokeColor=#000000;strokeWidth=1;"
        f"exitX=1;exitY=0.5;entryX=0;entryY=0.5;fontFamily={FONT};fontSize=11;"
    )
    d.add(
        f'<mxCell id="{i}" value="" style="{style}" edge="1" parent="1" source="{src}" target="{dst}">'
        f'<mxGeometry relative="1" as="geometry"/></mxCell>'
    )


def _uc_fan(filename, actor, items):
    """Актёр слева, каждый прецедент справа. Линия идёт только к своему овалу."""
    d = Diagram(actor)
    rows = []
    for it in items:
        if isinstance(it, tuple):
            rows.append(it[0])
            rows.extend(it[1])
        else:
            rows.append(it)
    row_h = 54
    total_h = 20 + len(rows) * row_h
    aid, *_ = d.actor(70, max(16, (total_h - 90) / 2), actor)
    y = 12
    for text in rows:
        w = bw(text, pad=48, min_w=220)
        oid, *_ = d.oval(220, y, w, 44, text, font=14)
        _hline(d, aid, oid)
        y += row_h
    return d.save(filename)


# ===================== diagrams =====================

def make_uc():
    roles = [
        ("uc_client.drawio", "Клиент", [
            ("Регистрация и вход", ["Регистрация", "Вход"]),
            ("Бронь стола", ["Выбор стола", "Предзаказ"]),
            "Самовывоз",
            "Мои заказы",
            "Претензия",
        ]),
        ("uc_waiter.drawio", "Официант", [
            ("Заказ в зале", ["Схема зала", "Создать заказ", "Дозаказ"]),
            "Подать блюда",
            ("Брони", ["Посадка гостя", "Отмена брони"]),
            "Претензия",
        ]),
        ("uc_cook.drawio", "Повар", [
            ("Очередь кухни", ["Взять в работу", "Отметить готовность"]),
            "Просмотр остатков",
        ]),
        ("uc_storeman.drawio", "Кладовщик", [
            "Остатки",
            ("Заявка", ["По минимуму", "Приёмка партий"]),
            "Списание порчи",
            "Движения",
        ]),
        ("uc_accountant.drawio", "Бухгалтер", [
            ("Касса", ["Принять оплату", "Оформить возврат"]),
            "Отчёты",
        ]),
        ("uc_manager.drawio", "Управляющий", [
            "Обзор смены",
            ("Заказы", ["Все заказы", "Отмена заказа"]),
            ("Закупки", ["Согласование"]),
            "Меню и цены",
            "Претензии",
            "Отчёты",
        ]),
        ("uc_dba.drawio", "Администратор БД", [
            ("Управление пользователями", [
                "Создать сотрудника", "Создать клиента", "Сброс пароля",
                "Вкл/выкл учётку", "Расшифровать ПДн", "Фильтр активных",
            ]),
            ("Роли и права", ["Создать роль", "Матрица прав", "Назначить роль"]),
            ("Резервное копирование", ["Создать копию", "Фильтр копий", "Архивация", "Скачать", "Восстановить"]),
            ("Шифрование ПДн", ["Выбрать алгоритм", "Ротация ключа", "Перешифровать"]),
            ("Мониторинг и контроль", ["Статистика", "Графики 14 дней", "Журнал аудита", "SQL SELECT", "Целостность"]),
        ]),
    ]
    for fn, role, items in roles:
        _uc_fan(fn, role, items)

    d = Diagram("Полная диаграмма прецедентов")
    y = 10
    for role, cases in [
        ("Клиент", ["Бронь стола", "Самовывоз", "Мои заказы", "Претензия"]),
        ("Официант", ["Создать заказ", "Подать блюда", "Брони"]),
        ("Повар", ["Очередь кухни", "Статус блюда"]),
        ("Кладовщик", ["Остатки", "Заявка", "Списание порчи"]),
        ("Бухгалтер", ["Оплата", "Возврат", "Отчёты"]),
        ("Управляющий", ["Заказы", "Меню и цены", "Претензии"]),
        ("Администратор БД", ["Учётные записи", "Копии БД", "Шифрование"]),
    ]:
        block_h = 16 + len(cases) * 52
        aid, *_ = d.actor(56, y + max(0, (block_h - 90) / 2), role)
        yy = y
        for text in cases:
            w = bw(text, pad=40, min_w=200)
            oid, *_ = d.oval(230, yy, w, 42, text, font=14)
            _hline(d, aid, oid)
            yy += 52
        y = yy + 28
    d.save("uc_full.drawio")
    _uc_fan(
        "uc_dba_users.drawio",
        "Администратор БД",
        [
            (
                "Управление пользователями",
                [
                    "Просмотр списка",
                    "Создать сотрудника",
                    "Создать клиента",
                    "Сброс пароля",
                    "Расшифровать ПДн",
                    "Вкл / выкл",
                ],
            )
        ],
    )
    _uc_fan(
        "uc_dba_backup_crypto.drawio",
        "Администратор БД",
        [
            ("Резервное копирование", ["Создать копию", "Фильтр", "Архивация", "Восстановить"]),
            ("Шифрование ПДн", ["AES-256-GCM", "ChaCha20", "Сменить тип", "Перешифровать"]),
        ],
    )


def make_struct():
    client = (
        "web",
        [
            "package.json",
            "vite.config.js",
            "index.html",
            (
                "src",
                [
                    ("файлы", ["main.jsx", "App.jsx", "api.js", "store.jsx", "format.js", "index.css"]),
                    ("components", ["Layout.jsx", "ui.jsx"]),
                    ("pages", ["Home.jsx", "Menu.jsx", "Booking.jsx", "Pickup.jsx", "Login.jsx", "Cabinet.jsx"]),
                    ("cabinet", ["Admin.jsx", "Monitor.jsx", "Panel.jsx", "Orders.jsx", "Ops.jsx"]),
                ],
            ),
            (
                "server",
                ["index.js", "db.js", "auth.js", "crypto.js", "schema.sql", "seed.sql"],
            ),
            "data",
        ],
    )
    d = Diagram("Структура клиента")
    draw_tree(d, client, 30, 30, gap=22, row=70)
    d.save("struct_client.drawio")

    d = Diagram("pages и cabinet")
    draw_tree(
        d,
        (
            "src / pages",
            [
                ("страницы", ["Home.jsx", "Menu.jsx", "Booking.jsx", "Pickup.jsx", "Login.jsx", "Cabinet.jsx"]),
                (
                    "cabinet",
                    [
                        "Admin.jsx",
                        "Monitor.jsx",
                        "Panel.jsx",
                        "Orders.jsx",
                        "Ops.jsx",
                    ],
                ),
            ],
        ),
        30,
        30,
        gap=28,
        row=70,
    )
    d.save("struct_client_2.drawio")

    d = Diagram("Структура сервера")
    draw_tree(
        d,
        (
            "server",
            [
                ("модули", ["index.js", "db.js", "auth.js", "crypto.js", "schema.sql", "seed.sql"]),
                ("auth.js", ["hashPassword()", "createSession()", "tempPassword()", "userByToken()"]),
                ("crypto.js", ["seal()", "unseal()", "setPolicy()", "reencrypt()"]),
                ("db.js", ["openDb()", "createBackup()", "archiveBackup()", "restoreBackup()"]),
                (
                    "маршруты API",
                    [
                        "/api/login",
                        "/api/orders",
                        "/api/bookings",
                        "/api/stock",
                        "/api/payments",
                        "/api/admin/users",
                        "/api/admin/backups",
                        "/api/admin/crypto",
                        "/api/admin/monitor",
                    ],
                ),
            ],
        ),
        30,
        30,
        gap=20,
        row=70,
    )
    d.save("struct_server.drawio")


def make_classes():
    d = Diagram("Диаграмма классов")
    # три колонки
    d.frame(20, 16, 620, 700, "client / React")
    d.frame(660, 16, 620, 700, "server / Express")
    d.frame(1300, 16, 560, 820, "domain / SQLite")
    client = [
        (40, 50, 180, "StoreProvider", ["me, data, catalog"], ["+ login()", "+ out()", "+ can(perm)", "+ refresh()"]),
        (250, 50, 160, "api", ["token"], ["+ api(path)", "+ download()", "+ getToken()"]),
        (430, 50, 180, "Cabinet", ["role"], ["+ tabsFor(role)", "+ Dashboard"]),
        (40, 250, 190, "AdminUsers", [], ["+ createStaff()", "+ createClient()", "+ resetPassword()", "+ revealPII()"]),
        (250, 250, 170, "AdminRbac", [], ["+ createRole()", "+ setGrant()"]),
        (440, 250, 180, "AdminCrypto", [], ["+ chooseAlgo()", "+ rotateKey()", "+ reencrypt()"]),
        (40, 470, 190, "AdminBackups", [], ["+ createBackup()", "+ archive()", "+ restore()", "+ filter()"]),
        (250, 470, 170, "AdminMonitor", [], ["+ loadStats()", "+ charts14d()"]),
        (440, 470, 180, "Settings", [], ["+ saveSettings()"]),
    ]
    ids = {}
    for x, y, w, title, attrs, meth in client:
        ids[title], *_ = d.uml(x, y, w, title, attrs, meth)
    server = [
        (680, 50, 180, "ExpressApp", ["routes"], ["+ need(perm)", "+ state(user)"]),
        (880, 50, 180, "auth", [], ["+ hashPassword()", "+ createSession()", "+ tempPassword()"]),
        (1080, 50, 180, "crypto", ["ALGORITHMS"], ["+ seal()", "+ unseal()", "+ setPolicy()"]),
        (680, 260, 180, "db", ["DB_PATH"], ["+ openDb()", "+ createBackup()", "+ restoreBackup()"]),
        (880, 260, 180, "AdminAPI", [], ["+ users", "+ backups", "+ crypto", "+ monitor"]),
        (1080, 260, 180, "OpsAPI", [], ["+ orders", "+ bookings", "+ stock", "+ payments"]),
        (680, 480, 280, "Integrity", [], ["+ integrityChecks()", "+ readOnlyQuery()"]),
    ]
    for x, y, w, title, attrs, meth in server:
        ids[title], *_ = d.uml(x, y, w, title, attrs, meth)
    domain = [
        (1320, 50, 160, "User", ["id, login", "role_id", "full_name*", "phone*", "is_active"], []),
        (1500, 50, 160, "Role", ["id, code, name"], []),
        (1680, 50, 150, "Permission", ["id, code, name"], []),
        (1320, 250, 160, "Order", ["channel", "status", "total", "guest_name*"], []),
        (1500, 250, 160, "OrderItem", ["qty, price", "cook_status"], []),
        (1680, 250, 150, "Reservation", ["starts_at", "ends_at", "status"], []),
        (1320, 450, 160, "Payment", ["kind, method", "amount"], []),
        (1500, 450, 160, "Ingredient", ["qty, reserved", "min_qty"], []),
        (1680, 450, 150, "SupplyRequest", ["status"], []),
        (1320, 640, 160, "AuditLog", ["action, entity", "old/new"], []),
        (1500, 640, 160, "CryptoPolicy", ["algorithm", "key_version"], []),
        (1680, 640, 150, "Setting", ["key, value"], []),
    ]
    for x, y, w, title, attrs, meth in domain:
        ids[title], *_ = d.uml(x, y, w, title, attrs, meth)
    d.link(ids["api"], ids["ExpressApp"], dashed=True, straight=True)
    d.link(ids["AdminAPI"], ids["User"], dashed=True, straight=True)
    d.link(ids["OpsAPI"], ids["Order"], dashed=True, straight=True)
    d.save("class_diagram.drawio")

    d = Diagram("Сервисы")
    d.frame(16, 16, 1560, 520, "server services")
    services = [
        (36, 50, "AuthService", ["+ login()", "+ register()", "+ tempPassword()"]),
        (280, 50, "UserAdminService", ["+ createUser()", "+ resetPassword()", "+ revealPII()"]),
        (540, 50, "RbacService", ["+ createRole()", "+ setPermission()"]),
        (780, 50, "BackupService", ["+ create()", "+ archive()", "+ restore()"]),
        (1020, 50, "CryptoService", ["+ seal()", "+ unseal()", "+ reencryptAll()"]),
        (1260, 50, "MonitorService", ["+ stats()", "+ series14d()"]),
        (36, 260, "OrderService", ["+ create()", "+ serve()", "+ cancel()"]),
        (280, 260, "KitchenService", ["+ start()", "+ done()"]),
        (540, 260, "BookingService", ["+ create()", "+ arrive()"]),
        (780, 260, "StockService", ["+ request()", "+ receive()", "+ spoil()"]),
        (1020, 260, "PaymentService", ["+ pay()", "+ refund()"]),
        (1260, 260, "ReportService", ["+ revenue()", "+ exportCsv()"]),
    ]
    for x, y, title, meth in services:
        d.uml(x, y, 220, title, [], meth)
    d.save("class_diagram_2.drawio")


def make_ui():
    ui = (
        "Окно «Главная»",
        [
            "Окно «Меню»",
            "Окно «Бронь»",
            "Окно «Самовывоз»",
            (
                "Окно «Вход»",
                ["Окно «Клиент»", "Окно «Сотрудник»"],
            ),
            (
                "Окно «Панель»",
                [
                    ("Окно «Зал»", ["Окно «Новый заказ»", "Окно «Дозаказ»"]),
                    "Окно «Кухня»",
                    "Окно «Касса»",
                    "Окно «Заказы»",
                    "Окно «Брони»",
                    (
                        "Окно «Администратор БД»",
                        [
                            "Окно «Учётные записи»",
                            "Окно «Права ролей»",
                            "Окно «Мониторинг»",
                            "Окно «Копии БД»",
                            "Окно «Шифрование»",
                            "Окно «SQL / Аудит»",
                        ],
                    ),
                ],
            ),
        ],
    )
    d = Diagram("Схема интерфейса")
    draw_tree(d, ui, 24, 24, gap=16, row=72)
    d.save("ui_scheme.drawio")

    d = Diagram("Интерфейс АДБ")
    draw_tree(
        d,
        (
            "Окно «Администратор БД»",
            [
                (
                    "Окно «Учётные записи»",
                    ["Создать сотрудника", "Создать клиента", "Сброс пароля", "Расшифровать ПДн", "Вкл / выкл"],
                ),
                ("Окно «Права ролей»", ["Создать роль", "Матрица прав"]),
                ("Окно «Мониторинг»", ["Статистика", "Графики 14 дней", "Журнал аудита"]),
                ("Окно «Копии БД»", ["Создать", "Фильтр", "Архив", "Восстановить"]),
                ("Окно «Шифрование»", ["Сменить алгоритм", "Ротация ключа", "Перешифровать"]),
                ("Окно «SQL / Аудит»", ["SELECT", "Целостность"]),
            ],
        ),
        24,
        24,
        gap=16,
        row=72,
    )
    d.save("ui_scheme_2.drawio")


def make_rest():
    d = Diagram("Архитектура")
    bands = [
        (40, 30, 720, 90, "1. Клиент — браузер, React + Vite\nСтраницы меню, брони, самовывоза. Панель по ролям. Bearer-токен."),
        (40, 160, 720, 70, "2. HTTP JSON  →  порт 8787\nПрокси Vite /api. Проверка прав need(perm)."),
        (40, 270, 720, 80, "3. API Node.js (Express)\nЗаказы, склад, касса, админ. auth.js · crypto.js · db.js"),
        (40, 390, 720, 80, "4. SQLite horn.sqlite\nТриггеры, CHECK, представления. VACUUM INTO → data/backups/"),
    ]
    prev = None
    for x, y, w, h, text in bands:
        i, *_ = d.rect(x, y, w, h, text, font=13, align="left")
        if prev:
            d.link(prev, i)
        prev = i
    d.save("architecture.drawio")

    d = Diagram("Функциональная схема")
    blocks = [
        (30, 30, "Гостевой контур", ["Меню", "Бронь и предзаказ", "Самовывоз", "Личный кабинет"]),
        (320, 30, "Смена", ["Зал", "Кухня", "Касса", "Брони"]),
        (610, 30, "Склад", ["Остатки", "Заявки", "Приёмка", "Порча"]),
        (900, 30, "Управление", ["Меню и цены", "Претензии", "Отчёты", "Согласование"]),
        (180, 250, "Администрирование БД", ["Пользователи и роли", "Шифрование", "Копии и архив", "Мониторинг"]),
        (610, 250, "Контроль", ["Аудит", "SQL только SELECT", "Целостность", "Параметры ресторана"]),
        (400, 470, "СУБД и защита", ["SQLite и триггеры 1:1", "ПДн AES / ChaCha", "Сессии Bearer", "Неизменяемый audit_log"]),
    ]
    for x, y, title, lines in blocks:
        d.rect(x, y, 270, 170, title + "\n" + "\n".join("• " + ln for ln in lines), font=12, align="left")
    d.save("functional.drawio")

    d = Diagram("Тестирование")
    steps = [
        "1. Модульные проверки auth / crypto / db",
        "2. Интеграционные API-тесты (npm test)",
        "3. Сценарии ролей в интерфейсе",
        "4. Негативные: права, занятый стол, порча, SQL",
        "5. Админ: копия → архив → восстановление, смена шифра",
        "6. Контроль целостности PRAGMA",
    ]
    prev = None
    for i, t in enumerate(steps):
        nid, *_ = d.rect(40, 30 + i * 80, 640, 52, t, font=13, align="left")
        if prev:
            d.link(prev, nid)
        prev = nid
    d.rect(720, 140, 240, 200, "Артефакты\n\n• tests/api.test.mjs\n• audit_log\n• скриншоты UI\n• CSV-экспорт", font=12, align="left", fill="#f7f7f7")
    d.save("testing.drawio")

    d = Diagram("Логическая схема данных")
    ents = [
        (30, 30, "roles"), (200, 30, "permissions"), (370, 30, "role_permissions"),
        (560, 30, "users"), (730, 30, "sessions"), (900, 30, "employees"), (1070, 30, "clients"),
        (30, 160, "dining_tables"), (220, 160, "reservations"), (430, 160, "categories"), (620, 160, "dishes"),
        (810, 160, "ingredients"), (1020, 160, "recipe_items"),
        (30, 300, "orders"), (220, 300, "order_items"), (430, 300, "payments"), (620, 300, "claims"),
        (30, 440, "suppliers"), (220, 440, "supply_requests"), (440, 440, "supplies"), (650, 440, "stock_moves"),
        (30, 580, "audit_log"), (220, 580, "crypto_policies"), (440, 580, "settings"),
    ]
    ids = {}
    for x, y, name in ents:
        ids[name], *_ = d.rect(x, y, 150, 48, name, font=12, bold=True)
    for a, b in [
        ("roles", "users"), ("users", "sessions"), ("users", "employees"), ("users", "clients"),
        ("dining_tables", "reservations"), ("dining_tables", "orders"),
        ("orders", "order_items"), ("orders", "payments"), ("dishes", "order_items"),
        ("categories", "dishes"),
    ]:
        d.link(ids[a], ids[b])
    d.save("er_logical.drawio")


def export_png(drawio_path: Path, png_name: str) -> bool:
    out = PNG / png_name
    r = subprocess.run(
        [str(DRAWIO_EXE), "-x", "-f", "png", "-b", "16", "-s", "2", "-o", str(out), str(drawio_path)],
        capture_output=True,
        text=True,
        timeout=120,
    )
    if r.returncode != 0 or not out.exists():
        print("EXPORT FAIL", png_name, (r.stderr or r.stdout)[:400])
        return False
    (DOCS / png_name).write_bytes(out.read_bytes())
    print("png", png_name, out.stat().st_size)
    return True


def main():
    make_uc()
    make_struct()
    make_classes()
    make_ui()
    make_rest()
    mapping = {
        "uc_full.drawio": "uc_full.png",
        "uc_dba.drawio": "uc_dba.png",
        "uc_dba_users.drawio": "uc_dba_users.png",
        "uc_dba_backup_crypto.drawio": "uc_dba_backup_crypto.png",
        "uc_manager.drawio": "uc_manager.png",
        "uc_waiter.drawio": "uc_waiter.png",
        "uc_cook.drawio": "uc_cook.png",
        "uc_storeman.drawio": "uc_storeman.png",
        "uc_accountant.drawio": "uc_accountant.png",
        "uc_client.drawio": "uc_client.png",
        "struct_client.drawio": "struct_client.png",
        "struct_client_2.drawio": "struct_client_2.png",
        "struct_server.drawio": "struct_server.png",
        "class_diagram.drawio": "class_diagram.png",
        "class_diagram_2.drawio": "class_diagram_2.png",
        "ui_scheme.drawio": "ui_scheme.png",
        "ui_scheme_2.drawio": "ui_scheme_2.png",
        "architecture.drawio": "architecture.png",
        "functional.drawio": "functional.png",
        "testing.drawio": "testing.png",
        "er_logical.drawio": "er_logical.png",
    }
    if not DRAWIO_EXE.exists():
        print("no draw.io")
        return
    ok = sum(export_png(OUT / a, b) for a, b in mapping.items())
    print(f"DONE {ok}/{len(mapping)}")


if __name__ == "__main__":
    main()
