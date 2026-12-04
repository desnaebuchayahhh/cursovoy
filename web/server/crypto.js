import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";

const MASTER = process.env.MYASO_CRYPTO_KEY || "TheMyaso-dev-master-key-change-me";
export const MASTER_FROM_ENV = Boolean(process.env.MYASO_CRYPTO_KEY);

export const ALGORITHMS = {
  "aes-256-gcm": {
    code: "g256",
    title: "AES-256-GCM",
    note: "Стандарт по умолчанию: 256-бит ключ, встроенная проверка целостности.",
    kind: "aead",
    cipher: "aes-256-gcm",
    keyLen: 32,
    ivLen: 12,
  },
  "aes-128-gcm": {
    code: "g128",
    title: "AES-128-GCM",
    note: "Быстрее, ключ 128 бит. Целостность та же, стойкость ниже.",
    kind: "aead",
    cipher: "aes-128-gcm",
    keyLen: 16,
    ivLen: 12,
  },
  "chacha20-poly1305": {
    code: "c20p",
    title: "ChaCha20-Poly1305",
    note: "Потоковый шифр, не зависит от аппаратного AES. Ключ 256 бит.",
    kind: "aead",
    cipher: "chacha20-poly1305",
    keyLen: 32,
    ivLen: 12,
  },
  "aes-256-cbc-hmac": {
    code: "cbch",
    title: "AES-256-CBC + HMAC-SHA256",
    note: "Классическая схема encrypt-then-MAC: отдельные ключи шифра и подписи.",
    kind: "etm",
    cipher: "aes-256-cbc",
    keyLen: 32,
    ivLen: 16,
  },
};

const BY_CODE = Object.fromEntries(Object.entries(ALGORITHMS).map(([id, a]) => [a.code, id]));
const PREFIX = "enc:";
const keys = new Map();

let active = { algorithm: "aes-256-gcm", keyVersion: 1 };

function derive(label, len) {
  const id = `${label}|${len}`;
  if (!keys.has(id)) keys.set(id, Buffer.from(hkdfSync("sha256", MASTER, "the-myaso-pii", label, len)));
  return keys.get(id);
}

function aad(code, version) {
  return Buffer.from(`${code}:v${version}`);
}

export function setPolicy(next) {
  if (!ALGORITHMS[next.algorithm]) throw new Error(`Неизвестный метод ${next.algorithm}`);
  const keyVersion = Number(next.keyVersion);
  if (!Number.isInteger(keyVersion) || keyVersion < 1) throw new Error("Версия ключа должна быть ≥ 1");
  active = { algorithm: next.algorithm, keyVersion };
}

export function policy() {
  return { ...active };
}

export function sealed(value) {
  return String(value ?? "").startsWith(PREFIX);
}

export function describe(value) {
  const text = String(value ?? "");
  if (!text) return null;
  if (!text.startsWith(PREFIX)) return { algorithm: "plain", keyVersion: 0 };
  const [, code, ver] = text.split(":");
  return { algorithm: BY_CODE[code] || "unknown", keyVersion: Number(String(ver).slice(1)) || 0 };
}

export function seal(plain, target = active) {
  if (plain == null || plain === "") return plain;
  const text = String(plain);
  const alg = ALGORITHMS[target.algorithm];
  const version = target.keyVersion;
  const iv = randomBytes(alg.ivLen);
  let body;
  if (alg.kind === "aead") {
    const cipher = createCipheriv(alg.cipher, derive(`${target.algorithm}|v${version}`, alg.keyLen), iv, {
      authTagLength: 16,
    });
    cipher.setAAD(aad(alg.code, version));
    const enc = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
    body = Buffer.concat([iv, cipher.getAuthTag(), enc]);
  } else {
    const cipher = createCipheriv(alg.cipher, derive(`${target.algorithm}|v${version}|enc`, 32), iv);
    const enc = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
    const tag = createHmac("sha256", derive(`${target.algorithm}|v${version}|mac`, 32))
      .update(aad(alg.code, version))
      .update(iv)
      .update(enc)
      .digest();
    body = Buffer.concat([iv, tag, enc]);
  }
  return `${PREFIX}${alg.code}:v${version}:${body.toString("base64url")}`;
}

export function unseal(value) {
  const text = String(value ?? "");
  if (!text.startsWith(PREFIX)) return text;
  const parts = text.split(":");
  if (parts.length !== 4) throw new Error("повреждённый шифротекст");
  const [, code, ver, payload] = parts;
  const id = BY_CODE[code];
  if (!id) throw new Error(`неизвестный метод ${code}`);
  const alg = ALGORITHMS[id];
  const version = Number(ver.slice(1));
  const buf = Buffer.from(payload, "base64url");
  const iv = buf.subarray(0, alg.ivLen);
  if (alg.kind === "aead") {
    const tag = buf.subarray(alg.ivLen, alg.ivLen + 16);
    const data = buf.subarray(alg.ivLen + 16);
    const decipher = createDecipheriv(alg.cipher, derive(`${id}|v${version}`, alg.keyLen), iv, { authTagLength: 16 });
    decipher.setAAD(aad(code, version));
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  }
  const tag = buf.subarray(alg.ivLen, alg.ivLen + 32);
  const data = buf.subarray(alg.ivLen + 32);
  const expect = createHmac("sha256", derive(`${id}|v${version}|mac`, 32))
    .update(aad(code, version))
    .update(iv)
    .update(data)
    .digest();
  if (tag.length !== expect.length || !timingSafeEqual(tag, expect)) throw new Error("подпись HMAC не сошлась");
  const decipher = createDecipheriv(alg.cipher, derive(`${id}|v${version}|enc`, 32), iv);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

export function open(value) {
  try {
    return unseal(value);
  } catch {
    return "⚠ не расшифровано";
  }
}

export function phoneHash(phone, keyVersion = active.keyVersion) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  return createHmac("sha256", derive(`index|v${keyVersion}`, 32)).update(digits).digest("hex");
}
