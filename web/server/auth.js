import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { all, audit, get, run } from "./db.js";
import { open } from "./crypto.js";

const SCRYPT = { N: 16384, r: 8, p: 1 };
const SESSION_HOURS = 12;
const MAX_FAILS = 5;
const LOCK_MS = 5 * 60 * 1000;
const fails = new Map();

export function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = scryptSync(String(password), salt, 32, SCRYPT);
  return `scrypt$${salt.toString("base64url")}$${hash.toString("base64url")}`;
}

export function checkPassword(password, stored) {
  const [kind, salt, hash] = String(stored || "").split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const expect = Buffer.from(hash, "base64url");
  const calc = scryptSync(String(password), Buffer.from(salt, "base64url"), expect.length, SCRYPT);
  return calc.length === expect.length && timingSafeEqual(calc, expect);
}

export function passwordProblem(password) {
  const p = String(password || "");
  if (p.length < 8) return "Пароль не короче 8 символов";
  if (!/[A-Za-zА-Яа-я]/.test(p) || !/\d/.test(p)) return "Пароль должен содержать буквы и цифры";
  return "";
}

export function tempPassword() {
  return `Tmp-${randomBytes(4).toString("hex")}7`;
}

function tokenHash(token) {
  return createHash("sha256").update(token).digest("hex");
}

export function loginLocked(login) {
  const f = fails.get(login);
  return Boolean(f && f.until > Date.now());
}

export function loginFailed(login, userId) {
  const f = fails.get(login) || { n: 0, until: 0 };
  f.n += 1;
  if (f.n >= MAX_FAILS) {
    f.until = Date.now() + LOCK_MS;
    f.n = 0;
  }
  fails.set(login, f);
  audit(userId, "вход: отказ", "users", userId, { login, locked: f.until > Date.now() });
}

export function loginOk(login) {
  fails.delete(login);
}

export function createSession(userId) {
  const token = randomBytes(32).toString("base64url");
  run("DELETE FROM sessions WHERE expires_at < datetime('now','localtime')");
  run(
    `INSERT INTO sessions (user_id, token_hash, expires_at)
     VALUES (?, ?, datetime('now','localtime','+${SESSION_HOURS} hours'))`,
    [userId, tokenHash(token)]
  );
  return token;
}

export function dropSession(token) {
  if (token) run("DELETE FROM sessions WHERE token_hash = ?", [tokenHash(token)]);
}

export function sessionRow(token) {
  return token ? get("SELECT * FROM sessions WHERE token_hash = ?", [tokenHash(token)]) : null;
}

export function restoreSession(row) {
  if (!row) return;
  if (!get("SELECT id FROM users WHERE id = ?", [row.user_id])) return;
  run("INSERT OR IGNORE INTO sessions (user_id, token_hash, created_at, expires_at) VALUES (?, ?, ?, ?)", [
    row.user_id,
    row.token_hash,
    row.created_at,
    row.expires_at,
  ]);
}

export function permissionsOf(roleId) {
  return all(
    `SELECT p.code FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id WHERE rp.role_id = ?`,
    [roleId]
  ).map((p) => p.code);
}

export function bearer(req) {
  const h = req.header("authorization") || "";
  return h.startsWith("Bearer ") ? h.slice(7).trim() : "";
}

export function userByToken(token) {
  if (!token) return null;
  const row = get(
    `SELECT u.id, u.login, u.full_name, u.is_active, u.role_id, r.code AS role, r.name AS role_name,
            e.id AS employee_id, c.id AS client_id
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN employees e ON e.user_id = u.id
     LEFT JOIN clients c ON c.user_id = u.id
     WHERE s.token_hash = ? AND s.expires_at > datetime('now','localtime')`,
    [tokenHash(token)]
  );
  if (!row || !row.is_active) return null;
  return { ...row, name: open(row.full_name), perms: permissionsOf(row.role_id) };
}

export function publicUser(user) {
  return {
    login: user.login,
    role: user.role,
    roleName: user.role_name,
    name: user.name,
    perms: user.perms,
  };
}
