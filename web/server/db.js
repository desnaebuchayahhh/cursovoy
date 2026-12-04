import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { phoneHash, seal, sealed, setPolicy } from "./crypto.js";

const ROOT = dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = process.env.MYASO_DATA_DIR || join(ROOT, "..", "data");
export const DB_PATH = join(DATA_DIR, "horn.sqlite");
export const BACKUP_DIR = join(DATA_DIR, "backups");
export const SCHEMA_VER = 5;

const SCHEMA = readFileSync(join(ROOT, "schema.sql"), "utf8");
const SEED = readFileSync(join(ROOT, "seed.sql"), "utf8");

let db = null;
let ro = null;

function rows(stmt, params) {
  return stmt.all(...params).map((r) => ({ ...r }));
}

export function all(sql, params = []) {
  return rows(db.prepare(sql), params);
}

export function get(sql, params = []) {
  const row = db.prepare(sql).get(...params);
  return row ? { ...row } : null;
}

export function run(sql, params = []) {
  return db.prepare(sql).run(...params);
}

export function readOnlyQuery(sql) {
  return rows(ro.prepare(sql), []);
}

export function tx(fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function asUser(userId, fn) {
  return tx(() => {
    run("UPDATE audit_context SET user_id = ? WHERE id = 1", [userId ?? null]);
    const result = fn();
    run("UPDATE audit_context SET user_id = NULL WHERE id = 1");
    return result;
  });
}

export function audit(userId, action, entity, entityId = null, newValue = null) {
  run("INSERT INTO audit_log (user_id, action, entity, entity_id, new_value) VALUES (?, ?, ?, ?, ?)", [
    userId ?? null,
    action,
    entity,
    entityId,
    newValue == null ? null : JSON.stringify(newValue),
  ]);
}

function schemaVersion(path) {
  const probe = new DatabaseSync(path, { readOnly: true });
  try {
    return probe.prepare("SELECT version FROM schema_meta").get()?.version ?? 0;
  } catch {
    return 0;
  } finally {
    probe.close();
  }
}

function sealPii() {
  tx(() => {
    for (const u of all("SELECT id, full_name, phone FROM users")) {
      if (sealed(u.full_name)) continue;
      run("UPDATE users SET full_name = ?, phone = ?, phone_hash = ? WHERE id = ?", [
        seal(u.full_name),
        u.phone ? seal(u.phone) : null,
        u.phone ? phoneHash(u.phone) : null,
        u.id,
      ]);
    }
    for (const o of all("SELECT id, guest_name FROM orders WHERE guest_name IS NOT NULL AND guest_name <> ''")) {
      if (!sealed(o.guest_name)) run("UPDATE orders SET guest_name = ? WHERE id = ?", [seal(o.guest_name), o.id]);
    }
  });
}

function connect() {
  db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA foreign_keys = ON;");
  ro = new DatabaseSync(DB_PATH, { readOnly: true });
  const active = get("SELECT algorithm, key_version FROM crypto_policies WHERE is_active = 1");
  setPolicy({ algorithm: active.algorithm, keyVersion: active.key_version });
}

export function openDb() {
  mkdirSync(DATA_DIR, { recursive: true });
  if (existsSync(DB_PATH) && schemaVersion(DB_PATH) !== SCHEMA_VER) unlinkSync(DB_PATH);
  const fresh = !existsSync(DB_PATH);
  if (fresh) {
    const init = new DatabaseSync(DB_PATH);
    init.exec("PRAGMA foreign_keys = ON;");
    init.exec(SCHEMA);
    init.exec(SEED);
    init.close();
  }
  connect();
  sealPii();
}

function closeDb() {
  ro?.close();
  db?.close();
  ro = null;
  db = null;
}

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

const BACKUP_NAME = /^horn-\d{8}-\d{6}(-[a-z]+)?\.sqlite$/;

export function backupPath(name) {
  if (!BACKUP_NAME.test(name)) return null;
  const path = join(BACKUP_DIR, name);
  return existsSync(path) ? path : null;
}

export function createBackup(tag = "") {
  mkdirSync(BACKUP_DIR, { recursive: true });
  let name = `horn-${stamp()}${tag ? `-${tag}` : ""}.sqlite`;
  if (existsSync(join(BACKUP_DIR, name))) name = name.replace(".sqlite", "-b.sqlite");
  const path = join(BACKUP_DIR, name);
  db.exec(`VACUUM INTO '${path.replace(/'/g, "''")}'`);
  return { name, size: statSync(path).size };
}

export function archiveBackup(name) {
  const src = backupPath(name);
  if (!src) return null;
  if (name.includes("-archive")) return { name, size: statSync(src).size, already: true };
  const destName = name.replace(/(-[a-z]+)?\.sqlite$/, "-archive.sqlite");
  const dest = join(BACKUP_DIR, destName);
  if (!existsSync(dest)) copyFileSync(src, dest);
  return { name: destName, size: statSync(dest).size, already: existsSync(dest) && destName === name };
}

export function listBackups() {
  if (!existsSync(BACKUP_DIR)) return [];
  return readdirSync(BACKUP_DIR)
    .filter((n) => BACKUP_NAME.test(n))
    .map((name) => {
      const st = statSync(join(BACKUP_DIR, name));
      return { name, size: st.size, at: st.mtime.toISOString() };
    })
    .sort((a, b) => b.name.localeCompare(a.name));
}

export function verifyBackup(path) {
  const probe = new DatabaseSync(path, { readOnly: true });
  try {
    const ver = probe.prepare("SELECT version FROM schema_meta").get()?.version;
    const check = probe.prepare("PRAGMA integrity_check").get();
    return { ok: ver === SCHEMA_VER && Object.values(check)[0] === "ok", version: ver };
  } finally {
    probe.close();
  }
}

export function restoreBackup(path) {
  closeDb();
  try {
    copyFileSync(path, DB_PATH);
  } finally {
    connect();
  }
}

export function dbStats() {
  const page = get("PRAGMA page_count");
  const size = get("PRAGMA page_size");
  return {
    file: DB_PATH,
    bytes: statSync(DB_PATH).size,
    pages: Object.values(page)[0],
    pageSize: Object.values(size)[0],
    sqlite: get("SELECT sqlite_version() AS v").v,
    schema: SCHEMA_VER,
  };
}
