import { tone } from "../format";

export function Badge({ children, kind }) {
  return <span className={`badge is-${kind || tone(children)}`}>{children}</span>;
}

export function Empty({ children }) {
  return <p className="empty">{children}</p>;
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={value === t.id}
          className={value === t.id ? "is-on" : ""}
          onClick={() => onChange(t.id)}
          title={t.key ? `Клавиша ${t.key.toUpperCase()}` : undefined}
        >
          {t.label}
          {t.count ? <span className="tab-count">{t.count}</span> : null}
          {t.key ? <kbd>{t.key.toUpperCase()}</kbd> : null}
        </button>
      ))}
    </div>
  );
}

export function Pager({ page, pages, onPage }) {
  if (pages <= 1) return null;
  return (
    <div className="pager">
      <button type="button" className="btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        ←
      </button>
      <span>
        {page} / {pages}
      </span>
      <button type="button" className="btn" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        →
      </button>
    </div>
  );
}

export function DataTable({ rows, columns, empty = "Нет строк" }) {
  if (!rows?.length) return <Empty>{empty}</Empty>;
  const cols = columns || Object.keys(rows[0]).map((key) => ({ key, label: key }));
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c.key}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id ?? i}>
              {cols.map((c) => (
                <td key={c.key} className={c.num ? "num" : undefined}>
                  {c.render ? c.render(r) : r[c.key] == null ? "—" : String(r[c.key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
