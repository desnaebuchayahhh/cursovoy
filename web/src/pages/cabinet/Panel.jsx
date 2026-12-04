import { useEffect, useState } from "react";
import { api } from "../../api";
import { Badge, DataTable, Empty } from "../../components/ui";
import { ACTIVE, dateTime, isKitchenNow, money, qty } from "../../format";
import { useStore } from "../../store";

function hm(value) {
  return String(value || "").slice(0, 5);
}

export function Dashboard({ onOpen, onOpenHall }) {
  const { data, catalog, can, flash, me } = useStore();
  const isDb = me?.role === "dba" || can("admin.db");
  const [stats, setStats] = useState(null);
  const [audit, setAudit] = useState([]);
  const orders = data?.orders || [];
  const active = orders.filter((o) => ACTIVE.includes(o.status));
  const tables = catalog.tables || [];
  const busy = new Set(active.filter((o) => o.channel === "зал" && o.table != null).map((o) => Number(o.table)));
  const kitchen = active.filter((o) => isKitchenNow(o)).flatMap((o) => o.lines || []).filter((l) => l.cookStatus !== "готов");
  const stock = data?.stock;
  const low = stock?.items.filter((i) => i.is_low) || [];
  const pickup = active.filter((o) => o.channel === "самовывоз");
  const pre = active.filter((o) => o.channel === "предзаказ");
  const claims = (data?.claims || []).filter((c) => c.status === "новая");
  const revenue = (data?.payments || []).filter((p) => p.kind === "оплата").reduce((s, p) => s + p.amount, 0);
  const refunds = (data?.payments || []).filter((p) => p.kind === "возврат").reduce((s, p) => s + p.amount, 0);
  const s = catalog.settings || {};
  const hallId = can("orders.hall") ? "hall" : "orders";
  const openTable = (n) => {
    if (can("orders.hall") && onOpenHall) onOpenHall(n);
    else onOpen(hallId);
  };

  useEffect(() => {
    if (!isDb) return undefined;
    let alive = true;
    Promise.all([api("/api/admin/stats"), api("/api/admin/audit?page=1")])
      .then(([st, log]) => {
        if (!alive) return;
        setStats(st);
        setAudit((log.rows || []).slice(0, 6));
      })
      .catch((e) => flash(e.message, "bad"));
    return () => {
      alive = false;
    };
  }, [isDb, flash]);

  const jump = (id, label, value, note, bad) => (
    <button type="button" className={`kpi kpi-btn${bad ? " is-bad" : ""}`} onClick={() => onOpen(id)}>
      <b>{value}</b>
      <span>
        {label}
        {note ? ` · ${note}` : ""}
      </span>
    </button>
  );

  return (
    <>
      <p className="muted">
        {s.name || "The мясо"}
        {s.address ? ` · ${s.address}` : ""}
        {s.open_time ? ` · ${hm(s.open_time)}–${hm(s.close_time)}` : ""}
      </p>
      <div className="kpis">
        {(can("orders.view_all") || can("orders.hall")) &&
          jump(can("orders.hall") ? "hall" : "orders", "загрузка зала", tables.length ? `${Math.round((busy.size / tables.length) * 100)}%` : "—", `${busy.size} из ${tables.length}`)}
        {can("orders.view_all") && jump("orders", "активные заказы", active.length, money(active.reduce((n, o) => n + o.total, 0)))}
        {(can("kitchen.work") || can("orders.view_all")) &&
          jump(can("kitchen.work") ? "kitchen" : "orders", "очередь кухни", kitchen.length, "позиций не готово", kitchen.length > 12)}
        {can("stock.view") && jump("stock", "ниже минимума", low.length, "позиций склада", low.length > 0)}
        {can("orders.view_all") && jump("orders", "самовывоз", pickup.length)}
        {can("orders.view_all") && jump("bookings", "предзаказы", pre.length)}
        {can("claims.resolve") && jump("claims", "новые претензии", claims.length, "", claims.length > 0)}
        {can("reports.view") && jump("reports", "оплаты в ленте", money(revenue - refunds), `возвраты ${money(refunds)}`)}
        {can("admin.users") && jump("users", "учётные записи", data?.users?.length || 0, `активных ${(data?.users || []).filter((u) => u.active).length}`)}
        {can("admin.db") && stats && jump("overview", "файл БД", `${(stats.bytes / 1024).toFixed(0)} КБ`, `${stats.sessions} сессий`)}
        {can("admin.db") && stats && jump("audit", "журнал", stats.audit)}
        {can("admin.db") && stats && jump("backups", "резервные копии", stats.backups)}
      </div>

      {can("orders.hall") && (
        <div className="row-between" style={{ margin: "12px 0" }}>
          <h3 style={{ margin: 0 }}>Зал</h3>
          <button type="button" className="btn btn-small btn-primary" onClick={() => onOpenHall?.()}>
            Создать заказ
          </button>
        </div>
      )}
      {tables.length > 0 && (can("orders.view_all") || can("orders.hall")) && (
        <>
          {!can("orders.hall") && <h3>Зал</h3>}
          <div className="hall">
            {tables.map((t) => {
              const n = Number(t.n);
              return (
                <button type="button" key={n} className={`hall-table${busy.has(n) ? " is-busy" : ""}`} onClick={() => openTable(n)}>
                  <b>Стол {n}</b>
                  <span>
                    {t.zone} · {t.seats} мест · {busy.has(n) ? "занят" : "свободен"}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {can("stock.view") && low.length > 0 && (
        <>
          <h3>Остатки ниже минимума</h3>
          <DataTable
            rows={low.slice(0, 8)}
            columns={[
              { key: "name", label: "Ингредиент" },
              { key: "free", label: "Свободно", num: true, render: (i) => qty(i.free, i.unit) },
              { key: "min_qty", label: "Минимум", num: true, render: (i) => qty(i.min_qty, i.unit) },
              { key: "supplier", label: "Поставщик" },
            ]}
          />
        </>
      )}

      {can("admin.db") && (
        <>
          <h3>Последние записи аудита</h3>
          {audit.length ? (
            <DataTable
              rows={audit}
              columns={[
                { key: "created_at", label: "Когда", render: (r) => dateTime(r.created_at) },
                { key: "login", label: "Кто" },
                { key: "action", label: "Операция" },
                { key: "entity", label: "Объект" },
              ]}
            />
          ) : (
            <Empty>Журнал пуст</Empty>
          )}
        </>
      )}
    </>
  );
}

export function Directories() {
  const { run, loadCatalog, flash } = useStore();
  const [refs, setRefs] = useState(null);
  const [view, setView] = useState("tables");
  const [table, setTable] = useState({ number: "", zone: "зал", seats: 2 });
  const [cat, setCat] = useState({ code: "", name: "", sort: 10 });
  const [sup, setSup] = useState({ name: "", inn: "", phone: "", terms: "" });

  const load = () =>
    api("/api/admin/refs")
      .then(setRefs)
      .catch((e) => flash(e.message, "bad"));

  useEffect(() => {
    load();
  }, []);

  const save = async (path, body, ok) => {
    const res = await run(path, body, ok);
    if (res) {
      setRefs(res);
      await loadCatalog();
    }
  };

  if (!refs) return <Empty>Загрузка…</Empty>;

  return (
    <>
      <p className="muted">Справочники зала, меню и поставщиков. Удалить можно только запись, на которую никто не ссылается.</p>
      <div className="chips">
        {[
          ["tables", "Столы"],
          ["categories", "Категории"],
          ["suppliers", "Поставщики"],
        ].map(([id, label]) => (
          <button key={id} type="button" className={view === id ? "is-on" : ""} onClick={() => setView(id)}>
            {label}
          </button>
        ))}
      </div>

      {view === "tables" && (
        <>
          <form
            className="inline-form card"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await save("/api/admin/tables", { ...table, number: Number(table.number), seats: Number(table.seats) }, "Стол добавлен")) {
                setTable({ number: "", zone: "зал", seats: 2 });
              }
            }}
          >
            <input required type="number" min={1} max={999} placeholder="номер" value={table.number} onChange={(e) => setTable({ ...table, number: e.target.value })} />
            <select value={table.zone} onChange={(e) => setTable({ ...table, zone: e.target.value })} aria-label="Зона">
              <option>зал</option>
              <option>веранда</option>
            </select>
            <input required type="number" min={1} max={12} aria-label="Мест" value={table.seats} onChange={(e) => setTable({ ...table, seats: e.target.value })} />
            <button className="btn btn-small btn-primary" type="submit">
              Добавить стол
            </button>
          </form>
          <DataTable
            rows={refs.tables}
            columns={[
              { key: "number", label: "Номер" },
              {
                key: "zone",
                label: "Зона",
                render: (t) => (
                  <select value={t.zone} aria-label="Зона" onChange={(e) => save(`/api/admin/tables/${t.id}`, { ...t, zone: e.target.value }, "Стол обновлён")}>
                    <option>зал</option>
                    <option>веранда</option>
                  </select>
                ),
              },
              {
                key: "seats",
                label: "Мест",
                render: (t) => (
                  <input
                    className="input-num"
                    type="number"
                    min={1}
                    max={12}
                    defaultValue={t.seats}
                    aria-label="Мест"
                    onBlur={(e) => Number(e.target.value) !== t.seats && save(`/api/admin/tables/${t.id}`, { ...t, seats: Number(e.target.value) }, "Стол обновлён")}
                  />
                ),
              },
              {
                key: "act",
                label: "",
                render: (t) => (
                  <button type="button" className="btn btn-small btn-danger" onClick={() => window.confirm(`Удалить стол ${t.number}?`) && save(`/api/admin/tables/${t.id}`, { remove: true }, "Стол удалён")}>
                    Удалить
                  </button>
                ),
              },
            ]}
          />
        </>
      )}

      {view === "categories" && (
        <>
          <form
            className="inline-form card"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await save("/api/admin/categories", { ...cat, sort: Number(cat.sort) }, "Категория добавлена")) setCat({ code: "", name: "", sort: 10 });
            }}
          >
            <input required minLength={2} maxLength={32} placeholder="код, латиницей" value={cat.code} onChange={(e) => setCat({ ...cat, code: e.target.value })} />
            <input required minLength={2} maxLength={40} placeholder="название" value={cat.name} onChange={(e) => setCat({ ...cat, name: e.target.value })} />
            <input type="number" min={0} max={99} aria-label="Порядок" value={cat.sort} onChange={(e) => setCat({ ...cat, sort: e.target.value })} />
            <button className="btn btn-small btn-primary" type="submit">
              Добавить
            </button>
          </form>
          <DataTable
            rows={refs.categories}
            columns={[
              { key: "code", label: "Код" },
              {
                key: "name",
                label: "Название",
                render: (c) => (
                  <input
                    defaultValue={c.name}
                    aria-label="Название"
                    onBlur={(e) => e.target.value !== c.name && save(`/api/admin/categories/${c.id}`, { name: e.target.value, sort: c.sort }, "Категория обновлена")}
                  />
                ),
              },
              { key: "sort", label: "Порядок" },
              {
                key: "act",
                label: "",
                render: (c) => (
                  <button type="button" className="btn btn-small btn-danger" onClick={() => window.confirm(`Удалить «${c.name}»?`) && save(`/api/admin/categories/${c.id}`, { remove: true }, "Категория удалена")}>
                    Удалить
                  </button>
                ),
              },
            ]}
          />
        </>
      )}

      {view === "suppliers" && (
        <>
          <form
            className="inline-form card"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await save("/api/admin/suppliers", sup, "Поставщик добавлен")) setSup({ name: "", inn: "", phone: "", terms: "" });
            }}
          >
            <input required minLength={2} maxLength={80} placeholder="название" value={sup.name} onChange={(e) => setSup({ ...sup, name: e.target.value })} />
            <input required minLength={10} maxLength={12} placeholder="ИНН" value={sup.inn} onChange={(e) => setSup({ ...sup, inn: e.target.value })} />
            <input maxLength={20} placeholder="телефон" value={sup.phone} onChange={(e) => setSup({ ...sup, phone: e.target.value })} />
            <input maxLength={200} placeholder="условия" value={sup.terms} onChange={(e) => setSup({ ...sup, terms: e.target.value })} />
            <button className="btn btn-small btn-primary" type="submit">
              Добавить
            </button>
          </form>
          <DataTable
            rows={refs.suppliers}
            columns={[
              { key: "name", label: "Поставщик" },
              { key: "inn", label: "ИНН" },
              { key: "phone", label: "Телефон" },
              { key: "terms", label: "Условия" },
              {
                key: "act",
                label: "",
                render: (s) => (
                  <button type="button" className="btn btn-small btn-danger" onClick={() => window.confirm(`Удалить ${s.name}?`) && save(`/api/admin/suppliers/${s.id}`, { remove: true }, "Поставщик удалён")}>
                    Удалить
                  </button>
                ),
              },
            ]}
          />
        </>
      )}
    </>
  );
}

