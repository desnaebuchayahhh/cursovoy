# -*- coding: utf-8 -*-
"""Диаграммы в стиле Draw.io из примера: иерархия сверху вниз, ортогональные линии, обзор + деталь."""
from __future__ import annotations

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent / "diagrams"
DOCS_DIAG = Path(r"D:\CURSOVOY\Документация\Диаграммы")
OUT.mkdir(exist_ok=True)
DOCS_DIAG.mkdir(parents=True, exist_ok=True)

BLACK = (0, 0, 0)
WHITE = (255, 255, 255)
LIGHT = (248, 248, 248)
PKG = (242, 242, 242)
GRAY = (90, 90, 90)


def F(size=14, bold=False):
    cands = []
    if bold:
        cands += ["C:/Windows/Fonts/timesbd.ttf", "C:/Windows/Fonts/arialbd.ttf"]
    cands += ["C:/Windows/Fonts/times.ttf", "C:/Windows/Fonts/arial.ttf"]
    for n in cands:
        try:
            return ImageFont.truetype(n, size)
        except OSError:
            pass
    return ImageFont.load_default()


def tw(draw, text, font):
    b = draw.textbbox((0, 0), text, font=font)
    return b[2] - b[0], b[3] - b[1]


def wrap(draw, text, font, max_w):
    words = str(text).split()
    lines, cur = [], ""
    for w in words:
        t = f"{cur} {w}".strip()
        if tw(draw, t, font)[0] <= max_w:
            cur = t
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines or [str(text)]


