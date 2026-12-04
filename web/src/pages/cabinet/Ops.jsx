import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, download } from "../../api";
import { Badge, DataTable, Empty } from "../../components/ui";
import { addDays, date, dateTime, guests, isoDate, money, qty, time } from "../../format";
import { useStore } from "../../store";
import { BookingForm } from "../Booking";
import { OrderCard } from "./Orders";

export function GuestTab() {
  const { data, run } = useStore();
  const orders = data?.orders || [];
  const bookings = data?.bookings || [];
  const claims = data?.claims || [];
  const [claimFor, setClaimFor] = useState(null);
  const [form, setForm] = useState({ rating: 5, text: "" });

  return (
    <>
      <div className="row-between">
        <h3>Мои брони</h3>
        <Link className="btn btn-small" to="/booking">
          Новая бронь
        </Link>
      </div>
      {!bookings.length && <Empty>Броней нет</Empty>}
      <div className="grid-2">
        {bookings.map((b) => (
          <article className="card" key={b.id}>
            <div className="row-between">
              <b>
                Бронь №{b.id} · {dateTime(b.startsAt)}
              </b>
              <Badge>{b.status}</Badge>
            </div>
            <p className="muted small">
              Стол {b.table} ({b.zone}) · {guests(b.guests)}{b.comment ? ` · ${b.comment}` : ""}
            </p>
            {b.preorder.length > 0 && <p className="small">Предзаказ: {b.preorder.join(", ")}</p>}
            {b.status === "подтверждена" && (
              <button
                type="button"
                className="btn btn-small btn-danger"
                onClick={() => window.confirm("Отменить бронь?") && run(`/api/bookings/${b.id}/status`, { status: "отменена" }, "Бронь отменена")}
              >
                Отменить
              </button>
            )}
          </article>
        ))}
      </div>

      <h3>Мои заказы</h3>
      {!orders.length && <Empty>Заказов пока нет</Empty>}
      <div className="grid-2">
        {orders.map((o) => (
          <OrderCard key={o.id} order={o}>
            {o.status === "закрыт" && !o.hasClaim && (
              <button type="button" className="btn btn-small" onClick={() => setClaimFor(o.id)}>
                Оставить отзыв или претензию
              </button>
            )}
            {claimFor === o.id && (
              <form
                className="inline-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (await run("/api/claims", { orderId: o.id, rating: Number(form.rating), text: form.text }, "Спасибо! Управляющий ответит")) {
                    setClaimFor(null);
                    setForm({ rating: 5, text: "" });
                  }
                }}
              >
                <select value={form.rating} onChange={(e) => setForm({ ...form, rating: e.target.value })} aria-label="Оценка">
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} ★
                    </option>
                  ))}
                </select>
                <input required minLength={3} maxLength={500} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} placeholder="Текст" />
                <button className="btn btn-small btn-primary" type="submit">
                  Отправить
                </button>
              </form>
            )}
          </OrderCard>
        ))}
      </div>

      {claims.length > 0 && (
        <>
          <h3>Мои обращения</h3>
          <DataTable
            rows={claims}
            columns={[
              { key: "order_id", label: "Заказ" },
              { key: "rating", label: "Оценка" },
              { key: "text", label: "Текст" },
              { key: "status", label: "Статус", render: (c) => <Badge>{c.status}</Badge> },
              { key: "resolution", label: "Ответ" },
            ]}
          />
        </>
      )}
    </>
  );
}

