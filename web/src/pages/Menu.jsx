import { useState } from "react";
import { money } from "../format";
import { useStore } from "../store";

export default function Menu() {
  const { catalog, addToCart } = useStore();
  const [cat, setCat] = useState("all");
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const list = catalog.dishes.filter(
    (d) => (cat === "all" || d.cat === cat) && (!query || d.name.toLowerCase().includes(query))
  );

  return (
    <section className="container section">
      <div className="row-between">
        <h1>Меню</h1>
        <input className="search" type="search" placeholder="Поиск блюда" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="chips">
        <button type="button" className={cat === "all" ? "is-on" : ""} onClick={() => setCat("all")}>
          Все
        </button>
        {catalog.categories.map((c) => (
          <button type="button" key={c.code} className={cat === c.code ? "is-on" : ""} onClick={() => setCat(c.code)}>
            {c.name}
          </button>
        ))}
      </div>
      <div className="grid-3">
        {list.map((d) => (
          <article className={`card dish${d.available ? "" : " is-off"}`} key={d.id}>
            <img className="card-img" src={d.img} alt="" loading="lazy" />
            <div className="row-between">
              <h3>{d.name}</h3>
              <b>{money(d.price)}</b>
            </div>
            <p className="muted">{d.text}</p>
            <div className="row-between">
              <span className="muted small">
                {d.weight} · {d.cookMin} мин
              </span>
              {d.available ? (
                <button type="button" className="btn btn-small" onClick={() => addToCart(d.id)}>
                  В корзину
                </button>
              ) : (
                <span className="muted small">нет в наличии</span>
              )}
            </div>
          </article>
        ))}
      </div>
      {!list.length && <p className="empty">Ничего не найдено</p>}
    </section>
  );
}
