import {
  historicalAuthorization,
  isHistorical,
} from "./historical-authorizations.mjs";
import {
  contactMapping,
  contactIndex,
  syncContact,
} from "./import-contacts.mjs";
import {
  digest,
  fail,
  clean,
  seasonOf,
  now,
  token,
  phone,
  email,
} from "./security.mjs";
export const FORMAT = "se-ligue.wordpress-export";
const entities = [
  "schools",
  "classes",
  "students",
  "authorizations",
  "guests",
  "packages",
  "contracts",
  "contacts",
  "school_notes",
  "calendar",
  "fejef_entries",
  "legacy",
];
const order = [
  "schools",
  "classes",
  "packages",
  "students",
  "authorizations",
  "guests",
  "contracts",
  "contacts",
  "school_notes",
  "calendar",
  "fejef_entries",
  "legacy",
];
const buckets = {
  schools: "schools",
  classes: "classes",
  students: "students",
  authorizations: "authorizations",
  guests: "guests",
  packages: "packages",
  contracts: "contracts",
  contacts: "contacts",
  school_notes: "school_notes",
  calendar: "calendar",
  fejef_entries: "fejef_entries",
  legacy: "legacy",
};
const annual = new Set([
  "students",
  "authorizations",
  "guests",
  "packages",
  "contracts",
  "school_notes",
  "calendar",
  "fejef_entries",
]);
const refs = {
  classes: ["school_ref"],
  students: ["class_ref"],
  authorizations: ["student_ref"],
  guests: ["student_ref"],
  contracts: ["student_ref", "package_ref"],
  school_notes: ["school_ref"],
  calendar: ["school_ref"],
};
const fields = {
  schools: ["name", "hidden"],
  classes: ["name"],
  students: [
    "name",
    "whatsapp",
    "instagram",
    "email",
    "street",
    "number",
    "district",
    "city",
    "state",
    "address",
    "guardian_name",
    "guardian_whatsapp",
    "created_at",
    "status",
    "notes",
    "tags",
  ],
  authorizations: [
    "guardian",
    "cpf",
    "whatsapp",
    "email",
    "signature",
    "accepted",
    "image_consent",
    "terms",
    "created_at",
    "street",
    "number",
    "district",
    "city",
    "address",
  ],
  guests: [
    "name",
    "whatsapp",
    "email",
    "quantity",
    "amount",
    "paid",
    "present",
    "created_at",
    "street",
    "number",
    "district",
    "city",
    "address",
  ],
  packages: ["name", "description", "price", "entry_amount"],
  contracts: [
    "guardian",
    "cpf",
    "whatsapp",
    "email",
    "signature",
    "package_name",
    "total",
    "paid",
    "entry_amount",
    "due_date",
    "production",
    "delivery",
    "attendance",
    "notes",
    "terms",
    "created_at",
    "street",
    "number",
    "district",
    "city",
    "address",
  ],
  contacts: [
    "name",
    "whatsapp",
    "email",
    "city",
    "district",
    "street",
    "number",
    "origin",
    "created_at",
    "instagram",
    "notes",
  ],
  school_notes: ["body", "created_at"],
  calendar: [
    "title",
    "start",
    "end",
    "time",
    "type",
    "status",
    "location",
    "contact",
    "notes",
  ],
  fejef_entries: [
    "kind",
    "name",
    "phone",
    "whatsapp",
    "email",
    "instagram",
    "school",
    "school_name",
    "shirt",
    "area",
    "street",
    "number",
    "district",
    "city",
    "edition",
    "sharing_consent",
    "created_at",
  ],
};
function plain(o) {
  return o && typeof o === "object" && !Array.isArray(o);
}
function safeJson(v, depth = 0) {
  if (depth > 25) fail("Estrutura de dados muito profunda.");
  if (
    v === null ||
    typeof v === "string" ||
    typeof v === "boolean" ||
    (typeof v === "number" && Number.isFinite(v))
  )
    return;
  if (Array.isArray(v)) {
    for (const x of v) safeJson(x, depth + 1);
    return;
  }
  if (plain(v)) {
    for (const [k, x] of Object.entries(v)) {
      if (["__proto__", "prototype", "constructor"].includes(k))
        fail("Chave inválida no arquivo.");
      safeJson(x, depth + 1);
    }
    return;
  }
  fail("Valor de dados inválido.");
}
export function validateExport(input) {
  let data = typeof input === "string" ? JSON.parse(input) : input;
  safeJson(data);
  if (
    plain(data) &&
    data.format === "se-ligue.contacts-export" &&
    data.version === 1
  ) {
    if (!Array.isArray(data.tables))
      fail("Informe as tabelas da exportação geral.");
    data = {
      ...data,
      format: FORMAT,
      mode: "contacts_only",
      tables: data.tables.map((t) => ({
        ...t,
        entity: "legacy",
        rows: Array.isArray(t.rows)
          ? t.rows.map((r) => ({
              id: plain(r) ? (r.id ?? r._ID ?? r.ID) : undefined,
              data: r,
              raw: r,
            }))
          : t.rows,
      })),
    };
  }
  if (data?.mode !== undefined && !["all", "contacts_only"].includes(data.mode))
    fail("Destino da importação inválido.");
  if (data?.contact_mapping !== undefined && !plain(data.contact_mapping))
    fail("Mapeamento de contatos inválido.");
  safeJson(data);
  if (!plain(data) || data.format !== FORMAT || data.version !== 1)
    fail("Formato não reconhecido. Use o exportador Se Ligue WordPress v1.");
  if (
    !plain(data.source) ||
    !/^[-a-zA-Z0-9_]{8,100}$/.test(data.source.installation_id || "")
  )
    fail("Informe source.installation_id estável, com 8 a 100 caracteres.");
  if (!/^[-a-zA-Z0-9_]{8,100}$/.test(data.export_id || ""))
    fail("export_id inválido.");
  if (
    !Array.isArray(data.tables) ||
    !data.tables.length ||
    data.tables.length > 100
  )
    fail("Informe de 1 a 100 tabelas.");
  const tableNames = new Set();
  let count = 0;
  for (const t of data.tables) {
    if (
      !plain(t) ||
      !/^[-a-zA-Z0-9_]{1,120}$/.test(t.name || "") ||
      tableNames.has(t.name)
    )
      fail("Nome de tabela repetido ou inválido.");
    tableNames.add(t.name);
    if (
      /(?:^|_)(?:users|usermeta|options|sessions|passwords|tokens)(?:_|$)/i.test(
        t.name,
      )
    )
      fail("Não exporte contas, opções, senhas ou sessões do WordPress.");
    if (!entities.includes(t.entity))
      fail(
        "Entidade não reconhecida; use legacy para preservar tabelas adicionais.",
      );
    if (!Array.isArray(t.rows)) fail("A tabela precisa conter rows.");
    if (t.season !== undefined) seasonOf(t.season);
    const ids = new Set();
    for (const r of t.rows) {
      count++;
      if (count > 50000)
        fail("Divida a exportação em lotes de até 50.000 registros.");
      if (
        !plain(r) ||
        !["number", "string"].includes(typeof r.id) ||
        String(r.id).length > 120 ||
        !String(r.id) ||
        ids.has(String(r.id))
      )
        fail("Registro sem ID estável ou repetido na tabela " + t.name + ".");
      ids.add(String(r.id));
      if (!plain(r.data)) fail("Cada registro precisa de data.");
      if (Buffer.byteLength(JSON.stringify(r)) > 512000)
        fail("Um registro excede 500 KB.");
      if (annual.has(t.entity)) seasonOf(r.season ?? t.season);
      for (const key of refs[t.entity] || []) {
        const ref = r.data[key];
        if (
          ref !== undefined &&
          (!plain(ref) ||
            typeof ref.table !== "string" ||
            !["string", "number"].includes(typeof ref.id))
        )
          fail("Referência inválida: " + key);
      }
    }
  }
  if (!count) fail("O arquivo não contém registros para importar.");
  return { ...data, total: count };
}
function exportDigest(ex) {
  const { contact_mapping, mode, ...source } = ex;
  return digest(source);
}
export const sourceKey = (source, table, id) =>
  digest([source, table, String(id)]);