export function BookingsTab() {
  const { data, run } = useStore();
  const [show, setShow] = useState(false);
  const [day, setDay] = useState("");
  const list = (data?.bookings || []).filter((b) => !day || isoDate(new Date(b.startsAt)) === day);

  return (
    <>
      <div className="toolbar">
        <input type="date" value={day} onChange={(e) => setDay(e.target.value)} aria-label="Дата" />
        {day && (
          <button type="button" className="btn btn-small" onClick={() => setDay("")}>
            Все дни
          </button>
        )}
        <button type="button" className="btn btn-small btn-primary" onClick={() => setShow(!show)}>
          {show ? "Скрыть форму" : "Новая бронь"}
        </button>
      </div>
      {show && <BookingForm onDone={() => setShow(false)} />}
      <DataTable
        rows={list}
        empty="Броней нет"
        columns={[
          { key: "id", label: "№" },
          { key: "startsAt", label: "Когда", render: (b) => `${dateTime(b.startsAt)}–${time(b.endsAt)}` },
          { key: "table", label: "Стол", render: (b) => `${b.table} · ${b.zone}` },
          { key: "name", label: "Гость", render: (b) => `${b.name} · ${b.phone}` },
          { key: "guests", label: "Гостей" },
          { key: "preorder", label: "Предзаказ", render: (b) => (b.preorder.length ? b.preorder.join(", ") : "—") },
          { key: "status", label: "Статус", render: (b) => <Badge>{b.status}</Badge> },
          {
            key: "act",
            label: "",
            render: (b) =>
              b.status === "подтверждена" && (
                <span className="row">
                  <button type="button" className="btn btn-small btn-primary" onClick={() => run(`/api/bookings/${b.id}/status`, { status: "гость прибыл" }, `Стол ${b.table}: гость прибыл`)}>
                    Прибыл
                  </button>
                  <button
                    type="button"
                    className="btn btn-small btn-danger"
                    onClick={() => window.confirm(`Отменить бронь №${b.id}?`) && run(`/api/bookings/${b.id}/status`, { status: "отменена" }, "Бронь отменена")}
                  >
                    Отменить
                  </button>
                </span>
              ),
          },
        ]}
      />
    </>
  );
}

function ReceiveForm({ request }) {
  const { run } = useStore();
  const [items, setItems] = useState(request.items.map((i) => ({ code: i.code, qty: i.qty, expiresAt: "" })));
  const patch = (code, p) => setItems(items.map((i) => (i.code === code ? { ...i, ...p } : i)));
  return (
    <form
      className="receive"
      onSubmit={(e) => {
        e.preventDefault();
        run(`/api/supply/${request.id}/receive`, { items: items.map((i) => ({ ...i, qty: Number(i.qty) })) }, "Партии приняты на склад");
      }}
    >
      {request.items.map((i) => {
        const it = items.find((x) => x.code === i.code);
        return (
          <label key={i.code} className="receive-line">
            <span>{i.name}</span>
            <input type="number" min={0.001} step="0.001" value={it.qty} onChange={(e) => patch(i.code, { qty: e.target.value })} aria-label="Принято" />
            <span className="muted small">{i.unit}</span>
            <input type="date" value={it.expiresAt} onChange={(e) => patch(i.code, { expiresAt: e.target.value })} aria-label="Годен до" title="Годен до (по умолчанию — срок хранения)" />
          </label>
        );
      })}
      <button className="btn btn-small btn-primary" type="submit">
        Принять партии
      </button>
    </form>
  );
}

function StockItems({ stock }) {
  const { can, run, flash } = useStore();
  const [spoil, setSpoil] = useState({ code: "", qty: "", note: "" });
  const write = can("stock.write");

  return (
    <>
      <div className="toolbar">
        {write && (
          <button type="button" className="btn btn-primary btn-small" onClick={() => run("/api/supply/request", null, "Заявки поставщикам отправлены на согласование")}>
            Заявка по минимальным остаткам
          </button>
        )}
        <button type="button" className="btn btn-small" onClick={() => download("/api/export/stock", "myaso-stock.csv").catch((e) => flash(e.message, "bad"))}>
          Остатки в CSV
        </button>
      </div>

      <DataTable
        rows={stock.items}
        columns={[
          { key: "name", label: "Ингредиент" },
          { key: "qty", label: "На складе", num: true, render: (i) => qty(i.qty, i.unit) },
          { key: "reserved", label: "В резерве", num: true, render: (i) => qty(i.reserved, i.unit) },
          { key: "free", label: "Свободно", num: true, render: (i) => qty(i.free, i.unit) },
          { key: "min_qty", label: "Минимум", num: true, render: (i) => qty(i.min_qty, i.unit) },
          { key: "is_low", label: "", render: (i) => (i.is_low ? <Badge kind="bad">мало</Badge> : <Badge kind="ok">норма</Badge>) },
          { key: "supplier", label: "Поставщик" },
        ]}
      />

      {write && (
        <>
          <h3>Списание порчи</h3>
          <form
            className="inline-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await run("/api/stock/spoil", { ...spoil, qty: Number(spoil.qty) }, "Порча списана")) setSpoil({ code: "", qty: "", note: "" });
            }}
          >
            <select required value={spoil.code} onChange={(e) => setSpoil({ ...spoil, code: e.target.value })} aria-label="Ингредиент">
              <option value="">Ингредиент</option>
              {stock.items.map((i) => (
                <option key={i.code} value={i.code}>
                  {i.name} (свободно {qty(i.free, i.unit)})
                </option>
              ))}
            </select>
            <input required type="number" min={0.001} step="0.001" placeholder="Количество" value={spoil.qty} onChange={(e) => setSpoil({ ...spoil, qty: e.target.value })} />
            <input required minLength={3} maxLength={200} placeholder="Причина" value={spoil.note} onChange={(e) => setSpoil({ ...spoil, note: e.target.value })} />
            <button className="btn btn-small btn-danger" type="submit">
              Списать
            </button>
          </form>
        </>
      )}
    </>
  );
}

