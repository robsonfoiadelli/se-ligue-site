import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
export const token = () => randomBytes(32).toString("hex");
const sorted = (v) =>
  Array.isArray(v)
    ? v.map(sorted)
    : v && typeof v === "object"
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .filter((k) => v[k] !== undefined)
            .map((k) => [k, sorted(v[k])]),
        )
      : v;
export const digest = (v) =>
  createHash("sha256")
    .update(typeof v === "string" ? v : JSON.stringify(sorted(v)))
    .digest("hex");
export class HttpError extends Error {
  constructor(message, status = 422) {
    super(message);
    this.status = status;
  }
}
export const fail = (m, status) => {
  throw new HttpError(m, status);
};
export function passwordHash(password) {
  if (
    typeof password !== "string" ||
    password.length < 12 ||
    Buffer.byteLength(password) > 256
  )
    fail("Use uma senha de 12 a 128 caracteres.");
  const salt = token();
  return salt + ":" + scryptSync(password, salt, 64).toString("hex");
}
export function passwordVerify(password, hash) {
  try {
    if (typeof password !== "string" || Buffer.byteLength(password) > 256)
      return false;
    const [salt, key] = hash.split(":"),
      a = scryptSync(password, salt, 64),
      b = Buffer.from(key, "hex");
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
export const roles = {
  admin: ["*"],
  operator: [
    "dashboard:r",
    "students:r",
    "students:w",
    "guests:r",
    "guests:w",
    "authorizations:r",
    "authorizations:w",
    "photos:r",
    "photos:w",
    "finance:r",
    "finance:w",
    "attendance:r",
    "attendance:w",
    "schools:r",
    "schools:w",
  ],
  atendimento: [
    "dashboard:r",
    "students:r",
    "students:w",
    "guests:r",
    "guests:w",
    "authorizations:r",
    "authorizations:w",
    "photos:r",
    "finance:r",
    "attendance:r",
    "attendance:w",
    "schools:r",
  ],
  fotos: ["dashboard:r", "students:r", "photos:r", "photos:w", "schools:r"],
  financeiro: [
    "dashboard:r",
    "students:r",
    "photos:r",
    "finance:r",
    "finance:w",
    "schools:r",
  ],
  recepcao: [
    "dashboard:r",
    "students:r",
    "guests:r",
    "guests:w",
    "authorizations:r",
    "schools:r",
  ],
  leitura: [
    "dashboard:r",
    "students:r",
    "guests:r",
    "authorizations:r",
    "photos:r",
    "finance:r",
    "schools:r",
  ],
};
export const can = (u, cap, write = false) =>
  !!u &&
  (u.role === "admin" || roles[u.role]?.includes(cap + (write ? ":w" : ":r")));
export function requireUser(ctx, cap = "", write = false) {
  if (!ctx.user) fail("Entre para continuar.", 401);
  if (
    (cap === "admin" && ctx.user.role !== "admin") ||
    (cap && cap !== "admin" && !can(ctx.user, cap, write))
  )
    fail("Seu perfil não possui acesso a esta operação.", 403);
  return ctx.user;
}
export const clean = (v, max = 180, required = false) => {
  if (v === null || v === undefined) v = "";
  if (typeof v !== "string" && typeof v !== "number") fail("Campo inválido.");
  v = String(v).trim();
  if (v.length > max || (required && !v))
    fail("Preencha os campos obrigatórios e confira o tamanho do texto.");
  return v;
};
export const phone = (v) => {
  let d = clean(v, 30).replace(/\D/g, "");
  if (d.startsWith("55") && d.length > 11) d = d.slice(2);
  if (![10, 11].includes(d.length)) fail("Informe um WhatsApp válido com DDD.");
  return d;
};
export const fold = (v) =>
  String(v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
export function email(v, required = false) {
  const e = clean(v, 190, required);
  if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
    fail("Informe um e-mail válido.");
  return e;
}
export const now = () => new Date().toISOString();
export const yearNow = () =>
  Number(
    new Intl.DateTimeFormat("en", {
      year: "numeric",
      timeZone: "America/Sao_Paulo",
    }).format(new Date()),
  );
export function seasonOf(v) {
  const y = Number(v);
  if (!Number.isInteger(y) || y < 2000 || y > 2100) fail("Temporada inválida.");
  return y;
}
export const publicUser = (u) =>
  u
    ? { id: u.id, name: u.name, email: u.email, role: u.role, active: u.active }
    : null;
export const escapeHtml = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
