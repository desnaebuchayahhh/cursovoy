"""Диаграммы для КП The мясо — стиль как в примере (овалы, актёры, прямоугольники)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent / "diagrams"
OUT.mkdir(exist_ok=True)

W, H = 1600, 1100
WHITE = (255, 255, 255)
BLACK = (0, 0, 0)
OVAL = (255, 255, 255)
BOX = (255, 255, 255)
ACTOR_FILL = (255, 255, 255)


def font(size=16, bold=False):
    for name in (
        "times.ttf",
        "timesbd.ttf" if bold else "times.ttf",
        "Times New Roman.ttf",
        "arial.ttf",
        "C:/Windows/Fonts/times.ttf",
        "C:/Windows/Fonts/timesbd.ttf" if bold else "C:/Windows/Fonts/times.ttf",
        "C:/Windows/Fonts/arial.ttf",
    ):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def new_canvas(w=W, h=H):
    img = Image.new("RGB", (w, h), WHITE)
    return img, ImageDraw.Draw(img)


def text_size(draw, text, f):
    box = draw.textbbox((0, 0), text, font=f)
    return box[2] - box[0], box[3] - box[1]


def wrap(draw, text, f, max_w):
    words = text.split()
    lines, cur = [], ""
    for w in words:
        trial = (cur + " " + w).strip()
        if text_size(draw, trial, f)[0] <= max_w:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines or [text]


def oval(draw, cx, cy, text, f, pad_x=18, pad_y=10):
    lines = wrap(draw, text, f, 220)
    tw = max(text_size(draw, ln, f)[0] for ln in lines)
    th = sum(text_size(draw, ln, f)[1] for ln in lines) + 4 * (len(lines) - 1)
    w, h = tw + pad_x * 2, th + pad_y * 2
    w = max(w, 120)
    h = max(h, 40)
    x0, y0 = cx - w // 2, cy - h // 2
    draw.ellipse([x0, y0, x0 + w, y0 + h], fill=OVAL, outline=BLACK, width=2)
    y = y0 + pad_y
    for ln in lines:
        lw, lh = text_size(draw, ln, f)
        draw.text((cx - lw // 2, y), ln, fill=BLACK, font=f)
        y += lh + 4
    return (cx, cy)


def actor(draw, cx, cy, label, f):
    # stick figure
    r = 12
    draw.ellipse([cx - r, cy - 40, cx + r, cy - 40 + 2 * r], outline=BLACK, width=2)
    draw.line([cx, cy - 40 + 2 * r, cx, cy + 10], fill=BLACK, width=2)
    draw.line([cx - 18, cy - 10, cx + 18, cy - 10], fill=BLACK, width=2)
    draw.line([cx, cy + 10, cx - 14, cy + 36], fill=BLACK, width=2)
    draw.line([cx, cy + 10, cx + 14, cy + 36], fill=BLACK, width=2)
    lines = wrap(draw, label, f, 140)
    y = cy + 44
    for ln in lines:
        lw, lh = text_size(draw, ln, f)
        draw.text((cx - lw // 2, y), ln, fill=BLACK, font=f)
        y += lh + 2
    return (cx, cy - 10)


def line(draw, a, b):
    draw.line([a[0], a[1], b[0], b[1]], fill=BLACK, width=1)


def box(draw, x, y, w, h, title, lines, f_title, f_body):
    draw.rectangle([x, y, x + w, y + h], fill=BOX, outline=BLACK, width=2)
    draw.line([x, y + 28, x + w, y + 28], fill=BLACK, width=1)
    tw, th = text_size(draw, title, f_title)
    draw.text((x + (w - tw) / 2, y + 6), title, fill=BLACK, font=f_title)
    yy = y + 34
    for ln in lines:
        draw.text((x + 8, yy), ln, fill=BLACK, font=f_body)
        yy += 16


def folder_node(draw, x, y, w, h, name, f):
    draw.rectangle([x, y, x + w, y + h], outline=BLACK, width=2, fill=WHITE)
    tw, th = text_size(draw, name, f)
    draw.text((x + (w - tw) / 2, y + (h - th) / 2), name, fill=BLACK, font=f)
    return x + w // 2, y + h // 2


def save(img, name):
    path = OUT / name
    img.save(path, "PNG")
    print("saved", path.name)
    return path


# ---------- Use cases ----------
def use_case_full():
    img, d = new_canvas(1800, 1200)
    f = font(14)
    fa = font(15, True)
    actors = {
        "client": actor(d, 120, 200, "Клиент", fa),
        "waiter": actor(d, 120, 450, "Официант", fa),
        "cook": actor(d, 120, 700, "Повар", fa),
        "store": actor(d, 1680, 200, "Кладовщик", fa),
        "acc": actor(d, 1680, 450, "Бухгалтер", fa),
        "mgr": actor(d, 1680, 700, "Управляющий", fa),
        "dba": actor(d, 900, 80, "Администратор БД", fa),
    }
    cases = [
        (400, 180, "Бронирование стола"),
        (400, 280, "Самовывоз"),
        (400, 380, "Просмотр заказов"),
        (400, 480, "Оставить претензию"),
        (650, 220, "Заказ в зале"),
        (650, 320, "Подача блюд"),
        (650, 420, "Управление бронями"),
        (650, 620, "Очередь кухни"),
        (900, 250, "Согласование закупок"),
        (900, 350, "Меню и цены"),
        (900, 450, "Претензии"),
        (900, 550, "Отчёты"),
        (1150, 220, "Склад и приёмка"),
        (1150, 320, "Заявки поставщику"),
        (1150, 520, "Оплата и возврат"),
        (900, 180, "Учётные записи"),
        (1050, 140, "Права ролей"),
        (750, 140, "Резервные копии"),
        (1200, 140, "Шифрование ПДн"),
        (600, 140, "Мониторинг"),
        (1350, 140, "SQL и аудит"),
    ]
    pts = []
    for x, y, t in cases:
        pts.append(oval(d, x, y, t, f))
    # crude associations
    links = [
        (actors["client"], pts[0]),
        (actors["client"], pts[1]),
        (actors["client"], pts[2]),
        (actors["client"], pts[3]),
        (actors["waiter"], pts[4]),
        (actors["waiter"], pts[5]),
        (actors["waiter"], pts[6]),
        (actors["cook"], pts[7]),
        (actors["mgr"], pts[8]),
        (actors["mgr"], pts[9]),
        (actors["mgr"], pts[10]),
        (actors["mgr"], pts[11]),
        (actors["store"], pts[12]),
        (actors["store"], pts[13]),
        (actors["acc"], pts[14]),
        (actors["dba"], pts[15]),
        (actors["dba"], pts[16]),
        (actors["dba"], pts[17]),
        (actors["dba"], pts[18]),
        (actors["dba"], pts[19]),
        (actors["dba"], pts[20]),
    ]
    for a, b in links:
        line(d, a, b)
    return save(img, "uc_full.png")


def use_case_dba():
    img, d = new_canvas(1600, 1200)
    f = font(15)
    fa = font(16, True)
    a = actor(d, 800, 70, "Администратор БД", fa)
    groups = [
        (280, 280, "Управление пользователями"),
        (560, 280, "Роли и права"),
        (840, 280, "Резервное копирование"),
        (1120, 280, "Шифрование"),
        (400, 520, "Мониторинг"),
        (720, 520, "Журнал аудита"),
        (1040, 520, "SQL-консоль"),
        (800, 720, "Справочники и параметры"),
    ]
    tops = []
    for x, y, t in groups:
        tops.append(oval(d, x, y, t, f))
        line(d, a, (x, y - 30))
    detail = [
        (160, 420, "Создать сотрудника"),
        (280, 420, "Создать клиента"),
        (400, 420, "Сброс пароля"),
        (520, 420, "Активные / неактивные"),
        (160, 500, "Расшифровать ПДн"),
        (560, 400, "Создать роль"),
        (700, 400, "Матрица прав"),
        (840, 400, "Создать копию"),
        (980, 400, "Архивация"),
        (1120, 400, "Восстановление"),
        (1260, 400, "Фильтр копий"),
        (1120, 480, "Сменить тип шифрования"),
        (1260, 480, "Ротация ключа"),
        (400, 640, "Графики и статистика"),
        (720, 640, "Поиск по журналу"),
        (1040, 640, "SELECT / WITH"),
        (800, 840, "Столы / категории / поставщики"),
    ]
    for x, y, t in detail:
        oval(d, x, y, t, font(13))
    # include links from parents
    for child in [(160, 420), (280, 420), (400, 420), (520, 420), (160, 500)]:
        line(d, tops[0], child)
    for child in [(560, 400), (700, 400)]:
        line(d, tops[1], child)
    for child in [(840, 400), (980, 400), (1120, 400), (1260, 400)]:
        line(d, tops[2], child)
    for child in [(1120, 480), (1260, 480)]:
        line(d, tops[3], child)
    line(d, tops[4], (400, 640))
    line(d, tops[5], (720, 640))
    line(d, tops[6], (1040, 640))
    line(d, tops[7], (800, 840))
    return save(img, "uc_dba.png")


def use_case_roles():
    specs = [
        ("uc_manager.png", "Управляющий", [
            "Все заказы", "Брони", "Согласование закупок", "Меню", "Претензии", "Отчёты", "Обзор смены"
        ]),
        ("uc_waiter.png", "Официант", [
            "Заказ в зале", "Подача", "Брони", "Претензия", "Схема зала"
        ]),
        ("uc_cook.png", "Повар", [
            "Очередь кухни", "Статус блюда", "Просмотр остатков"
        ]),
        ("uc_storeman.png", "Кладовщик", [
            "Остатки", "Заявка", "Приёмка партий", "Списание порчи"
        ]),
        ("uc_accountant.png", "Бухгалтер", [
            "Оплата", "Возврат", "Касса", "Отчёты"
        ]),
        ("uc_client.png", "Клиент", [
            "Регистрация / вход", "Бронь", "Предзаказ", "Самовывоз", "Мои заказы", "Претензия"
        ]),
    ]
    paths = []
    for fname, role, cases in specs:
        img, d = new_canvas(1200, 900)
        a = actor(d, 600, 80, role, font(16, True))
        n = len(cases)
        for i, t in enumerate(cases):
            x = 180 + (i % 3) * 320
            y = 280 + (i // 3) * 160
            p = oval(d, x, y, t, font(15))
            line(d, a, p)
        paths.append(save(img, fname))
    return paths


# ---------- Structural ----------
def structure_client():
    img, d = new_canvas(1700, 1100)
    f = font(13)
    root = folder_node(d, 40, 40, 160, 36, "web/", font(14, True))
    nodes = [
        (260, 40, "package.json"),
        (260, 90, "vite.config.js"),
        (260, 140, "index.html"),
        (260, 200, "src/"),
        (260, 260, "server/"),
        (260, 320, "tests/"),
        (260, 380, "data/"),
    ]
    pts = []
    for x, y, name in nodes:
        pts.append(folder_node(d, x, y, 180, 34, name, f))
        d.line([root[0] + 80, root[1], x, y + 17], fill=BLACK, width=1)
    src = [
        (520, 40, "main.jsx"),
        (520, 90, "App.jsx"),
        (520, 140, "api.js"),
        (520, 190, "store.jsx"),
        (520, 240, "format.js"),
        (520, 290, "index.css"),
        (520, 350, "components/"),
        (520, 410, "pages/"),
    ]
    for x, y, name in src:
        folder_node(d, x, y, 180, 34, name, f)
        d.line([440, 217, x, y + 17], fill=BLACK, width=1)
    pages = [
        (780, 40, "Home.jsx"),
        (780, 90, "Menu.jsx"),
        (780, 140, "Booking.jsx"),
        (780, 190, "Pickup.jsx"),
        (780, 240, "Login.jsx"),
        (780, 290, "Cabinet.jsx"),
        (780, 360, "cabinet/Admin.jsx"),
        (780, 410, "cabinet/Monitor.jsx"),
        (780, 460, "cabinet/Ops.jsx"),
        (780, 510, "cabinet/Orders.jsx"),
        (780, 560, "cabinet/Panel.jsx"),
    ]
    for x, y, name in pages:
        folder_node(d, x, y, 220, 34, name, f)
        d.line([700, 427, x, y + 17], fill=BLACK, width=1)
    comps = [
        (1100, 350, "Layout.jsx"),
        (1100, 400, "ui.jsx"),
    ]
    for x, y, name in comps:
        folder_node(d, x, y, 160, 34, name, f)
        d.line([700, 367, x, y + 17], fill=BLACK, width=1)
    return save(img, "struct_client.png")


def structure_server():
    img, d = new_canvas(1700, 1100)
    f = font(13)
    root = folder_node(d, 40, 40, 180, 36, "web/server/", font(14, True))
    files = [
        (280, 40, "index.js"),
        (280, 100, "db.js"),
        (280, 160, "auth.js"),
        (280, 220, "crypto.js"),
        (280, 280, "schema.sql"),
        (280, 340, "seed.sql"),
    ]
    for x, y, name in files:
        folder_node(d, x, y, 180, 34, name, f)
        d.line([root[0] + 90, root[1], x, y + 17], fill=BLACK, width=1)
    groups = [
        (560, 40, 320, 220, "API /auth", [
            "POST /api/login",
            "POST /api/register",
            "POST /api/logout",
            "GET  /api/me",
            "GET  /api/state",
        ]),
        (560, 290, 320, 260, "API /orders & hall", [
            "POST /api/orders",
            "POST /api/orders/:id/serve",
            "POST /api/orders/:id/cancel",
            "POST /api/bookings",
            "POST /api/payments",
        ]),
        (920, 40, 360, 300, "API /admin", [
            "users, roles, reveal, reset",
            "rbac, tables, sql, audit",
            "backups, archive, restore",
            "crypto, monitor",
            "refs, settings",
        ]),
        (920, 370, 360, 220, "Безопасность", [
            "Bearer sessions",
            "RBAC permissions",
            "PII seal/unseal",
            "audit_log + triggers",
        ]),
        (560, 580, 320, 180, "СУБД SQLite", [
            "horn.sqlite",
            "VACUUM INTO backups",
            "schema v5 + seed",
        ]),
    ]
    ft, fb = font(14, True), font(13)
    for x, y, w, h, title, lines in groups:
        box(d, x, y, w, h, title, lines, ft, fb)
        d.line([460, 57, x, y + 20], fill=BLACK, width=1)
    return save(img, "struct_server.png")


# ---------- Class diagram ----------
def class_diagram():
    img, d = new_canvas(1800, 1200)
    ft, fb = font(13, True), font(12)
    classes = [
        (40, 40, 260, 200, "StoreProvider", ["+ me, data, catalog", "+ login()", "+ run()", "+ refresh()", "+ can(perm)"]),
        (340, 40, 260, 180, "api", ["+ api(path)", "+ download()", "+ getToken()"]),
        (640, 40, 280, 220, "Cabinet", ["+ tabsFor(role)", "+ Dashboard", "+ AdminUsers", "+ AdminMonitor", "+ AdminBackups"]),
        (960, 40, 280, 200, "AdminCrypto", ["+ algorithms[]", "+ reencrypt()", "+ rotateKey"]),
        (1280, 40, 280, 200, "AdminUsers", ["+ createStaff()", "+ createClient()", "+ resetPassword()", "+ revealPII()"]),
        (40, 320, 280, 220, "ExpressApp", ["+ need(perm)", "+ state(user)", "+ route()", "+ fail()"]),
        (360, 320, 280, 220, "auth", ["+ hashPassword()", "+ createSession()", "+ tempPassword()", "+ userByToken()"]),
        (680, 320, 280, 220, "crypto", ["+ seal()", "+ unseal()", "+ ALGORITHMS", "+ setPolicy()"]),
        (1000, 320, 280, 220, "db", ["+ openDb()", "+ createBackup()", "+ archiveBackup()", "+ restoreBackup()"]),
        (1320, 320, 280, 180, "Integrity", ["+ integrityChecks()", "+ readOnlyQuery()"]),
        (360, 600, 280, 200, "User", ["id, login, role", "full_name(enc)", "phone(enc)", "is_active"]),
        (680, 600, 280, 180, "Order", ["channel, status", "total, guest_name", "table_id"]),
        (1000, 600, 280, 180, "Reservation", ["starts_at, ends_at", "guests, status"]),
        (1320, 600, 280, 180, "Payment", ["kind, method", "amount, refund_of"]),
    ]
    for x, y, w, h, title, lines in classes:
        box(d, x, y, w, h, title, lines, ft, fb)
    # associations
    links = [
        ((170, 240), (180, 320)),
        ((470, 220), (500, 320)),
        ((780, 260), (500, 320)),
        ((180, 540), (500, 600)),
        ((500, 540), (820, 600)),
        ((820, 540), (1140, 600)),
        ((1140, 540), (1460, 600)),
        ((500, 540), (500, 600)),
    ]
    for a, b in links:
        d.line([a[0], a[1], b[0], b[1]], fill=BLACK, width=1)
    return save(img, "class_diagram.png")


# ---------- UI scheme ----------
def ui_scheme():
    img, d = new_canvas(1600, 1100)
    f = font(14)
    ft = font(15, True)
    # sitemap boxes
    pages = [
        (700, 40, "Главная /"),
        (200, 160, "Меню"),
        (500, 160, "Бронь"),
        (800, 160, "Самовывоз"),
        (1100, 160, "Вход"),
        (1400, 160, "Панель"),
        (200, 360, "Кабинет клиента"),
        (500, 360, "Зал / Заказы"),
        (800, 360, "Кухня"),
        (1100, 360, "Склад"),
        (1400, 360, "Касса"),
        (500, 560, "Обзор смены"),
        (800, 560, "Отчёты"),
        (1100, 560, "Учётные записи"),
        (1400, 560, "Мониторинг"),
        (800, 760, "Резервные копии"),
        (1100, 760, "Тип шифрования"),
        (1400, 760, "Права ролей"),
    ]
    pts = {}
    for x, y, name in pages:
        pts[name] = folder_node(d, x - 90, y, 180, 40, name, f if name != "Главная /" else ft)
    edges = [
        ("Главная /", "Меню"),
        ("Главная /", "Бронь"),
        ("Главная /", "Самовывоз"),
        ("Главная /", "Вход"),
        ("Вход", "Панель"),
        ("Панель", "Кабинет клиента"),
        ("Панель", "Зал / Заказы"),
        ("Панель", "Кухня"),
        ("Панель", "Склад"),
        ("Панель", "Касса"),
        ("Панель", "Обзор смены"),
        ("Панель", "Отчёты"),
        ("Панель", "Учётные записи"),
        ("Панель", "Мониторинг"),
        ("Панель", "Резервные копии"),
        ("Панель", "Тип шифрования"),
        ("Панель", "Права ролей"),
    ]
    for a, b in edges:
        line(d, pts[a], pts[b])
    return save(img, "ui_scheme.png")


# ---------- Architecture / functional / test ----------
def architecture():
    img, d = new_canvas(1400, 900)
    ft, fb = font(15, True), font(14)
    box(d, 100, 60, 1200, 80, "Клиент (React + Vite)", ["Браузер: меню, бронь, самовывоз, панель ролей"], ft, fb)
    box(d, 100, 220, 1200, 100, "HTTP / JSON REST", ["Bearer token · прокси Vite → :8787"], ft, fb)
    box(d, 100, 400, 560, 160, "API Node.js (Express)", ["RBAC, заказы, склад, админ", "crypto / auth / audit"], ft, fb)
    box(d, 740, 400, 560, 160, "SQLite (horn.sqlite)", ["триггеры, CHECK, представления", "VACUUM INTO → backups/"], ft, fb)
    d.line([700, 140, 700, 220], fill=BLACK, width=2)
    d.line([700, 320, 380, 400], fill=BLACK, width=2)
    d.line([700, 320, 1020, 400], fill=BLACK, width=2)
    d.line([660, 480, 740, 480], fill=BLACK, width=2)
    return save(img, "architecture.png")


def functional():
    img, d = new_canvas(1500, 1000)
    ft, fb = font(14, True), font(13)
    blocks = [
        (80, 40, 400, 140, "Гостевой контур", ["Меню", "Бронь + предзаказ", "Самовывоз", "ЛК клиента"]),
        (560, 40, 400, 140, "Операционный контур", ["Зал", "Кухня", "Касса", "Брони"]),
        (1040, 40, 400, 140, "Складской контур", ["Остатки", "Заявки", "Приёмка", "Порча"]),
        (80, 260, 400, 140, "Управление", ["Меню/цены", "Претензии", "Отчёты", "Согласование"]),
        (560, 260, 400, 140, "Администрирование БД", ["Пользователи", "Роли", "Копии", "Шифрование"]),
        (1040, 260, 400, 140, "Контроль", ["Аудит", "Мониторинг", "Целостность", "SQL read-only"]),
        (320, 480, 860, 160, "СУБД и защита", ["SQLite + триггеры 1:1", "ПДн: AES/ChaCha", "Сессии Bearer", "Журнал audit_log"], ft, fb),
    ]
    for item in blocks:
        box(d, *item[:6], ft, fb) if len(item) == 6 else box(d, *item[:6], item[6], item[7] if len(item) > 7 else fb)
    # fix last call - redo simply
    img, d = new_canvas(1500, 1000)
    for x, y, w, h, title, lines in [
        (80, 40, 400, 140, "Гостевой контур", ["Меню", "Бронь + предзаказ", "Самовывоз", "ЛК клиента"]),
        (560, 40, 400, 140, "Операционный контур", ["Зал", "Кухня", "Касса", "Брони"]),
        (1040, 40, 400, 140, "Складской контур", ["Остатки", "Заявки", "Приёмка", "Порча"]),
        (80, 260, 400, 140, "Управление", ["Меню/цены", "Претензии", "Отчёты", "Согласование"]),
        (560, 260, 400, 140, "Администрирование БД", ["Пользователи", "Роли", "Копии", "Шифрование"]),
        (1040, 260, 400, 140, "Контроль", ["Аудит", "Мониторинг", "Целостность", "SQL read-only"]),
        (320, 480, 860, 180, "СУБД и защита", ["SQLite + триггеры 1:1", "ПДн: AES/ChaCha", "Сессии Bearer", "Журнал audit_log"]),
    ]:
        box(d, x, y, w, h, title, lines, ft, fb)
    return save(img, "functional.png")


def testing_scheme():
    img, d = new_canvas(1400, 900)
    ft, fb = font(14, True), font(13)
    steps = [
        (100, 80, "1. Модульные проверки auth/crypto/db"),
        (100, 200, "2. Интеграционные API-тесты (npm test)"),
        (100, 320, "3. Сценарии ролей в UI"),
        (100, 440, "4. Негативные: права, занятый стол, порча"),
        (100, 560, "5. Админ: бэкап, restore, смена шифра"),
        (100, 680, "6. Контроль целостности PRAGMA + checks"),
    ]
    prev = None
    for x, y, t in steps:
        folder_node(d, x, y, 900, 50, t, ft)
        if prev:
            d.line([x + 40, prev + 50, x + 40, y], fill=BLACK, width=2)
        prev = y
    box(d, 1050, 200, 280, 280, "Артефакты", ["tests/api.test.mjs", "журнал аудита", "скриншоты UI", "CSV-экспорт"], ft, fb)
    return save(img, "testing.png")


def er_logical():
    img, d = new_canvas(1800, 1200)
    ft, fb = font(12, True), font(11)
    ents = [
        (40, 40, "roles", ["id", "code", "name"]),
        (280, 40, "users", ["id", "login", "role_id", "full_name*", "phone*"]),
        (560, 40, "employees", ["id", "user_id 1:1"]),
        (800, 40, "clients", ["id", "user_id 1:1"]),
        (1040, 40, "dining_tables", ["id", "number", "zone", "seats"]),
        (1280, 40, "reservations", ["id", "client_id", "table_id", "starts_at"]),
        (40, 280, "categories", ["id", "code", "name"]),
        (280, 280, "dishes", ["id", "category_id", "price"]),
        (560, 280, "ingredients", ["id", "qty", "min_qty"]),
        (800, 280, "orders", ["id", "channel", "status", "total"]),
        (1080, 280, "order_items", ["id", "order_id", "dish_id"]),
        (1360, 280, "payments", ["id", "order_id", "amount"]),
        (40, 520, "suppliers", ["id", "name", "inn"]),
        (280, 520, "supply_requests", ["id", "status"]),
        (560, 520, "supplies", ["id", "ingredient_id"]),
        (800, 520, "audit_log", ["id", "action", "entity"]),
        (1080, 520, "crypto_policies", ["algorithm", "key_version"]),
        (1360, 520, "settings", ["key", "value"]),
        (40, 760, "permissions", ["id", "code"]),
        (280, 760, "role_permissions", ["role_id", "permission_id"]),
        (560, 760, "sessions", ["token_hash", "expires_at"]),
        (800, 760, "claims", ["order_id", "rating", "status"]),
        (1080, 760, "stock_moves", ["kind", "qty"]),
    ]
    for x, y, title, lines in ents:
        box(d, x, y, 220, 120, title, lines, ft, fb)
    return save(img, "er_logical.png")


if __name__ == "__main__":
    use_case_full()
    use_case_dba()
    use_case_roles()
    structure_client()
    structure_server()
    class_diagram()
    ui_scheme()
    architecture()
    functional()
    testing_scheme()
    er_logical()
    print("done", OUT)
