import { useEffect, useRef, useState } from "react";
import { Badge, Empty } from "../../components/ui";
import { ACTIVE, dateTime, guests, isKitchenNow, money, minutesLeft, orderEta, seats, time, when } from "../../format";
import { useStore } from "../../store";

function useNow(ms = 15000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function DishPicker({ onSubmit, submitLabel }) {
  const { catalog, dishById } = useStore();
  const [cat, setCat] = useState("");
  const [draft, setDraft] = useState([]);
  const seq = useRef(0);

  useEffect(() => {
    if (!cat && catalog.categories[0]?.code) setCat(catalog.categories[0].code);
  }, [cat, catalog.categories]);

  const add = (id) => {
    const found = draft.find((l) => l.dishId === id && !l.comment);
    if (found) setDraft(draft.map((l) => (l === found ? { ...l, qty: l.qty + 1 } : l)));
    else setDraft([...draft, { key: ++seq.current, dishId: id, qty: 1, comment: "" }]);
  };
  const patch = (key, p) => setDraft(draft.map((l) => (l.key === key ? { ...l, ...p } : l)).filter((l) => l.qty > 0));
  const sum = draft.reduce((s, l) => s + (dishById(l.dishId)?.price || 0) * l.qty, 0);
  const eta = Math.max(0, ...draft.map((l) => dishById(l.dishId)?.cookMin || 0));

  return (
    <div className="picker">
      <div>
        <div className="chips">
          {catalog.categories.map((c) => (
            <button type="button" key={c.code} className={cat === c.code ? "is-on" : ""} onClick={() => setCat(c.code)}>
              {c.name}
            </button>
          ))}
        </div>
        <ul className="pick-list">
          {catalog.dishes
            .filter((d) => d.cat === cat)
            .map((d) => (
              <li key={d.id}>
                <button type="button" disabled={!d.available} onClick={() => add(d.id)}>
                  <span>{d.name}</span>
                  <span className="muted small">
                    {d.available ? `${d.cookMin} мин · ${money(d.price)}` : "нет в наличии"}
                  </span>
                </button>
              </li>
            ))}
        </ul>
      </div>
      <div className="draft">
        {!draft.length ? (
          <Empty>Нажмите на блюдо слева</Empty>
        ) : (
          <ul className="lines">
            {draft.map((l) => {
              const d = dishById(l.dishId);
              return (
                <li key={l.key} className="draft-line">
                  <span>{d?.name}</span>
                  <span className="stepper">
                    <button type="button" onClick={() => patch(l.key, { qty: l.qty - 1 })}>
                      −
                    </button>
                    <b>{l.qty}</b>
                    <button type="button" onClick={() => patch(l.key, { qty: l.qty + 1 })}>
                      +
                    </button>
                  </span>
                  <input
                    placeholder="комментарий: прожарка, без соуса"
                    maxLength={200}
                    value={l.comment}
                    onChange={(e) => patch(l.key, { comment: e.target.value })}
                  />
                </li>
              );
            })}
          </ul>
        )}
        <div className="row-between total">
          <span className="muted">{draft.length ? `≈ ${eta} мин на кухне` : ""}</span>
          <b>{money(sum)}</b>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!draft.length}
          onClick={async () => {
            const ok = await onSubmit(draft.map(({ dishId, qty, comment }) => ({ dishId, qty, comment })));
            if (ok) setDraft([]);
          }}
        >
          {submitLabel}
        </button>
      </div>
    </div>
  );
}

