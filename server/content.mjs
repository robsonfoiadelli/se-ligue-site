import defaults from "./defaults.json" with { type: "json" };
import { add } from "./api.mjs";
import { fail, clean, digest, now, token } from "./security.mjs";
import { setting, setSetting, catalog, bool, paginate, formWindow } from "./domain.mjs";
export const pageTitles = {
  formatura: "Formaturas Se Ligue",
  inscricao: "Inscrição do aluno",
  autorizacao: "Autorização para a formatura",
  contratacao: "Contratação de fotos",
  "convidados-publico": "Cadastro de convidados",
  convites: "Convites extras",
  ingressos: "Meus ingressos",
  familia: "Portal da família",
};
export const gates = {
  inscricao: "registration_open",
  autorizacao: "authorization_open",
  contratacao: "contracts_open",
  "convidados-publico": "guests_open",
};
export function homeData(s, draft = false) {
  const content = {
    ...defaults.home,
    ...s.setting(draft ? "home_draft" : "home", {}),
  };
  if (content.logo === "assets/home/logo.png") content.logo = defaults.home.logo;
  if (["#225ca4", "#0073ff"].includes(String(content.primary).toLowerCase()))
    content.primary = "#0065bf";
  if (String(content.accent).toLowerCase() === "#9bd622")
    content.accent = "#a0cf00";
  return content;
}
export function pageData(s, c, key) {
  if (!pageTitles[key]) fail("Página não encontrada.", 404);
  return {
    key,
    title: setting(s, "page_" + key + "_title", c.season, pageTitles[key]),
    intro: setting(
      s,
      "page_" + key + "_intro",
      c.season,
      defaults.content[key]?.overview || "",
    ),
    content: {
      ...defaults.content[key],
      ...setting(s, "content_" + key, c.season, {}),
    },
    layout: s.setting("layout_" + key, { blocks: {}, extra: [] }),
    // open = interruptor manual (editor da página); effective_open já
    // considera abertura/prazo configurados.
    open: gates[key]
      ? setting(s, gates[key], c.season, "0") === "1"
      : null,
    effective_open: gates[key] ? catalog(s, c)[gates[key]] : null,
    form_window: gates[key]
      ? formWindow(
          s,
          c.season,
          {
            registration_open: "registration",
            authorization_open: "authorization",
            contracts_open: "contracts",
            guests_open: "guests",
          }[gates[key]],
        )
      : null,
    popup: defaults.popups[key]
      ? { ...defaults.popups[key], ...setting(s, "popup_" + key, c.season, {}) }
      : null,
    terms:
      key === "autorizacao"
        ? setting(s, "authorization_terms", c.season, "")
        : key === "contratacao"
          ? setting(s, "contract_terms", c.season, "")
          : null,
    photo_balance_due: setting(s, "photo_balance_due", c.season),
    guest_price: setting(s, "guest_price", c.season, "0"),
    max_extra_guests: setting(s, "max_extra_guests", c.season, "20"),
    photo_setup:
      key === "contratacao"
        ? {
            season: c.season,
            active_packages: catalog(s, c).packages.length,
            terms_ready: !!setting(s, "contract_terms", c.season),
          }
        : null,
  };
}
export function groups(s, c) {
  return Object.fromEntries(
    ["alunos_9", "alunos_3", "pais_9", "pais_3"].map((k) => [
      k,
      setting(s, "group_" + k, c.season),
    ]),
  );
}
export function safeLinks(v) {
  if (Array.isArray(v)) {
    for (const x of v) safeLinks(x);
    return;
  }
  if (v && typeof v === "object") {
    for (const [k, x] of Object.entries(v)) {
      if (["__proto__", "constructor", "prototype"].includes(k))
        fail("Campo inválido.");
      if (
        typeof x === "string" &&
        /(?:url|href|link|image|video|logo|favicon)$/.test(k) &&
        x
      ) {
        if (
          !/^(https?:\/\/|assets\/|media\/|[a-z][a-z0-9-]*(?:\.php)?(?:[?#].*)?$|#)/i.test(
            x,
          ) ||
          (/^[a-z]+:/i.test(x) && !/^https?:/i.test(x))
        )
          fail("Use links HTTPS ou caminhos internos válidos.");
      }
      safeLinks(x);
    }
  }
}
function parse(v, max = 200000) {
  if (typeof v !== "string" || v.length > max) fail("Conteúdo inválido.");
  let out;
  try {
    out = JSON.parse(v);
  } catch {
    fail("JSON inválido.");
  }
  safeLinks(out);
  return out;
}
add("page_admin", "admin", false, (s, c) => ({
  pages: Object.keys(pageTitles)
    .filter((k) => k !== "familia")
    .map((key) => ({ ...pageData(s, c, key), url: key })),
  season: c.season,
  groups: groups(s, c),
  photo_setup: pageData(s, c, "contratacao").photo_setup,
}));
add("page_editor_get", "admin", false, (s, c, d) => {
  const v = pageData(s, c, d.key);
  return { ...v, groups: groups(s, c), season: c.season, revision: digest(v) };
});
add("page_editor_save", "admin", true, (s, c, d) => {
  const old = pageData(s, c, d.key);
  if (d.revision !== digest(old))
    fail("A página mudou. Recarregue antes de salvar.", 409);
  const v = parse(d.data);
  clean(v.title, 180, true);
  clean(v.intro, 5000);
  if (v.open && s.get("seasons", c.season)?.archived)
    fail("Restaure a temporada antes de abrir formulários.", 409);
  if (
    v.open &&
    d.key === "contratacao" &&
    (!catalog(s, c).packages.length || !String(v.terms || "").trim())
  )
    fail("Cadastre um pacote ativo e revise as condições.");
  if (
    v.open &&
    d.key === "autorizacao" &&
    !String(v.terms || "").trim()
  )
    fail("Preencha as condições da autorização antes de abrir o formulário.");
  for (const key of ["title", "intro"])
    setSetting(s, "page_" + d.key + "_" + key, v[key], c.season);
  if (v.content) setSetting(s, "content_" + d.key, v.content, c.season);
  if (v.popup) setSetting(s, "popup_" + d.key, v.popup, c.season);
  if (v.layout) s.set("layout_" + d.key, v.layout);
  if (gates[d.key]) setSetting(s, gates[d.key], v.open ? "1" : "0", c.season);
  if (v.terms !== null)
    setSetting(
      s,
      d.key === "autorizacao" ? "authorization_terms" : "contract_terms",
      v.terms,
      c.season,
    );
  for (const k of ["guest_price", "max_extra_guests", "photo_balance_due"])
    if (v[k] !== null && v[k] !== undefined) setSetting(s, k, v[k], c.season);
  return { message: "Página salva.", revision: digest(pageData(s, c, d.key)) };
});
add("season_name_save", "admin", true, (s, c, d) => {
  setSetting(s, "site_name", clean(d.site_name, 180, true), c.season);
  return { message: "Nome salvo." };
});
add("home_get", "admin", false, (s, c) => {
  const content = homeData(s, true);
  return {
    content,
    revision: digest(content),
    published_revision: digest(homeData(s)),
    layout: s.setting("layout_index", { blocks: {}, extra: [] }),
  };
});
add(
  "home_save home_draft_save home_publish home_restore",
  "admin",
  true,
  (s, c, d) => {
    const old = homeData(s, true);
    if (d.revision && d.revision !== digest(old))
      fail("A home mudou. Recarregue.", 409);
    let content;
    if (c.action === "home_restore") {
      const v = s.get("home_versions", d.id || d.version);
      if (!v) fail("Versão não encontrada.", 404);
      content = v.content;
    } else
      content = d.data ? parse(d.data) : d.content ? parse(d.content) : old;
    s.set("home_draft", content);
    const publish =
      c.action === "home_publish" || d.mode === "publish" || d.publish === "1";
    if (publish) {
      const id = token().slice(0, 16);
      s.put("home_versions", id, {
        id,
        version: id,
        created_at: now(),
        content,
      });
      s.set("home", content);
    }
    return {
      message: publish ? "Home publicada." : "Rascunho salvo.",
      revision: digest(homeData(s, true)),
      published_revision: digest(homeData(s)),
    };
  },
);
add("home_versions", "admin", false, (s) => ({
  rows: s
    .all("home_versions")
    .map((v) => ({ id: v.id, version: v.version, created_at: v.created_at }))
    .reverse(),
}));
add("public_content_get", "admin", false, (s, c, d) => ({
  ...pageData(s, c, d.key),
  revision: digest(pageData(s, c, d.key)),
}));
add("public_content_save", "admin", true, (s, c, d) => {
  const v = parse(d.data || d.content);
  setSetting(s, "content_" + d.key, v, c.season);
  return {
    message: "Conteúdo salvo.",
    revision: digest(pageData(s, c, d.key)),
  };
});
add("public_layout_get", "admin", false, (s, c, d) => ({
  layout: s.setting("layout_" + d.key, { blocks: {}, extra: [] }),
  revision: digest(s.setting("layout_" + d.key, {})),
}));
add("public_layout_save", "admin", true, (s, c, d) => {
  const v = parse(d.data || d.layout);
  s.set("layout_" + d.key, v);
  return { message: "Blocos salvos.", revision: digest(v) };
});
export function fejefConfig(s) {
  return { ...defaults.fejef, ...s.setting("fejef", {}) };
}
export function fejefPolicy(s) {
  const c = fejefConfig(s);
  return {
    version: digest(c),
    controller: c.controller,
    privacy_email: c.privacy_email,
    retention: c.retention,
    partners: c.partners,
    extra: c.privacy_extra,
    purpose:
      "Organizar a participação na FEJEF e comunicar orientações. O contato de parceiros é opcional.",
  };
}
add("fejef_catalog", "", false, (s) => ({
  ready: true,
  config: fejefConfig(s),
  policy: fejefPolicy(s),
  revision: digest(fejefConfig(s)),
}));
add("fejef_admin", "admin", false, (s) => ({
  ready: true,
  config: fejefConfig(s),
  policy: fejefPolicy(s),
  revision: digest(fejefConfig(s)),
  layouts: Object.fromEntries(
    ["fejef", "fejef-visitante", "fejef-voluntario"].map((k) => [
      k,
      s.setting("layout_" + k, { blocks: {}, extra: [] }),
    ]),
  ),
  editions: [
    ...new Set([
      fejefConfig(s).year,
      ...s.all("fejef_entries").map((v) => v.edition),
    ]),
  ].map((year) => ({ year })),
}));
add("fejef_activate", "admin", true, () => ({
  message: "FEJEF pronta para configurar.",
}));
add("fejef_save", "admin", true, (s, c, d) => {
  const old = fejefConfig(s);
  if (d.revision && d.revision !== digest(old))
    fail("A FEJEF mudou. Atualize.", 409);
  const v = parse(d.data);
  for (const k of ["areas", "sizes", "schools", "partners"])
    if (!Array.isArray(v[k]) || v[k].length > 300)
      fail("Confira as listas da FEJEF.");
  if (
    (v.volunteers_open || v.visitors_open) &&
    (!v.controller || !v.privacy_email || !v.retention)
  )
    fail("Complete as informações de privacidade antes de abrir.");
  s.set("fejef", v);
  if (d.layouts) {
    const layouts = parse(d.layouts);
    for (const key of ["fejef", "fejef-visitante", "fejef-voluntario"])
      if (layouts[key]) s.set("layout_" + key, layouts[key]);
  }
  return { message: "FEJEF salva.", revision: digest(fejefConfig(s)) };
});
add("fejef_submit", "", true, (s, c, d) => {
  const cfg = fejefConfig(s),
    kind = d.kind;
  if (
    !["volunteer", "visitor"].includes(kind) ||
    !cfg[kind === "volunteer" ? "volunteers_open" : "visitors_open"]
  )
    fail("Inscrições encerradas.");
  if (!bool(d.privacy_ack)) fail("Confirme a política de privacidade.");
  if (d.policy_version !== digest(cfg))
    fail("As condições mudaram. Atualize o formulário.", 409);
  const name = clean(d.name, 180, true),
    p = phone(d.phone),
    school = clean(d.school, 180, true);
  if (
    cfg.schools.length &&
    !cfg.schools.includes(school) &&
    d.school_choice !== "other" &&
    d.school_choice !== "Outra" &&
    d.school_choice !== "__other__"
  )
    fail("Selecione a escola ou a opção Outra.");
  if (
    kind === "volunteer" &&
    (!cfg.sizes.includes(d.shirt) || !cfg.areas.includes(d.area))
  )
    fail("Confira área e tamanho da camiseta.");
  const existing = s
    .all("fejef_entries")
    .find(
      (v) =>
        v.edition === Number(cfg.year) &&
        v.kind === kind &&
        v.phone === p &&
        !v.deleted_at,
    );
  if (!existing)
    s.add("fejef_entries", {
      edition: Number(cfg.year),
      season: Number(cfg.year),
      kind,
      name,
      phone: p,
      email: email(d.email),
      instagram: clean(d.instagram),
      school,
      ...Object.fromEntries(
        ["street", "number", "district", "city"].map((k) => [
          k,
          clean(d[k], 190, true),
        ]),
      ),
      shirt: kind === "volunteer" ? d.shirt : "",
      area: kind === "volunteer" ? d.area : "",
      status: "received",
      share_consent: kind === "visitor" && bool(d.share_consent) ? 1 : 0,
      policy: fejefPolicy(s),
      created_at: now(),
      updated_at: now(),
      deleted_at: "",
    });
  const popup = cfg.popups[kind];
  return {
    message: existing ? "Já recebemos sua inscrição." : "Inscrição recebida.",
    popup,
    group:
      kind === "volunteer" && popup?.show_group
        ? { url: cfg.volunteer_group_url, label: popup.group_button }
        : null,
  };
});
function fejefList(s, c, d) {
  const edition = Number(d.edition || fejefConfig(s).year);
  const all = s
      .all("fejef_entries")
      .filter((v) => !v.deleted_at && Number(v.edition) === edition),
    rows = all.filter(
      (v) =>
        (!d.kind || v.kind === d.kind) &&
        (!d.q ||
          [v.name, v.phone, v.school].some((x) =>
            String(x).toLowerCase().includes(String(d.q).toLowerCase()),
          )) &&
        ["school", "city", "district", "shirt", "area", "status"].every(
          (k) => !d[k] || v[k] === d[k],
        ),
    );
  return {
    ...paginate(rows, d),
    total: all.length,
    filtered: rows.length,
    counts: ["visitor", "volunteer"].map((kind) => ({
      kind,
      n: all.filter((v) => v.kind === kind).length,
    })),
    facets: Object.fromEntries(
      ["school", "city", "district", "shirt", "area"].map((k) => [
        k,
        [...new Set(all.map((v) => v[k]).filter(Boolean))],
      ]),
    ),
  };
}
add("fejef_list", "admin", false, fejefList);
add("fejef_update fejef_delete", "admin", true, (s, c, d) => {
  const r = s.get("fejef_entries", Number(d.id));
  if (!r) fail("Inscrição não encontrada.", 404);
  if (c.action === "fejef_delete") {
    s.put("fejef_entries", r.id, { ...r, deleted_at: now() });
    return { message: "Inscrição removida." };
  }
  if (!["received", "confirmed", "cancelled"].includes(d.status))
    fail("Situação inválida.");
  s.put("fejef_entries", r.id, {
    ...r,
    status: d.status,
    notes: clean(d.notes, 5000),
    updated_at: now(),
  });
  return { message: "Inscrição atualizada." };
});
export const csv = (rows) =>
  "\ufeff" +
  rows
    .map((row) =>
      row
        .map(
          (v) =>
            '"' +
            (/^\s*[=+@-]/.test(String(v)) ? "'" : "") +
            String(v ?? "").replaceAll('"', '""') +
            '"',
        )
        .join(";"),
    )
    .join("\r\n");
add("fejef_export", "admin", true, (s, c, d) => {
  const rows = [];
  for (let page = 1; ; page++) {
    const batch = fejefList(s, c, { ...d, page, page_size: 100 }).rows;
    rows.push(...batch);
    if (batch.length < 100) break;
  }
  if (d.mode === "partner" && !fejefConfig(s).partners.includes(d.partner))
    fail("Escolha uma instituição parceira.");
  const filtered =
    d.mode === "partner"
      ? rows.filter(
          (v) =>
            v.kind === "visitor" &&
            v.share_consent === 1 &&
            v.policy?.partners?.includes(d.partner),
        )
      : rows;
  return {
    count: filtered.length,
    csv: csv([
      ["Nome", "Telefone", "Escola", "E-mail"],
      ...filtered.map((v) => [v.name, v.phone, v.school, v.email]),
    ]),
    filename: "fejef-" + (d.edition || fejefConfig(s).year) + ".csv",
  };
});
const universityDefault = {
  enabled: true,
  title: "AprovaQuest",
  intro: "Um pouco de estudo, todos os dias.",
  content: null,
};
add("university_admin", "admin", false, (s) => {
  const config = s.setting("university", universityDefault);
  return { config, revision: digest(config) };
});
add("university_save", "admin", true, (s, c, d) => {
  const old = s.setting("university", universityDefault);
  if (d.revision !== digest(old)) fail("O conteúdo mudou. Atualize.", 409);
  const v = parse(d.data, 300000);
  clean(v.title, 100, true);
  if (typeof v.enabled !== "boolean") fail("Disponibilidade inválida.");
  s.set("university", v);
  return { message: "Ferramenta atualizada.", revision: digest(v) };
});
export { defaults, universityDefault };
