import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import {
  ALGORITHMS,
  MASTER_FROM_ENV,
  describe,
  open,
  phoneHash,
  policy,
  seal,
  setPolicy,
  unseal,
} from "./crypto.js";
import {
  SCHEMA_VER,
  all,
  asUser,
  audit,
  backupPath,
  archiveBackup,
  createBackup,
  dbStats,
  get,
  listBackups,
  openDb,
  readOnlyQuery,
  restoreBackup,
  run,
  verifyBackup,
} from "./db.js";
import {
  bearer,
  checkPassword,
  createSession,
  dropSession,
  hashPassword,
  loginFailed,
  loginLocked,
  loginOk,
  passwordProblem,
  publicUser,
  restoreSession,
  sessionRow,
  tempPassword,
  userByToken,
} from "./auth.js";

const PORT = Number(process.env.MYASO_PORT || 8787);
const PII = [
  { table: "users", cols: ["full_name", "phone"], index: "phone_hash" },
  { table: "orders", cols: ["guest_name"] },
];
const CLOSED = ["закрыт", "отменён"];
const METHODS = ["карта", "наличные", "СБП"];
const KITCHEN_LIMIT = 40;

function setting(key, fallback) {
  return get("SELECT value FROM settings WHERE key = ?", [key])?.value ?? fallback;
}

function settingsMap() {
  return Object.fromEntries(all("SELECT key, value FROM settings").map((r) => [r.key, r.value]));
}

function hhmm(value, field) {
  const s = String(value ?? "").trim();
  const m = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(s);
  if (!m) fail(400, `${field}: время в формате ЧЧ:ММ`);
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) fail(400, `${field}: некорректное время`);
  return `${m[1]}:${m[2]}:00`;
}

openDb();

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function fail(status, message) {
  throw new HttpError(status, message);
}

function dbMessage(err) {
  if (err?.code !== "ERR_SQLITE_ERROR") return "";
  const m = String(err.message || "");
  if (m.includes("UNIQUE")) return "Такая запись уже есть";
  if (m.includes("FOREIGN KEY")) return "Нарушена ссылочная целостность";
  if (m.includes("CHECK constraint")) return "Данные не прошли проверку СУБД";
  return m;
}

function route(handler) {
  return (req, res) => {
    try {
      const out = handler(req, res);
      if (out !== undefined && !res.headersSent) res.json(out);
    } catch (err) {
      if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
      const msg = dbMessage(err);
      if (!msg) console.error(err);
      res.status(msg ? 409 : 500).json({ error: msg || "Внутренняя ошибка сервера" });
    }
  };
}

function who(req) {
  return userByToken(bearer(req));
}

function can(user, perm) {
  return Boolean(user?.perms.includes(perm));
}

function need(req, ...perms) {
  const user = who(req);
  if (!user) fail(401, "Нужен вход");
  if (perms.length && !perms.some((p) => can(user, p))) {
    audit(user.id, "отказ: нет прав", `${req.method} ${req.path}`, null, { role: user.role, need: perms });
    fail(403, "Недостаточно прав для этой операции");
  }
  return user;
}

function text(value, { field, min = 0, max = 200 } = {}) {
  const s = String(value ?? "").trim();
  if (s.length < min) fail(400, `${field}: не меньше ${min} символов`);
  if (s.length > max) fail(400, `${field}: не больше ${max} символов`);
  return s;
}

function int(value, { field, min, max }) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) fail(400, `${field}: целое от ${min} до ${max}`);
  return n;
}

function num(value, { field, min, max }) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) fail(400, `${field}: число от ${min} до ${max}`);
  return Math.round(n * 1000) / 1000;
}

function digits(phone) {
  const d = String(phone || "").replace(/\D/g, "");
  if (d.length < 10 || d.length > 15) fail(400, "Телефон: 10–15 цифр");
  return `+${d}`;
}

function ms(value) {
  return value ? new Date(String(value).replace(" ", "T")).getTime() : null;
}

function idParam(req) {
  return int(req.params.id, { field: "id", min: 1, max: 1e9 });
}

// ---------- Выборки по ролям ----------

function orderLines(ids) {
  if (!ids.length) return [];
  return all(
    `SELECT oi.*, d.code AS dish_code, d.name AS dish_name
     FROM order_items oi JOIN dishes d ON d.id = oi.dish_id
     WHERE oi.order_id IN (${ids.map(() => "?").join(",")})
     ORDER BY oi.id`,
    ids
  );
}

function ordersFor(user) {
  let where = "";
  let params = [];
  if (can(user, "orders.view_all")) {
    where = `o.status NOT IN ('закрыт','отменён') OR o.id IN (
               SELECT id FROM orders WHERE status IN ('закрыт','отменён')
               ORDER BY COALESCE(closed_at, created_at) DESC LIMIT 30)`;
  } else if (user.client_id) {
    where = "o.client_id = ?";
    params = [user.client_id];
  } else {
    return [];
  }
  const rows = all(
    `SELECT o.*, t.number AS table_no, u.full_name AS waiter_name, b.paid, b.refunded
     FROM orders o
     LEFT JOIN dining_tables t ON t.id = o.table_id
     LEFT JOIN employees e ON e.id = o.waiter_id
     LEFT JOIN users u ON u.id = e.user_id
     JOIN v_order_balance b ON b.order_id = o.id
     WHERE ${where}
     ORDER BY o.id DESC`,
    params
  );
  const lines = orderLines(rows.map((o) => o.id));
  const claims = all("SELECT order_id FROM claims").map((c) => c.order_id);
  return rows.map((o) => ({
    id: o.id,
    channel: o.channel,
    table: o.table_no,
    guests: o.guests,
    guest: open(o.guest_name) || "",
    waiter: o.waiter_name ? open(o.waiter_name) : "",
    mine: Boolean(user.employee_id && o.waiter_id === user.employee_id),
    status: o.status,
    total: o.total,
    paid: o.paid,
    refunded: o.refunded,
    readyAt: ms(o.ready_at),
    note: o.note || "",
    reservationId: o.reservation_id,
    createdAt: ms(o.created_at),
    closedAt: ms(o.closed_at),
    hasClaim: claims.includes(o.id),
    lines: lines
      .filter((l) => l.order_id === o.id)
      .map((l) => ({
        id: l.id,
        dishId: l.dish_code,
        name: l.dish_name,
        qty: l.qty,
        price: l.price,
        comment: l.comment || "",
        cookStatus: l.cook_status,
        cookMin: l.cook_minutes,
        startedAt: ms(l.started_at),
        doneAt: ms(l.done_at),
      })),
  }));
}

function bookingsFor(user) {
  let where = "";
  let params = [];
  if (can(user, "bookings.manage")) {
    where = "r.starts_at >= date('now','localtime') OR r.status = 'гость прибыл'";
  } else if (user.client_id) {
    where = "r.client_id = ?";
    params = [user.client_id];
  } else {
    return [];
  }
  const rows = all(
    `SELECT r.*, t.number AS table_no, t.zone, u.full_name, u.phone, o.id AS preorder_id, o.status AS preorder_status
     FROM reservations r
     JOIN dining_tables t ON t.id = r.table_id
     JOIN clients c ON c.id = r.client_id
     JOIN users u ON u.id = c.user_id
     LEFT JOIN orders o ON o.reservation_id = r.id AND o.channel = 'предзаказ'
     WHERE ${where}
     ORDER BY r.starts_at`,
    params
  );
  const pre = orderLines(rows.map((r) => r.preorder_id).filter(Boolean));
  return rows.map((r) => ({
    id: r.id,
    startsAt: ms(r.starts_at),
    endsAt: ms(r.ends_at),
    table: r.table_no,
    zone: r.zone,
    guests: r.guests,
    status: r.status,
    comment: r.comment || "",
    name: open(r.full_name),
    phone: open(r.phone || ""),
    preorderId: r.preorder_id,
    preorderStatus: r.preorder_status,
    preorder: pre.filter((l) => l.order_id === r.preorder_id).map((l) => `${l.dish_name} × ${l.qty}`),
  }));
}

