import { verifyCity } from "./locations.mjs";
import { whatsappProviderConfigured } from "./whatsapp-cloud.mjs";
export { whatsappProviderConfigured };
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
// Recusa vigente: existe registro "declined" e nenhuma autorização aceita.
// Se o responsável reconsiderar e autorizar depois, a recusa deixa de valer
// (o registro antigo fica só como histórico).
export function declinedAuthorization(s, studentId) {
  if (acceptedAuthorization(s, studentId)) return null;
  return s
    .all("authorizations")
    .filter(
      (a) =>
        a.student_id === studentId &&
        !a.removed_at &&
        a.link_status === "declined",
    )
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
  "photo_balance_due",
];
export function publicConfig(s, season) {
  return Object.fromEntries(
    publicConfigKeys.map((k) => [k, setting(s, k, season, "")]),
  );
}
// Provedor oficial: WhatsApp Cloud API (Meta), configurado só por variáveis
// de ambiente do servidor (server/whatsapp-cloud.mjs). Sem token + número,
// whatsappProviderConfigured() é false e tudo segue como antes: a fila guarda
// as mensagens, nada é enviado e nenhuma tela promete envio.
// Datas configuradas no painel (datetime-local, sem fuso) são horário de
// Brasília. Com fuso explícito (Z/offset), respeita o que foi gravado.
export function parseConfiguredDate(value, { endOfDay = false } = {}) {
  const raw = clean(value, 60);
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw))
    return Date.parse(raw + (endOfDay ? "T23:59:59-03:00" : "T00:00:00-03:00"));
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(raw))
    return Date.parse(raw + (raw.length === 16 ? ":00" : "") + "-03:00");
  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? null : parsed;
}
// Prazo em formato humano pt-BR para mensagens e telas: 20/12/2027 às 18h.
export function formatDateTimePtBr(value) {
  const at = typeof value === "number" ? value : parseConfiguredDate(value);
  if (at === null || Number.isNaN(at)) return clean(value, 60);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(at))
      .map((part) => [part.type, part.value]),
  );
  const hour = Number(parts.hour),
    minute = Number(parts.minute);
  return (
    `${parts.day}/${parts.month}/${parts.year} às ${hour}h` +
    (minute ? String(minute).padStart(2, "0") : "")
  );
}
export const formWindowDefs = {
  registration: {
    label: "inscrições",
    switchKey: "registration_open",
    opensKey: "registration_opens_at",
    deadlineKey: "registration_deadline",
  },
  authorization: {
    label: "autorizações",
    switchKey: "authorization_open",
    opensKey: "authorization_opens_at",
    deadlineKey: "authorization_deadline",
  },
  contracts: {
    label: "contratações de fotos",
    switchKey: "contracts_open",
    opensKey: "contracts_opens_at",
    deadlineKey: "contracts_deadline",
  },
  guests: {
    label: "cadastros de convidados",
    switchKey: "guests_open",
    opensKey: "guests_opens_at",
    deadlineKey: "guests_deadline",
  },
};
// Abertura/prazo configurados governam de verdade, junto com o interruptor
// manual: desligado fecha sempre; sem data configurada, só o interruptor
// manda (temporada sem prazo não fecha sozinha).
export function formWindow(s, season, kind, at = Date.now()) {
  const def = formWindowDefs[kind],
    archived = !!s.get("seasons", season)?.archived,
    manualOpen = setting(s, def.switchKey, season, "0") === "1",
    opensAt = setting(s, def.opensKey, season, ""),
    deadline = setting(s, def.deadlineKey, season, ""),
    opens = parseConfiguredDate(opensAt),
    closes = parseConfiguredDate(deadline, { endOfDay: true });
  let state = "open",
    message = "";
  if (archived) {
    state = "archived";
    message = `As ${def.label} estão fechadas: a temporada está arquivada.`;
  } else if (!manualOpen) {
    state = "manual_closed";
    message =
      opens && at < opens
        ? `As ${def.label} abrem em ${formatDateTimePtBr(opens)}.`
        : `As ${def.label} estão fechadas no momento.`;
  } else if (opens && at < opens) {
    state = "not_yet_open";
    message = `As ${def.label} abrem em ${formatDateTimePtBr(opens)}.`;
  } else if (closes && at > closes) {
    state = "deadline_passed";
    message = `O prazo das ${def.label} terminou em ${formatDateTimePtBr(closes)}.`;
  } else if (closes) {
    message = `As ${def.label} ficam abertas até ${formatDateTimePtBr(closes)}.`;
  }
  return {
    kind,
    label: def.label,
    manual_open: manualOpen,
    opens_at: opensAt,
    deadline,
    open: state === "open",
    state,
    message,
  };
}
export function formWindows(s, season, at = Date.now()) {
  return Object.fromEntries(
    Object.keys(formWindowDefs).map((kind) => [
      kind,
      formWindow(s, season, kind, at),
    ]),
  );
}
// Valida abertura < prazo com os valores propostos, antes de gravar.
export function validateFormWindowPairs(s, season, overrides = {}) {
  for (const def of Object.values(formWindowDefs)) {
    const opensRaw =
        overrides[def.opensKey] ?? setting(s, def.opensKey, season, ""),
      deadlineRaw =
        overrides[def.deadlineKey] ?? setting(s, def.deadlineKey, season, ""),
      opens = parseConfiguredDate(opensRaw),
      closes = parseConfiguredDate(deadlineRaw, { endOfDay: true });
    if ((opensRaw && opens === null) || (deadlineRaw && closes === null))
      fail("Confira as datas e prazos informados.");
    if (opens && closes && opens >= closes)
      fail("A abertura precisa ser antes do prazo final.");
  }
}
// Textos padrão do painel = prévia dos templates de utilidade aprovados na
// Meta (server/whatsapp-cloud.mjs), se apresentando como Forma Se Ligue. Na
// Meta o link vai no botão do template; aqui ele aparece como {LINK} para a
// equipe conferir a mensagem guardada na fila.
export const defaultWristbandTemplate =
  "Olá, {RESPONSAVEL}! Aqui é da Forma Se Ligue. A autorização de {ALUNO} ({ESCOLA} · {TURMA}) foi confirmada e as pulseiras gratuitas do aluno, do pai e da mãe já estão liberadas para retirada em {LOCAL}. Horário: {HORARIO}. Prazo: {PRAZO}. Se o prazo passar, as pulseiras dos pais passam a ser pagas.";