export function OrderCard({ order, children }) {
  const now = useNow();
  const eta = orderEta(order, now);
  return (
    <article className="card order">
      <header className="row-between">
        <div>
          <b>№{order.id}</b> · {order.channel}
          {order.table ? ` · стол ${order.table}` : ""}
          {order.guests > 1 ? ` · ${guests(order.guests)}` : ""}
        </div>
        <Badge>{order.status}</Badge>
      </header>
      <p className="muted small">
        {order.guest}
        {order.waiter ? ` · официант ${order.waiter}` : ""}
        {order.readyAt ? ` · к ${when(order.readyAt, now)}` : ` · создан ${when(order.createdAt, now)}`}
        {ACTIVE.includes(order.status) && eta > 0 && isKitchenNow(order, now) ? ` · готовность ≈ ${eta} мин` : ""}
      </p>
      <ul className="lines">
        {order.lines.map((l) => (
          <li key={l.id}>
            <span>
              {l.name} × {l.qty}
              {l.comment && <em className="muted"> — {l.comment}</em>}
            </span>
            <Badge kind={l.cookStatus === "готов" ? "ok" : l.cookStatus === "готовится" ? "wait" : "muted"}>
              {l.cookStatus === "готовится" ? `готовится · ${minutesLeft(l, now)} мин` : l.cookStatus}
            </Badge>
            <span className="num">{money(l.price * l.qty)}</span>
          </li>
        ))}
      </ul>
      <div className="row-between total">
        <span className="muted small">
          {[order.paid > 0 && `оплачено ${money(order.paid)}`, order.refunded > 0 && `возврат ${money(order.refunded)}`, order.note]
            .filter(Boolean)
            .join(" · ")}
        </span>
        <b>{money(order.total)}</b>
      </div>
      {children && <div className="row">{children}</div>}
    </article>
  );
}

function ClaimButton({ order }) {
  const { run } = useStore();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(3);
  const [text, setText] = useState("");
  if (order.hasClaim) return <span className="muted small">претензия оформлена</span>;
  if (!open)
    return (
      <button type="button" className="btn btn-small" onClick={() => setOpen(true)}>
        Претензия
      </button>
    );
  return (
    <form
      className="inline-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await run("/api/claims", { orderId: order.id, rating: Number(rating), text }, "Претензия передана управляющему")) setOpen(false);
      }}
    >
      <select value={rating} onChange={(e) => setRating(e.target.value)} aria-label="Оценка">
        {[1, 2, 3, 4, 5].map((n) => (
          <option key={n} value={n}>
            {n} ★
          </option>
        ))}
      </select>
      <input required minLength={3} maxLength={500} placeholder="Что случилось" value={text} onChange={(e) => setText(e.target.value)} />
      <button className="btn btn-small btn-primary" type="submit">
        Отправить
      </button>
    </form>
  );
}

function OrderActions({ order }) {
  const { me, can, run } = useStore();
  const active = ACTIVE.includes(order.status);
  const mayServe = can("orders.serve") && (me.role !== "waiter" || !order.waiter || order.mine);
  return (
    <>
      {mayServe && order.status === "готов" && (
        <button type="button" className="btn btn-small btn-primary" onClick={() => run(`/api/orders/${order.id}/serve`, null, `Заказ №${order.id} ${order.channel === "самовывоз" ? "выдан" : "подан"}`)}>
          {order.channel === "самовывоз" ? "Выдать" : "Подать"}
        </button>
      )}
      {can("orders.cancel") && active && !order.paid && (
        <button
          type="button"
          className="btn btn-small btn-danger"
          onClick={() => {
            const reason = window.prompt(`Причина отмены заказа №${order.id}`);
            if (reason) run(`/api/orders/${order.id}/cancel`, { reason }, "Заказ отменён, резерв снят");
          }}
        >
          Отменить
        </button>
      )}
      {can("claims.create") && order.status !== "отменён" && <ClaimButton order={order} />}
    </>
  );
}

