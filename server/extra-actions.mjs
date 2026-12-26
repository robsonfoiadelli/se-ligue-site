import { add, handlers } from "./api.mjs";
import { fail, clean, fold, digest, now, requireUser } from "./security.mjs";
import { scoped, listRows, paginate } from "./domain.mjs";
import { verifyCity } from "./locations.mjs";
import { csv } from "./content.mjs";
add("pending_contract", "photos", false, (s, c, d) => {
  const r = scoped(s, "contracts", Number(d.id), c);
  return { ...r, student_name: s.get("students", r.student_id)?.name };
});
for (const [alias, base] of [
  ["event_save", "ticket_event_save"],
  ["ticket_status", "ticket_order_update"],
  ["admission_admin", "ticket_admin"],
]) {
  const h = handlers.get(base);
  if (h) add(alias, h.cap, h.write, h.fn);
}
add("ticket_export", "admin", false, (s, c, d) => ({
  csv: csv([
    ["ID", "Aluno", "Quantidade", "Situação", "Valor em centavos"],
    ...s
      .all("orders")
      .filter((v) => v.season === c.season)
      .map((v) => [
        v.id,
        s.get("students", v.student_id)?.name,
        v.quantity,
        v.status,
        v.total_cents,
      ]),
  ]),
  filename: "convites-" + c.season + ".csv",
}));
add("report_export", "", false, (s, c, d) => {
  const h = handlers.get("export");
  return h.fn(
    s,
    { ...c, action: "export" },
    { ...d, kind: d.kind || "contracts" },
  );
});
function variantRows(s, d) {
  const counts = new Map();
  for (const bucket of [
    "contacts",
    "students",
    "guests",
    "authorizations",
    "contracts",
  ])
    for (const r of s.all(bucket)) {
      const v = r[d.kind];
      if (!v || (d.kind === "district" && fold(r.city) !== fold(d.city)))
        continue;
      const n = counts.get(v) || { value: v, count: 0, addresses: 0 };
      if (bucket === "contacts") n.count++;
      else n.addresses++;
      counts.set(v, n);
    }
  return [...counts.values()].sort((a, b) =>
    a.value.localeCompare(b.value, "pt-BR"),
  );
}
add("directory_locations_variants", "admin", false, (s, c, d) =>
  variantRows(s, d),
);
add("directory_districts_pending", "admin", false, (s) =>
  s.all("district_pending").filter((v) => !v.reviewed),
);
function locationPlan(s, d) {
  if (!["city", "district"].includes(d.kind)) fail("Tipo inválido.");
  const city = d.kind === "district" ? verifyCity(d.city).city : "",
    target =
      d.kind === "city"
        ? verifyCity(d.target).city
        : clean(d.target, 120, true);
  let sources;
  try {
    sources = JSON.parse(d.sources || "[]");
  } catch {
    fail("Seleção inválida.");
  }
  if (!Array.isArray(sources) || sources.length > 100)
    fail("Selecione até 100 nomes.");
  const items = [];
  for (const bucket of [
    "contacts",
    "students",
    "guests",
    "authorizations",
    "contracts",
  ])
    for (const r of s.all(bucket))
      if (
        sources.includes(r[d.kind]) &&
        (d.kind === "city" || fold(r.city) === fold(city))
      )
        items.push({ bucket, id: r.id, value: r[d.kind], city: r.city });
  return {
    kind: d.kind,
    city,
    target,
    sources,
    items,
    contacts: items.filter((v) => v.bucket === "contacts").length,
    addresses: items.filter((v) => v.bucket !== "contacts").length,
    digest: digest([d.kind, city, target, items]),
  };
}
add(
  "directory_locations_add directory_locations_preview directory_locations_apply",
  "admin",
  true,
  (s, c, d) => {
    const plan = locationPlan(s, d);
    if (c.action.endsWith("preview")) return plan;
    if (c.action.endsWith("apply")) {
      if (d.digest !== plan.digest)
        fail("Os endereços mudaram. Gere nova prévia.", 409);
      for (const row of plan.items)
        s.put(row.bucket, row.id, {
          ...s.get(row.bucket, row.id),
          [plan.kind]: plan.target,
        });
    }
    for (const alias of [...new Set([plan.target, ...plan.sources])]) {
      const id = digest([plan.kind, plan.city, fold(alias)]);
      s.put("location_aliases", id, {
        id,
        kind: plan.kind,
        city: plan.city,
        alias,
        canonical: plan.target,
      });
    }
    for (const r of s.all("district_pending"))
      if (
        plan.kind === "district" &&
        fold(r.city) === fold(plan.city) &&
        plan.sources.includes(r.district)
      )
        s.put("district_pending", r.id, { ...r, reviewed: true });
    return {
      message: c.action.endsWith("add")
        ? "Nome correto cadastrado."
        : "Nomes unificados.",
      contacts: plan.contacts,
      addresses: plan.addresses,
    };
  },
);
