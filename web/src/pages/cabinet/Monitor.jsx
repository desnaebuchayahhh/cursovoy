import { useEffect, useState } from "react";
import { api } from "../../api";
import { Empty } from "../../components/ui";
import { money } from "../../format";
import { useStore } from "../../store";

function Columns({ rows, value, label }) {
  const max = Math.max(1, ...rows.map((r) => Number(r[value]) || 0));
  return (
    <div className="chart" role="img" aria-label="Столбчатый график">
      {rows.map((r) => (
        <div className="chart-col" key={r.day} title={`${r.day}: ${r[value]}`}>
          <i style={{ height: `${Math.max(4, (Number(r[value]) / max) * 100)}%` }} />
          <span>{label(r)}</span>
        </div>
      ))}
    </div>
  );
}

export function AdminMonitor() {
  const { flash } = useStore();
  const [data, setData] = useState(null);

  useEffect(() => {
    let alive = true;
    api("/api/admin/monitor")
      .then((r) => alive && setData(r))
      .catch((e) => flash(e.message, "bad"));
    return () => {
      alive = false;
    };
  }, [flash]);

  if (!data) return <Empty>Загрузка…</Empty>;
  const u = data.users;

  return (
    <>
      <p className="muted">Статистика за сегодня и графики за последние 14 дней. Персональные данные сюда не попадают.</p>
      <div className="kpis">
        <div className="kpi">
          <b>{u.active}</b>
          <span>активных пользователей</span>
        </div>
        <div className={`kpi${u.inactive ? " is-bad" : ""}`}>
          <b>{u.inactive}</b>
          <span>неактивных</span>
        </div>
        <div className="kpi">
          <b>{u.staff}</b>
          <span>сотрудников</span>
        </div>
        <div className="kpi">
          <b>{u.clients}</b>
          <span>клиентов</span>
        </div>
        <div className="kpi">
          <b>{data.sessions}</b>
          <span>живых сессий</span>
        </div>
        <div className="kpi">
          <b>{data.openOrders}</b>
          <span>открытых заказов</span>
        </div>
        <div className="kpi">
          <b>{data.ordersToday.n}</b>
          <span>заказов сегодня · {money(data.ordersToday.revenue)}</span>
        </div>
        <div className="kpi">
          <b>{data.auditToday}</b>
          <span>записей аудита сегодня</span>
        </div>
      </div>

      <div className="grid-2">
        <section>
          <h3>Заказы по дням</h3>
          <Columns rows={data.orders} value="n" label={(r) => `${r.day.slice(8)}.${r.day.slice(5, 7)}`} />
        </section>
        <section>
          <h3>Выручка по дням</h3>
          <Columns rows={data.orders} value="revenue" label={(r) => `${r.day.slice(8)}.${r.day.slice(5, 7)}`} />
        </section>
        <section>
          <h3>События аудита</h3>
          <Columns rows={data.audit} value="n" label={(r) => `${r.day.slice(8)}.${r.day.slice(5, 7)}`} />
        </section>
        <section>
          <h3>Пользователи по ролям</h3>
          <div className="bars role-bars">
            {data.byRole.map((r) => (
              <div key={r.code} className="bar-row">
                <span>{r.name}</span>
                <div className="bar">
                  <i style={{ width: `${((r.active + r.inactive) / Math.max(u.total, 1)) * 100}%` }} />
                </div>
                <span className="num">
                  {r.active} акт. / {r.inactive} неакт.
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <h3>Каналы заказов</h3>
      <div className="bars">
        {data.channels.map((c) => (
          <div key={c.channel} className="bar-row">
            <span>{c.channel}</span>
            <div className="bar">
              <i style={{ width: `${(c.n / Math.max(...data.channels.map((x) => x.n), 1)) * 100}%` }} />
            </div>
            <span className="num">
              {c.n} · {money(c.revenue)}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}
