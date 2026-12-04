import { useCallback, useEffect, useState } from "react";
import { api, download } from "../../api";
import { Badge, DataTable, Empty, Pager } from "../../components/ui";
import { ROLE_TITLES, dateTime } from "../../format";
import { useStore } from "../../store";

function useLoad(path) {
  const { flash } = useStore();
  const [data, setData] = useState(null);
  const load = useCallback(() => {
    api(path)
      .then(setData)
      .catch((e) => flash(e.message, "bad"));
  }, [path, flash]);
  useEffect(load, [load]);
  return [data, load, setData];
}

function kb(bytes) {
  return `${(bytes / 1024).toFixed(0)} КБ`;
}

function short(cipher) {
  const s = String(cipher || "");
  return s.length > 28 ? `${s.slice(0, 24)}…` : s || "—";
}

export function AdminOverview() {
  const [stats] = useLoad("/api/admin/stats");
  const [integrity, reload] = useLoad("/api/admin/integrity");
  if (!stats) return <Empty>Загрузка…</Empty>;
  return (
    <>
      <div className="kpis">
        <div className="kpi">
          <b>{kb(stats.bytes)}</b>
          <span>файл БД · {stats.pages} стр. по {stats.pageSize} Б</span>
        </div>
        <div className="kpi">
          <b>v{stats.schema}</b>
          <span>схема · SQLite {stats.sqlite}</span>
        </div>
        <div className="kpi">
          <b>{stats.sessions}</b>
          <span>активных сессий</span>
        </div>
        <div className="kpi">
          <b>{stats.audit}</b>
          <span>записей аудита</span>
        </div>
        <div className="kpi">
          <b>{stats.backups}</b>
          <span>резервных копий</span>
        </div>
        <div className="kpi">
          <b>{stats.crypto.algorithm}</b>
          <span>шифрование ПДн · ключ v{stats.crypto.keyVersion}</span>
        </div>
      </div>
      <p className="muted small">Файл: {stats.file}</p>

      <div className="row-between">
        <h3>Контроль целостности</h3>
        <button type="button" className="btn btn-small" onClick={reload}>
          Проверить снова
        </button>
      </div>
      {integrity && (
        <DataTable
          rows={integrity.checks}
          columns={[
            { key: "ok", label: "", render: (c) => <Badge kind={c.ok ? "ok" : "bad"}>{c.ok ? "ok" : `ошибок: ${c.count}`}</Badge> },
            { key: "name", label: "Проверка" },
            { key: "note", label: "Что проверяется" },
            { key: "detail", label: "Примеры", render: (c) => (c.detail.length ? JSON.stringify(c.detail) : "—") },
          ]}
        />
      )}
    </>
  );
}