export const messageTemplates = {
  wristband_message_template: defaultWristbandTemplate,
  pre_registration_message_template:
    "Olá, {ALUNO}! Aqui é da Forma Se Ligue. Fizemos a sua foto na escola ({ESCOLA} · {TURMA}) e esse já foi o seu pré-cadastro na formatura, que é gratuita. Pra completar o seu cadastro, clique aqui: {LINK}",
  student_completed_message_template:
    "Pronto, {ALUNO}! Aqui é da Forma Se Ligue: seu cadastro na formatura foi concluído. Agora falta só o seu responsável autorizar a sua participação. A gente avisa ele(a) por aqui também, você não precisa encaminhar nada.",
  guardian_authorization_message_template:
    "Olá, {RESPONSAVEL}! Aqui é da Forma Se Ligue. {ALUNO} ({ESCOLA} · {TURMA}) fez a inscrição na formatura, que é gratuita. Pra validar a inscrição, você precisa preencher a autorização aqui: {LINK}",
  authorization_confirmed_message_template:
    "Autorização confirmada, {RESPONSAVEL}! Aqui é da Forma Se Ligue: a participação de {ALUNO} na formatura está validada. Em breve avisamos por aqui sobre a retirada das pulseiras gratuitas.",
  pre_registration_guardian_message_template:
    "Olá! Aqui é da Forma Se Ligue, sobre a formatura de {ALUNO} ({ESCOLA} · {TURMA}), que é gratuita. Fizemos a foto dele(a) na escola e esse já foi o pré-cadastro. Pra completar o cadastro, é só abrir este link (ou encaminhar pro aluno): {LINK}",
};
// Endereço dos links das mensagens: o da temporada, se preenchido; senão o
// endereço do sistema (salvo nas configurações ou PUBLIC_URL do servidor) —
// um endereço só, sem obrigar a repetir o mesmo domínio em dois lugares.
// Vazio em todos: mensagem com link fica pendente de configuração, nunca
// sai com link relativo quebrado.
export function publicBaseUrl(s, season, fallback = "") {
  const base =
    clean(setting(s, "public_base_url", season, ""), 500) ||
    clean(s.setting("public_url", ""), 500) ||
    clean(fallback, 500);
  return base.replace(/\/+$/, "");
}
export function wristbandConfig(s, season, fallbackBase = "") {
  const effective = publicBaseUrl(s, season, fallbackBase);
  return {
    ...publicConfig(s, season),
    public_base_url: setting(s, "public_base_url", season, ""),
    effective_public_base_url: effective,
    public_base_url_configured: !!effective,
    whatsapp_provider_configured: whatsappProviderConfigured(),
    ...Object.fromEntries(
      Object.entries(messageTemplates).map(([key, fallback]) => [
        key,
        setting(s, key, season, "") || fallback,
      ]),
    ),
  };
}
export function renderTemplate(template, values) {
  const text = Object.entries(values).reduce(
    (out, [key, value]) => out.replaceAll("{" + key + "}", value ?? ""),
    template,
  );
  // Sem buracos quando uma variável vem vazia: some o trecho rotulado
  // ("Horário: . Prazo: .") e o parêntese vazio ("( · )").
  return text
    .replace(/\(\s*·\s*\)/g, "")
    .replace(/\(\s*\)/g, "")
    .replace(/\b(Horário|Prazo|Local|Data|Link|Endereço):\s*(?=[.\n]|$)/g, "")
    .replace(/\s+em\s*\./g, ".")
    .replace(/\s+([.,;:!?])/g, "$1")
    .replace(/\.\s*\./g, ".")
    .replace(/\.{2,}/g, ".")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}