function StockRequests({ requests }) {
  const { can, run } = useStore();
  if (!requests.length) return <Empty>Заявок нет</Empty>;

  return (
    <div className="grid-2">
      {requests.map((r) => (
        <article className="card" key={r.id}>
          <div className="row-between">
            <b>
              Заявка №{r.id} · {r.supplier}
            </b>
            <Badge>{r.status}</Badge>
          </div>
          <p className="muted small">
            {dateTime(r.created_at)} · {r.created_by}
            {r.decided_by ? ` · решение: ${r.decided_by}` : ""}
          </p>
          <ul className="lines">
            {r.items.map((i) => (
              <li key={i.code}>
                <span>{i.name}</span>
                <span>{qty(i.qty, i.unit)}</span>
                <span className="num">{money(i.qty * i.unit_price)}</span>
              </li>
            ))}
          </ul>
          <div className="row-between total">
            <span />
            <b>{money(r.sum)}</b>
          </div>
          {r.status === "ждёт" && can("supply.approve") && (
            <div className="row">
              <button type="button" className="btn btn-small btn-primary" onClick={() => run(`/api/supply/${r.id}/decide`, { approve: true }, "Закупка согласована")}>
                Согласовать
              </button>
              <button type="button" className="btn btn-small btn-danger" onClick={() => run(`/api/supply/${r.id}/decide`, { approve: false }, "Закупка отклонена")}>
                Отклонить
              </button>
            </div>
          )}
          {r.status === "согласована" && can("stock.write") && <ReceiveForm request={r} />}
        </article>
      ))}
    </div>
  );
}

const STOCK_VIEWS = [
  ["items", "Остатки"],
  ["requests", "Заявки на закупку"],
  ["batches", "Партии"],
  ["moves", "Движения"],
];

export function StockTab() {
  const { data, can } = useStore();
  const stock = data?.stock;
  const [view, setView] = useState(can("stock.write") ? "items" : "requests");
  if (!stock) return <Empty>Нет доступа к складу</Empty>;
  const low = stock.items.filter((i) => i.is_low).length;

  return (
    <>
      <div className="kpis">
        <div className="kpi">
          <b>{stock.items.length}</b>
          <span>позиций</span>
        </div>
        <div className={`kpi${low ? " is-bad" : ""}`}>
          <b>{low}</b>
          <span>ниже минимума</span>
        </div>
        <div className="kpi">
          <b>{stock.batches.filter((b) => b.expiring).length}</b>
          <span>партий истекает</span>
        </div>
      </div>

      <div className="chips">
        {STOCK_VIEWS.map(([id, label]) => (
          <button key={id} type="button" className={view === id ? "is-on" : ""} onClick={() => setView(id)}>
            {label}
          </button>
        ))}
      </div>

      {view === "items" && <StockItems stock={stock} />}
      {view === "requests" && <StockRequests requests={stock.requests} />}
      {view === "batches" && (
        <DataTable
          rows={stock.batches}
          columns={[
            { key: "id", label: "№" },
            { key: "name", label: "Ингредиент" },
            { key: "qty", label: "Кол-во", num: true, render: (b) => qty(b.qty, b.unit) },
            { key: "unit_price", label: "Цена за ед.", num: true, render: (b) => money(b.unit_price) },
            { key: "supplier", label: "Поставщик" },
            { key: "received_at", label: "Принята", render: (b) => dateTime(b.received_at) },
            { key: "expires_at", label: "Годна до", render: (b) => (b.expiring ? <Badge kind="bad">{date(b.expires_at)}</Badge> : date(b.expires_at)) },
          ]}
        />
      )}
      {view === "moves" && (
        <DataTable
          rows={stock.moves}
          columns={[
            { key: "created_at", label: "Когда", render: (m) => dateTime(m.created_at) },
            { key: "name", label: "Ингредиент" },
            { key: "kind", label: "Операция" },
            { key: "qty", label: "Кол-во", num: true, render: (m) => qty(m.qty, m.unit) },
            { key: "note", label: "Основание" },
            { key: "login", label: "Кто" },
          ]}
        />
      )}
    </>
  );
}

