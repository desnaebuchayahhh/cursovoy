# -*- coding: utf-8 -*-
"""Схемы пояснительной записки в оформлении примера: цепочка, ER, дерево функций, крупные классы."""
from __future__ import annotations

import gen_drawio as g


def _arrow(d, src, dst):
    i = d.nid()
    style = (
        "endArrow=block;html=1;rounded=0;strokeWidth=1;strokeColor=#000000;"
        "exitX=1;exitY=0.5;entryX=0;entryY=0.5;fontFamily=Arial;fontSize=12;"
    )
    d.add(
        f'<mxCell id="{i}" value="" style="{style}" edge="1" parent="1" source="{src}" target="{dst}">'
        f'<mxGeometry relative="1" as="geometry"/></mxCell>'
    )


def arch():
    d = g.Diagram("Архитектура")
    boxes = [
        (40, 70, 130, 54, "Браузер"),
        (230, 70, 130, 54, "React"),
        (420, 70, 140, 54, "REST API"),
        (620, 70, 140, 54, "Node.js"),
        (830, 40, 160, 50, "SQLite"),
    ]
    ids = []
    for x, y, w, h, t in boxes:
        i, *_ = d.rect(x, y, w, h, t, font=14, bold=True)
        ids.append(i)
    for a, b in zip(ids, ids[1:]):
        _arrow(d, a, b)
    files, *_ = d.rect(830, 120, 160, 50, "Файлы копий", font=14, bold=True)
    _arrow(d, ids[3], files)
    d.save("note_arch.drawio")


def entity(d, x, y, title, fields):
    w, head = 168, 26
    h = head + 16 * max(len(fields), 1) + 10
    i = d.nid()
    x, y = int(x), int(y)
    d._track(x, y, w, h)
    d.add(
        f'<mxCell id="{i}" value="{g.esc(title)}" style="swimlane;fontStyle=1;align=center;startSize={head};'
        f'html=1;whiteSpace=wrap;fillColor=#ffffff;strokeColor=#000000;fontFamily=Arial;fontSize=12;" '
        f'vertex="1" parent="1"><mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>'
    )
    body = d.nid()
    text = "&#xa;".join(g.esc(f) for f in fields)
    d.add(
        f'<mxCell id="{body}" value="{text}" style="text;strokeColor=none;fillColor=none;align=left;'
        f'verticalAlign=top;spacingLeft=6;whiteSpace=wrap;html=1;fontFamily=Arial;fontSize=11;" '
        f'vertex="1" parent="{i}"><mxGeometry y="{head}" width="{w}" height="{h - head}" as="geometry"/></mxCell>'
    )
    return i, (x, y, w, h)


def rel(d, a, b, label=""):
    d.link(a, b, label=label)


def _vlink(d, src, dst):
    i = d.nid()
    style = (
        "endArrow=none;html=1;rounded=0;strokeWidth=1;strokeColor=#000000;"
        "exitX=0.5;exitY=1;entryX=0.5;entryY=0;fontFamily=Arial;fontSize=11;"
    )
    d.add(
        f'<mxCell id="{i}" value="" style="{style}" edge="1" parent="1" source="{src}" target="{dst}">'
        f'<mxGeometry relative="1" as="geometry"/></mxCell>'
    )


def _hlink(d, src, dst):
    i = d.nid()
    style = (
        "endArrow=none;html=1;rounded=0;strokeWidth=1;strokeColor=#000000;"
        "exitX=1;exitY=0.5;entryX=0;entryY=0.5;fontFamily=Arial;fontSize=11;"
    )
    d.add(
        f'<mxCell id="{i}" value="" style="{style}" edge="1" parent="1" source="{src}" target="{dst}">'
        f'<mxGeometry relative="1" as="geometry"/></mxCell>'
    )


def er_users():
    d = g.Diagram("Логическая модель: пользователи")
    roles, _ = entity(d, 30, 30, "roles", ["PK id", "code", "name"])
    rp, _ = entity(d, 250, 30, "role_permissions", ["PK role_id", "PK permission_id"])
    perms, _ = entity(d, 470, 30, "permissions", ["PK id", "code", "name"])
    users, _ = entity(d, 30, 230, "users", ["PK id", "login", "role_id", "full_name*", "is_active"])
    sess, _ = entity(d, 250, 230, "sessions", ["PK id", "user_id", "token_hash"])
    emp, _ = entity(d, 30, 450, "employees", ["PK id", "user_id", "hired_at"])
    cli, _ = entity(d, 250, 450, "clients", ["PK id", "user_id", "preferences"])
    _hlink(d, roles, rp)
    _hlink(d, rp, perms)
    _vlink(d, roles, users)
    _hlink(d, users, sess)
    _vlink(d, users, emp)
    _hlink(d, users, cli)
    d.save("note_er_users.drawio")


