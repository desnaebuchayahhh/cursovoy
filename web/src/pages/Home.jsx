import { Link } from "react-router-dom";
import { money } from "../format";
import { useStore } from "../store";

export default function Home() {
  const { catalog } = useStore();
  const popular = catalog.dishes.filter((d) => d.cat === "steaks" && d.available).slice(0, 3);

  return (
    <>
      <section className="hero">
        <div className="container hero-row">
          <div>
            <h1>Мясной ресторан в центре Москвы</h1>
            <p className="lead">Стейки на углях, гриль и закуски. Бронируйте стол, заказывайте блюда заранее или забирайте с собой.</p>
            <div className="row">
              <Link className="btn btn-primary" to="/booking">
                Забронировать стол
              </Link>
              <Link className="btn" to="/menu">
                Смотреть меню
              </Link>
            </div>
          </div>
          <img
            className="hero-img"
            alt="Стейк на гриле"
            src="https://images.unsplash.com/photo-1600891964092-4316c288032e?auto=format&fit=crop&w=900&q=70"
          />
        </div>
      </section>

      <section className="container section">
        <h2>Как заказать</h2>
        <div className="grid-3">
          <Link className="card card-link" to="/booking">
            <h3>В зале</h3>
            <p className="muted">Бронь на 2 часа. Свободный стол подбирается автоматически по числу гостей.</p>
          </Link>
          <Link className="card card-link" to="/booking">
            <h3>Предзаказ</h3>
            <p className="muted">Выберите блюда при брони — кухня приготовит их к вашему приходу.</p>
          </Link>
          <Link className="card card-link" to="/pickup">
            <h3>Самовывоз</h3>
            <p className="muted">Укажите время — заказ будет готов к нему. Оплата при получении.</p>
          </Link>
        </div>
      </section>

      {popular.length > 0 && (
        <section className="container section">
          <h2>Популярные стейки</h2>
          <div className="grid-3">
            {popular.map((d) => (
              <article className="card" key={d.id}>
                <img className="card-img" src={d.img} alt="" loading="lazy" />
                <div className="row-between">
                  <h3>{d.name}</h3>
                  <b>{money(d.price)}</b>
                </div>
                <p className="muted">{d.text}</p>
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