export function AdminUsers() {
  const { data, run, flash } = useStore();
  const users = data?.users || [];
  const pairs = data?.pairs || [];
  const roles = data?.rbac?.roles || [];
  const staffRoles = roles.filter((r) => r.code !== "client");
  const [form, setForm] = useState({ login: "", role: "waiter", name: "", phone: "" });
  const [client, setClient] = useState({ login: "", name: "", phone: "" });
  const [temp, setTemp] = useState(null);
  const [who, setWho] = useState("all");
  const [status, setStatus] = useState("all");
  const [plain, setPlain] = useState({});
  const pair = (id) => pairs.find((p) => p.user_id === id);
  const activeN = users.filter((u) => u.active).length;
  const rows = users.filter((u) => {
    if (who === "staff" && u.role === "client") return false;
    if (who === "client" && u.role !== "client") return false;
    if (status === "on" && !u.active) return false;
    if (status === "off" && u.active) return false;
    return true;
  });

  const reveal = (res, login) => res?.tempPassword && setTemp({ login, password: res.tempPassword });
  const openPii = async (u) => {
    try {
      const row = await api(`/api/admin/users/${u.id}/reveal`, { method: "POST" });
      setPlain((prev) => ({ ...prev, [u.id]: row }));
    } catch (e) {
      flash(e.message, "bad");
    }
  };

  return (
    <>
      <p className="muted">
        Сотрудник и клиент создаются с временным паролем. ФИО и телефон хранятся шифротекстом: в списке виден шифр, открытый текст — только по кнопке
        «Расшифровать», и эта операция пишется в аудит. Активных: {activeN}, неактивных: {users.length - activeN}.
      </p>
      {temp && (
        <p className="note-ok">
          Временный пароль для <b>{temp.login}</b>: <code>{temp.password}</code>. Он показан один раз — передайте его лично.
        </p>
      )}
      <form
        className="inline-form card"
        onSubmit={async (e) => {
          e.preventDefault();
          const res = await run("/api/admin/users", form, "Сотрудник создан, выдан временный пароль");
          if (res) {
            reveal(res, form.login);
            setForm({ login: "", role: "waiter", name: "", phone: "" });
          }
        }}
      >
        <input required minLength={3} maxLength={32} placeholder="логин" value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value })} />
        <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} aria-label="Роль">
          {staffRoles.map((r) => (
            <option key={r.code} value={r.code}>
              {r.name}
            </option>
          ))}
        </select>
        <input required minLength={2} maxLength={60} placeholder="ФИО" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input type="tel" placeholder="телефон" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <button className="btn btn-small btn-primary" type="submit">
          Создать сотрудника
        </button>
      </form>
      <form
        className="inline-form card"
        onSubmit={async (e) => {
          e.preventDefault();
          const res = await run("/api/admin/users", { ...client, role: "client" }, "Клиент создан, выдан временный пароль");
          if (res) {
            reveal(res, client.login);
            setClient({ login: "", name: "", phone: "" });
          }
        }}
      >
        <input required minLength={3} maxLength={32} placeholder="логин клиента" value={client.login} onChange={(e) => setClient({ ...client, login: e.target.value })} />
        <input required minLength={2} maxLength={60} placeholder="ФИО" value={client.name} onChange={(e) => setClient({ ...client, name: e.target.value })} />
        <input required type="tel" placeholder="телефон" value={client.phone} onChange={(e) => setClient({ ...client, phone: e.target.value })} />
        <button className="btn btn-small btn-primary" type="submit">
          Создать клиента
        </button>
      </form>

      <div className="toolbar">
        <div className="chips">
          {[
            ["all", "Все"],
            ["staff", "Сотрудники"],
            ["client", "Клиенты"],
          ].map(([id, label]) => (
            <button key={id} type="button" className={who === id ? "is-on" : ""} onClick={() => setWho(id)}>
              {label}
            </button>
          ))}
        </div>
        <div className="chips">
          {[
            ["all", "Любой статус"],
            ["on", "Активные"],
            ["off", "Неактивные"],
          ].map(([id, label]) => (
            <button key={id} type="button" className={status === id ? "is-on" : ""} onClick={() => setStatus(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <DataTable
        rows={rows}
        columns={[
          { key: "id", label: "id" },
          { key: "login", label: "Логин" },
          {
            key: "role",
            label: "Роль",
            render: (u) =>
              u.role === "client" || u.login === data.me.login ? (
                ROLE_TITLES[u.role] || u.role_name
              ) : (
                <select value={u.role} onChange={(e) => run(`/api/admin/users/${u.id}/role`, { role: e.target.value }, "Роль изменена, сессии пользователя закрыты")} aria-label="Роль">
                  {roles
                    .filter((r) => r.code !== "client")
                    .map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.name}
                      </option>
                    ))}
                </select>
              ),
          },
          {
            key: "name",
            label: "Персональные данные",
            render: (u) =>
              plain[u.id] ? (
                <span>
                  {plain[u.id].name}
                  <br />
                  <span className="muted small">{plain[u.id].phone}</span>
                </span>
              ) : (
                <span className="row">
                  <code title={u.name}>{short(u.name)}</code>
                  <button type="button" className="btn btn-small" onClick={() => openPii(u)}>
                    Расшифровать
                  </button>
                </span>
              ),
          },
          {
            key: "pair",
            label: "1:1",
            render: (u) => {
              const p = pair(u.id);
              return <Badge kind={p?.pair_ok === "ok" ? "ok" : "bad"}>{u.employee_id ? `сотрудник #${u.employee_id}` : `клиент #${u.client_id}`}</Badge>;
            },
          },
          { key: "active", label: "Статус", render: (u) => <Badge kind={u.active ? "ok" : "bad"}>{u.active ? "активна" : "отключена"}</Badge> },
          {
            key: "act",
            label: "",
            render: (u) =>
              u.login !== data.me.login && (
                <span className="row">
                  <button type="button" className="btn btn-small" onClick={() => run(`/api/admin/users/${u.id}/toggle`, null, "Статус изменён")}>
                    {u.active ? "Отключить" : "Включить"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-small"
                    onClick={async () => window.confirm(`Сбросить пароль ${u.login}?`) && reveal(await run(`/api/admin/users/${u.id}/reset`, null, "Пароль сброшен"), u.login)}
                  >
                    Сброс пароля
                  </button>
                </span>
              ),
          },
        ]}
      />
    </>
  );
}

export function AdminRbac() {
  const { data, run } = useStore();
  const rbac = data?.rbac;
  const [role, setRole] = useState({ code: "", name: "" });
  if (!rbac) return <Empty>Нет данных</Empty>;
  const has = (roleId, permId) => rbac.grants.some((g) => g.role_id === roleId && g.permission_id === permId);
  return (
    <>
      <p className="muted">
        Новая роль сразу попадает в матрицу. Права включаются галочками и пишутся в <code>role_permissions</code>. АДБ не получает прав штатных
        процессов.
      </p>
      <form
        className="inline-form card"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await run("/api/admin/roles", role, `Роль «${role.name}» создана`)) setRole({ code: "", name: "" });
        }}
      >
        <input required minLength={2} maxLength={20} placeholder="код, латиницей" value={role.code} onChange={(e) => setRole({ ...role, code: e.target.value })} />
        <input required minLength={2} maxLength={40} placeholder="название роли" value={role.name} onChange={(e) => setRole({ ...role, name: e.target.value })} />
        <button className="btn btn-small btn-primary" type="submit">
          Создать роль
        </button>
      </form>
      <div className="table-wrap">
        <table className="table matrix">
          <thead>
            <tr>
              <th>Право</th>
              {rbac.roles.map((r) => (
                <th key={r.id}>{ROLE_TITLES[r.code] || r.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rbac.permissions.map((p) => (
              <tr key={p.id}>
                <td>
                  {p.name}
                  <br />
                  <code className="muted small">{p.code}</code>
                </td>
                {rbac.roles.map((r) => {
                  const on = has(r.id, p.id);
                  const locked = r.code === "dba" && (p.code.startsWith("admin.") || !on);
                  return (
                    <td key={r.id} className="center">
                      <input
                        type="checkbox"
                        checked={on}
                        disabled={locked}
                        aria-label={`${r.code} ${p.code}`}
                        onChange={() => run("/api/admin/rbac", { role: r.code, permission: p.code, on: !on }, "Матрица прав обновлена")}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function AdminTables() {
  const { data, flash } = useStore();
  const [name, setName] = useState("");
  const [page, setPage] = useState(1);
  const [view, setView] = useState(null);

  useEffect(() => {
    if (!name) return;
    api(`/api/admin/tables/${encodeURIComponent(name)}?page=${page}`)
      .then(setView)
      .catch((e) => flash(e.message, "bad"));
  }, [name, page, flash]);

  const list = data?.tablesInfo || [];
  return (
    <div className="split">
      <ul className="side-list">
        {list.map((t) => (
          <li key={t.name}>
            <button
              type="button"
              className={name === t.name ? "is-on" : ""}
              onClick={() => {
                setName(t.name);
                setPage(1);
              }}
            >
              <span>
                {t.name}
                {t.type === "view" && <em className="muted"> view</em>}
              </span>
              <span className="muted">{t.rows}</span>
            </button>
          </li>
        ))}
      </ul>
      <div>
        {!view ? (
          <Empty>Выберите таблицу или представление</Empty>
        ) : (
          <>
            <p className="muted small">
              {view.name}: {view.total} строк ·{" "}
              {view.columns.map((c) => `${c.name}${c.pk ? " PK" : ""}${c.type ? ` ${c.type}` : ""}${c.notnull ? " NOT NULL" : ""}`).join(", ")}
            </p>
            <DataTable rows={view.rows} />
            <Pager page={view.page} pages={view.pages} onPage={setPage} />
          </>
        )}
      </div>
    </div>
  );
}

const SAMPLES = [
  "SELECT login, full_name, phone FROM users",
  "SELECT * FROM v_rbac ORDER BY role",
  "SELECT * FROM v_stock WHERE is_low = 1",
  "SELECT * FROM v_revenue_daily ORDER BY day DESC",
  "SELECT * FROM v_kitchen_queue",
];

export function AdminSql() {
  const { flash } = useStore();
  const [q, setQ] = useState(SAMPLES[0]);
  const [res, setRes] = useState(null);
  const exec = async (e) => {
    e?.preventDefault();
    try {
      setRes(await api("/api/admin/sql", { method: "POST", body: { q } }));
    } catch (err) {
      flash(err.message, "bad");
      setRes(null);
    }
  };
  return (
    <>
      <p className="muted">Консоль только для чтения: отдельное соединение SQLite в режиме read-only, разрешены SELECT, WITH, EXPLAIN. Каждый запрос пишется в аудит.</p>
      <div className="chips">
        {SAMPLES.map((s) => (
          <button type="button" key={s} onClick={() => setQ(s)}>
            {s.length > 40 ? `${s.slice(0, 38)}…` : s}
          </button>
        ))}
      </div>
      <form className="form" onSubmit={exec}>
        <textarea className="code" rows={4} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.ctrlKey && e.key === "Enter" && exec(e)} />
        <button className="btn btn-primary btn-small" type="submit">
          Выполнить (Ctrl+Enter)
        </button>
      </form>
      {res && (
        <>
          <p className="muted small">
            Строк: {res.total}
            {res.total > res.rows.length ? `, показано ${res.rows.length}` : ""}
          </p>
          <DataTable rows={res.rows} />
        </>
      )}
    </>
  );
}

export function AdminAudit() {
  const { flash } = useStore();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [res, setRes] = useState(null);
  useEffect(() => {
    const t = setTimeout(() => {
      api(`/api/admin/audit?page=${page}&q=${encodeURIComponent(q)}`)
        .then(setRes)
        .catch((e) => flash(e.message, "bad"));
    }, 250);
    return () => clearTimeout(t);
  }, [q, page, flash]);
  return (
    <>
      <div className="toolbar">
        <input
          className="search"
          type="search"
          placeholder="операция, таблица или логин"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        <button type="button" className="btn btn-small" onClick={() => download("/api/export/audit", "myaso-audit.csv").catch((e) => flash(e.message, "bad"))}>
          Весь журнал в CSV
        </button>
        {res && <span className="muted small">записей: {res.total}</span>}
      </div>
      {res && (
        <>
          <DataTable
            rows={res.rows}
            columns={[
              { key: "id", label: "№" },
              { key: "created_at", label: "Когда", render: (r) => dateTime(r.created_at) },
              { key: "login", label: "Кто" },
              { key: "action", label: "Операция" },
              { key: "entity", label: "Объект", render: (a) => `${a.entity}${a.entity_id ? ` #${a.entity_id}` : ""}` },
              { key: "old_value", label: "До", render: (a) => <code className="small">{a.old_value || "—"}</code> },
              { key: "new_value", label: "После", render: (a) => <code className="small">{a.new_value || "—"}</code> },
            ]}
          />
          <Pager page={res.page} pages={res.pages} onPage={setPage} />
        </>
      )}
    </>
  );
}

export function AdminBackups() {
  const { flash, refresh } = useStore();
  const [password, setPassword] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [res, setRes] = useState(null);

  const query = `/api/admin/backups?q=${encodeURIComponent(q)}&kind=${encodeURIComponent(kind)}&from=${from}&to=${to}`;
  useEffect(() => {
    const t = setTimeout(() => {
      api(query)
        .then(setRes)
        .catch((e) => flash(e.message, "bad"));
    }, 200);
    return () => clearTimeout(t);
  }, [query, flash]);

  const reload = () => api(query).then(setRes);

  const create = async () => {
    try {
      const r = await api("/api/admin/backups", { method: "POST" });
      await reload();
      flash(`Копия ${r.created.name} создана`);
    } catch (e) {
      flash(e.message, "bad");
    }
  };

  const restore = async (name) => {
    if (!password) return flash("Введите пароль АДБ для подтверждения", "bad");
    if (!window.confirm(`Восстановить базу из ${name}? Текущее состояние сохранится в копию prerestore.`)) return;
    setBusy(true);
    try {
      const r = await api(`/api/admin/backups/${encodeURIComponent(name)}/restore`, { method: "POST", body: { password } });
      setResult(r);
      setPassword("");
      flash(`База восстановлена из ${r.restored}`);
      await refresh();
      setRes(await api(query));
    } catch (e) {
      flash(e.message, "bad");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <p className="muted">
        Полная копия делается командой <code>VACUUM INTO</code> — согласованный снимок без остановки сервера. Перед восстановлением копия
        проверяется (<code>PRAGMA integrity_check</code> и версия схемы), а текущая база сохраняется в копию <code>prerestore</code>. «В архив»
        оставляет рабочую копию и добавляет отдельный архивный файл. Список фильтруется по имени, дате и типу.
      </p>
      <div className="toolbar">
        <button type="button" className="btn btn-primary btn-small" onClick={create}>
          Создать копию
        </button>
        <input className="search" type="search" placeholder="имя файла" value={q} onChange={(e) => setQ(e.target.value)} />
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="С даты" />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="По дату" />
        <input type="password" placeholder="пароль АДБ для восстановления" value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      <div className="chips">
        {[
          ["", "Все"],
          ["рабочая", "Рабочие"],
          ["архив", "Архив"],
        ].map(([id, label]) => (
          <button key={label} type="button" className={kind === id ? "is-on" : ""} onClick={() => setKind(id)}>
            {label}
          </button>
        ))}
        {res && <span className="muted small">показано {res.backups.length} из {res.total}</span>}
      </div>
      {result && (
        <div className="card">
          <p className="note-ok">
            Восстановлено из {result.restored}. Страховочная копия: {result.safety}.
          </p>
          <DataTable
            rows={result.checks}
            columns={[
              { key: "ok", label: "", render: (c) => <Badge kind={c.ok ? "ok" : "bad"}>{c.ok ? "ok" : c.count}</Badge> },
              { key: "name", label: "Проверка после восстановления" },
            ]}
          />
        </div>
      )}
      <DataTable
        rows={res?.backups || []}
        empty="Копий пока нет"
        columns={[
          { key: "kind", label: "Тип", render: (b) => <Badge kind={b.kind === "архив" ? "muted" : "ok"}>{b.kind}</Badge> },
          { key: "name", label: "Файл" },
          { key: "size", label: "Размер", num: true, render: (b) => kb(b.size) },
          { key: "at", label: "Создана", render: (b) => new Date(b.at).toLocaleString("ru-RU") },
          {
            key: "act",
            label: "",
            render: (b) => (
              <span className="row">
                <button type="button" className="btn btn-small" onClick={() => download(`/api/admin/backups/${encodeURIComponent(b.name)}`, b.name).catch((e) => flash(e.message, "bad"))}>
                  Скачать
                </button>
                {b.kind !== "архив" && (
                  <button
                    type="button"
                    className="btn btn-small"
                    onClick={async () => {
                      try {
                        const r = await api(`/api/admin/backups/${encodeURIComponent(b.name)}/archive`, { method: "POST" });
                        setRes(await api(query));
                        flash(`Архив ${r.archived.name} создан`);
                      } catch (e) {
                        flash(e.message, "bad");
                      }
                    }}
                  >
                    В архив
                  </button>
                )}
                <button type="button" className="btn btn-small btn-danger" disabled={busy} onClick={() => restore(b.name)}>
                  Восстановить
                </button>
              </span>
            ),
          },
        ]}
      />
    </>
  );
}

export function AdminCrypto() {
  const { flash } = useStore();
  const [info, , setInfo] = useLoad("/api/admin/crypto");
  const [choice, setChoice] = useState("");
  const [rotate, setRotate] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  if (!info) return <Empty>Загрузка…</Empty>;
  const algo = choice || info.active.algorithm;
  const title = (id) => info.algorithms.find((a) => a.id === id)?.title || id;
  const same = algo === info.active.algorithm && !rotate;
  const total = info.coverage.reduce((s, f) => s + f.total, 0);
  const current = info.coverage.reduce((s, f) => s + f.current, 0);
  const nextVer = rotate ? info.active.keyVersion + 1 : info.active.keyVersion;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api("/api/admin/crypto", { method: "POST", body: { algorithm: algo, rotateKey: rotate, password } });
      setInfo(r);
      setResult(r.result);
      setRotate(false);
      setPassword("");
      setChoice("");
      flash(`Перешифровано ${r.result.fields} значений`);
    } catch (err) {
      flash(err.message, "bad");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="kpis">
        <div className="kpi">
          <b>{title(info.active.algorithm)}</b>
          <span>действующий метод</span>
        </div>
        <div className="kpi">
          <b>v{info.active.keyVersion}</b>
          <span>версия ключа</span>
        </div>
        <div className="kpi">
          <b>
            {current} / {total}
          </b>
          <span>значений по текущей политике</span>
        </div>
      </div>
      <p className="muted">
        Доступны несколько типов шифрования, действует один. АДБ выбирает метод и версию ключа, но не видит ни ключей, ни открытого текста: ключи выводятся из мастер-ключа приложения (HKDF) и в
        базе не хранятся. Каждое значение помечено методом: <code>enc:метод:vверсия:данные</code>. Мастер-ключ:{" "}
        {info.masterFromEnv ? "из переменной MYASO_CRYPTO_KEY" : "демонстрационный — для эксплуатации задайте MYASO_CRYPTO_KEY"}.
      </p>

      <DataTable
        rows={info.coverage}
        columns={[
          { key: "field", label: "Поле" },
          { key: "total", label: "Значений", num: true },
          { key: "counts", label: "Чем зашифровано", render: (f) => Object.entries(f.counts).map(([k, v]) => `${k}: ${v}`).join("; ") || "—" },
          { key: "current", label: "Актуально", num: true },
          { key: "broken", label: "Битых", num: true },
        ]}
      />

      <form className="card form" onSubmit={submit}>
        <h3>Сменить механизм защиты</h3>
        <div className="algo-grid">
          {info.algorithms.map((a) => (
            <button type="button" key={a.id} className={`algo${algo === a.id ? " is-on" : ""}`} onClick={() => setChoice(a.id)}>
              <b>{a.title}</b>
              <span className="muted small">{a.note}</span>
              {a.id === info.active.algorithm && <Badge kind="ok">сейчас</Badge>}
            </button>
          ))}
        </div>
        <label className="check">
          <input type="checkbox" checked={rotate} onChange={(e) => setRotate(e.target.checked)} />
          Ротация ключа: новая версия v{info.active.keyVersion + 1}
        </label>
        <label>
          Пароль АДБ для подтверждения
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <p className="muted small">
          {same
            ? "Выберите другой метод или включите ротацию ключа."
            : `${title(info.active.algorithm)} v${info.active.keyVersion} → ${title(algo)} v${nextVer}: все ${total} значений будут расшифрованы и зашифрованы заново в одной транзакции с проверкой; при любой ошибке — откат.`}
        </p>
        <button className="btn btn-primary" type="submit" disabled={busy || same || !password}>
          {busy ? "Перешифровываю…" : "Применить и перешифровать"}
        </button>
      </form>

      {result && (
        <div className="card">
          <h3>Готово</h3>
          <ol className="steps">
            <li>
              Расшифровано старым методом: {title(result.from.algorithm)} v{result.from.keyVersion}
            </li>
            <li>
              Зашифровано новым: {title(result.to.algorithm)} v{result.to.keyVersion}
            </li>
            <li>
              Проверено {result.fields} значений в {result.rows} строках, индексы телефонов пересчитаны
            </li>
          </ol>
          <p className="muted small">До:</p>
          <code className="cipher">{result.before}</code>
          <p className="muted small">После:</p>
          <code className="cipher">{result.after}</code>
        </div>
      )}

      <h3>История политик</h3>
      <DataTable
        rows={info.history}
        columns={[
          { key: "id", label: "№", render: (h) => `${h.id}${h.is_active ? " · активна" : ""}` },
          { key: "algorithm", label: "Метод", render: (h) => title(h.algorithm) },
          { key: "key_version", label: "Ключ", render: (h) => `v${h.key_version}` },
          { key: "fields_done", label: "Полей", num: true },
          { key: "login", label: "Кто", render: (h) => h.login || "установка" },
          { key: "changed_at", label: "Когда", render: (r) => dateTime(r.changed_at) },
        ]}
      />
    </>
  );
}