function stockFor(user) {
  if (!can(user, "stock.view") && !can(user, "supply.approve")) return null;
  return {
    items: all(
      `SELECT v.*, s.name AS supplier, i.shelf_days
       FROM v_stock v JOIN ingredients i ON i.id = v.id LEFT JOIN suppliers s ON s.id = i.supplier_id
       ORDER BY v.is_low DESC, v.name`
    ),
    batches: all(
      `SELECT s.id, i.name, i.unit, s.qty, s.unit_price, s.expires_at, s.received_at, sp.name AS supplier,
              CASE WHEN s.expires_at <= date('now','localtime','+2 days') THEN 1 ELSE 0 END AS expiring
       FROM supplies s JOIN ingredients i ON i.id = s.ingredient_id JOIN suppliers sp ON sp.id = s.supplier_id
       ORDER BY s.id DESC LIMIT 20`
    ),
    moves: all(
      `SELECT m.id, i.name, i.unit, m.kind, m.qty, m.note, m.created_at, u.login
       FROM stock_moves m JOIN ingredients i ON i.id = m.ingredient_id LEFT JOIN users u ON u.id = m.user_id
       ORDER BY m.id DESC LIMIT 40`
    ),
    requests: all(
      `SELECT r.id, r.status, r.created_at, r.decided_at, s.name AS supplier, uc.login AS created_by, ud.login AS decided_by
       FROM supply_requests r JOIN suppliers s ON s.id = r.supplier_id
       LEFT JOIN users uc ON uc.id = r.created_by LEFT JOIN users ud ON ud.id = r.decided_by
       ORDER BY r.id DESC LIMIT 15`
    ).map((r) => {
      const items = all(
        `SELECT i.code, i.name, i.unit, ri.qty, ri.unit_price
         FROM supply_request_items ri JOIN ingredients i ON i.id = ri.ingredient_id WHERE ri.request_id = ?`,
        [r.id]
      );
      return { ...r, items, sum: items.reduce((s, i) => s + i.qty * i.unit_price, 0) };
    }),
  };
}

function claimsFor(user) {
  const base = `SELECT c.id, c.order_id, c.rating, c.text, c.status, c.resolution, c.created_at, c.resolved_at,
                       ua.login AS author, ur.login AS resolver
                FROM claims c JOIN users ua ON ua.id = c.author_id LEFT JOIN users ur ON ur.id = c.resolved_by`;
  if (can(user, "claims.resolve")) return all(`${base} ORDER BY c.status = 'новая' DESC, c.id DESC LIMIT 30`);
  if (can(user, "claims.create")) return all(`${base} WHERE c.author_id = ? ORDER BY c.id DESC`, [user.id]);
  return [];
}

function paymentsFor(user) {
  if (!can(user, "payments.pay") && !can(user, "reports.view")) return [];
  return all(
    `SELECT p.id, p.order_id, p.kind, p.method, p.amount, p.refund_of, p.reason, p.created_at, u.login,
            CASE WHEN p.kind = 'оплата'
                 THEN p.amount - COALESCE((SELECT SUM(amount) FROM payments r WHERE r.refund_of = p.id), 0)
            END AS refundable
     FROM payments p LEFT JOIN users u ON u.id = p.user_id
     ORDER BY p.id DESC LIMIT 60`
  );
}

function rbac() {
  return {
    roles: all("SELECT id, code, name FROM roles ORDER BY id"),
    permissions: all("SELECT id, code, name FROM permissions ORDER BY id"),
    grants: all("SELECT role_id, permission_id FROM role_permissions"),
  };
}

function tablesInfo() {
  return all(
    `SELECT name, type FROM sqlite_master
     WHERE type IN ('table','view') AND name NOT LIKE 'sqlite%' ORDER BY type, name`
  ).map((t) => ({ ...t, rows: get(`SELECT COUNT(*) AS n FROM "${t.name}"`).n }));
}

function state(user) {
  const out = {
    me: publicUser(user),
    orders: ordersFor(user),
    bookings: bookingsFor(user),
    stock: stockFor(user),
    claims: claimsFor(user),
    payments: paymentsFor(user),
  };
  if (can(user, "admin.users")) {
    out.users = all(
      `SELECT u.id, u.login, u.full_name AS name, u.phone, u.is_active AS active, r.code AS role, r.name AS role_name,
              e.id AS employee_id, e.hired_at, c.id AS client_id, u.created_at
       FROM users u JOIN roles r ON r.id = u.role_id
       LEFT JOIN employees e ON e.user_id = u.id LEFT JOIN clients c ON c.user_id = u.id
       ORDER BY u.id`
    ).map((u) => ({ ...u, active: Boolean(u.active) }));
    out.pairs = all("SELECT * FROM v_one_to_one ORDER BY user_id");
    out.rbac = rbac();
  }
  if (can(user, "admin.db")) out.tablesInfo = tablesInfo();
  return out;
}

function clientByPhone(phone) {
  return get(
    `SELECT c.*, u.full_name FROM clients c JOIN users u ON u.id = c.user_id WHERE u.phone_hash = ?`,
    [phoneHash(phone)]
  );
}

function dishByCode(code) {
  const dish = get("SELECT * FROM dishes WHERE code = ?", [String(code || "")]);
  if (!dish) fail(400, `Блюдо ${code} не найдено`);
  return dish;
}

function cleanLines(lines) {
  if (!Array.isArray(lines) || !lines.length) fail(400, "Добавьте блюда");
  if (lines.length > 30) fail(400, "Не больше 30 позиций за раз");
  return lines.map((l) => ({
    dish: dishByCode(l.dishId),
    qty: int(l.qty ?? 1, { field: "Количество", min: 1, max: 50 }),
    comment: text(l.comment, { field: "Комментарий", max: 200 }) || null,
  }));
}

function insertLines(orderId, lines) {
  for (const l of lines) {
    run("INSERT INTO order_items (order_id, dish_id, qty, comment) VALUES (?, ?, ?, ?)", [
      orderId,
      l.dish.id,
      l.qty,
      l.comment,
    ]);
  }
}

function orderRow(id) {
  const order = get("SELECT * FROM orders WHERE id = ?", [id]);
  if (!order) fail(404, "Заказ не найден");
  return order;
}

// ---------- Шифрование ----------

function policyLabel(p) {
  return `${ALGORITHMS[p.algorithm]?.title || p.algorithm} · ключ v${p.keyVersion}`;
}

function cryptoCoverage() {
  const now = policy();
  const fields = [];
  for (const t of PII) {
    for (const col of t.cols) {
      const counts = {};
      let total = 0;
      let current = 0;
      let broken = 0;
      for (const r of all(`SELECT ${col} AS v FROM ${t.table}`)) {
        const d = describe(r.v);
        if (!d) continue;
        total += 1;
        const label = d.algorithm === "plain" ? "открытый текст" : policyLabel(d);
        counts[label] = (counts[label] || 0) + 1;
        if (d.algorithm === now.algorithm && d.keyVersion === now.keyVersion) current += 1;
        try {
          unseal(r.v);
        } catch {
          broken += 1;
        }
      }
      fields.push({ field: `${t.table}.${col}`, total, current, broken, counts });
    }
  }
  return fields;
}

function cipherSample() {
  return String(get("SELECT full_name FROM users WHERE login = 'client'")?.full_name || "");
}

function cryptoInfo() {
  return {
    active: policy(),
    algorithms: Object.entries(ALGORITHMS).map(([id, a]) => ({ id, title: a.title, note: a.note })),
    coverage: cryptoCoverage(),
    history: all(
      `SELECT p.id, p.algorithm, p.key_version, p.is_active, p.fields_done, p.changed_at, u.login
       FROM crypto_policies p LEFT JOIN users u ON u.id = p.changed_by ORDER BY p.id DESC`
    ),
    masterFromEnv: MASTER_FROM_ENV,
    sample: cipherSample(),
  };
}

function reencryptAll(target, actorId) {
  const done = [];
  let fields = 0;
  asUser(actorId, () => {
    for (const t of PII) {
      const cols = [...t.cols, t.index].filter(Boolean);
      for (const row of all(`SELECT id, ${cols.join(", ")} FROM ${t.table}`)) {
        const clear = {};
        const sets = [];
        const vals = [];
        for (const col of t.cols) {
          if (row[col] == null || row[col] === "") continue;
          clear[col] = unseal(row[col]);
          sets.push(`${col} = ?`);
          vals.push(seal(clear[col], target));
          fields += 1;
        }
        const index = t.index && clear.phone ? phoneHash(clear.phone, target.keyVersion) : "";
        if (index) {
          sets.push(`${t.index} = ?`);
          vals.push(index);
        }
        if (!sets.length) continue;
        run(`UPDATE ${t.table} SET ${sets.join(", ")} WHERE id = ?`, [...vals, row.id]);
        done.push({ table: t.table, id: row.id, clear, index });
      }
    }
    for (const item of done) {
      const row = get(`SELECT * FROM ${item.table} WHERE id = ?`, [item.id]);
      for (const [col, value] of Object.entries(item.clear)) {
        const d = describe(row[col]);
        if (d.algorithm !== target.algorithm || d.keyVersion !== target.keyVersion || unseal(row[col]) !== value) {
          throw new Error(`проверка не прошла: ${item.table}.${col} #${item.id}`);
        }
      }
      if (item.index && row.phone_hash !== item.index) throw new Error(`индекс телефона не обновился: #${item.id}`);
    }
    run("UPDATE crypto_policies SET is_active = 0 WHERE is_active = 1");
    run(
      "INSERT INTO crypto_policies (algorithm, key_version, is_active, fields_done, changed_by) VALUES (?, ?, 1, ?, ?)",
      [target.algorithm, target.keyVersion, fields, actorId]
    );
  });
  setPolicy(target);
  return { fields, rows: done.length };
}