export function OrdersTab({ onOpenHall }) {
  const { data, can } = useStore();
  const [filter, setFilter] = useState("active");
  const [channel, setChannel] = useState("");
  const [q, setQ] = useState("");
  const list = (data?.orders || []).filter(
    (o) =>
      (filter === "active" ? ACTIVE.includes(o.status) : !ACTIVE.includes(o.status)) &&
      (!channel || o.channel === channel) &&
      (!q || String(o.id) === q.trim() || o.guest.toLowerCase().includes(q.trim().toLowerCase()))
  );
  return (
    <>
      <div className="toolbar">
        <div className="chips">
          <button type="button" className={filter === "active" ? "is-on" : ""} onClick={() => setFilter("active")}>
            Активные
          </button>
          <button type="button" className={filter === "done" ? "is-on" : ""} onClick={() => setFilter("done")}>
            Закрытые и отменённые
          </button>
        </div>
        <select value={channel} onChange={(e) => setChannel(e.target.value)} aria-label="Канал">
          <option value="">Все каналы</option>
          <option>зал</option>
          <option>самовывоз</option>
          <option>предзаказ</option>
        </select>
        <input className="search" type="search" placeholder="№ или имя гостя" value={q} onChange={(e) => setQ(e.target.value)} />
        {can("orders.hall") && onOpenHall && (
          <button type="button" className="btn btn-small btn-primary" onClick={() => onOpenHall()}>
            Новый заказ в зале
          </button>
        )}
      </div>
      {!list.length && <Empty>Заказов нет</Empty>}
      <div className="grid-2">
        {list.map((o) => (
          <OrderCard key={o.id} order={o}>
            <OrderActions order={o} />
          </OrderCard>
        ))}
      </div>
    </>
  );
}

