import { clean, digest, fold, phone, email, now, fail } from "./security.mjs";

export const contactFields = {
  name: [
    "name",
    "nome_completo",
    "nome",
    "nome_participante",
    "nome_visitante",
    "nome_do_responsavel",
    "nome_responsavel",
    "guardian",
    "nome_do_formando",
    "nome_aluno",
  ],
  surname: ["sobrenome", "surname", "last_name"],
  whatsapp: ["whatsapp", "phone", "telefone", "celular", "telefone_celular"],
  email: ["email", "e_mail", "email_responsavel"],
  city: ["city", "cidade", "municipio"],
  district: ["district", "bairro"],
  street: ["street", "rua", "endereco"],
  number: ["number", "numero"],
  instagram: ["instagram"],
  created_at: ["created_at", "cct_created", "data_cadastro", "data_envio"],
};
const people = new Set([
  "students",
  "authorizations",
  "guests",
  "contracts",
  "contacts",
  "fejef_entries",
  "legacy",
]);
const scalar = (v) =>
  ["string", "number"].includes(typeof v) ? String(v).trim() : "";
const normalizePhone = (value) => {
  const p = phone(value);
  return p.length > 11 && p.startsWith("55") ? p.slice(2) : p;
};
export function contactMapping(t, custom) {
  if (
    custom !== undefined &&
    (!custom || typeof custom !== "object" || Array.isArray(custom))
  )
    fail("Mapeamento inválido: " + t.name);
  const columns = [
    ...new Set(
      t.rows.flatMap((r) => [
        ...Object.keys(r.data || {}).map((k) => "data." + k),
        ...Object.keys(r.raw || {}).map((k) => "raw." + k),
      ]),
    ),
  ].sort();
  const mapping = {};
  for (const [field, aliases] of Object.entries(contactFields)) {
    if (custom && Object.hasOwn(custom, field)) {
      if (custom[field] && !columns.includes(custom[field]))
        fail("Coluna de contato inválida: " + t.name + " / " + field);
      mapping[field] = custom[field];
    } else {
      // Canonical names are already complete; never append the original surname twice.
      mapping[field] =
        field === "surname" &&
        t.entity !== "legacy" &&
        columns.includes("data.name")
          ? ""
          : ["data", "raw"]
              .flatMap((prefix) => aliases.map((k) => prefix + "." + k))
              .find((k) => columns.includes(k)) || "";
    }
  }
  const enabled = custom?.enabled ?? people.has(t.entity);
  if (typeof enabled !== "boolean") fail("Escolha de tabela inválida.");
  return { name: t.name, columns, mapping, enabled };
}
export function contactIndex(s) {
  const index = new Map();
  for (const c of s.all("contacts")) {
    if (c.removed_at) continue;
    for (const key of identityKeys(c)) {
      if (!index.has(key)) index.set(key, c.id);
      else if (index.get(key) !== c.id) index.set(key, null); // Ambiguous existing contacts never auto-merge.
    }
  }
  return index;
}
function identityKeys(c) {
  const n = fold(c.name),
    keys = [];
  try {
    if (c.whatsapp || c.phone)
      keys.push(n + ":p:" + normalizePhone(c.whatsapp || c.phone));
  } catch {}
  try {
    if (c.email) keys.push(n + ":e:" + email(c.email));
  } catch {}
  return keys;
}
function read(row, path) {
  if (!path) return "";
  const dot = path.indexOf(".");
  return scalar(row[path.slice(0, dot)]?.[path.slice(dot + 1)]);
}
export function syncContact(s, ex, t, row, config, index) {
  if (!config.enabled) return { state: "disabled" };
  const key = digest([ex.source.installation_id, t.name, String(row.id)]);
  const old = s.get("contact_import_links", key),
    hash = digest({ row, mapping: config.mapping });
  if (old)
    return {
      state: old.hash === hash ? "skipped" : "review",
      reason:
        old.hash === hash
          ? ""
          : "Contato de origem alterado; ficha atual preservada.",
      target_id: old.target_id,
    };
  const data = Object.fromEntries(
    Object.keys(contactFields).map((k) => [k, read(row, config.mapping[k])]),
  );
  data.name = clean([data.name, data.surname].filter(Boolean).join(" "), 180);
  delete data.surname;
  if (!data.name)
    return {
      state: "without_contact",
      reason: "Sem nome de pessoa na coluna selecionada; original preservado.",
    };
  try {
    if (data.whatsapp) data.whatsapp = normalizePhone(data.whatsapp);
    if (data.email) data.email = email(data.email);
  } catch (e) {
    return { state: "review", reason: e.message };
  }
  const keys = identityKeys(data),
    candidates = new Set(
      keys.map((k) => index.get(k)).filter((v) => v !== undefined),
    );
  if (candidates.has(null) || candidates.size > 1)
    return {
      state: "review",
      reason:
        "Mais de uma ficha corresponde ao contato; vínculo automático não realizado.",
    };
  const existing =
    candidates.size === 1 ? s.get("contacts", [...candidates][0]) : null;
  const origin = "WordPress · " + t.name;
  let saved;
  if (existing) {
    saved = s.put("contacts", existing.id, {
      ...existing,
      sources: [
        ...new Set([
          ...(existing.sources || [existing.origin || "Cadastro manual"]),
          origin,
        ]),
      ],
      seasons: [
        ...new Set(
          [
            ...(existing.seasons || [existing.season]),
            row.season ?? t.season,
          ].filter(Boolean),
        ),
      ],
    });
  } else {
    saved = s.add("contacts", {
      ...data,
      created_at: data.created_at || null,
      imported_at: now(),
      origin,
      sources: [origin],
      category: "WordPress",
      preference: "unknown",
      season: row.season ?? t.season ?? null,
      seasons: [row.season ?? t.season].filter(Boolean),
    });
    for (const k of keys) index.set(k, saved.id);
  }
  s.put("contact_import_links", key, {
    id: key,
    target_id: saved.id,
    hash,
    installation_id: ex.source.installation_id,
    source_table: t.name,
    source_id: String(row.id),
    season: row.season ?? t.season ?? null,
    original_created_at: data.created_at || null,
    export_id: ex.export_id,
  });
  return { state: existing ? "linked" : "created", target_id: saved.id };
}
