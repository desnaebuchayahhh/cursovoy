import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { money } from "../format";
import { useStore } from "../store";

function defaultTime() {
  const d = new Date(Date.now() + 45 * 60000);
  const m = Math.ceil(d.getMinutes() / 15) * 15;
  d.setMinutes(m, 0, 0);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
}

export default function Pickup() {
  const { me, can, cart, cartSum, dishById, setCartQty, clearCart, run, catalog } = useStore();
  const open = String(catalog.settings?.open_time || "12:00").slice(0, 5);
  const close = String(catalog.settings?.close_time || "23:00").slice(0, 5);
  const [readyAt, setReadyAt] = useState(defaultTime);
  const [note, setNote] = useState("");
  const nav = useNavigate();
  const lines = cart.map((x) => ({ ...x, dish: dishById(x.id) })).filter((x) => x.dish);
  const maxCook = Math.max(0, ...lines.map((l) => l.dish.cookMin));

  const submit = async (e) => {
    e.preventDefault();
    const res = await run(
      "/api/orders",
      { channel: "самовывоз", readyAt, note, lines: lines.map((l) => ({ dishId: l.id, qty: l.qty })) },
      (r) => `Заказ №${r.id} принят, готов к ${readyAt}`
    );
    if (res) {
      clearCart();
      nav("/cabinet");
    }
  };

  return (
    <section className="container section narrow">
      <h1>Самовывоз</h1>
      {!lines.length ? (
        <div className="card">
          <p>Корзина пуста.</p>
          <Link className="btn btn-primary" to="/menu">
            Выбрать блюда
          </Link>
        </div>
      ) : (
        <form className="form card" onSubmit={submit}>
          <ul className="lines">
            {lines.map((l) => (
              <li key={l.id}>
                <span>{l.dish.name}</span>
                <span className="stepper">
                  <button type="button" onClick={() => setCartQty(l.id, l.qty - 1)} aria-label="Меньше">
                    −
                  </button>
                  <b>{l.qty}</b>
                  <button type="button" onClick={() => setCartQty(l.id, l.qty + 1)} aria-label="Больше">
                    +
                  </button>
                </span>
                <span className="num">{money(l.dish.price * l.qty)}</span>
              </li>
            ))}
          </ul>
          <div className="row-between total">
            <span>Итого</span>
            <b>{money(cartSum)}</b>
          </div>
          <div className="form-grid">
            <label>
              Забрать в
              <input type="time" min={open} max={close} step={900} required value={readyAt} onChange={(e) => setReadyAt(e.target.value)} />
            </label>
            <label>
              Комментарий
              <input maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Без лука" />
            </label>
          </div>
          <p className="muted small">Готовим не меньше {maxCook + 10} мин. Оплата при получении — карта, наличные или СБП.</p>
          {!me ? (
            <Link className="btn btn-primary" to="/login?next=/pickup">
              Войти, чтобы оформить
            </Link>
          ) : can("orders.pickup") ? (
            <button className="btn btn-primary" type="submit">
              Оформить заказ
            </button>
          ) : (
            <p className="empty">Самовывоз оформляет только клиент.</p>
          )}
        </form>
      )}
    </section>
  );
}