function linked(s, source, ref, entity) {
  if (!ref) return null;
  const map = s.get("import_links", sourceKey(source, ref.table, ref.id));
  if (!map || map.entity !== entity) return null;
  return s.get(buckets[entity], map.target_id);
}
function canonical(s, ex, t, row) {
  const d = row.data,
    entity = t.entity;
  if (entity === "legacy") return null;
  if (entity === "authorizations" && isHistorical(row))
    return historicalAuthorization(
      s,
      ex,
      t,
      row,
      linked(s, ex.source.installation_id, d.student_ref, "students"),
    );
  const out = Object.fromEntries(
    (fields[entity] || [])
      .filter((k) => Object.hasOwn(d, k))
      .map((k) => [k, structuredClone(d[k])]),
  );
  if (annual.has(entity)) out.season = seasonOf(row.season ?? t.season);
  for (const k of ["whatsapp", "guardian_whatsapp", "phone"])
    if (out[k]) out[k] = phone(out[k]);
  if (out.email) out.email = email(out.email);
  if (
    [
      "schools",
      "classes",
      "students",
      "guests",
      "packages",
      "contacts",
      "fejef_entries",
    ].includes(entity)
  )
    out.name = clean(d.name, 180, true);
  if (entity === "classes") {
    const school = linked(
      s,
      ex.source.installation_id,
      d.school_ref,
      "schools",
    );
    if (!school) throw Error("Escola não vinculada.");
    out.school_id = school.id;
  }
  if (entity === "students") {
    const klass = linked(s, ex.source.installation_id, d.class_ref, "classes");
    if (!klass) throw Error("Turma não vinculada.");
    out.class_id = klass.id;
    const digits = String(d.whatsapp ?? "").replace(/\D/g, "");
    if (digits && s.importPhones.has(out.season + ":" + digits))
      throw Error("WhatsApp repetido: conferir antes de cadastrar.");
    out.status = out.status || "inscrito";
  }
  if (["authorizations", "guests", "contracts"].includes(entity)) {
    const st = linked(s, ex.source.installation_id, d.student_ref, "students");
    if (!st || st.season !== out.season)
      throw Error("Aluno não vinculado na mesma temporada.");
    out.student_id = st.id;
    if (
      entity !== "guests" &&
      s.all(entity).some((v) => v.student_id === st.id)
    )
      throw Error("Já existe este tipo de registro para o aluno.");
  }
  if (
    entity === "authorizations" &&
    (!(d.accepted === true || d.accepted === 1) || !clean(d.signature, 200))
  ) {
    const legacyYes =
      typeof row.raw?.autorizo === "string" &&
      ["sim", "yes", "1", "true"].includes(
        row.raw.autorizo.trim().toLowerCase(),
      );
    if (
      !(d.accepted === true || d.accepted === 1) ||
      !legacyYes ||
      !clean(d.guardian, 180) ||
      !clean(d.created_at, 100)
    )
      throw Error(
        "Autorização sem aceite explícito, responsável ou data no original; revisar.",
      );
    out.signature = "";
    const imageKeys = [
      "autorizo_uso_de_imagem",
      "uso_de_imagem",
      "autorizo_imagem",
    ];
    if (!imageKeys.some((k) => Object.hasOwn(row.raw, k)))
      delete out.image_consent;
    else
      out.image_consent =
        (d.image_consent === true || d.image_consent === 1) &&
        imageKeys.some((k) =>
          ["sim", "yes", "1", "true"].includes(
            String(row.raw[k] ?? "")
              .trim()
              .toLowerCase(),
          ),
        );
    out.evidence_type = "wordpress_historical";
    out.evidence_label = "Autorização histórica — WordPress";
  }
  if (entity === "authorizations") {
    out.evidence_type ||= "signed";
    out.source = {
      installation_id: ex.source.installation_id,
      table: t.name,
      id: String(row.id),
    };
  }
  if (entity === "contracts") {
    const p = linked(s, ex.source.installation_id, d.package_ref, "packages");
    if (!p && !out.package_name) throw Error("Pacote não identificado.");
    out.package_id = p?.id ?? null;
    out.package_name = out.package_name || p?.name;
  }
  if (["packages", "contracts", "guests"].includes(entity)) {
    for (const k of ["price", "total", "paid", "entry_amount", "amount"])
      if (
        out[k] !== undefined &&
        (!Number.isFinite(Number(out[k])) || Number(out[k]) < 0)
      )
        throw Error("Valor financeiro inválido: " + k);
  }
  if (entity === "packages") out.active = 0;
  if (entity === "school_notes" || entity === "calendar") {
    const school = linked(
      s,
      ex.source.installation_id,
      d.school_ref,
      "schools",
    );
    if (!school) throw Error("Escola não vinculada.");
    out.school_id = school.id;
  }
  if (entity === "school_notes") {
    out.body = clean(out.body, 4000, true);
    out.revision = 1;
    out.created_by = { id: 0, name: "Importação WordPress" };
    out.updated_by = out.created_by;
    out.removed_at = "";
  }
  if (
    entity === "calendar" &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(d.start) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(d.end) ||
      d.end < d.start)
  )
    throw Error("Datas da atividade inválidas.");
  out.created_at = out.created_at || null;
  out.imported_at = now();
  return out;
}
export function planImport(s, input, { apply = false, userId = 0 } = {}) {
  const ex = validateExport(input);
  delete s.historicalStudentIndex;
  s.importPhones = new Set(
    ex.mode === "contacts_only"
      ? []
      : s
          .all("students")
          .filter((v) => v.whatsapp)
          .map((v) => v.season + ":" + String(v.whatsapp).replace(/\D/g, "")),
  );
  const existingBatch = s.get("import_batches", ex.export_id);
  if (
    existingBatch &&
    (existingBatch.source !== ex.source.installation_id ||
      (existingBatch.export_digest &&
        existingBatch.export_digest !== exportDigest(ex)))
  )
    fail(
      "Este export_id já identifica outro conteúdo. Gere uma nova exportação com um novo identificador.",
      409,
    );
  const totals = {
      imported: 0,
      skipped: 0,
      conflicts: 0,
      review: 0,
      total: ex.total,
    },
    tables = [],
    reports = [],
    contactIssues = [],
    installation = ex.source.installation_id,
    index = contactIndex(s),
    contactTotals = {
      created: 0,
      linked: 0,
      skipped: 0,
      review: 0,
      without_contact: 0,
      disabled: 0,
    },
    mappings = ex.tables.map((t) =>
      contactMapping(t, ex.contact_mapping?.[t.name]),
    );
  // All original records are retained, even if canonical linking needs review.
  for (const t of [...ex.tables].sort(
    (a, b) => order.indexOf(a.entity) - order.indexOf(b.entity),
  )) {
    const counts = {
      name: t.name,
      entity: t.entity,
      total: t.rows.length,
      imported: 0,
      skipped: 0,
      conflicts: 0,
      review: 0,
      contacts: {
        created: 0,
        linked: 0,
        skipped: 0,
        review: 0,
        without_contact: 0,
        disabled: 0,
      },
    };
    for (const row of t.rows) {
      const key = sourceKey(installation, t.name, row.id),
        hash = digest(row),
        old = ex.mode === "contacts_only" ? null : s.get("import_links", key);
      const config = mappings.find((m) => m.name === t.name);
      let contact;
      try {
        contact = syncContact(s, ex, t, row, config, index);
      } catch (e) {
        contact = { state: "review", reason: e.message };
      }
      if (contact.state === "review" && contactIssues.length < 200)
        contactIssues.push({
          table: t.name,
          id: String(row.id),
          reason: contact.reason,
        });
      contactTotals[contact.state]++;
      counts.contacts[contact.state]++;
      let state,
        reason = "";
      if (ex.mode === "contacts_only") {
        state =
          contact.state === "created" || contact.state === "linked"
            ? "imported"
            : contact.state === "skipped"
              ? "skipped"
              : "review";
        reason =
          contact.reason ||
          (state === "review"
            ? "Original preservado sem conversão em contato."
            : "");
      } else if (
        old &&
        old.hash === hash &&
        t.entity === "authorizations" &&
        isHistorical(row) &&
        s.get("authorizations", old.target_id)?.evidence_type ===
          "wordpress_historical" &&
        !s.get("authorizations", old.target_id)?.removed_at &&
        s.get("authorizations", old.target_id)?.reconciliation_version !== 2
      ) {
        const current = s.get("authorizations", old.target_id);
        const corrected = canonical(s, ex, t, row);
        s.put("authorizations", current.id, {
          ...current,
          ...corrected,
          id: current.id,
          previous_student_id: current.student_id,
          reconciled_at: now(),
        });
        state = "imported";
        reason =
          "Registro histórico reconciliado; vínculo conferido com o original.";
      } else if (old) {
        state = old.hash === hash ? "skipped" : "conflicts";
        reason =
          state === "conflicts"
            ? "O registro de origem mudou; o cadastro atual foi preservado."
            : "";
      } else {
        try {
          const v =
            t.entity === "contacts" && contact.target_id
              ? s.get("contacts", contact.target_id)
              : t.entity === "contacts"
                ? (() => {
                    throw Error(
                      contact.reason ||
                        "Tabela sem conversão para contatos; original preservado.",
                    );
                  })()
                : canonical(s, ex, t, row);
          if (v) {
            const saved =
              t.entity === "contacts" && contact.target_id
                ? v
                : ["calendar", "school_notes"].includes(t.entity)
                  ? s.put(buckets[t.entity], key.slice(0, 32), {
                      ...v,
                      id: key.slice(0, 32),
                    })
                  : s.add(buckets[t.entity], v);
            if (t.entity === "students")
              s.add("families", {
                student_id: saved.id,
                season: v.season,
                token: token(),
              });
            if (t.entity === "students" && v.whatsapp)
              s.importPhones.add(
                v.season + ":" + String(v.whatsapp).replace(/\D/g, ""),
              );
            s.put("import_links", key, {
              id: key,
              entity: t.entity,
              target_id: saved.id,
              hash,
              source_table: t.name,
              source_id: String(row.id),
              installation_id: installation,
            });
            if (annual.has(t.entity) && !s.get("seasons", v.season)) {
              s.put("seasons", v.season, {
                id: v.season,
                year: v.season,
                archived: false,
              });
            }
            state = "imported";
          } else {
            state = "review";
            reason =
              "Tabela preservada integralmente para consulta; sem conversão automática.";
            s.put("import_links", key, {
              id: key,
              entity: "legacy",
              target_id: null,
              hash,
              source_table: t.name,
              source_id: String(row.id),
              installation_id: installation,
            });
          }
        } catch (e) {
          state = "review";
          reason = e.message;
        }
      }
      totals[state]++;
      counts[state]++;
      if (state !== "skipped" || contact.state !== "skipped") {
        const archiveId = digest([ex.export_id, key, hash]);
        s.put("legacy", archiveId, {
          id: archiveId,
          source: installation,
          source_table: t.name,
          source_id: String(row.id),
          season: row.season ?? t.season ?? null,
          entity: t.entity,
          state,
          reason,
          contact_state: contact.state,
          contact_reason: contact.reason || "",
          raw: row.raw ?? row.data,
          canonical: row.data,
          created_at: now(),
          export_id: ex.export_id,
        });
        if (reports.length < 200)
          reports.push({ table: t.name, id: String(row.id), state, reason });
      }
    }
    tables.push(counts);
  }
  const importedAuthorizations =
    ex.mode === "contacts_only"
      ? []
      : s
          .all("authorizations")
          .filter(
            (v) =>
              v.source?.installation_id === installation &&
              ex.tables.some(
                (t) =>
                  t.entity === "authorizations" && t.name === v.source.table,
              ),
          );
  const authorizationTotals = {
    records: importedAuthorizations.length,
    confirmed: importedAuthorizations.filter(
      (v) => v.link_status === "confirmed",
    ).length,
    review: importedAuthorizations.filter((v) => v.link_status === "review")
      .length,
    declined: importedAuthorizations.filter((v) => v.link_status === "declined")
      .length,
    students: new Set(
      importedAuthorizations
        .filter((v) => v.student_id)
        .map((v) => v.student_id),
    ).size,
  };
  if (apply)
    s.put("import_batches", ex.export_id, {
      id: ex.export_id,
      source: installation,
      export_digest: exportDigest(ex),
      user_id: userId,
      created_at: now(),
      totals,
      tables,
      contact_totals: contactTotals,
      authorization_totals: authorizationTotals,
    });
  return {
    format: FORMAT,
    mode: ex.mode || "all",
    export_id: ex.export_id,
    source: ex.source,
    totals,
    tables,
    issues: reports.filter(
      (v) => v.state === "review" || v.state === "conflicts",
    ),
    authorization_totals: authorizationTotals,
    contact_totals: contactTotals,
    contact_mappings: mappings,
    contact_issues: contactIssues,
    issue_limit: 200,
    base_revision: s.revision,
  };
}