export function publicLink(s, season, path, fallbackBase = "") {
  const base = publicBaseUrl(s, season, fallbackBase);
  return (base ? base + "/" : "") + path;
}
// Fila única de WhatsApp. Com a Cloud API configurada no servidor, o
// processador (server/whatsapp-cloud.mjs) envia as linhas "queued" pelos
// templates aprovados na Meta; sem configuração, tudo fica guardado na fila
// e nada é enviado. Mensagem com link sem endereço público configurado fica
// "pending_configuration" (sinalizada na fila/home), nunca "queued" com link
// relativo quebrado. Idempotente por dedupe_key.
export function queueWhatsapp(s, ctx, { event, student_id = null, pre_registration_id = null, to = "", body, template = event, variables = {}, dedupe_key, requires_public_base_url = false }) {
  const existing = s
    .all("whatsapp_queue")
    .find((v) => v.dedupe_key === dedupe_key && !v.cancelled_at);
  if (existing) return existing;
  const missingBase =
    requires_public_base_url && !publicBaseUrl(s, ctx.season, ctx.publicUrl);
  return s.add("whatsapp_queue", {
    season: ctx.season,
    event,
    student_id,
    pre_registration_id,
    to,
    template,
    body,
    variables,
    status: !to
      ? "missing_phone"
      : missingBase
        ? "pending_configuration"
        : "queued",
    configuration_issue: missingBase ? "public_base_url_missing" : "",
    provider: whatsappProviderConfigured() ? "whatsapp_cloud" : "not_configured",
    provider_message_id: "",
    hold_reason: "",
    error: "",
    dedupe_key,
    attempts: 0,
    created_at: now(),
  });
}
// Aviso ao responsável pedindo a autorização — mesmo caminho na inscrição
// direta pelo site e na conclusão pela plaquinha (dedupe por aluno, então os
// dois caminhos nunca duplicam a mensagem).
export function queueGuardianAuthorizationWhatsapp(s, ctx, student, { pre_registration_id = null, code = "" } = {}) {
  const config = wristbandConfig(s, ctx.season, ctx.publicUrl),
    cl = s.get("classes", student.class_id),
    sc = cl ? s.get("schools", cl.school_id) : null,
    linkPath = `autorizacao?season=${ctx.season}`,
    link = publicLink(s, ctx.season, linkPath, ctx.publicUrl),
    template = config.guardian_authorization_message_template;
  const message = queueWhatsapp(s, ctx, {
    event: "guardian_authorization",
    student_id: student.id,
    pre_registration_id,
    to: student.guardian_whatsapp || "",
    body: renderTemplate(template, {
      ALUNO: student.name || "",
      RESPONSAVEL: student.guardian_name || "responsável",
      ESCOLA: sc?.name || "",
      TURMA: cl?.name || "",
      CODIGO: code,
      LINK: link,
      ANO: String(ctx.season),
    }),
    template: "guardian_authorization_message_template",
    variables: {
      aluno: student.name || "",
      responsavel: student.guardian_name || "",
      escola: sc?.name || "",
      turma: cl?.name || "",
      codigo: code,
      link,
      link_path: linkPath,
    },
    dedupe_key: `guardian_authorization:${ctx.season}:student:${student.id}`,
    requires_public_base_url: template.includes("{LINK}"),
  });
  return { message, link };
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
      PRAZO: config.wristband_pickup_deadline
        ? formatDateTimePtBr(config.wristband_pickup_deadline)
        : "",
      ANO: String(season),
    };
  return renderTemplate(config.wristband_message_template, values);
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
        configuration_issue: "",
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
    template: "wristband_message_template",
    body,
    variables: {
      aluno: student.name,
      responsavel: student.guardian_name || "",
      escola:
        s.get("schools", s.get("classes", student.class_id)?.school_id)?.name ||
        "",
      turma: s.get("classes", student.class_id)?.name || "",
      local: config.wristband_pickup_location,
      horario: config.wristband_pickup_hours,
      prazo: config.wristband_pickup_deadline,
      prazo_formatado: config.wristband_pickup_deadline
        ? formatDateTimePtBr(config.wristband_pickup_deadline)
        : "",
    },
    status,
    configuration_issue: configured ? "" : "wristband_pickup_location_missing",
    provider: whatsappProviderConfigured() ? "whatsapp_cloud" : "not_configured",
    provider_message_id: "",
    hold_reason: "",
    error: "",
    dedupe_key: resend ? dedupe_key + ":resend:" + token().slice(0, 16) : dedupe_key,
    attempts: 0,
    created_at: now(),
  });
}
const queueTemplateKeys = {
  pre_registration: "pre_registration_message_template",
  student_completed: "student_completed_message_template",
  guardian_authorization: "guardian_authorization_message_template",
  authorization_confirmed: "authorization_confirmed_message_template",
  wristband_pickup: "wristband_message_template",
};
// Quando a configuração que faltava é salva (endereço público ou local de
// retirada), as mensagens pendentes são regeradas com os dados atuais e
// voltam pra fila — sem precisar reenviar uma a uma.
export function activatePendingWhatsapp(s, fallbackBase = "") {
  let changed = 0;
  for (const row of s
    .all("whatsapp_queue")
    .filter((v) => v.status === "pending_configuration" && !v.cancelled_at)) {
    const config = wristbandConfig(s, row.season, fallbackBase);
    if (row.event === "wristband_pickup") {
      if (!config.wristband_pickup_location) continue;
      const st = s.get("students", row.student_id);
      if (!st) continue;
      s.put("whatsapp_queue", row.id, {
        ...row,
        body: wristbandMessage(s, row.season, st, config),
        status: row.to ? "queued" : "missing_phone",
        configuration_issue: "",
        updated_at: now(),
      });
      changed++;
      continue;
    }
    if (!config.public_base_url_configured) continue;
    const variables = row.variables || {},
      linkPath = variables.link_path || "",
      link = linkPath
        ? publicLink(s, row.season, linkPath, fallbackBase)
        : variables.link || "",
      templateKey =
        row.template && messageTemplates[row.template]
          ? row.template
          : queueTemplateKeys[row.event],
      template = templateKey ? config[templateKey] : "";
    if (!template) continue;
    s.put("whatsapp_queue", row.id, {
      ...row,
      body: renderTemplate(template, {
        ALUNO: variables.aluno || "",
        RESPONSAVEL: variables.responsavel || "responsável",
        ESCOLA: variables.escola || "",
        TURMA: variables.turma || "",
        CODIGO: variables.codigo || "",
        LINK: link,
        ANO: String(row.season),
      }),
      variables: { ...variables, link },
      status: row.to ? "queued" : "missing_phone",
      configuration_issue: "",
      updated_at: now(),
    });
    changed++;
  }
  return changed;
}
export function wristbandView(s, ctx, row) {
  if (!row) return null;
  const config = wristbandConfig(s, ctx.season),
    deadline = row.pickup_deadline || config.wristband_pickup_deadline || "",
    expired = !!deadline && (parseConfiguredDate(deadline, { endOfDay: true }) ?? Infinity) < Date.now();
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
// Busca por WhatsApp sem DDD (ou sem o 55) acha pelo sufixo do número.
export function phoneMatchesSearch(stored, queryDigits) {
  const normalize = (v) => {
    const digits = String(v ?? "").replace(/\D/g, "");
    return digits.length > 11 && digits.startsWith("55")
      ? digits.slice(2)
      : digits;
  };
  const phoneDigits = normalize(stored),
    query = normalize(queryDigits);
  return (
    query.length >= 3 &&
    !!phoneDigits &&
    (phoneDigits.endsWith(query) || phoneDigits.includes(query))
  );
}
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
        [
          v.name,
          v.student_name,
          v.guardian,
          v.guardian_name,
          s.get("students", v.student_id)?.guardian_name,
          v.notes,
        ].some((x) => fold(x).includes(search)) ||
        [
          v.whatsapp,
          v.guardian_whatsapp,
          s.get("students", v.student_id)?.whatsapp,
          s.get("students", v.student_id)?.guardian_whatsapp,
        ].some((x) => phoneMatchesSearch(x, digits))),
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
    windows = formWindows(s, ctx.season),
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
    // *_open já é o estado efetivo: interruptor manual + abertura/prazo.
    registration_open: windows.registration.open,
    authorization_open: windows.authorization.open,
    contracts_open: windows.contracts.open,
    guests_open: windows.guests.open,
    form_windows: windows,
    whatsapp_provider_configured: whatsappProviderConfigured(),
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
const addressKeys = ["street", "number", "district", "city", "state"];
export const hasCompleteAddress = (row) =>
  ["street", "number", "district", "city"].every((k) =>
    String(row?.[k] || "").trim(),
  );