// ---------- Контроль целостности ----------

function integrityChecks() {
  const checks = [];
  const add = (name, bad, detail) => checks.push({ name, ok: !bad.length, count: bad.length, detail: bad.slice(0, 5), note: detail });
  const ic = Object.values(get("PRAGMA integrity_check"))[0];
  add("Файл БД (PRAGMA integrity_check)", ic === "ok" ? [] : [ic], "структура страниц и индексов");
  add("Внешние ключи (PRAGMA foreign_key_check)", all("PRAGMA foreign_key_check"), "все ссылки указывают на существующие строки");
  add("1:1 users ↔ employees / clients", all("SELECT login FROM v_one_to_one WHERE pair_ok <> 'ok'"), "каждый пользователь ровно в одной роли-таблице");
  add(
    "Сумма заказа = сумма позиций",
    all(`SELECT o.id FROM orders o
         WHERE ABS(o.total - (SELECT COALESCE(SUM(qty * price), 0) FROM order_items WHERE order_id = o.id)) > 0.005`),
    "orders.total поддерживается триггером"
  );
  add(
    "Остаток = движения склада",
    all(`SELECT i.code FROM ingredients i
         WHERE ABS(i.qty - (SELECT COALESCE(SUM(CASE kind WHEN 'приход' THEN qty WHEN 'списание' THEN -qty WHEN 'порча' THEN -qty ELSE 0 END), 0)
                            FROM stock_moves WHERE ingredient_id = i.id)) > 0.001
            OR ABS(i.reserved - (SELECT COALESCE(SUM(CASE kind WHEN 'резерв' THEN qty WHEN 'снятие резерва' THEN -qty WHEN 'списание' THEN -qty ELSE 0 END), 0)
                            FROM stock_moves WHERE ingredient_id = i.id)) > 0.001`),
    "ingredients.qty и reserved сходятся с stock_moves"
  );
  add(
    "Закрытые заказы оплачены полностью",
    all(`SELECT o.id FROM orders o JOIN v_order_balance b ON b.order_id = o.id
         WHERE o.status = 'закрыт' AND ABS(b.paid - o.total) > 0.005`),
    "оплата = сумма заказа"
  );
  add(
    "Брони не пересекаются",
    all(`SELECT a.id || '×' || b.id AS pair FROM reservations a JOIN reservations b
         ON a.table_id = b.table_id AND a.id < b.id
         AND a.status IN ('подтверждена','гость прибыл') AND b.status IN ('подтверждена','гость прибыл')
         AND a.starts_at < b.ends_at AND b.starts_at < a.ends_at`),
    "один стол — одна активная бронь на время"
  );
  const pii = cryptoCoverage();
  add(
    "Персональные данные зашифрованы",
    pii.filter((f) => f.counts["открытый текст"] || f.broken).map((f) => f.field),
    "нет открытого текста и битых шифротекстов"
  );
  return checks;
}

// ---------- Отчёты ----------

function period(req) {
  const re = /^\d{4}-\d{2}-\d{2}$/;
  const to = re.test(req.query.to) ? req.query.to : get("SELECT date('now','localtime') AS d").d;
  const from = re.test(req.query.from) ? req.query.from : get("SELECT date(?, '-6 days') AS d", [to]).d;
  if (from > to) fail(400, "Начало периода позже конца");
  return { from, to };
}

function reports(from, to) {
  const p = [from, to];
  const inPeriod = "date(o.closed_at) BETWEEN ? AND ?";
  return {
    from,
    to,
    daily: all("SELECT * FROM v_revenue_daily WHERE day BETWEEN ? AND ? ORDER BY day", p),
    channels: all(
      `SELECT o.channel, COUNT(*) AS orders, SUM(o.total) AS revenue, ROUND(AVG(o.total)) AS avg_check
       FROM orders o WHERE o.status = 'закрыт' AND ${inPeriod} GROUP BY o.channel`,
      p
    ),
    methods: all(
      `SELECT method, kind, COUNT(*) AS n, SUM(amount) AS amount FROM payments
       WHERE date(created_at) BETWEEN ? AND ? GROUP BY method, kind ORDER BY kind, method`,
      p
    ),
    top: all(
      `SELECT d.name AS dish, c.name AS category, SUM(oi.qty) AS sold, SUM(oi.qty * oi.price) AS revenue
       FROM order_items oi JOIN orders o ON o.id = oi.order_id JOIN dishes d ON d.id = oi.dish_id
       JOIN categories c ON c.id = d.category_id
       WHERE o.status = 'закрыт' AND ${inPeriod}
       GROUP BY d.id ORDER BY sold DESC, revenue DESC LIMIT 10`,
      p
    ),
    kitchen: get(
      `SELECT COUNT(*) AS items, ROUND(AVG((julianday(oi.done_at) - julianday(oi.started_at)) * 1440), 1) AS avg_minutes
       FROM order_items oi WHERE oi.done_at IS NOT NULL AND date(oi.done_at) BETWEEN ? AND ?`,
      p
    ),
    tables: all(
      `SELECT t.number AS table_no, t.zone, t.seats, COUNT(o.id) AS orders, COALESCE(SUM(o.total), 0) AS revenue
       FROM dining_tables t LEFT JOIN orders o ON o.table_id = t.id AND o.channel = 'зал' AND o.status = 'закрыт' AND ${inPeriod}
       GROUP BY t.id ORDER BY t.number`,
      p
    ),
    claims: get(
      `SELECT COUNT(*) AS total, SUM(status = 'новая') AS open, ROUND(AVG(rating), 1) AS avg_rating
       FROM claims WHERE date(created_at) BETWEEN ? AND ?`,
      p
    ),
    purchases: all(
      `SELECT sp.name AS supplier, COUNT(*) AS batches, ROUND(SUM(s.qty * s.unit_price)) AS amount
       FROM supplies s JOIN suppliers sp ON sp.id = s.supplier_id
       WHERE date(s.received_at) BETWEEN ? AND ? GROUP BY sp.id`,
      p
    ),
    writeoffs: all(
      `SELECT i.name, i.unit, m.kind, ROUND(SUM(m.qty), 3) AS qty
       FROM stock_moves m JOIN ingredients i ON i.id = m.ingredient_id
       WHERE m.kind IN ('списание','порча') AND date(m.created_at) BETWEEN ? AND ?
       GROUP BY i.id, m.kind ORDER BY qty DESC LIMIT 10`,
      p
    ),
    expiring: all("SELECT * FROM v_expiring ORDER BY expires_at"),
  };
}

function csv(rows) {
  if (!rows.length) return "\ufeff";
  const cols = Object.keys(rows[0]);
  const cell = (v) => {
    const s = v == null ? "" : String(v);
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return `\ufeff${cols.join(";")}\n${rows.map((r) => cols.map((c) => cell(r[c])).join(";")).join("\n")}\n`;
}

// ---------- HTTP ----------

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "200kb" }));
app.use((_req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Cache-Control", "no-store");
  next();
});

app.get("/api/health", route(() => ({ ok: true, db: "sqlite", schema: SCHEMA_VER })));

app.get(
  "/api/catalog",
  route(() => ({
    categories: all("SELECT code, name FROM categories ORDER BY sort"),
    dishes: all(
      `SELECT d.code AS id, c.code AS cat, d.name, d.price, d.cook_minutes AS cookMin, d.weight,
              d.description AS text, d.image_url AS img, d.is_available AS available
       FROM dishes d JOIN categories c ON c.id = d.category_id ORDER BY c.sort, d.name`
    ).map((d) => ({ ...d, available: Boolean(d.available) })),
    tables: all("SELECT number AS n, zone, seats FROM dining_tables ORDER BY number"),
    settings: settingsMap(),
  }))
);

app.post(
  "/api/register",
  route((req) => {
    const login = text(req.body?.login, { field: "Логин", min: 3, max: 32 });
    if (!/^[a-z0-9_.-]+$/i.test(login)) fail(400, "Логин: латиница, цифры, точка, дефис");
    const problem = passwordProblem(req.body?.password);
    if (problem) fail(400, problem);
    const name = text(req.body?.name, { field: "Имя", min: 2, max: 60 });
    const phone = digits(req.body?.phone);
    if (get("SELECT 1 FROM users WHERE login = ?", [login])) fail(409, "Логин занят");
    if (get("SELECT 1 FROM users WHERE phone_hash = ?", [phoneHash(phone)])) fail(409, "Телефон уже зарегистрирован");
    asUser(null, () =>
      run("INSERT INTO users (login, password_hash, role_id, full_name, phone, phone_hash) VALUES (?, ?, 7, ?, ?, ?)", [
        login,
        hashPassword(req.body.password),
        seal(name),
        seal(phone),
        phoneHash(phone),
      ])
    );
    const token = createSession(get("SELECT id FROM users WHERE login = ?", [login]).id);
    return { token, user: publicUser(userByToken(token)) };
  })
);