class Canvas:
    def __init__(self, w, h):
        self.img = Image.new("RGB", (w, h), WHITE)
        self.d = ImageDraw.Draw(self.img)
        self.w, self.h = w, h

    def save(self, name):
        p = OUT / name
        self.img.save(p, "PNG", optimize=True)
        self.img.save(DOCS_DIAG / name, "PNG", optimize=True)
        print("OK", name, self.w, "x", self.h)
        return p

    def text_center(self, x, y, text, font, fill=BLACK):
        ww, hh = tw(self.d, text, font)
        self.d.text((x - ww / 2, y - hh / 2), text, font=font, fill=fill)

    def ortho(self, x1, y1, x2, y2, mid=None):
        if mid is None:
            mid = (y1 + y2) / 2
        self.d.line([(x1, y1), (x1, mid), (x2, mid), (x2, y2)], fill=BLACK, width=1)

    def actor(self, cx, cy, label):
        f = F(13, True)
        r = 11
        self.d.ellipse([cx - r, cy - 36, cx + r, cy - 14], outline=BLACK, width=2)
        self.d.line([(cx, cy - 14), (cx, cy + 8)], fill=BLACK, width=2)
        self.d.line([(cx - 16, cy - 4), (cx + 16, cy - 4)], fill=BLACK, width=2)
        self.d.line([(cx, cy + 8), (cx - 12, cy + 30)], fill=BLACK, width=2)
        self.d.line([(cx, cy + 8), (cx + 12, cy + 30)], fill=BLACK, width=2)
        for i, ln in enumerate(wrap(self.d, label, f, 140)):
            ww, hh = tw(self.d, ln, f)
            self.d.text((cx - ww / 2, cy + 34 + i * (hh + 1)), ln, font=f, fill=BLACK)
        return cx, cy + 55

    def oval(self, cx, cy, text, max_w=150, font_size=12):
        f = F(font_size)
        lines = wrap(self.d, text, f, max_w - 24)
        th = sum(tw(self.d, ln, f)[1] + 2 for ln in lines)
        tw_ = max(tw(self.d, ln, f)[0] for ln in lines)
        w = max(tw_ + 28, 88)
        h = max(th + 16, 34)
        x0, y0 = cx - w / 2, cy - h / 2
        self.d.ellipse([x0, y0, x0 + w, y0 + h], fill=WHITE, outline=BLACK, width=2)
        y = y0 + 8
        for ln in lines:
            ww, hh = tw(self.d, ln, f)
            self.d.text((cx - ww / 2, y), ln, font=f, fill=BLACK)
            y += hh + 2
        return (cx, y0), (cx, y0 + h), w, h

    def rect(self, cx, cy, text, w=None, h=28, font_size=12, fill=WHITE):
        f = F(font_size)
        lines = wrap(self.d, text, f, (w or 160) - 14)
        tw_ = max(tw(self.d, ln, f)[0] for ln in lines)
        th = sum(tw(self.d, ln, f)[1] + 1 for ln in lines)
        rw = w or max(tw_ + 18, 80)
        rh = max(h, th + 12)
        x0, y0 = cx - rw / 2, cy - rh / 2
        self.d.rectangle([x0, y0, x0 + rw, y0 + rh], fill=fill, outline=BLACK, width=1)
        y = y0 + (rh - th) / 2
        for ln in lines:
            ww, hh = tw(self.d, ln, f)
            self.d.text((cx - ww / 2, y), ln, font=f, fill=BLACK)
            y += hh + 1
        return (cx, y0), (cx, y0 + rh), rw, rh

    def box_left(self, x, y, text, w=None, h=26, fill=None):
        f = F(11)
        is_dir = text.endswith("/")
        ww = w or (tw(self.d, text, f)[0] + 18)
        hh = h
        fill = fill if fill is not None else (LIGHT if is_dir else WHITE)
        self.d.rectangle([x, y, x + ww, y + hh], fill=fill, outline=BLACK, width=1)
        self.d.text((x + 8, y + (hh - tw(self.d, text, f)[1]) / 2 - 1), text, font=f, fill=BLACK)
        return x + ww / 2, y, y + hh, ww

    def uml_class(self, x, y, w, title, attrs, methods, header_h=22):
        f_t, f_b = F(11, True), F(10)
        rows = list(attrs)
        if attrs and methods:
            rows.append("")
        rows += list(methods)
        line_h = 14
        h = header_h + 6 + line_h * max(len(rows), 1)
        self.d.rectangle([x, y, x + w, y + h], fill=WHITE, outline=BLACK, width=1)
        self.d.rectangle([x, y, x + w, y + header_h], fill=LIGHT, outline=BLACK, width=1)
        ww, hh = tw(self.d, title, f_t)
        self.d.text((x + (w - ww) / 2, y + (header_h - hh) / 2), title, font=f_t, fill=BLACK)
        yy = y + header_h + 3
        for row in rows:
            if row == "":
                self.d.line([(x, yy), (x + w, yy)], fill=BLACK, width=1)
                yy += 3
                continue
            self.d.text((x + 5, yy), row, font=f_b, fill=BLACK)
            yy += line_h
        return x + w / 2, y, x + w / 2, y + h

    def package(self, x, y, w, h, title):
        f = F(11, True)
        tab_w = min(140, max(80, w // 3))
        self.d.rectangle([x, y, x + tab_w, y + 18], fill=PKG, outline=BLACK, width=1)
        self.d.rectangle([x, y + 18, x + w, y + h], fill=PKG, outline=BLACK, width=1)
        self.d.text((x + 6, y + 2), title, font=f, fill=BLACK)

    def include_label(self, x, y, text="«include»"):
        self.d.text((x, y), text, font=F(9), fill=GRAY)


# ---------- Hierarchical UC layout (bottom-up widths) ----------

class UCNode:
    def __init__(self, text, children=None, font_size=12, max_w=140):
        self.text = text
        self.children = children or []
        self.font_size = font_size
        self.max_w = max_w
        self.cx = 0.0
        self.cy = 0.0
        self.w = 0.0
        self.h = 0.0
        self.subtree_w = 0.0


def measure_uc(node: UCNode, gap=18):
    # estimate oval size with a temp canvas
    tmp = Image.new("RGB", (10, 10), WHITE)
    d = ImageDraw.Draw(tmp)
    f = F(node.font_size)
    lines = wrap(d, node.text, f, node.max_w - 24)
    th = sum(tw(d, ln, f)[1] + 2 for ln in lines)
    tw_ = max(tw(d, ln, f)[0] for ln in lines)
    node.w = max(tw_ + 28, 88)
    node.h = max(th + 16, 34)
    if not node.children:
        node.subtree_w = node.w + gap
        return node.subtree_w
    child_w = sum(measure_uc(ch, gap) for ch in node.children)
    node.subtree_w = max(node.w + gap, child_w)
    return node.subtree_w


def place_uc(node: UCNode, left, y, level_gap=130):
    node.cx = left + node.subtree_w / 2
    node.cy = y
    if not node.children:
        return
    cursor = left
    for ch in node.children:
        place_uc(ch, cursor, y + level_gap, level_gap)
        cursor += ch.subtree_w


def draw_uc_tree(c: Canvas, node: UCNode, is_root=False):
    if is_root:
        # root is actor already drawn; only connect children
        for ch in node.children:
            top, bot, _, _ = c.oval(ch.cx, ch.cy, ch.text, max_w=ch.max_w, font_size=ch.font_size)
            c.ortho(node.cx, node.cy, top[0], top[1], mid=node.cy + 18)
            draw_uc_tree(c, ch, is_root=False)
        return
    top, bot, _, _ = c.oval(node.cx, node.cy, node.text, max_w=node.max_w, font_size=node.font_size)
    for ch in node.children:
        ct, cb, _, _ = c.oval(ch.cx, ch.cy, ch.text, max_w=ch.max_w, font_size=ch.font_size)
        c.ortho(bot[0], bot[1], ct[0], ct[1], mid=(bot[1] + ct[1]) / 2)
        draw_uc_tree(c, ch, is_root=False)


def render_actor_tree(name, actor_label, branches, pad=60, level_gap=140, top=70, font_leaf=11):
    """branches: list of (label, [leaf,...] or nested list of (label, children))"""
    root = UCNode(actor_label, font_size=12, max_w=160)

    def build(items, leaf_fs=font_leaf):
        nodes = []
        for it in items:
            if isinstance(it, str):
                nodes.append(UCNode(it, font_size=leaf_fs, max_w=125))
            else:
                label, kids = it
                nodes.append(UCNode(label, build(kids, leaf_fs), font_size=12, max_w=150))
        return nodes

    root.children = build(branches)
    measure_uc(root, gap=22)
    width = int(root.subtree_w + pad * 2)
    depth = 1

    def max_depth(n, d=0):
        if not n.children:
            return d
        return max(max_depth(ch, d + 1) for ch in n.children)

    depth = max_depth(root)
    height = int(top + 80 + depth * level_gap + 80)
    c = Canvas(max(width, 900), max(height, 700))
    ax, ay = c.actor(width / 2 if width > 900 else c.w / 2, top, actor_label)
    # re-center: place around canvas mid
    left = (c.w - root.subtree_w) / 2
    place_uc(root, left, ay + 50, level_gap)
    root.cx, root.cy = ax, ay
    # draw children from actor
    for ch in root.children:
        top_pt, bot_pt, _, _ = c.oval(ch.cx, ch.cy, ch.text, max_w=ch.max_w, font_size=ch.font_size)
        c.ortho(ax, ay, top_pt[0], top_pt[1], mid=ay + 22)
        _draw_descendants(c, ch)
    return c.save(name)


def _draw_descendants(c: Canvas, node: UCNode):
    # node oval already drawn by parent
    # find bottom of this oval again by estimating
    _, bot, _, _ = c.oval(node.cx, node.cy, node.text, max_w=node.max_w, font_size=node.font_size)
    for ch in node.children:
        ct, cb, _, _ = c.oval(ch.cx, ch.cy, ch.text, max_w=ch.max_w, font_size=ch.font_size)
        c.ortho(bot[0], bot[1], ct[0], ct[1], mid=(bot[1] + ct[1]) / 2)
        _draw_descendants(c, ch)


# ===================== USE CASES =====================

def make_use_cases():
    # Full overview — each role as column
    specs = [
        ("Клиент", ["Регистрация/вход", "Бронь стола", "Предзаказ", "Самовывоз", "Мои заказы", "Претензия"]),
        ("Официант", ["Заказ в зале", "Подача блюд", "Управление бронями", "Схема зала", "Претензия"]),
        ("Повар", ["Очередь кухни", "Статус блюда", "Просмотр остатков"]),
        ("Кладовщик", ["Остатки", "Заявка поставщику", "Приёмка партий", "Списание порчи"]),
        ("Бухгалтер", ["Оплата заказа", "Возврат", "Касса", "Отчёты"]),
        ("Управляющий", ["Все заказы", "Согласование закупок", "Меню и цены", "Претензии", "Отчёты", "Обзор смены"]),
        ("Администратор БД", ["Учётные записи", "Роли и права", "Шифрование ПДн", "Копии БД", "Мониторинг", "Аудит / SQL"]),
    ]
    col_w = 280
    width = 80 + len(specs) * col_w
    height = 120 + 6 * 95
    c = Canvas(width, height)
    for i, (label, cases) in enumerate(specs):
        ax = 80 + i * col_w + col_w / 2
        att = c.actor(ax, 55, label)
        for j, t in enumerate(cases):
            y = 200 + j * 90
            top, bot, _, _ = c.oval(ax, y, t, max_w=145, font_size=12)
            c.d.line([(att[0], att[1]), (top[0], top[1])], fill=BLACK, width=1)
    c.save("uc_full.png")

    # DBA hierarchical (like example fig 1–3)
    render_actor_tree(
        "uc_dba.png",
        "Администратор БД",
        [
            ("Управление пользователями", [
                "Создать сотрудника", "Создать клиента", "Сброс пароля",
                "Вкл/выкл учётку", "Расшифровать ПДн", "Фильтр активных",
            ]),
            ("Роли и права", ["Создать роль", "Матрица прав", "Назначить роль"]),
            ("Резервное копирование", [
                "Создать копию", "Фильтр копий", "Архивация", "Скачать", "Восстановить",
            ]),
            ("Шифрование ПДн", [
                "Выбрать алгоритм", "Ротация ключа", "Перешифровать", "История политик",
            ]),
            ("Мониторинг и контроль", [
                "Статистика", "Графики 14 дней", "Журнал аудита",
                "SQL SELECT", "Целостность", "Справочники",
            ]),
        ],
        pad=50,
        level_gap=150,
        font_leaf=11,
    )

    # Zoom: users
    c = Canvas(1500, 980)
    att = c.actor(750, 50, "Администратор БД")
    top, bot, _, _ = c.oval(750, 180, "Управление пользователями", max_w=200, font_size=13)
    c.ortho(att[0], att[1], top[0], top[1], mid=130)
    kids = [
        (220, 340, "Просмотр списка"),
        (480, 340, "Создать сотрудника"),
        (740, 340, "Создать клиента"),
        (1000, 340, "Сброс пароля"),
        (1260, 340, "Вкл / выкл"),
        (350, 520, "Расшифровать ПДн"),
        (650, 520, "Активные / неактивные"),
        (950, 520, "Поиск по логину"),
        (500, 700, "Назначить роль"),
        (850, 700, "Изменить данные"),
    ]
    for x, y, t in kids:
        t1, b1, _, _ = c.oval(x, y, t, max_w=145, font_size=12)
        c.ortho(bot[0], bot[1], t1[0], t1[1], mid=(bot[1] + t1[1]) / 2)
    c.include_label(380, 430, "«extend»")
    c.include_label(560, 430, "«include»")
    c.save("uc_dba_users.png")

    # Zoom: backup + crypto
    c = Canvas(1600, 980)
    att = c.actor(800, 50, "Администратор БД")
    t0, b0, _, _ = c.oval(420, 180, "Резервное копирование", max_w=180, font_size=13)
    t1, b1, _, _ = c.oval(1180, 180, "Шифрование ПДн", max_w=160, font_size=13)
    c.ortho(att[0], att[1], t0[0], t0[1], mid=125)
    c.ortho(att[0], att[1], t1[0], t1[1], mid=125)
    left = [
        (180, 360, "Создать копию"),
        (420, 360, "Фильтр по дате/имени"),
        (660, 360, "Архивация"),
        (250, 540, "Скачать файл"),
        (480, 540, "Восстановить"),
        (700, 540, "Проверка integrity"),
    ]
    right = [
        (980, 360, "AES-256-GCM"),
        (1180, 360, "AES-128-GCM"),
        (1380, 360, "ChaCha20-Poly1305"),
        (1080, 540, "Сменить тип"),
        (1300, 540, "Ротация ключа"),
        (1180, 720, "Перешифровать все ПДн"),
        (1380, 720, "AES-CBC+HMAC"),
    ]
    for x, y, t in left:
        tt, bb, _, _ = c.oval(x, y, t, max_w=135, font_size=12)
        c.ortho(b0[0], b0[1], tt[0], tt[1], mid=(b0[1] + tt[1]) / 2)
    for x, y, t in right:
        tt, bb, _, _ = c.oval(x, y, t, max_w=135, font_size=12)
        c.ortho(b1[0], b1[1], tt[0], tt[1], mid=(b1[1] + tt[1]) / 2)
    c.save("uc_dba_backup_crypto.png")

    role_sets = [
        ("uc_manager.png", "Управляющий", [
            "Обзор смены", "Все заказы", "Брони", "Согласование закупок",
            "Меню и цены", "Претензии", "Отчёты", "Отмена заказа",
        ]),
        ("uc_waiter.png", "Официант", [
            "Схема зала", "Создать заказ", "Добавить блюда", "Подать заказ", "Брони", "Претензия",
        ]),
        ("uc_cook.png", "Повар", [
            "Очередь кухни", "Взять в работу", "Отметить готовность", "Просмотр остатков",
        ]),
        ("uc_storeman.png", "Кладовщик", [
            "Остатки", "Заявка по минимуму", "Приёмка партий", "Списание порчи", "Движения",
        ]),
        ("uc_accountant.png", "Бухгалтер", [
            "Касса", "Принять оплату", "Оформить возврат", "Отчёты",
        ]),
        ("uc_client.png", "Клиент", [
            "Регистрация", "Вход", "Бронь + предзаказ", "Самовывоз", "История заказов", "Претензия",
        ]),
    ]
    for fname, role, cases in role_sets:
        render_actor_tree(
            fname,
            role,
            cases,
            pad=80,
            level_gap=160,
            font_leaf=13,
        )


# ===================== STRUCTURE =====================

def draw_vtree(c, x, y, label, leaves, leaf_indent=160, vgap=34, box_w=None):
    """Root box + recursive vertical children with orthogonal spines (как в примере)."""
    w = box_w or max(120, tw(c.d, label, F(11))[0] + 20)
    _, _, bot, _ = c.box_left(x, y, label, w=w)
    spine = x + 36
    cy = bot + 18
    prev = bot

    def draw_children(parent_x, parent_bot, items, depth):
        nonlocal cy, prev
        sp = parent_x + 36
        child_x = parent_x + leaf_indent
        # reset spine join for this level under parent_bot
        local_prev = parent_bot
        for item in items:
            if isinstance(item, tuple):
                sub_label, sub_leaves = item
                sw = max(120, tw(c.d, sub_label, F(11))[0] + 18)
                _, _, sb, _ = c.box_left(child_x, cy, sub_label, w=sw)
                mid = cy + 13
                c.d.line([(sp, local_prev), (sp, mid), (child_x, mid)], fill=BLACK, width=1)
                local_prev = mid
                cy = sb + 14
                # nest under this folder
                draw_children(child_x, sb, sub_leaves, depth + 1)
            else:
                text = str(item)
                lw = max(100, tw(c.d, text, F(11))[0] + 14)
                _, _, lb, _ = c.box_left(child_x, cy, text, w=lw)
                mid = cy + 13
                c.d.line([(sp, local_prev), (sp, mid), (child_x, mid)], fill=BLACK, width=1)
                local_prev = mid
                cy = lb + (vgap - 26)
        prev = local_prev

    draw_children(x, bot, leaves, 0)
    return cy


def make_structure():
    # Client structural — overview like example
    c = Canvas(1700, 1300)
    draw_vtree(
        c, 40, 30, "web/",
        [
            "package.json",
            "vite.config.js",
            "index.html",
            ("src/", [
                "main.jsx",
                "App.jsx",
                "api.js",
                "store.jsx",
                "format.js",
                "index.css",
                ("components/", ["Layout.jsx", "ui.jsx"]),
                ("pages/", [
                    "Home.jsx",
                    "Menu.jsx",
                    "Booking.jsx",
                    "Pickup.jsx",
                    "Login.jsx",
                    "Cabinet.jsx",
                    ("cabinet/", ["Admin.jsx", "Monitor.jsx", "Panel.jsx", "Orders.jsx", "Ops.jsx"]),
                ]),
            ]),
            ("server/", ["index.js", "db.js", "auth.js", "crypto.js", "schema.sql", "seed.sql"]),
            "data/",
        ],
        leaf_indent=160,
        vgap=32,
    )
    c.save("struct_client.png")

    # Client zoom — pages/cabinet detail
    c = Canvas(1400, 1000)
    draw_vtree(
        c, 60, 40, "src/pages/",
        [
            "Home.jsx",
            "Menu.jsx",
            "Booking.jsx",
            "Pickup.jsx",
            "Login.jsx",
            "Cabinet.jsx",
            ("cabinet/", [
                "Admin.jsx — пользователи, RBAC, копии, шифрование",
                "Monitor.jsx — статистика и графики",
                "Panel.jsx — обзор управляющего",
                "Orders.jsx — заказы / брони",
                "Ops.jsx — зал / кухня / склад / касса",
            ]),
        ],
        leaf_indent=180,
        vgap=40,
    )
    c.save("struct_client_2.png")

    # Server structural
    c = Canvas(1700, 1100)
    draw_vtree(
        c, 40, 30, "web/server/",
        [
            "index.js",
            "db.js",
            "auth.js",
            "crypto.js",
            "schema.sql",
            "seed.sql",
        ],
        leaf_indent=170,
        vgap=40,
    )
    # modules detail on the right
    groups = [
        (520, 40, "auth.js", ["hashPassword()", "createSession()", "tempPassword()", "userByToken()", "loginLocked()"]),
        (520, 320, "crypto.js", ["seal() / unseal()", "ALGORITHMS × 4", "setPolicy()", "describe()"]),
        (520, 580, "db.js", ["openDb()", "createBackup()", "archiveBackup()", "restoreBackup()", "asUser() / audit"]),
        (980, 40, "index.js · операции", ["POST /orders", "serve / cancel", "kitchen status", "bookings", "payments"]),
        (980, 320, "index.js · склад", ["stock spoil", "supply request", "approve", "receive"]),
        (980, 560, "index.js · admin", ["users / roles / reveal", "rbac grants", "backups / archive", "crypto policy", "monitor / sql"]),
        (1340, 200, "schema.sql", ["users 1:1 triggers", "CHECK / FK", "audit triggers", "settings", "views"]),
    ]
    for x, y, title, lines in groups:
        draw_vtree(c, x, y, title, lines, leaf_indent=0, vgap=30)
        # leaf_indent 0 looks wrong — draw manually
    # Fix right side: redraw cleanly
    c = Canvas(1700, 1100)
    draw_vtree(
        c, 40, 40, "server/",
        ["index.js", "db.js", "auth.js", "crypto.js", "schema.sql", "seed.sql"],
        leaf_indent=150,
        vgap=42,
    )

    def module_col(x, y, title, lines):
        _, _, bot, ww = c.box_left(x, y, title, w=230)
        spine = x + 40
        cy = bot + 14
        prev = bot
        for ln in lines:
            _, _, lb, _ = c.box_left(x + 20, cy, ln, w=210)
            mid = cy + 13
            c.d.line([(spine, prev), (spine, mid), (x + 20, mid)], fill=BLACK, width=1)
            prev = mid
            cy = lb + 8
        return cy

    module_col(360, 40, "auth.js", ["hashPassword()", "createSession()", "tempPassword()", "userByToken()"])
    module_col(360, 320, "crypto.js", ["seal() / unseal()", "ALGORITHMS × 4", "setPolicy()", "reencrypt()"])
    module_col(360, 580, "db.js", ["openDb()", "createBackup()", "archiveBackup()", "restoreBackup()"])
    module_col(720, 40, "index.js · заказы", ["POST /orders", "serve / cancel", "kitchen status", "bookings"])
    module_col(720, 320, "index.js · склад", ["stock spoil", "supply request", "approve", "receive"])
    module_col(720, 560, "index.js · admin", ["users / roles / reveal", "backups / archive", "crypto", "monitor / sql"])
    module_col(1080, 80, "маршруты API", [
        "/api/login|register",
        "/api/orders|bookings",
        "/api/stock|supply",
        "/api/payments|claims",
        "/api/admin/users",
        "/api/admin/backups",
        "/api/admin/crypto",
        "/api/admin/monitor",
    ])
    module_col(1400, 200, "schema.sql", ["users 1:1", "CHECK / FK", "audit triggers", "settings", "views"])
    c.save("struct_server.png")


# ===================== CLASS DIAGRAM =====================

def make_classes():
    c = Canvas(2100, 1500)
    c.package(30, 30, 660, 560, "client / React")
    for x, y, w, title, attrs, meth in [
        (50, 70, 200, "StoreProvider", ["me, data, catalog"], ["+ login()", "+ out()", "+ can(perm)", "+ refresh()"]),
        (280, 70, 180, "api", [], ["+ api(path)", "+ download()", "+ getToken()"]),
        (490, 70, 180, "Cabinet", [], ["+ tabsFor(role)", "Dashboard", "Directories"]),
        (50, 280, 200, "AdminUsers", [], ["+ createStaff()", "+ createClient()", "+ resetPassword()", "+ revealPII()", "+ toggleActive()"]),
        (280, 280, 180, "AdminRbac", [], ["+ createRole()", "+ setGrant()"]),
        (490, 280, 180, "AdminCrypto", [], ["+ chooseAlgo()", "+ rotateKey()", "+ reencrypt()"]),
        (50, 500, 200, "AdminBackups", [], ["+ createBackup()", "+ archive()", "+ restore()", "+ filter()"]),
        (280, 500, 180, "AdminMonitor", [], ["+ loadStats()", "charts 14d"]),
        (490, 500, 180, "RestaurantSettings", [], ["+ saveSettings()"]),
    ]:
        c.uml_class(x, y, w, title, attrs, meth)

    c.package(720, 30, 640, 560, "server / Express")
    for x, y, w, title, attrs, meth in [
        (740, 70, 190, "ExpressApp", ["routes"], ["+ need(perm)", "+ state(user)", "+ fail()"]),
        (960, 70, 180, "auth", [], ["+ hashPassword()", "+ checkPassword()", "+ createSession()", "+ tempPassword()"]),
        (1160, 70, 180, "crypto", ["ALGORITHMS"], ["+ seal()", "+ unseal()", "+ setPolicy()"]),
        (740, 290, 190, "db", ["DB_PATH"], ["+ openDb()", "+ createBackup()", "+ archiveBackup()", "+ restoreBackup()"]),
        (960, 290, 180, "AdminAPI", [], ["+ users/reveal", "+ roles", "+ backups", "+ crypto", "+ monitor"]),
        (1160, 290, 180, "OpsAPI", [], ["+ orders", "+ bookings", "+ stock", "+ payments"]),
        (740, 490, 280, "Integrity", [], ["+ integrityChecks()", "+ readOnlyQuery()"]),
    ]:
        c.uml_class(x, y, w, title, attrs, meth)

    c.package(1390, 30, 680, 740, "domain / SQLite")
    for x, y, w, title, attrs in [
        (1410, 70, 160, "User", ["id, login", "role_id", "full_name*", "phone*", "is_active"]),
        (1600, 70, 160, "Role", ["id, code, name"]),
        (1790, 70, 160, "Permission", ["id, code, name"]),
        (1410, 250, 160, "Order", ["channel", "status", "total", "guest_name*"]),
        (1600, 250, 160, "OrderItem", ["qty, price", "cook_status"]),
        (1790, 250, 160, "Reservation", ["starts_at", "ends_at", "status"]),
        (1410, 430, 160, "Payment", ["kind, method", "amount"]),
        (1600, 430, 160, "Ingredient", ["qty, reserved", "min_qty"]),
        (1790, 430, 160, "SupplyRequest", ["status"]),
        (1410, 610, 160, "AuditLog", ["action, entity", "old/new"]),
        (1600, 610, 160, "CryptoPolicy", ["algorithm", "key_version"]),
        (1790, 610, 160, "Setting", ["key, value"]),
    ]:
        c.uml_class(x, y, w, title, attrs, [])

    for a, b in [((250, 220), (830, 200)), ((1050, 220), (1250, 200)), ((1050, 400), (1490, 150))]:
        c.d.line([a, b], fill=BLACK, width=1)
    c.save("class_diagram.png")

    c = Canvas(1700, 1150)
    c.package(40, 40, 1620, 1060, "server services (логика)")
    for x, y, w, title, meth in [
        (70, 90, 230, "AuthService", ["+ login()", "+ register()", "+ logout()", "+ tempPassword()"]),
        (330, 90, 230, "UserAdminService", ["+ createUser()", "+ resetPassword()", "+ toggle()", "+ revealPII()"]),
        (590, 90, 230, "RbacService", ["+ createRole()", "+ setPermission()"]),
        (850, 90, 230, "BackupService", ["+ create()", "+ list(filter)", "+ archive()", "+ restore()"]),
        (1110, 90, 230, "CryptoService", ["+ seal()", "+ unseal()", "+ reencryptAll()"]),
        (1370, 90, 220, "MonitorService", ["+ stats()", "+ series14d()"]),
        (70, 400, 230, "OrderService", ["+ create()", "+ serve()", "+ cancel()"]),
        (330, 400, 230, "KitchenService", ["+ start()", "+ done()"]),
        (590, 400, 230, "BookingService", ["+ create()", "+ arrive()", "+ cancel()"]),
        (850, 400, 230, "StockService", ["+ request()", "+ receive()", "+ spoil()"]),
        (1110, 400, 230, "PaymentService", ["+ pay()", "+ refund()"]),
        (1370, 400, 220, "ReportService", ["+ revenue()", "+ exportCsv()"]),
        (70, 700, 320, "AuditService", ["+ write()", "+ search()", "+ export()"]),
        (430, 700, 320, "IntegrityService", ["+ checks()", "+ pragma()"]),
        (790, 700, 320, "SettingsService", ["+ get()", "+ update()"]),
        (1150, 700, 320, "SessionService", ["+ create()", "+ drop()", "+ restore()"]),
    ]:
        c.uml_class(x, y, w, title, [], meth)
    c.save("class_diagram_2.png")


# ===================== UI SITEMAP =====================

def make_ui():
    def N(c, x, y, text, w=150):
        f = F(11)
        h = 30
        c.d.rectangle([x - w / 2, y - h / 2, x + w / 2, y + h / 2], fill=WHITE, outline=BLACK, width=1)
        ww, hh = tw(c.d, text, f)
        c.d.text((x - ww / 2, y - hh / 2), text, font=f, fill=BLACK)
        return (x, y - h / 2), (x, y + h / 2)

    # Full UI scheme
    c = Canvas(1900, 1250)
    root_t, root_b = N(c, 950, 40, "Главная", 140)
    l1 = [(180, "Меню"), (420, "Бронь"), (660, "Самовывоз"), (950, "Вход"), (1450, "Панель")]
    l1b = []
    for x, t in l1:
        top, bot = N(c, x, 140, t, 150)
        c.ortho(root_b[0], root_b[1], top[0], top[1], mid=90)
        l1b.append(bot)

    for x, t in [(850, "Клиент"), (1050, "Сотрудник")]:
        top, bot = N(c, x, 250, t, 130)
        c.ortho(l1b[3][0], l1b[3][1], top[0], top[1], mid=195)

    roles = [
        (160, "Клиент: заказы"),
        (400, "Официант: зал"),
        (640, "Повар: кухня"),
        (880, "Кладовщик"),
        (1120, "Бухгалтер"),
        (1360, "Управляющий"),
        (1680, "Администратор БД"),
    ]
    rb = []
    for x, t in roles:
        top, bot = N(c, x, 380, t, 170)
        c.ortho(l1b[4][0], l1b[4][1], top[0], top[1], mid=300)
        rb.append(bot)

    for x, t in [(1240, "Обзор"), (1360, "Заказы/брони"), (1480, "Отчёты/меню")]:
        top, bot = N(c, x, 500, t, 130)
        c.ortho(rb[5][0], rb[5][1], top[0], top[1], mid=440)

    dba = [
        (200, "Учётные записи"),
        (430, "Права ролей"),
        (660, "Справочники"),
        (890, "Параметры"),
        (1120, "Мониторинг"),
        (1350, "Копии БД"),
        (1580, "Тип шифрования"),
        (1780, "SQL / Аудит"),
    ]
    db = []
    for x, t in dba:
        top, bot = N(c, x, 620, t, 160)
        c.ortho(rb[6][0], rb[6][1], top[0], top[1], mid=550)
        db.append((x, bot))

    for x, t in [(120, "Создать сотрудника"), (280, "Создать клиента"), (440, "Сброс пароля"), (600, "Расшифровать")]:
        top, bot = N(c, x, 760, t, 140)
        c.ortho(db[0][1][0], db[0][1][1], top[0], top[1], mid=690)

    for x, t in [(1230, "Создать"), (1350, "Архив"), (1470, "Восстановить")]:
        top, bot = N(c, x, 760, t, 120)
        c.ortho(db[5][1][0], db[5][1][1], top[0], top[1], mid=690)

    for x, t in [(1520, "Сменить алгоритм"), (1700, "Перешифровать"), (1620, "AES / ChaCha")]:
        top, bot = N(c, x, 760 if t != "AES / ChaCha" else 880, t, 140)
        c.ortho(db[6][1][0], db[6][1][1], top[0], top[1], mid=690 if t != "AES / ChaCha" else 820)

    for x, t in [(1040, "Статистика"), (1180, "Графики 14д")]:
        top, bot = N(c, x, 760, t, 130)
        c.ortho(db[4][1][0], db[4][1][1], top[0], top[1], mid=690)

    c.save("ui_scheme.png")

    # Zoom DBA UI
    c = Canvas(1700, 1000)
    t0, b0 = N(c, 850, 40, "Панель → Администратор БД", 280)
    items = [
        (120, "Учётные записи"),
        (340, "Права ролей"),
        (560, "Справочники"),
        (780, "Параметры"),
        (1000, "Мониторинг"),
        (1220, "Копии БД"),
        (1440, "Тип шифрования"),
        (1620, "SQL / Аудит"),
    ]
    bots = []
    for x, t in items:
        top, bot = N(c, x, 180, t, 160)
        c.ortho(b0[0], b0[1], top[0], top[1], mid=110)
        bots.append(bot)

    deep = [
        (0, [(40, "Список"), (120, "Создать сотр."), (220, "Создать кли."), (320, "Сброс"), (200, "Reveal ПДн")]),
        (1, [(340, "Создать роль"), (460, "Матрица прав")]),
        (4, [(900, "Статистика"), (1040, "Графики"), (1160, "Аудит")]),
        (5, [(1120, "Создать"), (1240, "Фильтр"), (1360, "Архив"), (1480, "Restore")]),
        (6, [(1380, "Алгоритм"), (1520, "Ротация"), (1620, "Re-encrypt")]),
        (7, [(1550, "SELECT"), (1680, "Целостность")]),
    ]
    # simplify deep rows
    c2_rows = [
        (320, [(80, "Список пользователей"), (280, "Создать сотрудника"), (500, "Создать клиента"),
               (720, "Сброс пароля"), (940, "Расшифровать ПДн"), (1160, "Вкл/выкл")]),
        (480, [(200, "Создать роль"), (420, "Матрица прав"), (640, "Назначить")]),
        (640, [(200, "Статистика"), (420, "Графики 14 дней"), (680, "Журнал аудита"),
               (940, "SQL SELECT"), (1180, "Целостность")]),
        (800, [(200, "Создать копию"), (420, "Фильтр"), (620, "Архивация"),
               (840, "Скачать"), (1060, "Восстановить"),
               (1320, "Сменить алгоритм"), (1540, "Перешифровать")]),
    ]
    parents_y = [bots[0], bots[0], bots[4], bots[5]]
    parent_xs = [120, 120, 1000, 1330]
    for yi, (y, nodes) in enumerate(c2_rows):
        px = parent_xs[yi]
        py = 195
        for x, t in nodes:
            top, bot = N(c, x, y, t, 150)
            c.ortho(px, py, top[0], top[1], mid=(py + top[1]) / 2)
    c.save("ui_scheme_2.png")


# ===================== ARCH / FUNC / TEST / ER =====================

def make_rest():
    c = Canvas(1400, 900)

    def band(y, h, title, lines):
        c.d.rectangle([80, y, 1320, y + h], fill=WHITE, outline=BLACK, width=2)
        c.d.text((100, y + 12), title, font=F(16, True), fill=BLACK)
        yy = y + 42
        for ln in lines:
            c.d.text((120, yy), "• " + ln, font=F(13), fill=BLACK)
            yy += 24

    band(60, 120, "1. Клиент (браузер, React + Vite)", [
        "Страницы меню / брони / самовывоза", "Панель по ролям", "Bearer token в sessionStorage",
    ])
    band(240, 100, "2. HTTP JSON REST  →  :8787", [
        "Прокси Vite /api", "Проверка прав need(perm)",
    ])
    band(400, 140, "3. API Node.js (Express)", [
        "Заказы, склад, касса, админ", "auth.js · crypto.js · db.js",
    ])
    band(600, 140, "4. SQLite horn.sqlite", [
        "Триггеры, CHECK, представления", "VACUUM INTO → data/backups/",
    ])
    for y1, y2 in [(180, 240), (340, 400), (540, 600)]:
        c.d.line([(700, y1), (700, y2)], fill=BLACK, width=2)
    c.save("architecture.png")

    c = Canvas(1600, 1000)
    blocks = [
        (60, 40, "Гостевой контур", ["Меню", "Бронь + предзаказ", "Самовывоз", "ЛК клиента"]),
        (420, 40, "Смена", ["Зал", "Кухня", "Касса", "Брони"]),
        (780, 40, "Склад", ["Остатки", "Заявки", "Приёмка", "Порча"]),
        (1140, 40, "Управление", ["Меню/цены", "Претензии", "Отчёты", "Согласование"]),
        (240, 320, "Администрирование БД", ["Пользователи и роли", "Шифрование", "Копии/архив/restore", "Мониторинг"]),
        (780, 320, "Контроль", ["Аудит", "SQL read-only", "Целостность", "Настройки ресторана"]),
        (420, 600, "СУБД и защита", ["SQLite + триггеры 1:1", "ПДн AES/ChaCha", "Сессии Bearer", "Неизменяемый audit_log"]),
    ]
    for x, y, title, lines in blocks:
        c.d.rectangle([x, y, x + 320, y + 200], outline=BLACK, width=2, fill=WHITE)
        c.d.text((x + 16, y + 12), title, font=F(14, True), fill=BLACK)
        yy = y + 48
        for ln in lines:
            c.d.text((x + 24, yy), "• " + ln, font=F(12), fill=BLACK)
            yy += 28
    c.save("functional.png")

    c = Canvas(1300, 900)
    steps = [
        "1. Модульные проверки auth / crypto / db",
        "2. Интеграционные API-тесты (npm test)",
        "3. Сценарии ролей в UI (Chrome)",
        "4. Негативные: права, занятый стол, порча, SQL write",
        "5. Админ: backup → archive → restore, смена шифра",
        "6. Контроль целостности PRAGMA + integrityChecks",
    ]
    for i, t in enumerate(steps):
        y = 60 + i * 110
        c.d.rectangle([80, y, 900, y + 70], outline=BLACK, width=2, fill=WHITE)
        c.d.text((100, y + 22), t, font=F(14), fill=BLACK)
        if i:
            c.d.line([(120, y - 40), (120, y)], fill=BLACK, width=2)
    c.d.rectangle([960, 200, 1240, 520], outline=BLACK, width=2, fill=LIGHT)
    c.d.text((980, 220), "Артефакты", font=F(14, True), fill=BLACK)
    for i, t in enumerate(["tests/api.test.mjs", "audit_log", "скриншоты UI", "CSV-экспорт"]):
        c.d.text((980, 270 + i * 40), "• " + t, font=F(12), fill=BLACK)
    c.save("testing.png")

    c = Canvas(1800, 1100)
    ents = [
        (40, 40, "roles"), (220, 40, "permissions"), (400, 40, "role_permissions"),
        (620, 40, "users"), (840, 40, "sessions"), (1040, 40, "employees"), (1240, 40, "clients"),
        (40, 220, "dining_tables"), (260, 220, "reservations"), (520, 220, "categories"), (740, 220, "dishes"),
        (960, 220, "ingredients"), (1200, 220, "recipe_items"),
        (40, 420, "orders"), (260, 420, "order_items"), (520, 420, "payments"), (740, 420, "claims"),
        (40, 620, "suppliers"), (260, 620, "supply_requests"), (520, 620, "supplies"), (780, 620, "stock_moves"),
        (40, 820, "audit_log"), (280, 820, "crypto_policies"), (560, 820, "settings"),
    ]
    for x, y, name in ents:
        c.d.rectangle([x, y, x + 160, y + 70], outline=BLACK, width=1, fill=WHITE)
        c.d.line([(x, y + 28), (x + 160, y + 28)], fill=BLACK, width=1)
        c.d.text((x + 10, y + 6), name, font=F(12, True), fill=BLACK)
        c.d.text((x + 10, y + 36), "PK id …", font=F(10), fill=BLACK)
    for a, b in [
        ((700, 75), (840, 75)), ((920, 110), (1120, 110)), ((920, 110), (1320, 110)),
        ((700, 255), (340, 255)), ((820, 290), (820, 420)), ((120, 490), (340, 455)),
        ((600, 490), (600, 455)),
    ]:
        c.d.line([a, b], fill=BLACK, width=1)
    c.save("er_logical.png")


def main():
    make_use_cases()
    make_structure()
    make_classes()
    make_ui()
    make_rest()
    print("ALL DIAGRAMS DONE →", OUT)


if __name__ == "__main__":
    main()
