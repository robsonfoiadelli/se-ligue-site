import { add } from "./api.mjs";
import { clean, fail, digest, now } from "./security.mjs";
import { paginate } from "./domain.mjs";
const sourceData = (v) => ({ ...v, ...v.data, revision: v.revision || 1 });
function itemData(v) {
  return { ...v, revision: v.revision || 1 };
}
function parse(s) {
  try {
    return JSON.parse(s);
  } catch {
    fail("JSON de estudo inválido.");
  }
}
function question(q) {
  if (
    !q ||
    typeof q !== "object" ||
    !Array.isArray(q.options) ||
    q.options.length < 2 ||
    q.options.length > 5 ||
    !Number.isInteger(q.answer) ||
    q.answer < 0 ||
    q.answer >= q.options.length
  )
    fail("Confira alternativas e resposta correta.");
  clean(q.prompt, 15000, true);
  return q;
}
add("study_bank_status", "admin", false, (s) => ({
  ready: true,
  counts: ["draft", "reviewed", "published", "archived"].map((status) => ({
    status,
    n: s.all("study_items").filter((v) => v.status === status).length,
  })),
  monitor: { configured: true },
}));
add("study_bank_activate", "admin", true, () => ({
  message: "Central de conteúdo pronta.",
}));
add("study_bank_list", "admin", false, (s, c, d) => {
  const all = s.all("study_items"),
    rows = all
      .filter(
        (v) =>
          (!d.status || v.status === d.status) &&
          (!d.q ||
            String(v.data.prompt)
              .toLowerCase()
              .includes(String(d.q).toLowerCase())),
      )
      .map(itemData);
  return {
    ...paginate(rows, d),
    counts: ["draft", "reviewed", "published", "archived"].map((status) => ({
      status,
      n: all.filter((v) => v.status === status).length,
    })),
  };
});
add("study_bank_sources", "admin", false, (s) => ({
  sources: s.all("study_sources").map(sourceData),
}));
add("study_bank_source_save", "admin", true, (s, c, d) => {
  const v = parse(d.data),
    id = Number(d.id) || 0,
    old = id ? s.get("study_sources", id) : null;
  if (id && !old) fail("Fonte não encontrada.", 404);
  if (old && Number(d.revision) !== old.revision)
    fail("A fonte mudou. Recarregue.", 409);
  clean(v.name, 180, true);
  const u = new URL(v.url);
  if (u.protocol !== "https:") fail("Use uma fonte HTTPS.");
  if (
    old &&
    (old.data.url !== v.url ||
      old.data.usage !== v.usage ||
      old.data.license_note !== v.license_note)
  ) {
    for (const item of s.all("study_items").filter((x) => x.source_id === id))
      s.put("study_items", item.id, {
        ...item,
        status: "draft",
        revision: item.revision + 1,
      });
  }
  const row = { data: v, revision: (old?.revision || 0) + 1 };
  if (id) s.put("study_sources", id, { ...row, id });
  else s.add("study_sources", row);
  return { message: "Fonte salva." };
});
function importPlan(s, d) {
  const p = parse(d.data);
  if (!Array.isArray(p.items) || !p.items.length || p.items.length > 100)
    fail("Importe de 1 a 100 questões por lote.");
  const source = s.get("study_sources", Number(p.source_id));
  if (!source) fail("Selecione uma fonte.");
  const seen = new Set(),
    existing = new Set(s.all("study_items").map((v) => v.fingerprint));
  const items = p.items.map((q, i) => {
    let error = "";
    try {
      question(q);
    } catch (e) {
      error = e.message;
    }
    const fingerprint = digest(q);
    const duplicate = seen.has(fingerprint) || existing.has(fingerprint);
    seen.add(fingerprint);
    return {
      index: i,
      data: q,
      fingerprint,
      state: error ? "invalid" : duplicate ? "duplicate" : "new",
      error,
      conflict: false,
      duplicate_id: duplicate ? 1 : null,
      warnings: error ? [error] : [],
    };
  });
  return {
    new_count: items.filter((v) => v.state === "new").length,
    duplicates: items.filter((v) => v.state === "duplicate").length,
    conflicts: 0,
    source_id: Number(p.source_id),
    document: p.document || {},
    items,
    counts: {
      new: items.filter((v) => v.state === "new").length,
      duplicate: items.filter((v) => v.state === "duplicate").length,
      invalid: items.filter((v) => v.state === "invalid").length,
    },
    digest: digest([p, items.map((v) => v.state)]),
  };
}
add("study_bank_import_preview study_bank_import", "admin", true, (s, c, d) => {
  const plan = importPlan(s, d);
  if (c.action.endsWith("preview")) return plan;
  if (d.digest !== plan.digest)
    fail("O lote mudou. Confira outra prévia.", 409);
  if (plan.counts.invalid) fail("Corrija as questões inválidas.");
  const batch = s.add("study_batches", {
      data: { document: plan.document, source_id: plan.source_id },
      created_at: now(),
    }),
    ids = [];
  for (const item of plan.items)
    if (item.state === "new")
      ids.push(
        s.add("study_items", {
          source_id: plan.source_id,
          batch_id: batch.id,
          status: "draft",
          fingerprint: item.fingerprint,
          data: item.data,
          revision: 1,
          created_at: now(),
          updated_at: now(),
        }).id,
      );
  return {
    message: ids.length + " questões importadas como rascunho.",
    batch_id: batch.id,
    ids,
  };
});
add("study_bank_detail", "admin", false, (s, c, d) => {
  const r = s.get("study_items", Number(d.id));
  if (!r) fail("Questão não encontrada.", 404);
  return itemData(r);
});
add("study_bank_batch", "admin", false, (s, c, d) => {
  const r = s.get("study_batches", Number(d.id));
  if (!r) fail("Lote não encontrado.", 404);
  return r;
});
add("study_bank_save study_bank_archive", "admin", true, (s, c, d) => {
  const old = s.get("study_items", Number(d.id));
  if (!old) fail("Questão não encontrada.", 404);
  if (Number(d.revision) !== old.revision)
    fail("A questão mudou. Reabra antes de salvar.", 409);
  const q = c.action.endsWith("archive") ? old.data : question(parse(d.data)),
    status = c.action.endsWith("archive") ? "archived" : d.status;
  if (!["draft", "reviewed", "published", "archived"].includes(status))
    fail("Situação inválida.");
  if (status === "reviewed" || status === "published") {
    if (!q.layout_verified || !q.answer_verified || !q.rights_verified)
      fail("Confirme a revisão de conteúdo, resposta e uso da fonte.");
  }
  s.put("study_items", old.id, {
    ...old,
    data: q,
    status,
    source_id: Number(d.source_id) || old.source_id,
    revision: old.revision + 1,
    updated_at: now(),
  });
  return { message: "Questão salva." };
});
function publishPlan(s, d) {
  const ids = parse(d.ids);
  if (!Array.isArray(ids) || !ids.length || ids.length > 50)
    fail("Selecione até 50 questões revisadas.");
  const items = ids.map((id) => s.get("study_items", Number(id)));
  if (items.some((v) => !v || v.status !== "reviewed"))
    fail("Somente questões revisadas podem ser publicadas.");
  for (const r of items) {
    const source = s.get("study_sources", r.source_id);
    if (
      !source ||
      !["reuse_allowed", "permission"].includes(source.data?.usage) ||
      !source.data?.license_note
    )
      fail("Registre a condição de uso da fonte.");
  }
  return { items, digest: digest(items), count: items.length };
}
add(
  "study_bank_publish_preview study_bank_publish",
  "admin",
  true,
  (s, c, d) => {
    const plan = publishPlan(s, d);
    if (c.action.endsWith("preview")) return plan;
    if (plan.digest !== d.digest)
      fail("As questões mudaram. Confira outra prévia.", 409);
    for (const r of plan.items)
      s.put("study_items", r.id, {
        ...r,
        status: "published",
        revision: r.revision + 1,
        updated_at: now(),
      });
    return { message: plan.items.length + " questões publicadas." };
  },
);
add("study_bank_check", "admin", true, () =>
  fail(
    "O monitor de fontes não foi ativado nesta implantação. A importação manual de JSON, CSV e PDF continua disponível na Central.",
    409,
  ),
);