app.post(
  "/api/login",
  route((req) => {
    const login = text(req.body?.login, { field: "Логин", max: 32 });
    const password = String(req.body?.password || "");
    if (loginLocked(login)) fail(429, "Слишком много попыток. Повторите через 5 минут");
    const row = get("SELECT id, password_hash, is_active FROM users WHERE login = ?", [login]);
    if (!row || !checkPassword(password, row.password_hash)) {
      loginFailed(login, row?.id);
      fail(401, "Неверный логин или пароль");
    }
    if (!row.is_active) fail(403, "Учётная запись отключена");
    loginOk(login);
    const token = createSession(row.id);
    audit(row.id, "вход", "sessions", row.id);
    return { token, user: publicUser(userByToken(token)) };
  })
);

app.post(
  "/api/logout",
  route((req) => {
    dropSession(bearer(req));
    return { ok: true };
  })
);

app.get("/api/me", route((req) => publicUser(need(req))));

app.get("/api/state", route((req) => state(need(req))));

// Заказы

app.post(
  "/api/orders",
  route((req) => {
    const channel = req.body?.channel === "самовывоз" ? "самовывоз" : "зал";
    const user = need(req, channel === "зал" ? "orders.hall" : "orders.pickup");
    const lines = cleanLines(req.body?.lines);
    const note = text(req.body?.note, { field: "Комментарий", max: 200 }) || null;
    const kitchenLimit = int(setting("kitchen_limit", String(KITCHEN_LIMIT)), { field: "Лимит кухни", min: 1, max: 500 });
    const load = get("SELECT COUNT(*) AS n FROM v_kitchen_queue").n;
    if (load >= kitchenLimit) fail(409, "Кухня перегружена, попробуйте позже");
    let id;
    if (channel === "зал") {
      const table = get("SELECT * FROM dining_tables WHERE number = ?", [int(req.body?.table, { field: "Стол", min: 1, max: 999 })]);
      if (!table) fail(400, "Стол не найден");
      const busy = get(
        "SELECT id FROM orders WHERE channel = 'зал' AND table_id = ? AND status NOT IN ('закрыт','отменён')",
        [table.id]
      );
      if (busy) fail(409, `За столом уже открыт заказ ${busy.id}`);
      const guests = int(req.body?.guests ?? 1, { field: "Гостей", min: 1, max: 12 });
      const booking = get(
        `SELECT r.*, u.full_name FROM reservations r JOIN clients c ON c.id = r.client_id JOIN users u ON u.id = c.user_id
         WHERE r.table_id = ? AND r.status = 'гость прибыл' ORDER BY r.starts_at DESC LIMIT 1`,
        [table.id]
      );
      const guestName = text(req.body?.guestName, { field: "Гость", max: 60 }) || (booking ? open(booking.full_name) : "Гость зала");
      id = asUser(user.id, () => {
        const ins = run(
          `INSERT INTO orders (channel, table_id, waiter_id, client_id, reservation_id, guests, guest_name, note)
           VALUES ('зал', ?, ?, ?, ?, ?, ?, ?)`,
          [table.id, user.employee_id, booking?.client_id ?? null, booking?.id ?? null, guests, seal(guestName), note]
        );
        const orderId = Number(ins.lastInsertRowid);
        insertLines(orderId, lines);
        return orderId;
      });
    } else {
      const time = String(req.body?.readyAt || "");
      if (!/^\d{2}:\d{2}$/.test(time)) fail(400, "Укажите время готовности ЧЧ:ММ");
      const maxCook = Math.max(...lines.map((l) => l.dish.cook_minutes));
      const t = get(
        `SELECT datetime(date('now','localtime') || ' ' || ? || ':00') AS at,
                datetime('now','localtime', '+' || ? || ' minutes') AS earliest`,
        [time, maxCook + 10]
      );
      if (!t.at) fail(400, "Некорректное время");
      if (t.at < t.earliest) fail(400, `Ближайшее время готовности — ${t.earliest.slice(11, 16)}`);
      id = asUser(user.id, () => {
        const ins = run(
          `INSERT INTO orders (channel, client_id, guests, guest_name, note, ready_at) VALUES ('самовывоз', ?, 1, ?, ?, ?)`,
          [user.client_id, seal(user.name), note, t.at]
        );
        const orderId = Number(ins.lastInsertRowid);
        insertLines(orderId, lines);
        return orderId;
      });
    }
    return { id, state: state(user) };
  })
);

app.post(
  "/api/orders/:id/items",
  route((req) => {
    const user = need(req, "orders.hall");
    const order = orderRow(idParam(req));
    if (order.waiter_id !== user.employee_id) {
      audit(user.id, "отказ: чужой заказ", "orders", order.id);
      fail(403, "Это заказ другого официанта");
    }
    if (CLOSED.includes(order.status)) {
      audit(user.id, "отказ: закрытый заказ", "orders", order.id);
      fail(409, "Заказ закрыт: изменить можно только корректирующей операцией");
    }
    const lines = cleanLines(req.body?.lines);
    asUser(user.id, () => insertLines(order.id, lines));
    return state(user);
  })
);

app.post(
  "/api/orders/:id/serve",
  route((req) => {
    const user = need(req, "orders.serve");
    const order = orderRow(idParam(req));
    if (user.role === "waiter" && order.waiter_id && order.waiter_id !== user.employee_id) {
      audit(user.id, "отказ: чужой заказ", "orders", order.id);
      fail(403, "Это заказ другого официанта");
    }
    asUser(user.id, () => run("UPDATE orders SET status = 'подан' WHERE id = ?", [order.id]));
    return state(user);
  })
);

app.post(
  "/api/orders/:id/cancel",
  route((req) => {
    const user = need(req, "orders.cancel");
    const order = orderRow(idParam(req));
    const reason = text(req.body?.reason, { field: "Причина", min: 3, max: 200 });
    asUser(user.id, () => {
      run("UPDATE orders SET status = 'отменён', closed_at = datetime('now','localtime') WHERE id = ?", [order.id]);
      audit(user.id, "отмена заказа", "orders", order.id, { reason });
    });
    return state(user);
  })
);

app.post(
  "/api/kitchen/:id/advance",
  route((req) => {
    const user = need(req, "kitchen.work");
    const item = get("SELECT * FROM order_items WHERE id = ?", [idParam(req)]);
    if (!item) fail(404, "Позиция не найдена");
    asUser(user.id, () => {
      if (item.cook_status === "очередь") {
        run("UPDATE order_items SET cook_status = 'готовится', started_at = datetime('now','localtime') WHERE id = ?", [item.id]);
      } else if (item.cook_status === "готовится") {
        run("UPDATE order_items SET cook_status = 'готов', done_at = datetime('now','localtime') WHERE id = ?", [item.id]);
      } else {
        fail(409, "Блюдо уже готово");
      }
    });
    return state(user);
  })
);

app.post(
  "/api/orders/:id/pay",
  route((req) => {
    const user = need(req, "payments.pay");
    const order = orderRow(idParam(req));
    const method = String(req.body?.method || "");
    if (!METHODS.includes(method)) fail(400, "Способ оплаты: карта, наличные или СБП");
    asUser(user.id, () =>
      run("INSERT INTO payments (order_id, kind, method, amount, user_id) VALUES (?, 'оплата', ?, ?, ?)", [
        order.id,
        method,
        order.total,
        user.id,
      ])
    );
    return state(user);
  })
);

app.post(
  "/api/payments/:id/refund",
  route((req) => {
    const user = need(req, "payments.refund");
    const pay = get("SELECT * FROM payments WHERE id = ? AND kind = 'оплата'", [idParam(req)]);
    if (!pay) fail(404, "Оплата не найдена");
    const amount = num(req.body?.amount, { field: "Сумма", min: 1, max: 1e7 });
    const reason = text(req.body?.reason, { field: "Причина", min: 3, max: 200 });
    asUser(user.id, () =>
      run(
        "INSERT INTO payments (order_id, kind, method, amount, refund_of, reason, user_id) VALUES (?, 'возврат', ?, ?, ?, ?, ?)",
        [pay.order_id, pay.method, amount, pay.id, reason, user.id]
      )
    );
    return state(user);
  })
);

// Бронирование

