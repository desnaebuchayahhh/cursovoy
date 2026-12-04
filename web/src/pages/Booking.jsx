import { useState } from "react";
import { Link } from "react-router-dom";
import { addDays, isoDate, money, slotTimes } from "../format";
import { useStore } from "../store";

function HoursNote() {
  const { catalog } = useStore();
  const s = catalog.settings || {};
  const open = String(s.open_time || "12:00").slice(0, 5);
  const close = String(s.close_time || "23:00").slice(0, 5);
  const until = String(s.booking_until || "21:00").slice(0, 5);
  return (
    <p className="muted">
      Работаем с {open} до {close}, бронь — с {open} до {until} и не дальше чем на 60 дней.
    </p>
  );
}

export function BookingForm({ onDone }) {
  const { me, can, catalog, run } = useStore();
  const guestSelf = me?.role === "client";
  const [form, setForm] = useState({
    date: isoDate(addDays(1)),
    time: "19:00",
    guests: 2,
    name: "",
    phone: "",
    comment: "",
  });
  const [pre, setPre] = useState([]);
  const [done, setDone] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const s = catalog.settings || {};
  const times = slotTimes(s.open_time, s.booking_until);
  const stay = Number(s.booking_hours) || 2;
  const preHours = Number(s.preorder_hours) || 2;

  if (!me) {
    return (
      <div className="card">
        <p>Чтобы забронировать стол, войдите или зарегистрируйтесь — бронь появится в личном кабинете.</p>
        <Link className="btn btn-primary" to="/login?next=/booking">
          Войти
        </Link>
      </div>
    );
  }
  if (!can("bookings.create")) return <p className="empty">У вашей роли нет права создавать брони.</p>;

  const submit = async (e) => {
    e.preventDefault();
    const res = await run(
      "/api/bookings",
      { ...form, guests: Number(form.guests), preIds: pre },
      (r) => `Бронь №${r.id}: стол ${r.table}`
    );
    if (res) {
      setDone(res);
      setPre([]);
      onDone?.(res);
    }
  };

  return (
    <form className="form card" onSubmit={submit}>
      <div className="form-grid">
        <label>
          Дата
          <input type="date" required min={isoDate()} max={isoDate(addDays(60))} value={form.date} onChange={set("date")} />
        </label>
        <label>
          Время
          <select value={form.time} onChange={set("time")}>
            {times.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Гостей
          <input type="number" min={1} max={12} required value={form.guests} onChange={set("guests")} />
        </label>
        {!guestSelf && (
          <>
            <label>
              Имя гостя
              <input required minLength={2} maxLength={60} value={form.name} onChange={set("name")} />
            </label>
            <label>
              Телефон гостя
              <input required type="tel" placeholder="+7 900 000-00-00" value={form.phone} onChange={set("phone")} />
            </label>
          </>
        )}
      </div>
      <label>
        Комментарий
        <input maxLength={200} placeholder="Детский стул, у окна" value={form.comment} onChange={set("comment")} />
      </label>

      <details className="preorder">
        <summary>Предзаказ блюд {pre.length > 0 && `· ${pre.length}`}</summary>
        <p className="muted small">Не позднее чем за {preHours} ч до визита. Кухня приготовит блюда к началу брони.</p>
        <div className="check-list">
          {catalog.dishes
            .filter((d) => d.available)
            .map((d) => (
              <label key={d.id} className="check">
                <input
                  type="checkbox"
                  checked={pre.includes(d.id)}
                  onChange={() => setPre(pre.includes(d.id) ? pre.filter((x) => x !== d.id) : [...pre, d.id])}
                />
                <span>{d.name}</span>
                <span className="muted">{money(d.price)}</span>
              </label>
            ))}
        </div>
      </details>

      <button className="btn btn-primary" type="submit">
        Забронировать
      </button>
      {done && (
        <p className="note-ok">
          Бронь №{done.id} подтверждена: стол {done.table} ({done.zone}), {form.date} в {form.time}, на {stay} ч.
        </p>
      )}
    </form>
  );
}

export default function Booking() {
  return (
    <section className="container section narrow">
      <h1>Бронирование стола</h1>
      <HoursNote />
      <BookingForm />
    </section>
  );
}
