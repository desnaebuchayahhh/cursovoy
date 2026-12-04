# -*- coding: utf-8 -*-
"""Скриншоты каждого окна «The мясо» для руководства пользователя."""
from __future__ import annotations

import json
import re
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

OUT = Path(r"D:\CURSOVOY\_docs_build\screens")
OUT.mkdir(parents=True, exist_ok=True)
BASE = "http://localhost:5173"
API = "http://127.0.0.1:8787"
PASSWORD = "Horn123!"


def token(login: str) -> str:
    req = urllib.request.Request(
        API + "/api/login",
        data=json.dumps({"login": login, "password": PASSWORD}).encode(),
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=15) as res:
        return json.loads(res.read().decode())["token"]


def shot(page, name: str):
    path = OUT / name
    page.screenshot(path=str(path), full_page=False)
    print("shot", name)


def click_tab(page, label: str):
    page.get_by_role("button", name=re.compile(rf"^{re.escape(label)}(\s|$)")).first.click()
    page.wait_for_timeout(500)


def enter(page, login: str):
    t = token(login)
    page.goto(BASE + "/login", wait_until="networkidle")
    page.evaluate("(tok) => sessionStorage.setItem('myaso-token', tok)", t)
    page.goto(BASE + "/cabinet", wait_until="networkidle")
    page.wait_for_timeout(700)


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge", headless=True)
        page = browser.new_page(viewport={"width": 1440, "height": 900})

        page.goto(BASE + "/", wait_until="networkidle")
        page.wait_for_timeout(400)
        shot(page, "01-home.png")

        page.goto(BASE + "/menu", wait_until="networkidle")
        page.wait_for_timeout(300)
        shot(page, "02-menu.png")

        page.goto(BASE + "/booking", wait_until="networkidle")
        page.wait_for_timeout(300)
        shot(page, "03-booking.png")

        page.goto(BASE + "/pickup", wait_until="networkidle")
        page.wait_for_timeout(300)
        shot(page, "04-pickup.png")

        page.goto(BASE + "/login", wait_until="networkidle")
        page.wait_for_timeout(300)
        shot(page, "05-login.png")
        page.get_by_role("button", name=re.compile("Регистрация")).click()
        page.wait_for_timeout(300)
        shot(page, "06-register.png")

        enter(page, "client")
        shot(page, "07-client.png")

        enter(page, "waiter")
        shot(page, "08-waiter-home.png")
        click_tab(page, "Зал")
        shot(page, "09-waiter-hall.png")
        page.get_by_role("button", name=re.compile(r"свободен")).first.click()
        page.wait_for_timeout(400)
        shot(page, "10-waiter-new-order.png")
        click_tab(page, "Заказы")
        shot(page, "11-waiter-orders.png")
        click_tab(page, "Брони")
        shot(page, "12-waiter-bookings.png")

        enter(page, "cook")
        shot(page, "13-cook-home.png")
        click_tab(page, "Кухня")
        shot(page, "14-cook-kitchen.png")
        click_tab(page, "Заказы")
        shot(page, "15-cook-orders.png")

        enter(page, "storeman")
        shot(page, "16-store-home.png")
        click_tab(page, "Склад")
        shot(page, "17-store-stock.png")

        enter(page, "accountant")
        shot(page, "18-acc-home.png")
        click_tab(page, "Касса")
        shot(page, "19-acc-cash.png")
        click_tab(page, "Заказы")
        shot(page, "20-acc-orders.png")
        click_tab(page, "Отчёты")
        shot(page, "21-acc-reports.png")

        enter(page, "manager")
        shot(page, "22-mgr-home.png")
        click_tab(page, "Заказы")
        shot(page, "23-mgr-orders.png")
        click_tab(page, "Брони")
        shot(page, "24-mgr-bookings.png")
        click_tab(page, "Склад")
        shot(page, "25-mgr-stock.png")
        click_tab(page, "Меню")
        shot(page, "26-mgr-menu.png")
        click_tab(page, "Претензии")
        shot(page, "27-mgr-claims.png")
        click_tab(page, "Отчёты")
        shot(page, "28-mgr-reports.png")

        enter(page, "dba")
        shot(page, "29-dba-home.png")
        for label, name in [
            ("Учётные записи", "30-dba-users.png"),
            ("Права ролей", "31-dba-rbac.png"),
            ("Справочники", "32-dba-refs.png"),
            ("Параметры", "33-dba-settings.png"),
            ("Мониторинг", "34-dba-monitor.png"),
            ("Обзор БД", "35-dba-overview.png"),
            ("Таблицы", "36-dba-tables.png"),
            ("SQL", "37-dba-sql.png"),
            ("Журнал аудита", "38-dba-audit.png"),
            ("Резервные копии", "39-dba-backups.png"),
            ("Тип шифрования", "40-dba-crypto.png"),
        ]:
            click_tab(page, label)
            shot(page, name)

        browser.close()
    print("ALL SHOTS", OUT)


if __name__ == "__main__":
    main()