app.post(
  "/api/bookings",
  route((req) => {
    const user = need(req, "bookings.create");
    const date = String(req.body?.date || "");
    const time = String(req.body?.time || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) fail(400, "Укажите дату и время");
    const guests = int(req.body?.guests, { field: "Гостей", min: 1, max: 12 });
    const comment = text(req.body?.comment, { field: "Комментарий", max: 200 }) || null;
    const preIds = Array.isArray(req.body?.preIds) ? req.body.preIds.slice(0, 10) : [];
    const preLines = preIds.length ? cleanLines(preIds.map((dishId) => ({ dishId, qty: 1 }))) : [];
    const stay = int(setting("booking_hours", "2"), { field: "Длительность брони", min: 1, max: 6 });
    const t = get(
      `SELECT datetime(? || ' ' || ? || ':00') AS starts, datetime(? || ' ' || ? || ':00', ?) AS ends,
              datetime('now','localtime') AS now, datetime('now','localtime','+60 days') AS horizon`,
      [date, time, date, time, `+${stay} hours`]
    );
    if (!t.starts) fail(400, "Некорректная дата");
    if (t.starts <= t.now) fail(400, "Время брони уже прошло");
    if (t.starts > t.horizon) fail(400, "Бронь не дальше чем на 60 дней");

    let clientId = user.client_id;
    let clientName = user.name;
    if (!clientId) {
      const phone = digits(req.body?.phone);
      const name = text(req.body?.name, { field: "Имя гостя", min: 2, max: 60 });
      const found = clientByPhone(phone);
      if (found) {
        clientId = found.id;
        clientName = open(found.full_name);
      } else {
        asUser(user.id, () =>
          run("INSERT INTO users (login, password_hash, role_id, full_name, phone, phone_hash) VALUES (?, ?, 7, ?, ?, ?)", [
            `guest${phone.slice(-10)}`,
            hashPassword(tempPassword()),
            seal(name),
            seal(phone),
            phoneHash(phone),
          ])
        );
        clientId = clientByPhone(phone).id;
        clientName = name;
      }
    }
    const table = get(
      `SELECT t.* FROM dining_tables t
       WHERE t.seats >= ? AND NOT EXISTS (
         SELECT 1 FROM reservations r WHERE r.table_id = t.id AND r.status IN ('подтверждена','гость прибыл')
           AND ? < r.ends_at AND ? > r.starts_at)
       ORDER BY t.seats, t.number LIMIT 1`,
      [guests, t.starts, t.ends]
    );
    if (!table) fail(409, "На это время нет свободного стола нужной вместимости");
    const id = asUser(user.id, () => {
      const ins = run(
        "INSERT INTO reservations (client_id, table_id, starts_at, ends_at, guests, comment, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [clientId, table.id, t.starts, t.ends, guests, comment, user.id]
      );
      const bookingId = Number(ins.lastInsertRowid);
      if (preLines.length) {
        const order = run(
          `INSERT INTO orders (channel, table_id, client_id, reservation_id, guests, guest_name, ready_at, note)
           VALUES ('предзаказ', ?, ?, ?, ?, ?, ?, 'к брони')`,
          [table.id, clientId, bookingId, guests, seal(clientName), t.starts]
        );
        insertLines(Number(order.lastInsertRowid), preLines);
      }
      return bookingId;
    });
    return { id, table: table.number, zone: table.zone, state: state(user) };
  })
);

app.post(
  "/api/bookings/:id/status",
  route((req) => {
    const user = need(req);
    const booking = get("SELECT * FROM reservations WHERE id = ?", [idParam(req)]);
    if (!booking) fail(404, "Бронь не найдена");
    const status = String(req.body?.status || "");
    if (!["гость прибыл", "отменена"].includes(status)) fail(400, "Статус: гость прибыл или отменена");
    const own = user.client_id && booking.client_id === user.client_id;
    if (!can(user, "bookings.manage") && !(own && status === "отменена")) {
      audit(user.id, "отказ: чужая бронь", "reservations", booking.id);
      fail(403, "Недостаточно прав для этой брони");
    }
    asUser(user.id, () => {
      run("UPDATE reservations SET status = ? WHERE id = ?", [status, booking.id]);
      if (status === "отменена") {
        run(
          `UPDATE orders SET status = 'отменён', closed_at = datetime('now','localtime')
           WHERE reservation_id = ? AND channel = 'предзаказ' AND status NOT IN ('закрыт','отменён')`,
          [booking.id]
        );
      }
    });
    return state(user);
  })
);

// Претензии

app.post(
  "/api/claims",
  route((req) => {
    const user = need(req, "claims.create");
    const order = orderRow(int(req.body?.orderId, { field: "Заказ", min: 1, max: 1e9 }));
    if (user.role === "client" && order.client_id !== user.client_id) {
      audit(user.id, "отказ: чужой заказ", "orders", order.id);
      fail(403, "Можно оставить претензию только по своему заказу");
    }
    const rating = int(req.body?.rating, { field: "Оценка", min: 1, max: 5 });
    const body = text(req.body?.text, { field: "Текст", min: 3, max: 500 });
    asUser(user.id, () =>
      run("INSERT INTO claims (order_id, author_id, rating, text) VALUES (?, ?, ?, ?)", [order.id, user.id, rating, body])
    );
    return state(user);
  })
);

app.post(
  "/api/claims/:id/resolve",
  route((req) => {
    const user = need(req, "claims.resolve");
    const status = String(req.body?.status || "");
    if (!["решена", "отклонена"].includes(status)) fail(400, "Статус: решена или отклонена");
    const resolution = text(req.body?.resolution, { field: "Решение", min: 3, max: 300 });
    asUser(user.id, () =>
      run(
        "UPDATE claims SET status = ?, resolution = ?, resolved_by = ?, resolved_at = datetime('now','localtime') WHERE id = ?",
        [status, resolution, user.id, idParam(req)]
      )
    );
    return state(user);
  })
);

// Склад и закупки

app.post(
  "/api/supply/request",
  route((req) => {
    const user = need(req, "stock.write");
    const low = all(
      `SELECT v.*, i.supplier_id,
              COALESCE((SELECT unit_price FROM supplies WHERE ingredient_id = v.id ORDER BY id DESC LIMIT 1), 100) AS last_price
       FROM v_stock v JOIN ingredients i ON i.id = v.id
       WHERE v.is_low = 1 AND i.supplier_id IS NOT NULL AND v.id NOT IN (
         SELECT ri.ingredient_id FROM supply_request_items ri JOIN supply_requests r ON r.id = ri.request_id
         WHERE r.status IN ('ждёт','согласована'))`
    );
    if (!low.length) fail(409, "Нет позиций ниже минимума без открытой заявки");
    const bySupplier = Map.groupBy(low, (i) => i.supplier_id);
    asUser(user.id, () => {
      for (const [supplierId, items] of bySupplier) {
        const ins = run("INSERT INTO supply_requests (supplier_id, created_by) VALUES (?, ?)", [supplierId, user.id]);
        for (const i of items) {
          const qty = Math.max(Math.ceil((i.min_qty * 2 - i.free) * 10) / 10, i.min_qty);
          run("INSERT INTO supply_request_items (request_id, ingredient_id, qty, unit_price) VALUES (?, ?, ?, ?)", [
            Number(ins.lastInsertRowid),
            i.id,
            qty,
            i.last_price,
          ]);
        }
      }
    });
    return state(user);
  })
);

app.post(
  "/api/supply/:id/decide",
  route((req) => {
    const user = need(req, "supply.approve");
    const status = req.body?.approve ? "согласована" : "отклонена";
    asUser(user.id, () =>
      run("UPDATE supply_requests SET status = ?, decided_by = ?, decided_at = datetime('now','localtime') WHERE id = ?", [
        status,
        user.id,
        idParam(req),
      ])
    );
    return state(user);
  })
);

