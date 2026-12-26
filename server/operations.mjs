import { contactOriginLabel, contactOriginGroups } from "./contact-origins.mjs";
const contactCollator = new Intl.Collator("pt-BR", { numeric: true });
import { add, handlers } from "./api.mjs";
import {
  can,
  requireUser,
  fail,
  clean,
  phone,
  email,
  fold,
  now,
  digest,
  publicUser,
} from "./security.mjs";
import {
  annual,
  bool,
  paginate,
  setting,
  setSetting,
  enrich,
  scoped,
  listRows,
  audit,
  schoolTotals,
} from "./domain.mjs";
import { csv } from "./content.mjs";
function contact(s, row) {
  return {
    ...row,
    category: row.category || "Contato geral",
    preference: row.preference || "unknown",
    revision: row.revision || 0,
    contact_key: row.contact_key || "node:" + row.id,
    origin: contactOriginLabel(row.origin || "Cadastro manual"),
    origin_groups: contactOriginGroups(row),
    sources: row.sources || [row.origin || "Cadastro manual"],
    phone: row.phone || row.whatsapp || "",
    whatsapp: row.whatsapp || row.phone || "",
    address:
      row.address ||
      [row.street, row.number, row.district, row.city]
        .filter(Boolean)
        .join(", "),
  };
}
add("directory_list", "admin", false, (s, c, d) => {
  const all = s
      .all("contacts")
      .filter((v) => !v.removed_at)
      .map((v) => contact(s, v)),
    rows = all.filter(
      (v) =>
        (!d.q ||
          [v.name, v.whatsapp, v.email].some((x) =>
            fold(x).includes(fold(d.q)),
          )) &&
        (!d.category || v.category === d.category) &&
        (!d.year ||
          [v.season, ...(v.seasons || [])].some(
            (y) => String(y) === String(d.year),
          )) &&
        (!d.preference || v.preference === d.preference) &&
        (!d.tag ||
          String(v.tags || "")
            .split(",")
            .map((x) => x.trim())
            .includes(d.tag)) &&
        (!d.has_phone || Boolean(v.whatsapp) === (d.has_phone === "yes")) &&
        (!d.has_email || Boolean(v.email) === (d.has_email === "yes")) &&
        (d.archived === "all" ||
          Boolean(Number(v.archived)) === (d.archived === "archived")) &&
        ["city", "district", "origin"].every(
          (k) =>
            !d[k] ||
            v[k] === d[k] ||
            (k === "origin" && (v.origin_groups.includes(d[k]) || v.sources.includes(d[k]))),
        ),
    );
  const sort = [
    "name",
    "category",
    "season",
    "created_at",
    "updated_at",
  ].includes(d.sort)
    ? d.sort
    : "created_at";
  rows.sort(
    (a, b) =>
      contactCollator.compare(String(a[sort] || ""), String(b[sort] || "")) *
      (d.direction === "asc" ? 1 : -1),
  );
  return {
    ...paginate(rows, { ...d, page_size: d.page_size || d.per_page }),
    filtered: rows.length,
    grand_total: all.length,
    crm_ready: true,
    locations_ready: true,
    ready: true,
    origins: [...new Set(all.flatMap((v) => v.origin_groups))].sort(contactCollator.compare),
    sources: [...new Set(all.flatMap((v) => v.sources))],
    categories: [...new Set(all.map((v) => v.category))],
    years: [
      ...new Set(
        all.flatMap((v) => [v.season, ...(v.seasons || [])]).filter(Boolean),
      ),
    ].sort(),
    tags: [
      ...new Set(
        all.flatMap((v) =>
          String(v.tags || "")
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
        ),
      ),
    ],
    cities: [...new Set(all.map((v) => v.city).filter(Boolean))],
    districts: [...new Set(all.map((v) => v.district).filter(Boolean))],
    facets: {
      origins: [...new Set(all.flatMap((v) => v.origin_groups))].sort(contactCollator.compare),
      cities: [...new Set(all.map((v) => v.city).filter(Boolean))],
    },
  };
});
add("directory_detail", "admin", false, (s, c, d) => {
  const r = s
    .all("contacts")
    .find((v) => contact(s, v).contact_key === d.contact_key);
  if (!r || r.removed_at) fail("Contato não encontrado.", 404);
  return {
    ...contact(s, r),
    contact: contact(s, r),
    address: {
      street: r.street,
      number: r.number,
      district: r.district,
      city: r.city,
    },
    tags: String(r.tags || "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
    original: { name: r.name, whatsapp: r.whatsapp, email: r.email },
    history: s
      .all("contact_history")
      .filter((v) => v.contact_key === d.contact_key),
    source_refs: s
      .all("contact_import_links")
      .filter((v) => v.target_id === r.id),
    records: s
      .all("contact_import_links")
      .filter((v) => v.target_id === r.id)
      .map((v) => ({
        source: v.installation_id,
        table: v.source_table,
        id: v.source_id,
        created_at: v.original_created_at,
      })),
  };
});
add("directory_save", "admin", true, (s, c, d) => {
  const old = d.contact_key
    ? s.all("contacts").find((v) => contact(s, v).contact_key === d.contact_key)
    : null;
  if (old && Number(d.revision) !== Number(old.revision || 0))
    fail("O contato mudou. Reabra a ficha antes de salvar.", 409);
  const data = {
    ...old,
    revision: (old?.revision || 0) + 1,
    updated_at: now(),
    updated_by: c.user.name,
    category: clean(d.category || old?.category || "Contato geral", 120),
    archived: d.archived === "1" ? 1 : 0,
    tags: clean(d.tags, 1000),
    preference: ["unknown", "allowed", "blocked"].includes(d.preference)
      ? d.preference
      : old?.preference || "unknown",
    name: clean(d.name, 180, true),
    whatsapp: d.whatsapp ? phone(d.whatsapp) : "",
    email: email(d.email),
    origin: old && d.origin === contactOriginLabel(old.origin)
      ? old.origin
      : clean(d.origin ?? old?.origin, 180) || "Cadastro manual",
    ...Object.fromEntries(
      ["street", "number", "district", "city", "instagram", "notes"].map(
        (k) => [
          k,
          clean(
            Object.hasOwn(d, k) ? d[k] : old?.[k],
            k === "notes" ? 5000 : 190,
          ),
        ],
      ),
    ),
    created_at: old ? old.created_at : now(),
  };
  const r = old
    ? s.put("contacts", old.id, { ...data, id: old.id })
    : s.add("contacts", data);
  s.add("contact_history", {
    contact_key: contact(s, r).contact_key,
    action: old ? "Atualização" : "Cadastro",
    user_name: c.user.name,
    created_at: now(),
  });
  return { message: "Contato salvo.", contact: contact(s, r) };
});
add("directory_delete", "admin", true, (s, c, d) => {
  const r = s
    .all("contacts")
    .find((v) => contact(s, v).contact_key === d.contact_key);
  if (!r) fail("Contato não encontrado.", 404);
  if (Number(d.revision) !== Number(r.revision || 0))
    fail("O contato mudou. Reabra a ficha antes de excluir.", 409);
  if (d.confirmation !== r.name)
    fail("Digite o nome completo do contato para confirmar.");
  s.put("contacts", r.id, {
    ...r,
    revision: (r.revision || 0) + 1,
    removed_at: now(),
  });
  return { message: "Contato removido. Histórico preservado." };
});
add("directory_setup", "admin", true, () => ({
  message:
    "Contatos prontos. Importe os dados em Configurações → Importar WordPress.",
}));
add("directory_prepare directory_import", "admin", true, () => {
  fail(
    "Use Configurações → Importar WordPress para conferir e importar um arquivo da instalação antiga.",
    409,
  );
});
add("directory_export", "admin", false, (s, c, d) => {
  const rows = [];
  for (let page = 1; ; page++) {
    const batch = handlers
      .get("directory_list")
      .fn(s, c, { ...d, page, page_size: 100 }).rows;
    rows.push(...batch);
    if (batch.length < 100) break;
  }
  const available = {
    name: "Nome",
    whatsapp: "WhatsApp",
    email: "E-mail",
    category: "Categoria",
    tags: "Etiquetas",
    origin: "Origem",
    created_at: "Criação original",
    city: "Cidade",
    district: "Bairro",
  };
  const selected = String(
    d.columns || "name,whatsapp,email,city,district,origin",
  )
    .split(",")
    .filter((k) => Object.hasOwn(available, k));
  if (!selected.length) fail("Selecione ao menos uma coluna.");
  return {
    _download: {
      filename: "contatos.csv",
      mime: "text/csv;charset=utf-8",
      data: Buffer.from(
        csv([
          selected.map((k) => available[k]),
          ...rows.map((v) => selected.map((k) => v[k] ?? "")),
        ]),
      ).toString("base64"),
    },
  };
});
function deletable(s, kind, id) {
  if (kind === "students")
    return !["guests", "authorizations", "contracts"].some((k) =>
      s.all(k).some((v) => v.student_id === id),
    );
  if (kind === "classes")
    return !s.all("students").some((v) => v.class_id === id);
  if (kind === "schools")
    return (
      !s.all("classes").some((v) => v.school_id === id) &&
      !s.all("school_notes").some((v) => v.school_id === id) &&
      !s.setting("school_contacts_" + id, []).length
    );
  return true;
}
add("delete", "admin", true, (s, c, d) => {
  const kind = d.kind,
    id = Number(d.id);
  if (
    ![
      "students",
      "guests",
      "authorizations",
      "contracts",
      "schools",
      "classes",
    ].includes(kind)
  )
    fail("Exclusão inválida.");
  const r = scoped(s, kind, id, c);
  if (!deletable(s, kind, id))
    fail(
      "Há vínculos ou histórico. Preserve o cadastro e revise os vínculos.",
      409,
    );
  s.remove(kind, id);
  audit(s, c, "exclusao", kind, id);
  return { message: "Registro excluído." };
});
function bulk(s, c, d) {
  const kind = d.kind;
  if (!["students", "guests", "authorizations", "contracts"].includes(kind))
    fail("Tabela inválida.");
  let ids;
  try {
    ids = JSON.parse(d.ids);
  } catch {
    fail("Seleção inválida.");
  }
  if (!Array.isArray(ids) || ids.length > 100)
    fail("Selecione até 100 registros.");
  const items = [...new Set(ids.map(Number))].map((id) => {
    const r = scoped(s, kind, id, c);
    return {
      id,
      name: r.name || r.guardian || "",
      blocked: !deletable(s, kind, id),
      reason: deletable(s, kind, id) ? "" : "Registro possui vínculos.",
    };
  });
  return {
    kind,
    items,
    total: items.length,
    blocked: items.filter((v) => v.blocked).length,
    allowed: items.filter((v) => !v.blocked).length,
    digest: digest(items),
  };
}
add("bulk_delete_preview bulk_delete", "admin", true, (s, c, d) => {
  const review = bulk(s, c, d);
  if (c.action.endsWith("preview")) return review;
  if (d.confirmation !== "EXCLUIR" || d.digest !== review.digest)
    fail("Confira outra prévia e digite EXCLUIR.", 409);
  for (const item of review.items)
    if (!item.blocked) s.remove(review.kind, item.id);
  return {
    message:
      review.allowed +
      " registros excluídos; " +
      review.blocked +
      " preservados.",
    removed: review.allowed,
    blocked: review.blocked,
  };
});
add("summary", "dashboard", false, (s, c) => {
  const st = s.all("students").filter((v) => v.season === c.season),
    p = s.all("contracts").filter((v) => v.season === c.season),
    g = s.all("guests").filter((v) => v.season === c.season);
  return {
    students: st.length,
    authorizations: s.all("authorizations").filter((v) => v.season === c.season)
      .length,
    guests: g.reduce((n, v) => n + Number(v.quantity || 1), 0),
    contracts: p.length,
    total: can(c.user, "finance")
      ? p.reduce((n, v) => n + Number(v.total || 0), 0)
      : null,
    paid: can(c.user, "finance")
      ? p.reduce((n, v) => n + Number(v.paid || 0), 0)
      : null,
    balance: can(c.user, "finance")
      ? p.reduce(
          (n, v) => n + Math.max(0, Number(v.total || 0) - Number(v.paid || 0)),
          0,
        )
      : null,
    schools: s.all("schools").length,
    classes: s.all("classes").length,
  };
});
function contractsBySchool(s, c) {
  const groups = new Map();
  for (const p of s.all("contracts"))
    if (p.season === c.season && !p.removed_at) {
      const school = enrich(s, "contracts", p).school_id;
      if (!groups.has(school)) groups.set(school, []);
      groups.get(school).push(p);
    }
  return groups;
}
add("finance_schools", "finance", false, (s, c) => {
  const groups = contractsBySchool(s, c);
  return schoolTotals(s, c).map((h) => {
    const p = groups.get(h.id) || [];
    return {
      school_id: h.id,
      school_name: h.name,
      contracts: p.length,
      total: p.reduce((n, v) => n + Number(v.total || 0), 0),
      paid: p.reduce((n, v) => n + Number(v.paid || 0), 0),
      balance: p.reduce(
        (n, v) => n + Math.max(0, Number(v.total || 0) - Number(v.paid || 0)),
        0,
      ),
    };
  });
});
add("attendance_schools", "attendance", false, (s, c) => {
  const groups = contractsBySchool(s, c);
  return schoolTotals(s, c).map((h) => ({
    id: h.id,
    school_id: h.id,
    name: h.name,
    school_name: h.name,
    total: (groups.get(h.id) || []).length,
  }));
});
add("contacts", "attendance", false, (s, c, d) => {
  const contracts = new Map();
  for (const p of s.all("contracts"))
    if (p.season === c.season && !p.removed_at && !contracts.has(p.student_id))
      contracts.set(p.student_id, p);
  const rows = s
    .all("students")
    .filter((v) => v.season === c.season && !v.removed_at)
    .map((v) => {
      const p = contracts.get(v.id);
      return {
        ...enrich(s, "students", v),
        guardian: p?.guardian || v.guardian_name,
        guardian_phone: p?.whatsapp || v.guardian_whatsapp,
        attendance: p?.attendance || "Não iniciado",
        notes: p?.notes || "",
      };
    })
    .filter(
      (v) =>
        (!d.school_id || v.school_id === Number(d.school_id)) &&
        (!d.q ||
          [v.name, v.whatsapp, v.guardian, v.guardian_phone].some((x) =>
            fold(x).includes(fold(d.q)),
          )),
    );
  return paginate(rows, d);
});
add("contact_log", "attendance", true, (s, c, d) => {
  const st = scoped(s, "students", Number(d.student_id), c),
    p = s.all("contracts").find((v) => v.student_id === st.id);
  if (p)
    s.put("contracts", p.id, {
      ...p,
      attendance: clean(d.attendance, 80),
      notes: clean(d.notes, 5000),
    });
  audit(s, c, "atendimento", "students", st.id);
  return { message: "Atendimento registrado." };
});
add("templates", "attendance", false, (s) =>
  s.setting("attendance_templates", []),
);
add("template_save template_delete", "attendance", true, (s, c, d) => {
  const all = s.setting("attendance_templates", []),
    key = clean(d.key || d.id, 80) || digest([now(), d.title]).slice(0, 12);
  const list = all.filter((v) => v.key !== key);
  if (c.action === "template_save")
    list.push({
      key,
      title: clean(d.title, 180, true),
      message: clean(d.message, 5000, true),
    });
  s.set("attendance_templates", list);
  return { message: "Mensagem atualizada." };
});
add("activity", "", false, (s, c, d) => {
  requireUser(c);
  return paginate(
    s
      .all("activity")
      .filter(
        (v) =>
          v.season === c.season &&
          (!d.student_id || v.object_id === Number(d.student_id)),
      )
      .reverse(),
    d,
  );
});
add("legacy_list", "admin", false, (s, c, d) =>
  paginate(
    s
      .all("legacy")
      .filter(
        (v) =>
          (!d.state || v.state === d.state) &&
          (!d.source || v.source_table === d.source) &&
          (!d.q || fold(JSON.stringify(v)).includes(fold(d.q))),
      ),
    d,
  ),
);
add("legacy_detail", "admin", false, (s, c, d) => {
  const r = s.get("legacy", d.id);
  if (!r) fail("Registro não encontrado.", 404);
  return r;
});
add("error_list", "admin", false, (s, c, d) =>
  paginate(s.all("errors").reverse(), d),
);
add("error_clear", "admin", true, (s) => {
  for (const v of s.all("errors")) s.remove("errors", v.id);
  return { message: "Erros limpos." };
});
add("duplicates", "students", false, (s, c) => {
  const rows = s.all("students").filter((v) => v.season === c.season);
  return rows
    .filter((v) =>
      rows.some(
        (other) =>
          other.id !== v.id &&
          (other.whatsapp === v.whatsapp || fold(other.name) === fold(v.name)),
      ),
    )
    .map((v) => enrich(s, "students", v));
});
add("duplicate_recalculate", "admin", true, (s, c) => {
  const rows = handlers.get("duplicates").fn(s, c, {});
  for (const r of rows) {
    const orig = s.get("students", r.id);
    s.put("students", r.id, {
      ...orig,
      tags: [
        ...new Set(
          String(orig.tags || "")
            .split(",")
            .concat("duplicado", "revisar_cadastro")
            .filter(Boolean),
        ),
      ].join(","),
    });
  }
  return {
    message:
      rows.length + " cadastros sinalizados. Nenhum foi unido ou excluído.",
  };
});
add("student_meta", "students", true, (s, c, d) => {
  const st = scoped(s, "students", Number(d.id), c);
  s.put("students", st.id, {
    ...st,
    tags: clean(d.tags, 1000),
    notes: clean(d.notes, 5000),
    status: clean(d.status, 80),
  });
  return { message: "Aluno atualizado." };
});

function authorizationLinkPlan(s, c, d) {
  requireUser(c, "students");
  const auth = scoped(s, "authorizations", Number(d.id), c);
  const student = scoped(s, "students", Number(d.student_id), c);
  if (
    auth.evidence_type !== "wordpress_historical" ||
    !auth.accepted ||
    !auth.guardian ||
    !Number.isFinite(Date.parse(auth.created_at))
  )
    fail(
      "Este registro não possui aceite histórico positivo com responsável e data válidos.",
    );
  return {
    authorization: auth,
    student: enrich(s, "students", student),
    digest: digest([auth, student]),
  };
}
add("authorization_link_preview", "authorizations", true, (s, c, d) =>
  authorizationLinkPlan(s, c, d),
);
add("authorization_link_apply", "authorizations", true, (s, c, d) => {
  const plan = authorizationLinkPlan(s, c, d);
  if (plan.digest !== d.digest)
    fail("O cadastro mudou. Confira o vínculo novamente.", 409);
  const a = plan.authorization;
  s.put("authorizations", a.id, {
    ...a,
    previous_student_id: a.student_id,
    student_id: plan.student.id,
    link_status: "confirmed",
    review_reason: "",
    link_method: "manual",
    link_confirmed_by: { id: c.user.id, name: c.user.name },
    link_confirmed_at: now(),
  });
  audit(
    s,
    c,
    "Vínculo histórico de autorização conferido",
    "authorizations",
    a.id,
    { previous_student_id: a.student_id, student_id: plan.student.id },
  );
  return {
    message:
      "Vínculo confirmado. A autorização foi associada ao aluno selecionado.",
  };
});
