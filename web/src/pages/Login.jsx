import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { DEMO_LOGINS, DEMO_PASSWORD, ROLE_TITLES } from "../format";
import { useStore } from "../store";

const DEMO_ROLE = { ivan: "client" };

export default function Login() {
  const { me, login, register } = useStore();
  const [params] = useSearchParams();
  const next = params.get("next") || "/cabinet";
  const nav = useNavigate();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ login: "", password: "", name: "", phone: "" });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  if (me) return <Navigate to={next} replace />;

  const submit = async (e) => {
    e.preventDefault();
    const user = mode === "login" ? await login(form.login, form.password) : await register(form);
    if (user) nav(next);
  };

  return (
    <section className="container section narrow">
      <h1>{mode === "login" ? "Вход" : "Регистрация гостя"}</h1>
      <form className="form card" onSubmit={submit}>
        <label>
          Логин
          <input required autoComplete="username" value={form.login} onChange={set("login")} />
        </label>
        <label>
          Пароль
          <input
            required
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={form.password}
            onChange={set("password")}
          />
        </label>
        {mode === "register" && (
          <>
            <p className="muted small">Не короче 8 символов, буквы и цифры. Имя и телефон хранятся в зашифрованном виде.</p>
            <label>
              Имя
              <input required minLength={2} maxLength={60} value={form.name} onChange={set("name")} />
            </label>
            <label>
              Телефон
              <input required type="tel" placeholder="+7 900 000-00-00" value={form.phone} onChange={set("phone")} />
            </label>
          </>
        )}
        <button className="btn btn-primary" type="submit">
          {mode === "login" ? "Войти" : "Зарегистрироваться"}
        </button>
        <button type="button" className="link" onClick={() => setMode(mode === "login" ? "register" : "login")}>
          {mode === "login" ? "Нет учётной записи? Регистрация" : "Уже есть учётная запись? Вход"}
        </button>
      </form>

      {mode === "login" && (
        <div className="card demo">
          <p className="muted small">Быстрый вход под демо-учёткой (пароль {DEMO_PASSWORD})</p>
          <div className="chips">
            {DEMO_LOGINS.map((l) => (
              <button type="button" key={l} onClick={async () => (await login(l, DEMO_PASSWORD)) && nav(next)}>
                {l} · {ROLE_TITLES[DEMO_ROLE[l] || l]}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