app.post(
  "/api/supply/:id/receive",
  route((req) => {
    const user = need(req, "stock.write");
    const request = get("SELECT * FROM supply_requests WHERE id = ?", [idParam(req)]);
    if (!request) fail(404, "Заявка не найдена");
    if (request.status !== "согласована") fail(409, "Принять можно только согласованную заявку");
    const given = new Map((req.body?.items || []).map((i) => [String(i.code), i]));
    const items = all(
      `SELECT ri.*, i.code, i.shelf_days FROM supply_request_items ri JOIN ingredients i ON i.id = ri.ingredient_id
       WHERE ri.request_id = ?`,
      [request.id]
    );
    asUser(user.id, () => {
      for (const it of items) {
        const g = given.get(it.code) || {};
        const qty = g.qty == null ? it.qty : num(g.qty, { field: "Принято", min: 0.001, max: 1e5 });
        const expires = /^\d{4}-\d{2}-\d{2}$/.test(g.expiresAt || "")
          ? g.expiresAt
          : get("SELECT date('now','localtime', '+' || ? || ' days') AS d", [it.shelf_days]).d;
        run(
          `INSERT INTO supplies (request_id, supplier_id, ingredient_id, qty, unit_price, expires_at, received_by)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [request.id, request.supplier_id, it.ingredient_id, qty, it.unit_price, expires, user.id]
        );
      }
      run("UPDATE supply_requests SET status = 'принята' WHERE id = ?", [request.id]);
    });
    return state(user);
  })
);

app.post(
  "/api/stock/spoil",
  route((req) => {
    const user = need(req, "stock.write");
    const ing = get("SELECT * FROM ingredients WHERE code = ?", [String(req.body?.code || "")]);
    if (!ing) fail(404, "Ингредиент не найден");
    const qty = num(req.body?.qty, { field: "Количество", min: 0.001, max: 1e5 });
    const note = text(req.body?.note, { field: "Причина", min: 3, max: 200 });
    asUser(user.id, () =>
      run("INSERT INTO stock_moves (ingredient_id, kind, qty, user_id, note) VALUES (?, 'порча', ?, ?, ?)", [
        ing.id,
        qty,
        user.id,
        note,
      ])
    );
    return state(user);
  })
);

// Меню

app.post(
  "/api/menu/:code",
  route((req) => {
    const user = need(req, "menu.manage");
    const dish = dishByCode(req.params.code);
    const price = req.body?.price == null ? dish.price : num(req.body.price, { field: "Цена", min: 1, max: 100000 });
    const available = req.body?.available == null ? dish.is_available : req.body.available ? 1 : 0;
    asUser(user.id, () => run("UPDATE dishes SET price = ?, is_available = ? WHERE id = ?", [price, available, dish.id]));
    return { ok: true };
  })
);

// Отчёты и экспорт

app.get(
  "/api/reports",
  route((req) => {
    need(req, "reports.view");
    const { from, to } = period(req);
    return reports(from, to);
  })
);

const EXPORTS = {
  orders: {
    perm: "reports.view",
    sql: `SELECT o.id, o.channel, t.number AS table_no, o.guests, o.status, o.total, o.created_at, o.closed_at
          FROM orders o LEFT JOIN dining_tables t ON t.id = o.table_id ORDER BY o.id`,
  },
  payments: {
    perm: "reports.view",
    sql: `SELECT p.id, p.order_id, p.kind, p.method, p.amount, p.refund_of, p.reason, p.created_at, u.login
          FROM payments p LEFT JOIN users u ON u.id = p.user_id ORDER BY p.id`,
  },
  sales: {
    perm: "reports.view",
    sql: "SELECT * FROM v_revenue_daily ORDER BY day",
  },
  stock: {
    perm: "stock.view",
    sql: "SELECT code, name, unit, qty, reserved, free, min_qty, is_low FROM v_stock ORDER BY name",
  },
  audit: {
    perm: "admin.db",
    sql: `SELECT a.id, a.created_at, u.login, a.action, a.entity, a.entity_id, a.old_value, a.new_value
          FROM audit_log a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id`,
  },
};

app.get(
  "/api/export/:kind",
  route((req, res) => {
    const spec = EXPORTS[req.params.kind];
    if (!spec) fail(404, "Нет такого экспорта");
    const user = need(req, spec.perm);
    audit(user.id, "экспорт CSV", req.params.kind);
    res.set("Content-Type", "text/csv; charset=utf-8");
    res.set("Content-Disposition", `attachment; filename="myaso-${req.params.kind}.csv"`);
    res.send(csv(all(spec.sql)));
  })
);

// Администрирование

app.post(
  "/api/admin/users",
  route((req) => {
    const user = need(req, "admin.users");
    const login = text(req.body?.login, { field: "Логин", min: 3, max: 32 });
    if (!/^[a-z0-9_.-]+$/i.test(login)) fail(400, "Логин: латиница, цифры, точка, дефис");
    const role = get("SELECT * FROM roles WHERE code = ?", [String(req.body?.role || "")]);
    if (!role) fail(400, "Неизвестная роль");
    const name = text(req.body?.name, { field: "Имя", min: 2, max: 60 });
    const phone = req.body?.phone ? digits(req.body.phone) : null;
    const temp = tempPassword();
    asUser(user.id, () =>
      run("INSERT INTO users (login, password_hash, role_id, full_name, phone, phone_hash) VALUES (?, ?, ?, ?, ?, ?)", [
        login,
        hashPassword(temp),
        role.id,
        seal(name),
        phone ? seal(phone) : null,
        phone ? phoneHash(phone) : null,
      ])
    );
    return { tempPassword: temp, state: state(user) };
  })
);

function targetUser(req, user) {
  const target = get("SELECT * FROM users WHERE id = ?", [idParam(req)]);
  if (!target) fail(404, "Нет пользователя");
  if (target.id === user.id) fail(400, "Свою учётную запись так менять нельзя");
  return target;
}

app.post(
  "/api/admin/users/:id/toggle",
  route((req) => {
    const user = need(req, "admin.users");
    const target = targetUser(req, user);
    asUser(user.id, () => {
      run("UPDATE users SET is_active = 1 - is_active WHERE id = ?", [target.id]);
      run("DELETE FROM sessions WHERE user_id = ?", [target.id]);
    });
    return state(user);
  })
);

app.post(
  "/api/admin/users/:id/reset",
  route((req) => {
    const user = need(req, "admin.users");
    const target = targetUser(req, user);
    const temp = tempPassword();
    asUser(user.id, () => {
      run("UPDATE users SET password_hash = ? WHERE id = ?", [hashPassword(temp), target.id]);
      run("DELETE FROM sessions WHERE user_id = ?", [target.id]);
    });
    return { tempPassword: temp, state: state(user) };
  })
);

app.post(
  "/api/admin/users/:id/reveal",
  route((req) => {
    const user = need(req, "admin.users");
    const row = get("SELECT id, login, full_name, phone FROM users WHERE id = ?", [idParam(req)]);
    if (!row) fail(404, "Нет пользователя");
    audit(user.id, "расшифровка ПДн", "users", row.id, { login: row.login });
    return { id: row.id, login: row.login, name: open(row.full_name), phone: open(row.phone || "") || "—" };
  })
);

app.post(
  "/api/admin/roles",
  route((req) => {
    const user = need(req, "admin.users");
    const code = text(req.body?.code, { field: "Код роли", min: 2, max: 20 }).toLowerCase();
    if (!/^[a-z][a-z0-9_]*$/.test(code)) fail(400, "Код роли: латиница, цифры и подчёркивание");
    if (get("SELECT 1 FROM roles WHERE code = ?", [code])) fail(409, "Роль с таким кодом уже есть");
    const name = text(req.body?.name, { field: "Название роли", min: 2, max: 40 });
    const id = Number(run("INSERT INTO roles (code, name) VALUES (?, ?)", [code, name]).lastInsertRowid);
    audit(user.id, "роль создана", "roles", id, { code, name });
    return state(user);
  })
);

function monitor() {
  const span = `WITH RECURSIVE days(day) AS (
      SELECT date('now','localtime','-13 days')
      UNION ALL SELECT date(day, '+1 day') FROM days WHERE day < date('now','localtime')
    )`;
  return {
    users: get(
      `SELECT COUNT(*) AS total,
              SUM(u.is_active) AS active,
              SUM(1 - u.is_active) AS inactive,
              SUM(CASE WHEN r.code = 'client' THEN 1 ELSE 0 END) AS clients,
              SUM(CASE WHEN r.code <> 'client' THEN 1 ELSE 0 END) AS staff
       FROM users u JOIN roles r ON r.id = u.role_id`
    ),
    byRole: all(
      `SELECT r.name, r.code,
              COALESCE(SUM(u.is_active), 0) AS active,
              COALESCE(SUM(1 - u.is_active), 0) AS inactive
       FROM roles r LEFT JOIN users u ON u.role_id = r.id
       GROUP BY r.id ORDER BY r.id`
    ),
    sessions: get("SELECT COUNT(*) AS n FROM sessions WHERE expires_at > datetime('now','localtime')").n,
    ordersToday: get(
      "SELECT COUNT(*) AS n, COALESCE(SUM(total), 0) AS revenue FROM orders WHERE date(created_at) = date('now','localtime')"
    ),
    openOrders: get("SELECT COUNT(*) AS n FROM orders WHERE status NOT IN ('закрыт','отменён')").n,
    auditToday: get("SELECT COUNT(*) AS n FROM audit_log WHERE date(created_at) = date('now','localtime')").n,
    orders: all(
      `${span}
       SELECT days.day AS day, COALESCE(src.n, 0) AS n, COALESCE(src.revenue, 0) AS revenue
       FROM days LEFT JOIN (
         SELECT date(created_at) AS day, COUNT(*) AS n, SUM(total) AS revenue FROM orders GROUP BY date(created_at)
       ) src ON src.day = days.day ORDER BY days.day`
    ),
    audit: all(
      `${span}
       SELECT days.day AS day, COALESCE(src.n, 0) AS n
       FROM days LEFT JOIN (
         SELECT date(created_at) AS day, COUNT(*) AS n FROM audit_log GROUP BY date(created_at)
       ) src ON src.day = days.day ORDER BY days.day`
    ),
    channels: all("SELECT channel, COUNT(*) AS n, COALESCE(SUM(total), 0) AS revenue FROM orders GROUP BY channel ORDER BY n DESC"),
  };
}

app.get("/api/admin/monitor", route((req) => (need(req, "admin.db"), monitor())));

app.post(
  "/api/admin/users/:id/role",
  route((req) => {
    const user = need(req, "admin.users");
    const target = targetUser(req, user);
    const role = get("SELECT * FROM roles WHERE code = ?", [String(req.body?.role || "")]);
    if (!role) fail(400, "Неизвестная роль");
    asUser(user.id, () => {
      run("UPDATE users SET role_id = ? WHERE id = ?", [role.id, target.id]);
      run("DELETE FROM sessions WHERE user_id = ?", [target.id]);
    });
    return state(user);
  })
);

app.post(
  "/api/admin/rbac",
  route((req) => {
    const user = need(req, "admin.users");
    const role = get("SELECT * FROM roles WHERE code = ?", [String(req.body?.role || "")]);
    const perm = get("SELECT * FROM permissions WHERE code = ?", [String(req.body?.permission || "")]);
    if (!role || !perm) fail(400, "Неизвестная роль или право");
    if (role.code === "dba" && perm.code.startsWith("admin.")) fail(400, "Права администрирования у АДБ не снимаются");
    if (role.code === "dba" && req.body?.on) fail(400, "АДБ не получает прав штатных процессов");
    asUser(user.id, () => {
      if (req.body?.on) run("INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)", [role.id, perm.id]);
      else run("DELETE FROM role_permissions WHERE role_id = ? AND permission_id = ?", [role.id, perm.id]);
    });
    return state(user);
  })
);

app.get(
  "/api/admin/tables/:name",
  route((req) => {
    need(req, "admin.db");
    const name = String(req.params.name || "");
    if (!get("SELECT name FROM sqlite_master WHERE type IN ('table','view') AND name = ?", [name])) fail(404, "Нет такой таблицы");
    const size = 25;
    const total = get(`SELECT COUNT(*) AS n FROM "${name}"`).n;
    const pages = Math.max(1, Math.ceil(total / size));
    const page = Math.min(pages, Math.max(1, Number(req.query.page) || 1));
    const columns = all(`PRAGMA table_info("${name}")`).map((c) => ({ name: c.name, type: c.type, pk: c.pk, notnull: c.notnull }));
    const rows = all(`SELECT * FROM "${name}" LIMIT ? OFFSET ?`, [size, (page - 1) * size]);
    return { name, columns, rows, total, page, pages };
  })
);

app.post(
  "/api/admin/sql",
  route((req) => {
    const user = need(req, "admin.db");
    const q = String(req.body?.q || "").trim().replace(/;\s*$/, "");
    if (!/^(select|with|explain)\b/i.test(q)) fail(400, "Консоль только для чтения: SELECT, WITH, EXPLAIN");
    if (q.includes(";")) fail(400, "Один запрос за раз");
    if (/\b(attach|detach|pragma|load_extension|vacuum)\b/i.test(q)) fail(400, "Служебные команды запрещены");
    audit(user.id, "sql", "console", null, { q: q.slice(0, 200) });
    const rows = readOnlyQuery(q);
    return { rows: rows.slice(0, 200), total: rows.length };
  })
);

app.get(
  "/api/admin/audit",
  route((req) => {
    need(req, "admin.db");
    const size = 30;
    const q = `%${String(req.query.q || "").slice(0, 50)}%`;
    const where = "(a.action LIKE ? OR a.entity LIKE ? OR COALESCE(u.login,'') LIKE ?)";
    const total = get(`SELECT COUNT(*) AS n FROM audit_log a LEFT JOIN users u ON u.id = a.user_id WHERE ${where}`, [q, q, q]).n;
    const pages = Math.max(1, Math.ceil(total / size));
    const page = Math.min(pages, Math.max(1, Number(req.query.page) || 1));
    const rows = all(
      `SELECT a.id, a.created_at, u.login, a.action, a.entity, a.entity_id, a.old_value, a.new_value
       FROM audit_log a LEFT JOIN users u ON u.id = a.user_id WHERE ${where}
       ORDER BY a.id DESC LIMIT ? OFFSET ?`,
      [q, q, q, size, (page - 1) * size]
    );
    return { rows, total, page, pages };
  })
);

app.get(
  "/api/admin/stats",
  route((req) => {
    need(req, "admin.db");
    return {
      ...dbStats(),
      tables: tablesInfo(),
      sessions: get("SELECT COUNT(*) AS n FROM sessions WHERE expires_at > datetime('now','localtime')").n,
      audit: get("SELECT COUNT(*) AS n FROM audit_log").n,
      crypto: policy(),
      backups: listBackups().length,
    };
  })
);

app.get("/api/admin/integrity", route((req) => (need(req, "admin.db"), { checks: integrityChecks() })));

function backupRows() {
  return listBackups().map((b) => ({
    ...b,
    kind: b.name.includes("-archive") ? "архив" : "рабочая",
  }));
}

app.get(
  "/api/admin/backups",
  route((req) => {
    need(req, "admin.db");
    const q = String(req.query.q || "").trim().toLowerCase();
    const kind = String(req.query.kind || "");
    const from = String(req.query.from || "");
    const to = String(req.query.to || "");
    const backups = backupRows().filter((b) => {
      const day = b.at.slice(0, 10);
      if (q && !b.name.toLowerCase().includes(q)) return false;
      if (kind === "архив" && b.kind !== "архив") return false;
      if (kind === "рабочая" && b.kind !== "рабочая") return false;
      if (/^\d{4}-\d{2}-\d{2}$/.test(from) && day < from) return false;
      if (/^\d{4}-\d{2}-\d{2}$/.test(to) && day > to) return false;
      return true;
    });
    return { backups, total: backupRows().length };
  })
);

app.post(
  "/api/admin/backups",
  route((req) => {
    const user = need(req, "admin.db");
    const b = createBackup();
    audit(user.id, "резервная копия", "backups", null, b);
    return { created: b, backups: backupRows() };
  })
);

app.post(
  "/api/admin/backups/:name/archive",
  route((req) => {
    const user = need(req, "admin.db");
    const copy = archiveBackup(req.params.name);
    if (!copy) fail(404, "Копия не найдена");
    audit(user.id, "архивация копии", "backups", null, { from: req.params.name, archive: copy.name });
    return { archived: copy, backups: backupRows() };
  })
);

app.get(
  "/api/admin/backups/:name",
  route((req, res) => {
    const user = need(req, "admin.db");
    const path = backupPath(req.params.name);
    if (!path) fail(404, "Копия не найдена");
    audit(user.id, "скачивание копии", "backups", null, { name: req.params.name });
    res.download(path, req.params.name);
  })
);

app.post(
  "/api/admin/backups/:name/restore",
  route((req) => {
    const user = need(req, "admin.db");
    const me = get("SELECT password_hash FROM users WHERE id = ?", [user.id]);
    if (!checkPassword(req.body?.password, me.password_hash)) {
      audit(user.id, "отказ восстановления", "backups", null, { reason: "неверный пароль" });
      fail(403, "Пароль АДБ не подтверждён");
    }
    const path = backupPath(req.params.name);
    if (!path) fail(404, "Копия не найдена");
    const check = verifyBackup(path);
    if (!check.ok) fail(409, `Копия повреждена или другой версии схемы (${check.version})`);
    const safety = createBackup("prerestore");
    const session = sessionRow(bearer(req));
    restoreBackup(path);
    restoreSession(session);
    audit(user.id, "восстановление из копии", "backups", null, { from: req.params.name, safety: safety.name });
    return { restored: req.params.name, safety: safety.name, checks: integrityChecks() };
  })
);

app.get("/api/admin/crypto", route((req) => (need(req, "admin.db"), cryptoInfo())));

app.post(
  "/api/admin/crypto",
  route((req) => {
    const user = need(req, "admin.db");
    const { algorithm, rotateKey = false, password = "" } = req.body || {};
    const me = get("SELECT password_hash FROM users WHERE id = ?", [user.id]);
    if (!checkPassword(password, me.password_hash)) {
      audit(user.id, "отказ смены шифрования", "crypto_policies", null, { reason: "неверный пароль" });
      fail(403, "Пароль АДБ не подтверждён");
    }
    if (!ALGORITHMS[algorithm]) fail(400, "Неизвестный метод шифрования");
    const from = policy();
    const to = { algorithm, keyVersion: rotateKey ? from.keyVersion + 1 : from.keyVersion };
    if (to.algorithm === from.algorithm && to.keyVersion === from.keyVersion) {
      fail(400, "Политика не изменилась: выберите другой метод или новую версию ключа");
    }
    const before = cipherSample();
    try {
      const result = reencryptAll(to, user.id);
      audit(user.id, "политика шифрования", "crypto_policies", null, { from, to, fields: result.fields });
      return { result: { ...result, from, to, before, after: cipherSample() }, ...cryptoInfo() };
    } catch (err) {
      audit(user.id, "откат перешифрования", "crypto_policies", null, { error: err.message });
      fail(500, `Изменения отменены: ${err.message}`);
    }
  })
);

app.get("/api/admin/refs", route((req) => (need(req, "admin.db"), refs())));

app.post(
  "/api/admin/tables",
  route((req) => {
    const user = need(req, "admin.db");
    const number = int(req.body?.number, { field: "Номер стола", min: 1, max: 999 });
    const zone = req.body?.zone === "веранда" ? "веранда" : "зал";
    const seats = int(req.body?.seats, { field: "Мест", min: 1, max: 12 });
    if (get("SELECT 1 FROM dining_tables WHERE number = ?", [number])) fail(409, "Стол с таким номером уже есть");
    const id = Number(run("INSERT INTO dining_tables (number, zone, seats) VALUES (?, ?, ?)", [number, zone, seats]).lastInsertRowid);
    audit(user.id, "стол добавлен", "dining_tables", id, { number, zone, seats });
    return refs();
  })
);

app.post(
  "/api/admin/tables/:id",
  route((req) => {
    const user = need(req, "admin.db");
    const id = idParam(req);
    const row = get("SELECT * FROM dining_tables WHERE id = ?", [id]);
    if (!row) fail(404, "Стол не найден");
    if (req.body?.remove) {
      if (get("SELECT 1 FROM orders WHERE table_id = ? UNION ALL SELECT 1 FROM reservations WHERE table_id = ?", [id, id])) {
        fail(409, "Стол уже есть в заказах или бронях");
      }
      run("DELETE FROM dining_tables WHERE id = ?", [id]);
      audit(user.id, "стол удалён", "dining_tables", id, { number: row.number });
      return refs();
    }
    const zone = req.body?.zone === "веранда" ? "веранда" : "зал";
    const seats = int(req.body?.seats, { field: "Мест", min: 1, max: 12 });
    const number = int(req.body?.number ?? row.number, { field: "Номер стола", min: 1, max: 999 });
    run("UPDATE dining_tables SET number = ?, zone = ?, seats = ? WHERE id = ?", [number, zone, seats, id]);
    audit(user.id, "стол изменён", "dining_tables", id, { number, zone, seats });
    return refs();
  })
);

app.post(
  "/api/admin/categories",
  route((req) => {
    const user = need(req, "admin.db");
    const code = text(req.body?.code, { field: "Код", min: 2, max: 32 }).toLowerCase();
    if (!/^[a-z0-9_-]+$/.test(code)) fail(400, "Код: латиница, цифры, дефис");
    const name = text(req.body?.name, { field: "Название", min: 2, max: 40 });
    const sort = int(req.body?.sort ?? 0, { field: "Порядок", min: 0, max: 99 });
    if (get("SELECT 1 FROM categories WHERE code = ?", [code])) fail(409, "Категория с таким кодом уже есть");
    const id = Number(run("INSERT INTO categories (code, name, sort) VALUES (?, ?, ?)", [code, name, sort]).lastInsertRowid);
    audit(user.id, "категория добавлена", "categories", id, { code, name });
    return refs();
  })
);

app.post(
  "/api/admin/categories/:id",
  route((req) => {
    const user = need(req, "admin.db");
    const id = idParam(req);
    const row = get("SELECT * FROM categories WHERE id = ?", [id]);
    if (!row) fail(404, "Категория не найдена");
    if (req.body?.remove) {
      if (get("SELECT 1 FROM dishes WHERE category_id = ?", [id])) fail(409, "В категории есть блюда");
      run("DELETE FROM categories WHERE id = ?", [id]);
      audit(user.id, "категория удалена", "categories", id, { code: row.code });
      return refs();
    }
    const name = text(req.body?.name, { field: "Название", min: 2, max: 40 });
    const sort = int(req.body?.sort ?? row.sort, { field: "Порядок", min: 0, max: 99 });
    run("UPDATE categories SET name = ?, sort = ? WHERE id = ?", [name, sort, id]);
    audit(user.id, "категория изменена", "categories", id, { name, sort });
    return refs();
  })
);

app.post(
  "/api/admin/suppliers",
  route((req) => {
    const user = need(req, "admin.db");
    const name = text(req.body?.name, { field: "Название", min: 2, max: 80 });
    const inn = text(req.body?.inn, { field: "ИНН", min: 10, max: 12 });
    if (!/^\d{10}(\d{2})?$/.test(inn)) fail(400, "ИНН: 10 или 12 цифр");
    const phone = text(req.body?.phone, { field: "Телефон", max: 20 }) || null;
    const terms = text(req.body?.terms, { field: "Условия", max: 200 }) || null;
    const id = Number(run("INSERT INTO suppliers (name, inn, phone, terms) VALUES (?, ?, ?, ?)", [name, inn, phone, terms]).lastInsertRowid);
    audit(user.id, "поставщик добавлен", "suppliers", id, { name, inn });
    return refs();
  })
);

app.post(
  "/api/admin/suppliers/:id",
  route((req) => {
    const user = need(req, "admin.db");
    const id = idParam(req);
    const row = get("SELECT * FROM suppliers WHERE id = ?", [id]);
    if (!row) fail(404, "Поставщик не найден");
    if (req.body?.remove) {
      if (
        get(
          `SELECT 1 FROM ingredients WHERE supplier_id = ?
           UNION ALL SELECT 1 FROM supply_requests WHERE supplier_id = ?
           UNION ALL SELECT 1 FROM supplies WHERE supplier_id = ?`,
          [id, id, id]
        )
      ) {
        fail(409, "Поставщик уже используется в складе или закупках");
      }
      run("DELETE FROM suppliers WHERE id = ?", [id]);
      audit(user.id, "поставщик удалён", "suppliers", id, { name: row.name });
      return refs();
    }
    const name = text(req.body?.name, { field: "Название", min: 2, max: 80 });
    const phone = text(req.body?.phone, { field: "Телефон", max: 20 }) || null;
    const terms = text(req.body?.terms, { field: "Условия", max: 200 }) || null;
    run("UPDATE suppliers SET name = ?, phone = ?, terms = ? WHERE id = ?", [name, phone, terms, id]);
    audit(user.id, "поставщик изменён", "suppliers", id, { name });
    return refs();
  })
);

app.get("/api/admin/settings", route((req) => (need(req, "admin.db"), { settings: settingsMap() })));

app.post(
  "/api/admin/settings",
  route((req) => {
    const user = need(req, "admin.db");
    const body = req.body || {};
    const open = hhmm(body.open_time, "Открытие");
    const close = hhmm(body.close_time, "Закрытие");
    const until = hhmm(body.booking_until, "Бронь до");
    if (open >= close) fail(400, "Закрытие должно быть позже открытия");
    if (until < open || until > close) fail(400, "Конец брони — между открытием и закрытием");
    const next = {
      name: text(body.name, { field: "Название", min: 2, max: 60 }),
      address: text(body.address, { field: "Адрес", min: 4, max: 120 }),
      phone: text(body.phone, { field: "Телефон", min: 6, max: 30 }),
      open_time: open,
      close_time: close,
      booking_until: until,
      booking_hours: String(int(body.booking_hours, { field: "Длительность брони", min: 1, max: 6 })),
      preorder_hours: String(int(body.preorder_hours, { field: "Предзаказ, часы", min: 1, max: 24 })),
      kitchen_limit: String(int(body.kitchen_limit, { field: "Лимит кухни", min: 1, max: 500 })),
    };
    asUser(user.id, () => {
      for (const [key, value] of Object.entries(next)) {
        run("UPDATE settings SET value = ? WHERE key = ?", [value, key]);
      }
    });
    audit(user.id, "параметры ресторана", "settings", null, next);
    return { settings: settingsMap() };
  })
);

function refs() {
  return {
    tables: all("SELECT id, number, zone, seats FROM dining_tables ORDER BY number"),
    categories: all("SELECT id, code, name, sort FROM categories ORDER BY sort, name"),
    suppliers: all("SELECT id, name, inn, phone, terms FROM suppliers ORDER BY name"),
  };
}

app.use("/api", (_req, res) => res.status(404).json({ error: "Нет такого метода API" }));

const DIST = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
if (existsSync(join(DIST, "index.html"))) {
  app.use(express.static(DIST));
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(join(DIST, "index.html")));
}

app.listen(PORT, "127.0.0.1", () => {
  console.log(`The мясо API http://127.0.0.1:${PORT} · БД ${dbStats().file}`);
});