def er_orders():
    d = g.Diagram("Логическая модель: заказы")
    tables, _ = entity(d, 40, 40, "dining_tables", ["PK id", "number", "zone", "seats"])
    res, _ = entity(d, 280, 40, "reservations", ["PK id", "table_id", "client_id", "starts_at", "status"])
    orders, _ = entity(d, 40, 220, "orders", ["PK id", "channel", "table_id", "status", "total"])
    items, _ = entity(d, 280, 220, "order_items", ["PK id", "order_id", "dish_id", "qty", "price"])
    dishes, _ = entity(d, 520, 220, "dishes", ["PK id", "code", "name", "price"])
    cats, _ = entity(d, 520, 40, "categories", ["PK id", "code", "name"])
    pay, _ = entity(d, 40, 420, "payments", ["PK id", "order_id", "kind", "amount"])
    claims, _ = entity(d, 280, 420, "claims", ["PK id", "order_id", "rating", "status"])
    rel(d, tables, res)
    rel(d, tables, orders)
    rel(d, orders, items)
    rel(d, dishes, items)
    rel(d, cats, dishes)
    rel(d, orders, pay)
    rel(d, orders, claims)
    d.save("note_er_orders.drawio")


def physical():
    d = g.Diagram("Физическая модель")
    users, _ = entity(d, 30, 30, "users", ["id INTEGER PK", "login TEXT UQ", "role_id INTEGER FK", "full_name TEXT", "is_active INTEGER"])
    orders, _ = entity(d, 250, 30, "orders", ["id INTEGER PK", "channel TEXT", "table_id INTEGER FK", "status TEXT", "total NUMERIC"])
    items, _ = entity(d, 470, 30, "order_items", ["id INTEGER PK", "order_id INTEGER FK", "dish_id INTEGER FK", "qty INTEGER", "price NUMERIC"])
    pay, _ = entity(d, 250, 230, "payments", ["id INTEGER PK", "order_id INTEGER FK", "kind TEXT", "amount NUMERIC"])
    rel(d, orders, items)
    rel(d, orders, pay)
    d.save("note_phys.drawio")


def classes():
    sheets = {
        "note_class_client.drawio": [
            (30, 40, 240, "StoreProvider", ["me, data, catalog"], ["+ login()", "+ can(perm)", "+ refresh()"]),
            (300, 40, 220, "api", ["token"], ["+ api(path)", "+ download()"]),
            (30, 220, 240, "AdminUsers", [], ["+ createStaff()", "+ revealPII()", "+ resetPassword()"]),
            (300, 220, 240, "AdminBackups", [], ["+ create()", "+ archive()", "+ restore()"]),
            (30, 420, 240, "AdminCrypto", [], ["+ chooseAlgo()", "+ reencrypt()"]),
            (300, 420, 240, "Cabinet", ["role"], ["+ tabsFor(role)"]),
        ],
        "note_class_server.drawio": [
            (30, 40, 240, "ExpressApp", ["routes"], ["+ need(perm)", "+ state()"]),
            (300, 40, 240, "auth", [], ["+ hashPassword()", "+ createSession()"]),
            (30, 230, 240, "crypto", ["ALGORITHMS"], ["+ seal()", "+ unseal()"]),
            (300, 230, 240, "db", ["DB_PATH"], ["+ openDb()", "+ createBackup()"]),
            (30, 430, 240, "AdminAPI", [], ["+ users", "+ backups", "+ monitor"]),
            (300, 430, 240, "OpsAPI", [], ["+ orders", "+ stock", "+ payments"]),
        ],
        "note_class_domain.drawio": [
            (30, 40, 200, "User", ["id, login", "role_id", "full_name*", "is_active"], []),
            (260, 40, 200, "Role", ["id, code, name"], []),
            (30, 220, 200, "Order", ["channel", "status", "total"], []),
            (260, 220, 200, "OrderItem", ["qty, price", "cook_status"], []),
            (30, 390, 200, "Payment", ["kind, amount"], []),
            (260, 390, 200, "CryptoPolicy", ["algorithm", "key_version"], []),
        ],
    }
    for name, items in sheets.items():
        d = g.Diagram(name)
        for args in items:
            d.uml(*args)
        d.save(name)


def functional():
    parts = [
        (
            "note_func.drawio",
            [
                ("Клиент", ["Меню", "Бронь", "Самовывоз", "Мои заказы", "Претензия"]),
                ("Официант", ["Схема зала", "Создать заказ", "Подать блюда", "Брони"]),
                ("Повар", ["Очередь кухни", "Статус блюда", "Остатки"]),
                ("Кладовщик", ["Остатки", "Заявка", "Приёмка", "Порча"]),
            ],
        ),
        (
            "note_func_2.drawio",
            [
                ("Бухгалтер", ["Касса", "Оплата", "Возврат", "Отчёты"]),
                ("Управляющий", ["Заказы", "Меню и цены", "Претензии", "Отчёты"]),
                ("Администратор БД", ["Учётные записи", "Права", "Копии БД", "Шифрование", "Мониторинг"]),
            ],
        ),
    ]
    for name, branches in parts:
        d = g.Diagram(name)
        g.draw_tree(d, ("The мясо", branches), 24, 24, gap=22, row=70)
        d.save(name)


def main():
    arch()
    er_users()
    er_orders()
    physical()
    classes()
    functional()
    for n in [
        "note_arch",
        "note_er_users",
        "note_er_orders",
        "note_phys",
        "note_class_client",
        "note_class_server",
        "note_class_domain",
        "note_func",
        "note_func_2",
    ]:
        g.export_png(g.OUT / f"{n}.drawio", f"{n}.png")


if __name__ == "__main__":
    main()
