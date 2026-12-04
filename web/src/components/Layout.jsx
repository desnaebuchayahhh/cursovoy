import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { ROLE_TITLES } from "../format";
import { useStore } from "../store";

export default function Layout() {
  const { me, cartCount, toast, online, logout, catalog } = useStore();
  const place = catalog.settings || {};
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const close = () => setOpen(false);

  return (
    <div className="app">
      <header className="header">
        <div className="container header-row">
          <Link className="logo" to="/" onClick={close}>
            The <b>мясо</b>
          </Link>
          <button className="burger" type="button" aria-label="Меню" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? "✕" : "☰"}
          </button>
          <nav className={`nav${open ? " is-open" : ""}`} onClick={close}>
            <NavLink to="/menu">Меню</NavLink>
            <NavLink to="/booking">Бронь</NavLink>
            <NavLink to="/pickup">
              Самовывоз{cartCount > 0 && <span className="nav-count">{cartCount}</span>}
            </NavLink>
            {me ? (
              <>
                <NavLink to="/cabinet">{me.role === "client" ? "Кабинет" : "Панель"}</NavLink>
                <span className="nav-user" title={me.name}>
                  {ROLE_TITLES[me.role] || me.roleName}
                </span>
                <button
                  type="button"
                  className="btn btn-small"
                  onClick={async () => {
                    await logout();
                    nav("/");
                  }}
                >
                  Выйти
                </button>
              </>
            ) : (
              <NavLink className="btn btn-small" to="/login">
                Войти
              </NavLink>
            )}
          </nav>
        </div>
      </header>

      {!online && <div className="offline">Нет связи с сервером. Запустите в папке web: npm run dev</div>}

      <main className="main">
        <Outlet />
      </main>

      <footer className="footer">
        <div className="container footer-row">
          <span>
            {place.name || "The мясо"}
            {place.address ? ` · ${place.address}` : ""}
          </span>
          <span>
            {place.open_time ? `${String(place.open_time).slice(0, 5)}–${String(place.close_time).slice(0, 5)}` : "Ежедневно"}
            {place.phone ? ` · ${place.phone}` : ""}
          </span>
        </div>
      </footer>

      {toast && (
        <div className={`toast is-${toast.kind}`} role="status">
          {toast.text}
        </div>
      )}
    </div>
  );
}
