export const ROLE_TITLES = {
  dba: "Администратор БД",
  manager: "Управляющий",
  waiter: "Официант",
  cook: "Повар",
  storeman: "Кладовщик",
  accountant: "Бухгалтер",
  client: "Клиент",
};

export const DEMO_LOGINS = ["dba", "manager", "waiter", "cook", "storeman", "accountant", "client", "ivan"];
export const DEMO_PASSWORD = "Horn123!";

const rub = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });

export function money(value) {
  return `${rub.format(Number(value) || 0)} ₽`;
}

export function qty(value, unit) {
  return `${rub.format(Number(value) || 0)} ${unit || ""}`.trim();
}

const plural = new Intl.PluralRules("ru-RU");

export function count(n, one, few, many) {
  const form = { one, few, many }[plural.select(n)] || many;
  return `${n} ${form}`;
}

export const seats = (n) => count(n, "место", "места", "мест");
export const guests = (n) => count(n, "гость", "гостя", "гостей");

function asDate(value) {
  if (value == null || value === "") return null;
  const d = typeof value === "number" ? new Date(value) : new Date(String(value).replace(" ", "T"));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function time(value) {
  const d = asDate(value);
  return d ? d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }) : "—";
}

export function date(value) {
  const d = asDate(value);
  return d ? d.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" }) : "—";
}

export function dateTime(value) {
  const d = asDate(value);
  return d ? `${date(d.getTime())} ${time(d.getTime())}` : "—";
}

export function when(value, now = Date.now()) {
  const d = asDate(value);
  if (!d) return "—";
  return d.toDateString() === new Date(now).toDateString() ? time(d.getTime()) : dateTime(d.getTime());
}

export const KITCHEN_WINDOW_MS = 2 * 60 * 60 * 1000;

export function isKitchenNow(order, now = Date.now()) {
  return !order.readyAt || order.readyAt - now <= KITCHEN_WINDOW_MS;
}

export function slotTimes(open = "12:00", until = "21:00") {
  const hour = (s) => Number(String(s).slice(0, 2));
  const a = hour(open);
  const b = hour(until);
  if (!Number.isInteger(a) || !Number.isInteger(b) || b < a || a < 0 || b > 23) return ["12:00"];
  const out = [];
  for (let h = a; h <= b; h += 1) out.push(`${String(h).padStart(2, "0")}:00`);
  return out;
}

export function isoDate(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(days, d = new Date()) {
  const x = new Date(d);
  x.setDate(x.getDate() + days);
  return x;
}

export function minutesLeft(line, now = Date.now()) {
  if (line.cookStatus === "готов") return 0;
  if (!line.startedAt) return line.cookMin;
  return Math.max(0, Math.ceil((line.startedAt + line.cookMin * 60000 - now) / 60000));
}

export function orderEta(order, now = Date.now()) {
  const open = order.lines.filter((l) => l.cookStatus !== "готов");
  if (!open.length) return 0;
  return Math.max(...open.map((l) => minutesLeft(l, now)));
}

export const ACTIVE = ["принят", "готовится", "готов", "подан"];

export function tone(status) {
  if (["готов", "подан", "решена", "принята", "гость прибыл", "согласована"].includes(status)) return "ok";
  if (["отменён", "отменена", "отклонена", "возврат"].includes(status)) return "bad";
  if (["закрыт", "завершена"].includes(status)) return "muted";
  return "wait";
}
