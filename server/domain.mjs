import { verifyCity } from "./locations.mjs";
import {
  can,
  requireUser,
  fail,
  clean,
  phone,
  email,
  fold,
  now,
  yearNow,
  seasonOf,
  roles,
  digest,
  token,
  publicUser,
  passwordHash,
  passwordVerify,
} from "./security.mjs";
export const annual = new Set([
  "students",
  "authorizations",
  "guests",
  "packages",
  "contracts",
  "school_notes",
  "calendar",
  "fejef_entries",
  "activity",
  "events",
  "orders",
  "admissions",
  "official_students",
  "wristbands",
  "whatsapp_queue",
  "plaquinha_uploads",
  "pre_registrations",
]);
export const bool = (v) => v === true || v === 1 || v === "1" || v === "on";
export const paginate = (rows, q = {}) => {
  const size = [15, 30, 50, 100].includes(Number(q.page_size))
      ? Number(q.page_size)
      : 30,
    total = rows.length,
    pages = Math.max(1, Math.ceil(total / size)),
    page = Math.min(pages, Math.max(1, Number(q.page) || 1));
  return {
    rows: rows.slice((page - 1) * size, page * size),
    total,
    pages,
    page,
    page_size: size,
  };
};
export function setting(s, key, season, fallback = "") {
  return s.setting("season:" + season + ":" + key, s.setting(key, fallback));
}
export function setSetting(s, key, value, season) {
  s.set(season ? "season:" + season + ":" + key : key, value);
}
// Request-local index. Snapshot bucket versions invalidate it even when a record
// is updated twice in one transaction; it is never shared between requests/users.
const authorizationIndexes = new WeakMap();
export const authorizationAccepted = (a) =>
  !!a &&
  a.student_id != null &&
  !a.removed_at &&
  (a.accepted === true || a.accepted === 1 || a.accepted === "1") &&
  (!a.link_status || a.link_status === "confirmed");
export function acceptedAuthorization(s, studentId) {
  return s
    .all("authorizations")
    .filter((a) => a.student_id === studentId && authorizationAccepted(a))
    .sort((a, b) =>
      String(b.created_at || "").localeCompare(String(a.created_at || "")),
    )[0] || null;
}
export function isAuthorized(s, studentId) {
  const version = s.version("authorizations");
  let index = authorizationIndexes.get(s);
  if (!index || index.version !== version) {
    index = {
      version,
      ids: new Set(
        s
          .all("authorizations")
          .filter(authorizationAccepted)
          .map((a) => a.student_id),
      ),
    };
    authorizationIndexes.set(s, index);
  }
  return index.ids.has(studentId);
}
export const publicConfigKeys = [
  "help_whatsapp",
  "registration_deadline",
  "authorization_deadline",
  "contracts_deadline",
  "guests_deadline",
  "registration_opens_at",
  "authorization_opens_at",
  "contracts_opens_at",
  "guests_opens_at",
  "wristband_pickup_location",
  "wristband_pickup_hours",
  "wristband_pickup_deadline",
];
export function publicConfig(s, season) {
  return Object.fromEntries(
    publicConfigKeys.map((k) => [k, setting(s, k, season, "")]),
  );
}
export const defaultWristbandTemplate =
  "Olá, {RESPONSAVEL}! A autorização de {ALUNO} ({ESCOLA} · {TURMA}) foi confirmada. As pulseiras gratuitas do aluno, do pai e da mãe já estão liberadas para retirada em {LOCAL}. Horário: {HORARIO}. Prazo: {PRAZO}. Se o prazo passar, as pulseiras dos pais passam a ser pagas.";