export function HallTab() {
  const { catalog, data, run, hallFocus, setHallFocus } = useStore();
  const now = useNow();
  const [table, setTable] = useState(null);
  const [guestCount, setGuestCount] = useState(2);
  const [guestName, setGuestName] = useState("");
  const orders = data?.orders || [];
  const bookings = data?.bookings || [];
  const today = new Date(now).toDateString();

  const pickTable = (n, opts = {}) => {
    const t = catalog.tables.find((x) => Number(x.n) === Number(n));
    if (!t) return;
    setTable(Number(t.n));
    setGuestCount(Math.min(t.seats, opts.guests || 2));
    setGuestName(opts.name || "");
  };

  useEffect(() => {
    if (hallFocus == null) return;
    const n = Number(hallFocus);
    const booking = bookings.find((b) => Number(b.table) === n && b.status === "гость прибыл");
    pickTable(n, { guests: booking?.guests, name: booking?.name || "" });
    setHallFocus(null);
  }, [hallFocus, bookings, catalog.tables, setHallFocus]);

  const tables = catalog.tables.map((t) => {
    const n = Number(t.n);
    const order = orders.find((o) => o.channel === "зал" && Number(o.table) === n && ACTIVE.includes(o.status));
    const arrived = bookings.find((b) => Number(b.table) === n && b.status === "гость прибыл");
    const next = bookings
      .filter((b) => Number(b.table) === n && b.status === "подтверждена" && new Date(b.startsAt).toDateString() === today)
      .sort((a, b) => a.startsAt - b.startsAt)[0];
    return { ...t, n, order, arrived, next };
  });
  const current = tables.find((t) => t.n === table);
  const free = tables.filter((t) => !t.order);

  return (
    <>
      <div className="row-between" style={{ marginBottom: 12 }}>
        <h3 style={{ margin: 0 }}>Схема зала</h3>
        {free.length > 0 && (
          <label className="inline-pick">
            Быстрый выбор стола
            <select
              value={table && !current?.order ? table : ""}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (!n) return;
                const t = tables.find((x) => x.n === n);
                pickTable(n, { guests: t?.arrived?.guests, name: "" });
              }}
            >
              <option value="">Свободный стол…</option>
              {free.map((t) => (
                <option key={t.n} value={t.n}>
                  Стол {t.n} · {t.zone} · {seats(t.seats)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="hall">
        {tables.map((t) => (
          <button
            type="button"
            key={t.n}
            className={`hall-table${t.order ? " is-busy" : t.arrived ? " is-arrived" : t.next ? " is-booked" : ""}${table === t.n ? " is-on" : ""}`}
            onClick={() => pickTable(t.n, { guests: t.arrived?.guests, name: "" })}
          >
            <b>Стол {t.n}</b>
            <span>
              {t.zone} · {seats(t.seats)}
            </span>
            <span>
              {t.order ? `заказ №${t.order.id} · ${t.order.status}` : t.arrived ? `гость прибыл: ${t.arrived.name}` : t.next ? `бронь ${time(t.next.startsAt)}` : "свободен"}
            </span>
          </button>
        ))}
      </div>

      {!current && <Empty>Выберите стол, чтобы создать заказ или открыть текущий</Empty>}

      {current && (
        <section className="card section-card">
          {current.order ? (
            <>
              <OrderCard order={current.order}>
                <OrderActions order={current.order} />
              </OrderCard>
              {current.order.mine && (
                <>
                  <h3>Дозаказ</h3>
                  <DishPicker
                    submitLabel="Отправить на кухню"
                    onSubmit={(lines) => run(`/api/orders/${current.order.id}/items`, { lines }, "Дозаказ ушёл на кухню")}
                  />
                </>
              )}
            </>
          ) : (
            <>
              <h3>Новый заказ · стол {current.n}</h3>
              <div className="form-grid">
                <label>
                  Гостей
                  <input type="number" min={1} max={current.seats} value={guestCount} onChange={(e) => setGuestCount(e.target.value)} />
                </label>
                <label>
                  Имя гостя
                  <input maxLength={60} placeholder={current.arrived ? current.arrived.name : "Гость зала"} value={guestName} onChange={(e) => setGuestName(e.target.value)} />
                </label>
              </div>
              <DishPicker
                submitLabel="Создать заказ и отправить на кухню"
                onSubmit={async (lines) => {
                  const res = await run(
                    "/api/orders",
                    { channel: "зал", table: current.n, guests: Number(guestCount), guestName, lines },
                    (r) => `Заказ №${r.id} на кухне`
                  );
                  return res;
                }}
              />
            </>
          )}
        </section>
      )}
    </>
  );
}

export function KitchenTab() {
  const { data, run } = useStore();
  const now = useNow(10000);
  const all = (data?.orders || [])
    .filter((o) => ACTIVE.includes(o.status))
    .flatMap((o) => o.lines.filter((l) => l.cookStatus !== "готов").map((l) => ({ ...l, order: o, due: o.readyAt || o.createdAt })))
    .sort((a, b) => (a.cookStatus === "готовится" ? -1 : 0) - (b.cookStatus === "готовится" ? -1 : 0) || a.due - b.due);
  const queue = all.filter((l) => l.cookStatus === "готовится" || isKitchenNow(l.order, now));
  const later = all.filter((l) => !queue.includes(l));

  return (
    <>
      {!queue.length && <Empty>Очередь кухни пуста</Empty>}
      <div className="kitchen">
        {queue.map((l) => {
          const late = l.cookStatus === "готовится" && minutesLeft(l, now) === 0;
          return (
            <article key={l.id} className={`card kitchen-item${late ? " is-late" : ""}`}>
              <div className="row-between">
                <b>
                  {l.name} × {l.qty}
                </b>
                <Badge kind={l.cookStatus === "готовится" ? "wait" : "muted"}>{l.cookStatus}</Badge>
              </div>
              <p className="muted small">
                №{l.order.id} · {l.order.channel}
                {l.order.table ? ` · стол ${l.order.table}` : ""} · {l.order.readyAt ? `к ${when(l.order.readyAt, now)}` : `с ${time(l.order.createdAt)}`}
              </p>
              {l.comment && <p className="comment">{l.comment}</p>}
              <div className="row-between">
                <span className="muted small">
                  {l.cookStatus === "готовится" ? (late ? "время вышло" : `осталось ${minutesLeft(l, now)} мин`) : `норма ${l.cookMin} мин`}
                </span>
                <button type="button" className="btn btn-small btn-primary" onClick={() => run(`/api/kitchen/${l.id}/advance`)}>
                  {l.cookStatus === "очередь" ? "Начать" : "Готово"}
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {later.length > 0 && (
        <>
          <h3>Позже</h3>
          <p className="muted small">Заказы ко времени попадают в очередь за 2 часа до готовности.</p>
          <ul className="lines">
            {later.map((l) => (
              <li key={l.id}>
                <span>
                  {l.name} × {l.qty}
                </span>
                <span className="muted">
                  №{l.order.id} · {l.order.channel}
                </span>
                <span className="num">к {when(l.order.readyAt, now)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function RefundForm({ pay }) {
  const { run } = useStore();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(pay.refundable);
  const [reason, setReason] = useState("");
  if (!open)
    return (
      <button type="button" className="btn btn-small" onClick={() => setOpen(true)}>
        Возврат
      </button>
    );
  return (
    <form
      className="inline-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await run(`/api/payments/${pay.id}/refund`, { amount: Number(amount), reason }, "Возврат проведён")) setOpen(false);
      }}
    >
      <input type="number" min={1} max={pay.refundable} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Сумма" />
      <input required minLength={3} maxLength={200} placeholder="Причина" value={reason} onChange={(e) => setReason(e.target.value)} />
      <button className="btn btn-small btn-danger" type="submit">
        Вернуть
      </button>
    </form>
  );
}

export function CashTab() {
  const { data, can, run } = useStore();
  const [method, setMethod] = useState("карта");
  const due = (data?.orders || []).filter((o) => o.status === "подан");
  const payments = data?.payments || [];
  const today = new Date(useNow(60000)).toDateString();
  const todays = payments.filter((p) => new Date(String(p.created_at).replace(" ", "T")).toDateString() === today);
  const sum = (kind) => todays.filter((p) => p.kind === kind).reduce((s, p) => s + p.amount, 0);

  return (
    <>
      <div className="kpis">
        <div className="kpi">
          <b>{money(sum("оплата"))}</b>
          <span>выручка сегодня</span>
        </div>
        <div className="kpi">
          <b>{money(sum("возврат"))}</b>
          <span>возвраты сегодня</span>
        </div>
        <div className="kpi">
          <b>{due.length}</b>
          <span>ждут оплаты</span>
        </div>
      </div>

      <h3>К оплате</h3>
      <div className="toolbar">
        <span className="muted">Способ оплаты:</span>
        <div className="chips">
          {["карта", "наличные", "СБП"].map((m) => (
            <button type="button" key={m} className={method === m ? "is-on" : ""} onClick={() => setMethod(m)}>
              {m}
            </button>
          ))}
        </div>
      </div>
      {!due.length && <Empty>Поданных неоплаченных заказов нет. Оплата возможна только после подачи или выдачи.</Empty>}
      <div className="grid-2">
        {due.map((o) => (
          <OrderCard key={o.id} order={o}>
            <button type="button" className="btn btn-small btn-primary" onClick={() => run(`/api/orders/${o.id}/pay`, { method }, `Заказ №${o.id} оплачен и закрыт`)}>
              Оплатить {money(o.total)} · {method}
            </button>
          </OrderCard>
        ))}
      </div>

      <h3>Платежи</h3>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>№</th>
              <th>Заказ</th>
              <th>Вид</th>
              <th>Способ</th>
              <th className="num">Сумма</th>
              <th>Когда</th>
              <th>Кто</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}>
                <td>{p.id}</td>
                <td>{p.order_id}</td>
                <td>
                  <Badge kind={p.kind === "возврат" ? "bad" : "ok"}>{p.kind}</Badge>
                  {p.refund_of && <span className="muted small"> к №{p.refund_of}: {p.reason}</span>}
                </td>
                <td>{p.method}</td>
                <td className="num">{money(p.amount)}</td>
                <td>{dateTime(p.created_at)}</td>
                <td>{p.login || "—"}</td>
                <td>{can("payments.refund") && p.kind === "оплата" && p.refundable > 0 && <RefundForm pay={p} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