export function MenuTab() {
  const { catalog, loadCatalog, run } = useStore();
  const [prices, setPrices] = useState({});
  const save = async (d, body) => {
    if (await run(`/api/menu/${d.id}`, body, "Меню обновлено")) await loadCatalog();
  };
  return (
    <DataTable
      rows={catalog.dishes}
      columns={[
        { key: "name", label: "Блюдо" },
        { key: "cat", label: "Категория", render: (d) => catalog.categories.find((c) => c.code === d.cat)?.name },
        { key: "cookMin", label: "Готовка, мин", num: true },
        {
          key: "price",
          label: "Цена, ₽",
          render: (d) => (
            <span className="row">
              <input className="input-num" type="number" min={1} value={prices[d.id] ?? d.price} onChange={(e) => setPrices({ ...prices, [d.id]: e.target.value })} aria-label="Цена" />
              {prices[d.id] != null && Number(prices[d.id]) !== d.price && (
                <button type="button" className="btn btn-small btn-primary" onClick={() => save(d, { price: Number(prices[d.id]) })}>
                  Сохранить
                </button>
              )}
            </span>
          ),
        },
        {
          key: "available",
          label: "В продаже",
          render: (d) => (
            <label className="check">
              <input type="checkbox" checked={d.available} onChange={() => save(d, { available: !d.available })} />
              {d.available ? "да" : "нет"}
            </label>
          ),
        },
      ]}
    />
  );
}

function Resolve({ claim }) {
  const { run } = useStore();
  const [text, setText] = useState("");
  return (
    <form className="inline-form" onSubmit={(e) => e.preventDefault()}>
      <input required minLength={3} maxLength={300} placeholder="Решение" value={text} onChange={(e) => setText(e.target.value)} />
      <button type="button" className="btn btn-small btn-primary" disabled={text.trim().length < 3} onClick={() => run(`/api/claims/${claim.id}/resolve`, { status: "решена", resolution: text }, "Претензия решена")}>
        Решена
      </button>
      <button type="button" className="btn btn-small" disabled={text.trim().length < 3} onClick={() => run(`/api/claims/${claim.id}/resolve`, { status: "отклонена", resolution: text }, "Претензия отклонена")}>
        Отклонить
      </button>
    </form>
  );
}

export function ClaimsTab() {
  const { data } = useStore();
  return (
    <DataTable
      rows={data?.claims || []}
      empty="Претензий нет"
      columns={[
        { key: "id", label: "№" },
        { key: "order_id", label: "Заказ" },
        { key: "author", label: "Автор" },
        { key: "rating", label: "★" },
        { key: "text", label: "Текст" },
        { key: "status", label: "Статус", render: (c) => <Badge>{c.status}</Badge> },
        { key: "resolution", label: "Решение", render: (c) => (c.status === "новая" ? <Resolve claim={c} /> : `${c.resolution} (${c.resolver})`) },
      ]}
    />
  );
}