export const messageTemplates = {
  wristband_message_template: defaultWristbandTemplate,
  pre_registration_message_template:
    "Oi, {ALUNO}! A gente fez a sua foto na escola ({ESCOLA} · {TURMA}) e esse já foi o seu pré-cadastro na formatura, que é gratuita. Pra completar o seu cadastro, clique aqui: {LINK}",
  student_completed_message_template:
    "Pronto, {ALUNO}! Seu cadastro na formatura foi concluído. Agora falta só o seu responsável autorizar a sua participação — já mandamos a mensagem pra ele.",
  guardian_authorization_message_template:
    "Olá, {RESPONSAVEL}! {ALUNO} ({ESCOLA} · {TURMA}) fez a inscrição na formatura, que é gratuita. Pra validar a inscrição, você precisa preencher a autorização aqui: {LINK}",
  authorization_confirmed_message_template:
    "Autorização confirmada, {RESPONSAVEL}! A participação de {ALUNO} na formatura está validada.",
  pre_registration_guardian_message_template:
    "Olá! Aqui é da equipe Se Ligue, sobre a formatura de {ALUNO} ({ESCOLA} · {TURMA}), que é gratuita. Fizemos a foto dele(a) na escola e esse já foi o pré-cadastro. Pra completar o cadastro, é só abrir este link (ou encaminhar pro aluno): {LINK}",
};
export function wristbandConfig(s, season) {
  return {
    ...publicConfig(s, season),
    public_base_url: setting(s, "public_base_url", season, ""),
    ...Object.fromEntries(
      Object.entries(messageTemplates).map(([key, fallback]) => [
        key,
        setting(s, key, season, "") || fallback,
      ]),
    ),
  };
}
export function renderTemplate(template, values) {
  return Object.entries(values).reduce(
    (text, [key, value]) => text.replaceAll("{" + key + "}", value ?? ""),
    template,
  );
}
export function publicLink(s, season, path) {
  const base = clean(setting(s, "public_base_url", season, ""), 500).replace(/\/$/, "");
  return (base ? base + "/" : "") + path;
}
// Fila única de WhatsApp. Provedor oficial ainda não configurado (pausado até
// 10/01/2027): tudo fica "queued"/"missing_phone", nada é enviado de verdade.
// Idempotente por dedupe_key.
export function queueWhatsapp(s, ctx, { event, student_id = null, pre_registration_id = null, to = "", body, template = event, variables = {}, dedupe_key }) {
  const existing = s
    .all("whatsapp_queue")
    .find((v) => v.dedupe_key === dedupe_key && !v.cancelled_at);
  if (existing) return existing;
  return s.add("whatsapp_queue", {
    season: ctx.season,
    event,
    student_id,
    pre_registration_id,
    to,
    template,
    body,
    variables,
    status: to ? "queued" : "missing_phone",
    provider: "not_configured",
    dedupe_key,
    attempts: 0,
    created_at: now(),
  });
}
export function wristbandMessage(s, season, student, config = wristbandConfig(s, season)) {
  const cl = s.get("classes", student.class_id),
    sc = cl ? s.get("schools", cl.school_id) : null,
    values = {
      ALUNO: student.name || "",
      RESPONSAVEL: student.guardian_name || "responsável",
      ESCOLA: sc?.name || "",
      TURMA: cl?.name || "",
      LOCAL: config.wristband_pickup_location || "",
      HORARIO: config.wristband_pickup_hours || "",
      PRAZO: config.wristband_pickup_deadline || "",
      ANO: String(season),
    };
  return Object.entries(values).reduce(
    (text, [key, value]) => text.replaceAll("{" + key + "}", value),
    config.wristband_message_template,
  );
}
export function queueWristbandWhatsapp(s, ctx, student, { resend = false } = {}) {
  const config = wristbandConfig(s, ctx.season),
    configured = !!clean(config.wristband_pickup_location, 500),
    to = student.guardian_whatsapp || student.whatsapp || "",
    dedupe_key = "wristband_pickup:" + ctx.season + ":" + student.id,
    existing = s
      .all("whatsapp_queue")
      .find((v) => v.dedupe_key === dedupe_key && !v.cancelled_at);
  const body = wristbandMessage(s, ctx.season, student, config),
    status = !to
      ? "missing_phone"
      : configured
        ? "queued"
        : "pending_configuration";
  if (existing && !resend) {
    if (existing.status === "pending_configuration" && configured)
      return s.put("whatsapp_queue", existing.id, {
        ...existing,
        body,
        status,
        to,
        updated_at: now(),
      });
    return existing;
  }
  if (existing && resend && existing.status === "pending_configuration" && !configured)
    return existing;
  return s.add("whatsapp_queue", {
    season: ctx.season,
    event: "wristband_pickup",
    student_id: student.id,
    to,
    template: "wristband_pickup",
    body,
    variables: {
      aluno: student.name,
      responsavel: student.guardian_name || "",
      local: config.wristband_pickup_location,
      horario: config.wristband_pickup_hours,
      prazo: config.wristband_pickup_deadline,
    },
    status,
    provider: "not_configured",
    dedupe_key: resend ? dedupe_key + ":resend:" + token().slice(0, 16) : dedupe_key,
    attempts: 0,
    created_at: now(),
  });
}
export function wristbandView(s, ctx, row) {
  if (!row) return null;
  const config = wristbandConfig(s, ctx.season),
    deadline = row.pickup_deadline || config.wristband_pickup_deadline || "",
    expired = !!deadline && Date.parse(deadline) < Date.now();
  const holders = (row.holders || []).map((h) => ({
    ...h,
    payment_due: !!(
      expired &&
      h.holder !== "Aluno" &&
      !h.picked_up_at &&
      !h.paid_at
    ),
    status: h.picked_up_at
      ? "picked_up"
      : expired && h.holder !== "Aluno" && !h.paid_at
        ? "expired_paid"
        : "ready",
  }));
  return {
    ...row,
    holders,
    pickup_deadline: deadline,
    pickup_location: config.wristband_pickup_location,
    pickup_hours: config.wristband_pickup_hours,
    configured: !!config.wristband_pickup_location,
    payment_due: holders.some((h) => h.payment_due),
    picked_up: holders.length > 0 && holders.every((h) => h.picked_up_at),
    status: holders.every((h) => h.picked_up_at)
      ? "picked_up"
      : holders.some((h) => h.payment_due)
        ? "expired_paid"
        : "ready",
  };
}
export function ensureWristbands(s, ctx, student) {
  const auth = acceptedAuthorization(s, student.id);
  if (!auth) return null;
  let row = s
    .all("wristbands")
    .find((v) => v.student_id === student.id && v.season === ctx.season);
  if (!row) {
    const legacyGroup = s
      .all("free_groups")
      .find((v) => v.student_id === student.id),
      legacy = legacyGroup
        ? s
            .all("admissions")
            .filter((v) => v.group_id === legacyGroup.id)
            .sort((a, b) => a.index - b.index)
        : [];
    row = s.add("wristbands", {
      season: ctx.season,
      student_id: student.id,
      authorization_id: auth.id,
      released_at: now(),
      pickup_deadline: wristbandConfig(s, ctx.season).wristband_pickup_deadline,
      holders: ["Aluno", "Pai", "Mãe"].map((holder, i) => ({
        holder,
        code:
          legacy[i]?.code ||
          "PUL-" + student.id.toString(36).toUpperCase() + "-" + (i + 1) + "-" + token().slice(0, 12).toUpperCase(),
        picked_up_at: "",
        picked_by: "",
        paid_at: "",
      })),
    });
  }
  const message = queueWristbandWhatsapp(s, ctx, student);
  return { wristband: wristbandView(s, ctx, row), message };
}
export function enrich(s, kind, row) {
  const st = kind === "students" ? row : s.get("students", row.student_id),
    cl = st ? s.get("classes", st.class_id) : null,
    sc = cl ? s.get("schools", cl.school_id) : null;
  return {
    ...row,
    student_name: st?.name || row.original_student_name || "",
    class_id: st?.class_id || "",
    class_name: cl?.name || row.original_class_name || "",
    school_id: sc?.id || row.original_school_id || "",
    school_name: sc?.name || row.original_school_name || "",
    ...(kind === "students"
      ? {
          authorized: isAuthorized(s, row.id) ? 1 : 0,
        }
      : {}),
  };
}
export const scoped = (s, kind, id, ctx) => {
  const r = s.get(kind, id);
  if (!r || (annual.has(kind) && Number(r.season) !== ctx.season))
    fail("Registro não encontrado nesta temporada.", 404);
  return r;
};
export function listRows(s, kind, ctx, q = {}) {
  requireUser(ctx, kind === "contracts" ? "photos" : kind);
  if (kind === "contracts" && q.payment && !can(ctx.user, "finance"))
    fail("Sem acesso aos filtros financeiros.", 403);
  let rows = s
    .all(kind)
    .filter((v) => !annual.has(kind) || Number(v.season) === ctx.season)
    .filter((v) => !v.removed_at)
    .map((v) => enrich(s, kind, v));
  if (kind === "contracts" && !can(ctx.user, "finance"))
    rows = rows.map(({ total, paid, entry_amount, ...r }) => r);
  const search = fold(q.q),
    digits = String(q.q || "").replace(/\D/g, "");
  rows = rows.filter(
    (v) =>
      (!q.school_id || Number(v.school_id) === Number(q.school_id)) &&
      (!q.class_id || Number(v.class_id) === Number(q.class_id)) &&
      (!q.authorization ||
        (q.authorization === "received" ? v.authorized : !v.authorized)) &&
      (!q.payment ||
        (q.payment === "pending"
          ? Number(v.total) > Number(v.paid)
          : Number(v.total) <= Number(v.paid))) &&
      (!q.production || v.production === q.production) &&
      (!q.delivery || v.delivery === q.delivery) &&
      (!q.status || v.status === q.status) &&
      (!q.link_status ||
        v.link_status === q.link_status ||
        (q.link_status === "confirmed" && !v.link_status && v.student_id)) &&
      (!search ||
        [v.name, v.student_name, v.guardian, v.notes].some((x) =>
          fold(x).includes(search),
        ) ||
        (digits.length >= 3 &&
          [v.whatsapp, s.get("students", v.student_id)?.whatsapp].some((x) =>
            String(x ?? "")
              .replace(/\D/g, "")
              .includes(digits),
          ))),
  );
  const sort = [
      "name",
      "created_at",
      "school_name",
      "class_name",
      "guardian",
      "total",
      "paid",
      "balance",
      "whatsapp",
      "production",
      "delivery",
    ].includes(q.sort)
      ? q.sort
      : "name",
    dir = q.direction === "desc" ? -1 : 1;
  return rows.sort(
    (a, b) =>
      dir *
        (typeof a[sort] === "number"
          ? a[sort] - b[sort]
          : String(a[sort] ?? "").localeCompare(
              String(b[sort] ?? ""),
              "pt-BR",
            )) || a.id - b.id,
  );
}
export function audit(
  s,
  ctx,
  action,
  object_type = "",
  object_id = 0,
  details = {},
) {
  s.add("activity", {
    season: ctx.season,
    user_id: ctx.user?.id || 0,
    user_name: ctx.user?.name || "Formulário público",
    action,
    object_type,
    object_id,
    details: JSON.stringify(details),
    created_at: now(),
  });
}
export const group = (s) => ({
  label: "Acessar grupo de WhatsApp",
  url: s || "",
});
export function catalog(s, ctx) {
  const archived = !!s.get("seasons", ctx.season)?.archived,
    schools = s.all("schools").filter((v) => ctx.user || !Number(v.hidden));
  return {
    schools,
    classes: s
      .all("classes")
      .filter((c) => schools.some((h) => h.id === c.school_id)),
    packages: s
      .all("packages")
      .filter((v) => Number(v.season) === ctx.season && bool(v.active)),
    season: ctx.season,
    seasons: s
      .all("seasons")
      .map((v) => ({ year: v.year }))
      .sort((a, b) => b.year - a.year),
    season_archived: archived,
    permissions: ctx.user ? roles[ctx.user.role] || [] : [],
    roles: Object.keys(roles),
    registration_open:
      !archived && setting(s, "registration_open", ctx.season, "0") === "1",
    authorization_open:
      !archived && setting(s, "authorization_open", ctx.season, "0") === "1",
    contracts_open:
      !archived && setting(s, "contracts_open", ctx.season, "0") === "1",
    guests_open:
      !archived && setting(s, "guests_open", ctx.season, "0") === "1",
    authorization_terms: setting(s, "authorization_terms", ctx.season, ""),
    contract_terms: setting(s, "contract_terms", ctx.season, ""),
    guest_price: setting(s, "guest_price", ctx.season, "0"),
    max_extra_guests: setting(s, "max_extra_guests", ctx.season, "20"),
    public_config: publicConfig(s, ctx.season),
  };
}
function address(d) {
  const verified = verifyCity(d.city, d.city_state || d.state);
  d = { ...d, city: verified.city, state: verified.uf };
  for (const k of ["street", "number", "district", "city"])
    clean(d[k], k === "number" ? 40 : 190, true);
  return ["street", "number", "district", "city", "state"].reduce(
    (v, k) => ({ ...v, [k]: clean(d[k], 190) }),
    {
      address: [d.street, d.number, d.district, d.city]
        .filter(Boolean)
        .join(", "),
    },
  );
}
export function submittedAddress(student, d) {
  if (bool(d.use_registered_address)) {
    const picked = Object.fromEntries(
      ["street", "number", "district", "city", "state"].map((k) => [
        k,
        clean(student?.[k], 190, k !== "state"),
      ]),
    );
    return {
      ...picked,
      address: [picked.street, picked.number, picked.district, picked.city]
        .filter(Boolean)
        .join(", "),
    };
  }
  return Object.fromEntries(
    ["street", "number", "district", "city", "state"].map((k) => [
      k,
      clean(d[k], 190, k !== "state"),
    ]),
  );
}
export function duplicatePhone(s, ctx, v, except = 0) {
  let p;
  try {
    p = phone(v);
  } catch {
    return null;
  }
  return s.all("students").find(
    (r) =>
      Number(r.season) === ctx.season &&
      r.id !== Number(except) &&
      String(r.whatsapp || "")
        .replace(/\D/g, "")
        .replace(/^55(?=\d{10,11}$)/, "") === p,
  );
}
function classValid(s, classId, schoolId, publicOnly = false) {
  const c = s.get("classes", Number(classId)),
    sc = c && s.get("schools", c.school_id);
  if (
    !c ||
    !sc ||
    Number(c.school_id) !== Number(schoolId) ||
    (publicOnly && Number(sc.hidden))
  )
    fail("Escolha escola e turma válidas.");
  return c;
}
export function saveStudent(s, ctx, d, privateMode) {
  if (privateMode) requireUser(ctx, "students", true);
  else {
    if (!catalog(s, ctx).registration_open) fail("Inscrições encerradas.");
    if (!bool(d.data_consent))
      fail("Confirme a ciência sobre o uso dos dados.");
  }
  const id = privateMode ? Number(d.id) || 0 : 0;
  if (id) scoped(s, "students", id, ctx);
  classValid(s, d.class_id, d.school_id, !privateMode);
  const p = phone(d.whatsapp),
    duplicate = duplicatePhone(s, ctx, p, id);
  if (duplicate)
    fail(
      "Já existe uma inscrição de " +
        duplicate.name +
        " com este WhatsApp. Se for você, fique tranquilo: já recebemos sua inscrição.",
      409,
    );
  const name = clean(d.name, 180, true);
  if (
    s
      .all("students")
      .some(
        (v) =>
          v.season === ctx.season &&
          v.class_id === Number(d.class_id) &&
          fold(v.name) === fold(name) &&
          v.id !== id,
      )
  )
    fail("Já existe aluno com este nome na turma.", 409);
  const data = {
    ...(id
      ? s.get("students", id)
      : { created_at: now(), status: "inscrito", tags: "", notes: "" }),
    name,
    season: ctx.season,
    class_id: Number(d.class_id),
    whatsapp: p,
    email: email(d.email),
    instagram: clean(d.instagram),
    guardian_name: clean(d.guardian_name, 180, true),
    guardian_whatsapp: phone(d.guardian_whatsapp),
    ...address(d),
  };
  const saved = id
    ? s.put("students", id, { ...data, id })
    : s.add("students", data);
  if (!id)
    s.add("families", {
      student_id: saved.id,
      season: ctx.season,
      token: token(),
    });
  audit(s, ctx, "aluno_salvo", "students", saved.id);
  return {
    id: saved.id,
    message: "Inscrição recebida.",
    group: group(
      setting(
        s,
        "group_alunos_" +
          (/9/.test(s.get("classes", saved.class_id)?.name) ? "9" : "3"),
        ctx.season,
      ),
    ),
    student: saved,
  };
}
export function schoolTotals(s, ctx, year = ctx.season) {
  requireUser(ctx, "schools");
  const visible = can(ctx.user, "students"),
    auth = visible && can(ctx.user, "authorizations");
  const classes = s.all("classes"),
    students = s.all("students");
  const classSchool = new Map(classes.map((c) => [c.id, c.school_id]));
  const totals = new Map();
  const row = (id) => {
    if (!totals.has(id))
      totals.set(id, { classes: 0, students: 0, authorized: 0 });
    return totals.get(id);
  };
  for (const c of classes) row(c.school_id).classes++;
  for (const st of students)
    if (Number(st.season) === Number(year) && !st.removed_at) {
      const t = row(classSchool.get(st.class_id));
      t.students++;
      if (auth && isAuthorized(s, st.id)) t.authorized++;
    }
  return s.all("schools").map((h) => {
    const t = row(h.id);
    return {
      ...h,
      classes: t.classes,
      ...(visible ? { students: t.students } : {}),
      ...(auth
        ? { authorized: t.authorized, pending: t.students - t.authorized }
        : {}),
    };
  });
}
export function schoolClassPlan(s, school, names, suggest) {
  if (!s.get("schools", school)) fail("Escola não encontrada.", 404);
  if (typeof names !== "string" || names.length > 12000)
    fail("Lista inválida.");
  const lines = names
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (!lines.length || lines.length > 50) fail("Informe de 1 a 50 turmas.");
  const key = (v) => fold(v).replace(/[^a-z0-9]/g, ""),
    known = s.all("classes").filter((c) => c.school_id === school),
    seen = new Set(),
    counts = { new: 0, existing: 0, duplicate: 0, invalid: 0 };
  const rows = lines.map((input) => {
    const name = suggest ? input.toUpperCase() : input,
      suggested = input.toUpperCase(),
      k = key(name);
    let state =
      !k || name.length > 100
        ? "invalid"
        : known.some((c) => key(c.name) === k)
          ? "existing"
          : seen.has(k)
            ? "duplicate"
            : "new";
    seen.add(k);
    counts[state]++;
    return {
      input,
      name,
      suggested,
      state,
      reason: {
        new: "Será criada",
        existing: "Já cadastrada",
        duplicate: "Repetida nesta lista",
        invalid: "Nome inválido",
      }[state],
    };
  });
  return { rows, counts, digest: digest([school, rows, known]) };
}
export function schoolSummary(s, school, season) {
  const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date()),
    events = s
      .all("calendar")
      .filter(
        (e) =>
          e.school_id === school &&
          e.season === season &&
          !e.deleted_at &&
          e.status !== "cancelled",
      ),
    next = events
      .filter((e) => e.status === "planned" && e.end >= today)
      .sort((a, b) => a.start.localeCompare(b.start))[0],
    done = events
      .filter((e) => e.status === "done" && e.end <= today)
      .sort((a, b) => b.end.localeCompare(a.end))[0],
    overdue = events.filter((e) => e.status === "planned" && e.end < today);
  return {
    next: next
      ? {
          ...next,
          ongoing: next.start < today,
          agenda_day: next.start < today ? today : next.start,
        }
      : null,
    last_done: done ? { ...done, agenda_day: done.end } : null,
    overdue: overdue.length,
    overdue_day: overdue.map((e) => e.start).sort()[0] || null,
    today,
    timezone: "America/Sao_Paulo",
  };
}
