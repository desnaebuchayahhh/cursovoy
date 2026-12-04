import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";

const PORT = 19000 + Math.floor(Math.random() * 900);
const BASE = `http://127.0.0.1:${PORT}`;
const PASSWORD = "Horn123!";
let server;
let dir;

async function call(path, { token, body, method, headers = {} } = {}) {
  const res = await fetch(BASE + path, {
    method: method || (body ? "POST" : "GET"),
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const type = res.headers.get("content-type") || "";
  const data = type.includes("json") ? await res.json() : await res.text();
  return { status: res.status, data };
}

const tokens = {};
async function as(login) {
  if (!tokens[login]) {
    const r = await call("/api/login", { body: { login, password: PASSWORD } });
    assert.equal(r.status, 200, `вход ${login}: ${JSON.stringify(r.data)}`);
    tokens[login] = r.data.token;
  }
  return tokens[login];
}

function tomorrow() {
  const d = new Date(Date.now() + 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

before(async () => {
  dir = mkdtempSync(join(tmpdir(), "myaso-test-"));
  server = spawn(process.execPath, ["--experimental-sqlite", "--no-warnings", "server/index.js"], {
    env: { ...process.env, MYASO_PORT: String(PORT), MYASO_DATA_DIR: dir },
    stdio: "ignore",
  });
  for (let i = 0; i < 100; i += 1) {
    try {
      if ((await fetch(`${BASE}/api/health`)).ok) return;
    } catch {
      // сервер ещё стартует
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("API не поднялся");
});

after(async () => {
  if (server && server.exitCode === null) {
    const exited = new Promise((resolve) => server.once("exit", resolve));
    server.kill();
    await exited;
  }
  rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

describe("аутентификация", () => {
  test("неверный пароль отклоняется", async () => {
    const r = await call("/api/login", { body: { login: "waiter", password: "wrong" } });
    assert.equal(r.status, 401);
  });

  test("подмена пользователя заголовком невозможна", async () => {
    const r = await call("/api/state", { headers: { "x-login": "dba" } });
    assert.equal(r.status, 401);
  });

  test("после 5 ошибок вход блокируется", async () => {
    for (let i = 0; i < 5; i += 1) await call("/api/login", { body: { login: "ivan", password: "bad" } });
    const r = await call("/api/login", { body: { login: "ivan", password: PASSWORD } });
    assert.equal(r.status, 429);
  });

  test("регистрация требует сложный пароль", async () => {
    const weak = await call("/api/register", { body: { login: "newbie", password: "123", name: "Новый", phone: "+79001112233" } });
    assert.equal(weak.status, 400);
    const ok = await call("/api/register", {
      body: { login: "newbie", password: "Steak2026", name: "Новый Гость", phone: "+79001112233" },
    });
    assert.equal(ok.status, 200);
    assert.equal(ok.data.user.role, "client");
  });
});

describe("разграничение доступа", () => {
  test("клиент видит только свои заказы и не видит учётки", async () => {
    const r = await call("/api/state", { token: await as("client") });
    assert.equal(r.status, 200);
    assert.ok(r.data.orders.length > 0);
    assert.ok(r.data.orders.every((o) => o.guest === "Анна Клиент"));
    assert.equal(r.data.users, undefined);
    assert.equal(r.data.stock, null);
  });

  test("АДБ не может провести оплату, отказ пишется в аудит", async () => {
    const dba = await as("dba");
    const r = await call("/api/orders/1/pay", { token: dba, body: { method: "карта" } });
    assert.equal(r.status, 403);
    const log = await call("/api/admin/audit?q=отказ", { token: dba });
    assert.ok(log.data.rows.some((a) => a.action === "отказ: нет прав" && a.login === "dba"));
  });

  test("АДБ видит ФИО только шифротекстом", async () => {
    const r = await call("/api/state", { token: await as("dba") });
    assert.ok(r.data.users.length >= 8);
    assert.ok(r.data.users.every((u) => String(u.name).startsWith("enc:")));
    assert.equal(r.data.orders.length, 0);
  });

  test("официант не меняет заказ другого официанта", async () => {
    const dba = await as("dba");
    const created = await call("/api/admin/users", {
      token: dba,
      body: { login: "waiter2", role: "waiter", name: "Второй Официант" },
    });
    assert.equal(created.status, 200);
    const login = await call("/api/login", { body: { login: "waiter2", password: created.data.tempPassword } });
    const r = await call("/api/orders/19/items", { token: login.data.token, body: { lines: [{ dishId: "corn", qty: 1 }] } });
    assert.equal(r.status, 403);
  });

  test("клиент не оставляет претензию к чужому заказу", async () => {
    const r = await call("/api/claims", { token: await as("client"), body: { orderId: 2, rating: 1, text: "чужой" } });
    assert.equal(r.status, 403);
  });
});

describe("заказ → кухня → подача → оплата → закрытие", () => {
  let orderId;

  test("официант создаёт заказ, ингредиенты резервируются", async () => {
    const waiter = await as("waiter");
    const before = (await call("/api/state", { token: await as("storeman") })).data.stock.items.find((i) => i.code === "beef-filet");
    const r = await call("/api/orders", {
      token: waiter,
      body: { channel: "зал", table: 3, guests: 2, lines: [{ dishId: "filet", qty: 1, comment: "medium rare" }] },
    });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    orderId = r.data.id;
    const afterStock = (await call("/api/state", { token: await as("storeman") })).data.stock.items.find((i) => i.code === "beef-filet");
    assert.equal(Math.round((afterStock.reserved - before.reserved) * 1000), 220);
  });

  test("второй заказ на занятый стол отклоняется", async () => {
    const r = await call("/api/orders", { token: await as("waiter"), body: { channel: "зал", table: 3, guests: 1, lines: [{ dishId: "corn" }] } });
    assert.equal(r.status, 409);
  });

  test("оплатить до подачи нельзя", async () => {
    const r = await call(`/api/orders/${orderId}/pay`, { token: await as("accountant"), body: { method: "карта" } });
    assert.equal(r.status, 409);
  });

  test("цена фиксируется в момент добавления", async () => {
    const r = await call("/api/menu/filet", { token: await as("manager"), body: { price: 9999 } });
    assert.equal(r.status, 200);
    const s = await call("/api/state", { token: await as("waiter") });
    const order = s.data.orders.find((o) => o.id === orderId);
    assert.equal(order.lines[0].price, 2490);
    assert.equal(order.total, 2490);
    await call("/api/menu/filet", { token: await as("manager"), body: { price: 2490 } });
  });

  test("кухня готовит, официант подаёт, бухгалтер закрывает", async () => {
    const cook = await as("cook");
    const s = await call("/api/state", { token: cook });
    const item = s.data.orders.find((o) => o.id === orderId).lines[0];
    assert.equal((await call(`/api/kitchen/${item.id}/advance`, { token: cook, body: {} })).status, 200);
    assert.equal((await call(`/api/kitchen/${item.id}/advance`, { token: cook, body: {} })).status, 200);
    assert.equal((await call(`/api/orders/${orderId}/serve`, { token: await as("waiter"), body: {} })).status, 200);
    const paid = await call(`/api/orders/${orderId}/pay`, { token: await as("accountant"), body: { method: "СБП" } });
    assert.equal(paid.status, 200);
    assert.equal(paid.data.orders.find((o) => o.id === orderId).status, "закрыт");
  });

  test("закрытый заказ не меняется, попытка в аудите", async () => {
    const r = await call(`/api/orders/${orderId}/items`, { token: await as("waiter"), body: { lines: [{ dishId: "corn" }] } });
    assert.equal(r.status, 409);
    const again = await call(`/api/orders/${orderId}/pay`, { token: await as("accountant"), body: { method: "карта" } });
    assert.equal(again.status, 409);
    const log = await call("/api/admin/audit?q=закрытый", { token: await as("dba") });
    assert.ok(log.data.rows.length > 0);
  });

  test("возврат не больше оплаты и связан с ней", async () => {
    const acc = await as("accountant");
    const s = await call("/api/state", { token: acc });
    const pay = s.data.payments.find((p) => p.order_id === orderId && p.kind === "оплата");
    const tooMuch = await call(`/api/payments/${pay.id}/refund`, { token: acc, body: { amount: 5000, reason: "тест" } });
    assert.equal(tooMuch.status, 409);
    const ok = await call(`/api/payments/${pay.id}/refund`, { token: acc, body: { amount: 490, reason: "долго ждали" } });
    assert.equal(ok.status, 200);
    const refund = ok.data.payments.find((p) => p.refund_of === pay.id);
    assert.equal(refund.amount, 490);
  });
});

describe("склад и бронирование", () => {
  test("нельзя продать блюдо без остатка ингредиентов", async () => {
    const r = await call("/api/orders", {
      token: await as("waiter"),
      body: { channel: "зал", table: 7, guests: 2, lines: [{ dishId: "tomahawk", qty: 50 }] },
    });
    assert.equal(r.status, 409);
    assert.match(r.data.error, /недостаточно/);
    const free = await call("/api/state", { token: await as("waiter") });
    assert.ok(!free.data.orders.some((o) => o.table === 7 && o.status === "принят"), "заказ откатился целиком");
  });

  test("брони на один стол не пересекаются", async () => {
    const client = await as("client");
    const first = await call("/api/bookings", { token: client, body: { date: tomorrow(), time: "13:00", guests: 8 } });
    assert.equal(first.status, 200, JSON.stringify(first.data));
    assert.equal(first.data.table, 18);
    const second = await call("/api/bookings", { token: client, body: { date: tomorrow(), time: "14:00", guests: 8 } });
    assert.equal(second.status, 409);
  });

  test("бронь в прошлом отклоняется", async () => {
    const r = await call("/api/bookings", { token: await as("client"), body: { date: "2020-01-01", time: "19:00", guests: 2 } });
    assert.equal(r.status, 400);
  });

  test("заявка по минимуму → согласование → приёмка партией", async () => {
    const store = await as("storeman");
    const before = (await call("/api/state", { token: store })).data.stock;
    const pending = before.requests.find((r) => r.status === "ждёт");
    assert.ok(pending);
    assert.equal((await call(`/api/supply/${pending.id}/decide`, { token: await as("manager"), body: { approve: true } })).status, 200);
    const r = await call(`/api/supply/${pending.id}/receive`, { token: store, body: {} });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    const ribs = r.data.stock.items.find((i) => i.code === "beef-ribs");
    const ribsBefore = before.items.find((i) => i.code === "beef-ribs");
    assert.equal(Math.round((ribs.qty - ribsBefore.qty) * 1000), 6000);
  });
});

describe("администрирование БД", () => {
  test("SQL-консоль не изменяет данные", async () => {
    const dba = await as("dba");
    const write = await call("/api/admin/sql", { token: dba, body: { q: "WITH x AS (SELECT 1) DELETE FROM audit_log" } });
    assert.ok(write.status >= 400);
    const multi = await call("/api/admin/sql", { token: dba, body: { q: "SELECT 1; DROP TABLE users" } });
    assert.equal(multi.status, 400);
    const read = await call("/api/admin/sql", { token: dba, body: { q: "SELECT COUNT(*) AS n FROM users" } });
    assert.equal(read.status, 200);
  });

  test("контроль целостности проходит", async () => {
    const r = await call("/api/admin/integrity", { token: await as("dba") });
    const bad = r.data.checks.filter((c) => !c.ok);
    assert.deepEqual(bad, []);
  });

  test("смена метода шифрования перешифровывает все данные", async () => {
    const dba = await as("dba");
    const r = await call("/api/admin/crypto", {
      token: dba,
      body: { algorithm: "chacha20-poly1305", rotateKey: true, password: PASSWORD },
    });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.ok(r.data.coverage.every((f) => f.current === f.total && f.broken === 0));
    const me = await call("/api/login", { body: { login: "client", password: PASSWORD } });
    assert.equal(me.data.user.name, "Анна Клиент");
  });

  test("бэкап и восстановление возвращают данные", async () => {
    const dba = await as("dba");
    const b = await call("/api/admin/backups", { token: dba, body: {} });
    assert.equal(b.status, 200);
    const order = await call("/api/orders", {
      token: await as("waiter"),
      body: { channel: "зал", table: 9, guests: 2, lines: [{ dishId: "corn" }] },
    });
    assert.equal(order.status, 200);
    const wrong = await call(`/api/admin/backups/${b.data.created.name}/restore`, { token: dba, body: { password: "x" } });
    assert.equal(wrong.status, 403);
    const r = await call(`/api/admin/backups/${b.data.created.name}/restore`, { token: dba, body: { password: PASSWORD } });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.ok(r.data.checks.every((c) => c.ok));
    const s = await call("/api/state", { token: await as("manager") });
    assert.ok(!s.data.orders.some((o) => o.id === order.data.id));
  });
});