export function ReportsTab() {
  const { flash } = useStore();
  const [from, setFrom] = useState(isoDate(addDays(-6)));
  const [to, setTo] = useState(isoDate());
  const [rep, setRep] = useState(null);

  useEffect(() => {
    let alive = true;
    api(`/api/reports?from=${from}&to=${to}`)
      .then((r) => alive && setRep(r))
      .catch((e) => flash(e.message, "bad"));
    return () => {
      alive = false;
    };
  }, [from, to, flash]);

  const csv = (kind) => download(`/api/export/${kind}`, `myaso-${kind}.csv`).catch((e) => flash(e.message, "bad"));
  const revenue = rep?.daily.reduce((s, d) => s + d.revenue, 0) || 0;
  const refunds = rep?.daily.reduce((s, d) => s + d.refunds, 0) || 0;
  const count = rep?.daily.reduce((s, d) => s + d.orders, 0) || 0;

  return (
    <>
      <div className="toolbar">
        <label className="inline">
          с <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="inline">
          по <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        </label>
        <span className="muted small">CSV:</span>
        {["orders", "payments", "sales"].map((k) => (
          <button type="button" key={k} className="btn btn-small" onClick={() => csv(k)}>
            {{ orders: "заказы", payments: "платежи", sales: "продажи по дням" }[k]}
          </button>
        ))}
      </div>
      {!rep ? (
        <Empty>Загрузка…</Empty>
      ) : (
        <>
          <div className="kpis">
            <div className="kpi">
              <b>{money(revenue)}</b>
              <span>выручка</span>
            </div>
            <div className="kpi">
              <b>{count}</b>
              <span>оплат</span>
            </div>
            <div className="kpi">
              <b>{money(count ? Math.round(revenue / count) : 0)}</b>
              <span>средний чек</span>
            </div>
            <div className="kpi">
              <b>{money(refunds)}</b>
              <span>возвраты</span>
            </div>
            <div className="kpi">
              <b>{rep.kitchen?.avg_minutes ?? "—"} мин</b>
              <span>среднее время блюда</span>
            </div>
            <div className="kpi">
              <b>{rep.claims?.avg_rating ?? "—"} ★</b>
              <span>претензий: {rep.claims?.total || 0}, открыто {rep.claims?.open || 0}</span>
            </div>
          </div>

          <div className="grid-2">
            <section>
              <h3>Выручка по дням</h3>
              <div className="bars">
                {rep.daily.map((d) => (
                  <div key={d.day} className="bar-row">
                    <span>{date(d.day)}</span>
                    <div className="bar">
                      <i style={{ width: `${(d.revenue / Math.max(...rep.daily.map((x) => x.revenue), 1)) * 100}%` }} />
                    </div>
                    <span className="num">{money(d.revenue)}</span>
                  </div>
                ))}
                {!rep.daily.length && <Empty>Оплат за период нет</Empty>}
              </div>
            </section>
            <section>
              <h3>Каналы продаж</h3>
              <DataTable
                rows={rep.channels}
                empty="Закрытых заказов нет"
                columns={[
                  { key: "channel", label: "Канал" },
                  { key: "orders", label: "Заказов", num: true },
                  { key: "revenue", label: "Выручка", num: true, render: (r) => money(r.revenue) },
                  { key: "avg_check", label: "Средний чек", num: true, render: (r) => money(r.avg_check) },
                ]}
              />
              <h3>Способы оплаты</h3>
              <DataTable
                rows={rep.methods}
                columns={[
                  { key: "kind", label: "Вид" },
                  { key: "method", label: "Способ" },
                  { key: "n", label: "Шт.", num: true },
                  { key: "amount", label: "Сумма", num: true, render: (r) => money(r.amount) },
                ]}
              />
            </section>
            <section>
              <h3>Топ блюд</h3>
              <DataTable
                rows={rep.top}
                columns={[
                  { key: "dish", label: "Блюдо" },
                  { key: "category", label: "Категория" },
                  { key: "sold", label: "Продано", num: true },
                  { key: "revenue", label: "Выручка", num: true, render: (r) => money(r.revenue) },
                ]}
              />
            </section>
            <section>
              <h3>Загрузка столов</h3>
              <DataTable
                rows={rep.tables}
                columns={[
                  { key: "table_no", label: "Стол" },
                  { key: "zone", label: "Зона" },
                  { key: "seats", label: "Мест", num: true },
                  { key: "orders", label: "Заказов", num: true },
                  { key: "revenue", label: "Выручка", num: true, render: (r) => money(r.revenue) },
                ]}
              />
            </section>
            <section>
              <h3>Закупки по поставщикам</h3>
              <DataTable
                rows={rep.purchases}
                empty="Закупок за период нет"
                columns={[
                  { key: "supplier", label: "Поставщик" },
                  { key: "batches", label: "Партий", num: true },
                  { key: "amount", label: "Сумма", num: true, render: (r) => money(r.amount) },
                ]}
              />
            </section>
            <section>
              <h3>Списания и порча</h3>
              <DataTable
                rows={rep.writeoffs}
                empty="Списаний нет"
                columns={[
                  { key: "name", label: "Ингредиент" },
                  { key: "kind", label: "Операция" },
                  { key: "qty", label: "Кол-во", num: true, render: (r) => qty(r.qty, r.unit) },
                ]}
              />
              <h3>Истекает срок</h3>
              <DataTable
                rows={rep.expiring}
                empty="Партий с истекающим сроком нет"
                columns={[
                  { key: "ingredient", label: "Ингредиент" },
                  { key: "qty", label: "Кол-во", num: true, render: (r) => qty(r.qty, r.unit) },
                  { key: "expires_at", label: "Годна до" },
                  { key: "supplier", label: "Поставщик" },
                ]}
              />
            </section>
          </div>
        </>
      )}
    </>
  );
}