export function submittedAddress(student, d, fallback = {}) {
  if (bool(d.use_registered_address)) {
    // Reaproveita o endereço já cadastrado (inscrição; na contratação, a
    // autorização também serve de fonte). Se não houver endereço completo
    // cadastrado, o erro manda preencher os campos visíveis — nunca aponta
    // para campo escondido atrás do "usar endereço cadastrado".
    const picked = Object.fromEntries(
      addressKeys.map((k) => [
        k,
        clean(String(student?.[k] || "").trim() || fallback?.[k], 190),
      ]),
    );
    if (!hasCompleteAddress(picked))
      fail(
        "Não encontramos um endereço completo já cadastrado para este aluno. Desmarque “usar o endereço informado na inscrição” e preencha o endereço nesta tela.",
      );
    return {
      ...picked,
      address: [picked.street, picked.number, picked.district, picked.city]
        .filter(Boolean)
        .join(", "),
    };
  }
  const picked = Object.fromEntries(
    addressKeys.map((k) => [k, clean(d[k], 190)]),
  );
  if (!hasCompleteAddress(picked))
    fail("Preencha o endereço completo: rua, número, bairro e cidade.");
  return {
    ...picked,
    address: [picked.street, picked.number, picked.district, picked.city]
      .filter(Boolean)
      .join(", "),
  };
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
    const window = formWindow(s, ctx.season, "registration");
    if (!window.open) fail(window.message || "Inscrições encerradas.");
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
        " com este WhatsApp. " +
        (privateMode
          ? "Abra o cadastro existente em vez de criar outro."
          : "Se for você, fique tranquilo: já recebemos sua inscrição."),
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
  // Inscrição direta pelo site enfileira o aviso ao responsável igual ao
  // caminho da plaquinha. Cadastro manual da equipe não enfileira aqui.
  const guardianNotice =
    !privateMode && !id
      ? queueGuardianAuthorizationWhatsapp(s, ctx, saved)
      : null;
  audit(s, ctx, "aluno_salvo", "students", saved.id);
  // Cadastro manual pela equipe segue a mesma regra automática da plaquinha:
  // o Se Ligue enfileira o aviso de autorização ao responsável, sem depender
  // do aluno encaminhar. Edição só enfileira se ainda não houver aviso.
  let guardianMessage = null,
    guardianAlreadyQueued = false;
  if (privateMode && !acceptedAuthorization(s, saved.id)) {
    guardianAlreadyQueued = s
      .all("whatsapp_queue")
      .some(
        (v) =>
          v.season === ctx.season &&
          v.event === "guardian_authorization" &&
          v.student_id === saved.id &&
          !v.cancelled_at,
      );
    if (!guardianAlreadyQueued)
      guardianMessage = queueGuardianAuthorizationWhatsapp(s, ctx, saved).message;
  }
  const teamMessage = privateMode
    ? (id
        ? `Dados de ${saved.name} atualizados pela equipe.`
        : `Aluno cadastrado pela equipe: ${saved.name}.`) +
      (guardianMessage
        ? ` Aviso de autorização enfileirado para ${saved.guardian_name} (${saved.guardian_whatsapp}) — está na fila de WhatsApp, ainda não foi enviado.`
        : guardianAlreadyQueued
          ? " O aviso de autorização ao responsável já estava na fila; nenhum aviso novo foi enfileirado."
          : " O responsável já autorizou; nenhum aviso novo foi enfileirado.")
    : "Inscrição recebida.";
  return {
    id: saved.id,
    message: teamMessage,
    whatsapp_guardian_status:
      guardianMessage?.status ||
      guardianNotice?.message.status ||
      (guardianAlreadyQueued ? "already_queued" : ""),
    guardian_name: saved.guardian_name,
    guardian_whatsapp: saved.guardian_whatsapp,
    authorization_link: guardianNotice?.link || "",
    whatsapp_provider_configured: whatsappProviderConfigured(),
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
