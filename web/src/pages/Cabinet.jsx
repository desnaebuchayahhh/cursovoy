import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { Tabs } from "../components/ui";
import { ACTIVE, ROLE_TITLES, isKitchenNow } from "../format";
import { useStore } from "../store";
import { AdminAudit, AdminBackups, AdminCrypto, AdminOverview, AdminRbac, AdminSql, AdminTables, AdminUsers } from "./cabinet/Admin";
import { BookingsTab, ClaimsTab, GuestTab, MenuTab, ReportsTab, StockTab } from "./cabinet/Ops";
import { CashTab, HallTab, KitchenTab, OrdersTab } from "./cabinet/Orders";
import { AdminMonitor } from "./cabinet/Monitor";
import { Dashboard, Directories, RestaurantSettings } from "./cabinet/Panel";

function tabsFor(me, can, data, openHall) {
  const orders = data?.orders || [];
  const active = orders.filter((o) => ACTIVE.includes(o.status));
  const tabs = [];
  const add = (group, id, label, el, key, count) => tabs.push({ group, id, label, el, key, count });

  if (me.role === "client") {
    add("guest", "guest", "Мои заказы и брони", <GuestTab />);
    return tabs;
  }
  add("Смена", "home", "Обзор", null);
  if (can("orders.hall")) add("Смена", "hall", "Зал", <HallTab />, "o");
  if (can("kitchen.work"))
    add(
      "Смена",
      "kitchen",
      "Кухня",
      <KitchenTab />,
      "k",
      active.filter((o) => isKitchenNow(o)).flatMap((o) => o.lines).filter((l) => l.cookStatus !== "готов").length
    );
  if (can("payments.pay")) add("Смена", "cash", "Касса", <CashTab />, "p", orders.filter((o) => o.status === "подан").length);
  if (can("orders.view_all")) add("Смена", "orders", "Заказы", <OrdersTab onOpenHall={openHall} />, "z", active.length);
  if (can("bookings.manage")) add("Смена", "bookings", "Брони", <BookingsTab />, "n");
  if (can("stock.view") || can("supply.approve"))
    add("Смена", "stock", "Склад и закупки", <StockTab />, "i", data?.stock?.requests.filter((r) => r.status === (can("supply.approve") ? "ждёт" : "согласована")).length);
  if (can("menu.manage")) add("Смена", "menu", "Меню", <MenuTab />, "m");
  if (can("claims.resolve")) add("Смена", "claims", "Претензии", <ClaimsTab />, "c", data?.claims?.filter((c) => c.status === "новая").length);
  if (can("reports.view")) add("Смена", "reports", "Отчёты", <ReportsTab />, "r");
  if (can("admin.users")) {
    add("База данных", "users", "Учётные записи", <AdminUsers />, "u");
    add("База данных", "rbac", "Права ролей", <AdminRbac />);
  }
  if (can("admin.db")) {
    add("База данных", "refs", "Справочники", <Directories />);
    add("База данных", "settings", "Параметры", <RestaurantSettings />);
    add("База данных", "monitor", "Мониторинг", <AdminMonitor />);
    add("База данных", "overview", "Обзор БД", <AdminOverview />);
    add("База данных", "tables", "Таблицы", <AdminTables />, "t");
    add("База данных", "sql", "SQL", <AdminSql />);
    add("База данных", "audit", "Журнал аудита", <AdminAudit />, "j");
    add("База данных", "backups", "Резервные копии", <AdminBackups />, "b");
    add("База данных", "crypto", "Тип шифрования", <AdminCrypto />);
  }
  return tabs;
}

export default function Cabinet() {
  const { me, ready, can, data, setHallFocus } = useStore();
  const [tab, setTab] = useState("");
  const openHall = useCallback(
    (tableNo) => {
      if (tableNo != null && tableNo !== "") setHallFocus(Number(tableNo));
      setTab("hall");
    },
    [setHallFocus]
  );
  const tabs = useMemo(() => (me ? tabsFor(me, can, data, openHall) : []), [me, can, data, openHall]);
  const current = tabs.find((t) => t.id === tab) || tabs[0];

  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      const hit = tabs.find((t) => t.key === e.key.toLowerCase());
      if (hit) setTab(hit.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tabs]);

  if (!ready) return <p className="container section empty">Загрузка…</p>;
  if (!me) return <Navigate to="/login" replace />;

  const staff = me.role !== "client";
  const groups = [...new Set(tabs.map((t) => t.group))];

  return (
    <section className="container section">
      <div className="cabinet-head">
        <h1>{staff ? "Панель" : ROLE_TITLES[me.role] || me.roleName}</h1>
        <p className="muted">
          {ROLE_TITLES[me.role] || me.roleName} · {me.name}
        </p>
      </div>
      {staff ? (
        <div className="admin-shell">
          <nav className="admin-side" aria-label="Разделы панели">
            {groups.map((group) => (
              <div key={group}>
                <p className="group">{group}</p>
                {tabs
                  .filter((t) => t.group === group)
                  .map((t) => (
                    <button key={t.id} type="button" className={current?.id === t.id ? "is-on" : ""} onClick={() => setTab(t.id)}>
                      <span>{t.label}</span>
                      <span>
                        {t.count ? <em className="tab-count">{t.count}</em> : null}
                        {t.key ? <kbd>{t.key.toUpperCase()}</kbd> : null}
                      </span>
                    </button>
                  ))}
              </div>
            ))}
          </nav>
          <div className="tab-body">
            {current?.id === "home" ? <Dashboard onOpen={setTab} onOpenHall={openHall} /> : current?.el}
          </div>
        </div>
      ) : (
        <>
          {tabs.length > 1 && <Tabs tabs={tabs} value={current?.id} onChange={setTab} />}
          {current ? <div className="tab-body">{current.el}</div> : <p className="empty">У роли нет доступных разделов. Обратитесь к администратору.</p>}
        </>
      )}
    </section>
  );
}