export function RestaurantSettings() {
  const { flash, loadCatalog } = useStore();
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api("/api/admin/settings")
      .then((r) => setForm(r.settings))
      .catch((e) => flash(e.message, "bad"));
  }, [flash]);

  if (!form) return <Empty>Загрузка…</Empty>;
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <form
      className="form card"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          const r = await api("/api/admin/settings", {
            method: "POST",
            body: {
              ...form,
              open_time: hm(form.open_time),
              close_time: hm(form.close_time),
              booking_until: hm(form.booking_until),
              booking_hours: Number(form.booking_hours),
              preorder_hours: Number(form.preorder_hours),
              kitchen_limit: Number(form.kitchen_limit),
            },
          });
          setForm(r.settings);
          await loadCatalog();
          flash("Параметры сохранены");
        } catch (err) {
          flash(err.message, "bad");
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="muted">Эти значения читают бронирование, самовывоз и лимит очереди кухни. Часы проверяет и сервер, и триггеры SQLite.</p>
      <div className="form-grid">
        <label>
          Название
          <input required minLength={2} maxLength={60} value={form.name} onChange={set("name")} />
        </label>
        <label>
          Адрес
          <input required minLength={4} maxLength={120} value={form.address} onChange={set("address")} />
        </label>
        <label>
          Телефон
          <input required minLength={6} maxLength={30} value={form.phone} onChange={set("phone")} />
        </label>
        <label>
          Открытие
          <input required type="time" value={hm(form.open_time)} onChange={set("open_time")} />
        </label>
        <label>
          Закрытие
          <input required type="time" value={hm(form.close_time)} onChange={set("close_time")} />
        </label>
        <label>
          Бронь до
          <input required type="time" value={hm(form.booking_until)} onChange={set("booking_until")} />
        </label>
        <label>
          Длительность брони, ч
          <input required type="number" min={1} max={6} value={form.booking_hours} onChange={set("booking_hours")} />
        </label>
        <label>
          Предзаказ не позднее, ч
          <input required type="number" min={1} max={24} value={form.preorder_hours} onChange={set("preorder_hours")} />
        </label>
        <label>
          Лимит очереди кухни
          <input required type="number" min={1} max={500} value={form.kitchen_limit} onChange={set("kitchen_limit")} />
        </label>
      </div>
      <button className="btn btn-primary" type="submit" disabled={busy}>
        {busy ? "Сохраняю…" : "Сохранить параметры"}
      </button>
    </form>
  );
}
