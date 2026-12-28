import defaults from "./defaults.json" with { type: "json" };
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
import {
  isAuthorized,
  annual,
  bool,
  paginate,
  setting,
  setSetting,
  enrich,
  scoped,
  listRows,
  audit,
  catalog,
  saveStudent,
  schoolTotals,
  schoolClassPlan,
  schoolSummary,
  duplicatePhone,
  group,
  authorizationAccepted,
  acceptedAuthorization,
  declinedAuthorization,
  ensureWristbands,
  submittedAddress,
  hasCompleteAddress,
  publicConfigKeys,
  queueWhatsapp,
  renderTemplate,
  wristbandConfig,
  formWindow,
  formWindows,
  parseConfiguredDate,
  publicBaseUrl,
  activatePendingWhatsapp,
  whatsappProviderConfigured,
  validateFormWindowPairs,
} from "./domain.mjs";
import {
  whatsappConfig,
  whatsappDailyStatus,
} from "./whatsapp-cloud.mjs";
export const handlers = new Map();
export const add = (names, cap, write, fn) => {
  for (const name of names.split(" ")) handlers.set(name, { cap, write, fn });
};
const ok = (message = "Atualizado.", extra = {}) => ({ message, ...extra });
const pub = new Set([
  "catalog",
  "search",
  "student_phone_check",
  "locations_catalog",
  "location_suggest",
  "city_verify",
  "district_verify",
  "cep_lookup",
  "register",
  "authorize",
  "decline_authorization",
  "contract",
  "guest_public",
  "fejef_catalog",
  "fejef_submit",
  "ticket_catalog",
  "ticket_search",
  "ticket_reserve",
  "ticket_receipt",
  "admission_list",
  "admission_verify",
  "family_view",
  "free_admission_list",
  "family_contract_pdf",
  "pre_registration_get",
  "pre_registration_complete",
]);
export async function dispatch(action, s, ctx, d = {}) {
  const h = handlers.get(action);
  if (!h) fail("Esta função ainda não tem implementação Node: " + action, 501);
  if (h.write !== ctx.write) fail("Método não permitido.", 405);
  if (!pub.has(action)) requireUser(ctx, h.cap, h.write);
  else if (h.cap) requireUser(ctx, h.cap, h.write);
  const out = await h.fn(s, ctx, d);
  return out;
}
add("catalog", "", false, (s, c) => catalog(s, c));
add("list", "", false, (s, c, d) => {
  if (!["students", "guests", "authorizations", "contracts"].includes(d.kind))
    fail("Tabela inválida.");
  const rows = listRows(s, d.kind, c, d),
    page = paginate(rows, d);
  const all = s.all(d.kind).filter((v) => Number(v.season) === c.season);
  const countPeople = (values) =>
    values.reduce(
      (n, v) => n + (d.kind === "guests" ? Number(v.quantity || 1) : 1),
      0,
    );
  const people = countPeople(rows),
    seasonPeople = countPeople(all);
  return {
    ...page,
    filtered: rows.length,
    ...(d.kind === "authorizations"
      ? {
          authorization_counts: {
            confirmed: rows.filter(authorizationAccepted)
              .length,
            review: rows.filter((v) => v.link_status === "review").length,
            declined: rows.filter((v) => v.link_status === "declined").length,
            students: new Set(
              rows
                .filter(authorizationAccepted)
                .map((v) => v.student_id),
            ).size,
          },
        }
      : {}),
    grand_total: all.length,
    people,
    total_people: seasonPeople,
    metrics: {
      records: rows.length,
      people,
      season_records: all.length,
      season_people: seasonPeople,
    },
  };
});
add("search", "", false, (s, c, d) => {
  if (clean(d.q, 180).length < 2 || !d.school_id || !d.class_id) return [];
  return s
    .all("students")
    .filter(
      (v) =>
        v.season === c.season &&
        v.class_id === Number(d.class_id) &&
        s.get("classes", v.class_id)?.school_id === Number(d.school_id) &&
        !Number(s.get("schools", Number(d.school_id))?.hidden) &&
        fold(v.name).includes(fold(d.q)),
    )
    .slice(0, 15)
    .map((v) => {
      // Só sinalizadores (sem expor dado cadastrado): a tela usa para saber
      // o que dá para reaproveitar, o que precisa mostrar e se a contratação
      // de fotos já pode acontecer.
      const auth = acceptedAuthorization(s, v.id);
      return {
        id: v.id,
        name: v.name,
        authorized: !!auth,
        declined: !!declinedAuthorization(s, v.id),
        has_registered_guardian: !!(
          String(v.guardian_name || "").trim() &&
          String(v.guardian_whatsapp || "").trim()
        ),
        has_registered_address:
          hasCompleteAddress(v) || hasCompleteAddress(auth),
        has_registered_cpf: !!String(auth?.cpf || "").trim(),
      };
    });
});
add("student_phone_check", "", false, (s, c, d) => {
  const r = duplicatePhone(
    s,
    c,
    d.whatsapp,
    c.user && can(c.user, "students") ? Number(d.exclude_id) : 0,
  );
  return {
    exists: !!r,
    message: r
      ? "Já existe uma inscrição de " +
        r.name +
        " com este WhatsApp. Se for você, fique tranquilo: já recebemos sua inscrição."
      : "",
  };
});
add("register", "", true, (s, c, d) => saveStudent(s, c, d, false));
add("save_student", "students", true, (s, c, d) => saveStudent(s, c, d, true));
add("staff_address", "", false, (s, c, d) => {
  requireUser(c, d.table === "fm_students" ? "students" : "guests");
  const r = scoped(
    s,
    d.table === "fm_students" ? "students" : "guests",
    Number(d.id),
    c,
  );
  return Object.fromEntries(
    ["street", "number", "district", "city", "state"].map((k) => [
      k,
      r[k] || "",
    ]),
  );
});
function redactContract(row, c) {
  if (!row || can(c.user, "finance")) return row;
  const { total, paid, entry_amount, ...safe } = row;
  return safe;
}
add("student_detail", "students", false, (s, c, d) => {
  const st = scoped(s, "students", Number(d.id), c);
  return {
    student: enrich(s, "students", st),
    authorization: can(c.user, "authorizations")
      ? s.all("authorizations").find((a) => a.student_id === st.id) || null
      : null,
    guests: can(c.user, "guests")
      ? s.all("guests").filter((a) => a.student_id === st.id)
      : [],
    contract: can(c.user, "photos")
      ? redactContract(
          s.all("contracts").find((a) => a.student_id === st.id) || null,
          c,
        )
      : null,
    history: s
      .all("activity")
      .filter(
        (a) =>
          a.season === c.season &&
          a.object_id === st.id &&
          a.object_type === "students",
      )
      .slice(-100)
      .reverse(),
    free_tickets: {
      ready: true,
      released: false,
      tickets: [],
      message: "Libere os convites após conferir a autorização.",
    },
  };
});
add("student_progress", "students", false, (s, c, d) => {
  const st = scoped(s, "students", Number(d.id), c),
    auth = can(c.user, "authorizations")
      ? acceptedAuthorization(s, st.id)
      : null,
    declined = can(c.user, "authorizations")
      ? declinedAuthorization(s, st.id)
      : null,
    wristband = s
      .all("wristbands")
      .find((v) => v.student_id === st.id && v.season === c.season),
    p = can(c.user, "photos")
      ? s.all("contracts").find((a) => a.student_id === st.id)
      : null;
  return {
    steps: [
      { label: "Inscrição", done: true, value: "Inscrito" },
      {
        label: "Autorização",
        done: !!auth,
        value: can(c.user, "authorizations")
          ? auth
            ? "Recebida"
            : declined
              ? "Recusada pelo responsável"
              : "Não recebida"
          : "Sem acesso",
      },
      {
        label: "Pulseiras gratuitas",
        done: !!wristband || !!auth,
        value: wristband?.holders?.every((h) => h.picked_up_at)
          ? "Retiradas"
          : wristband || auth
            ? "Liberadas para retirada"
            : "Aguardando autorização",
      },
      {
        label: "Fotos",
        done: !!p,
        value: p?.package_name || "Não contratadas",
      },
      {
        label: "Pagamento de fotos",
        done:
          can(c.user, "finance") && !!p && Number(p.paid) >= Number(p.total),
        value: can(c.user, "finance")
          ? p
            ? Number(p.paid) >= Number(p.total)
              ? "Quitado"
              : "Pendente"
            : "Sem contrato"
          : "Sem acesso",
      },
      {
        label: "Entrega",
        done: p?.delivery === "Entregue",
        value: p?.delivery || "Não se aplica",
      },
    ],
  };
});
function publicStudent(s, c, d, gate) {
  const kind = {
    authorization_open: "authorization",
    contracts_open: "contracts",
    guests_open: "guests",
    registration_open: "registration",
  }[gate];
  const window = kind ? formWindow(s, c.season, kind) : null;
  if (window ? !window.open : !catalog(s, c)[gate])
    fail(window?.message || "Este formulário está fechado.");
  const st = scoped(s, "students", Number(d.student_id), c);
  if (
    Number(s.get("schools", s.get("classes", st.class_id)?.school_id)?.hidden)
  )
    fail("Escola indisponível.");
  return st;
}
// Responsável reaproveitado ou digitado. Se a tela marcou "mesmo responsável"
// mas a inscrição não tem nome/WhatsApp, o erro manda preencher os campos
// visíveis em vez de apontar para campo escondido.
function guardianData(st, d, fallback = {}) {
  if (bool(d.use_registered_guardian)) {
    const guardian = clean(
        String(fallback.guardian || "").trim() || st.guardian_name,
        180,
      ),
      whatsappRaw = String(fallback.whatsapp || "").trim() || st.guardian_whatsapp;
    if (!guardian || !String(whatsappRaw || "").trim())
      fail(
        "Não encontramos nome e WhatsApp do responsável já cadastrados para este aluno. Desmarque “sou o mesmo responsável informado na inscrição” e preencha nome e WhatsApp nesta tela.",
      );
    return { guardian, whatsapp: phone(whatsappRaw) };
  }
  return {
    guardian: clean(d.guardian, 180, true),
    whatsapp: phone(d.whatsapp),
  };
}
add("authorize", "", true, (s, c, d) => {
  const st = publicStudent(s, c, d, "authorization_open"),
    terms = setting(s, "authorization_terms", c.season);
  if (!bool(d.responsible) || !clean(d.signature, 200))
    fail("Declare ser o responsável e assine com seu nome completo.");
  // Aceite só é exigido quando há condições publicadas para ler; condição
  // vazia não vira "li e aceito" de caixa vazia.
  if (String(terms || "").trim() && !bool(d.consent))
    fail("Leia e aceite as condições apresentadas.");
  if (acceptedAuthorization(s, st.id))
    fail("Já recebemos a autorização deste aluno.", 409);
  const reuseGuardian = bool(d.use_registered_guardian),
    { guardian, whatsapp } = guardianData(st, d),
    cpf = clean(d.cpf, 20);
  // CPF não existe no cadastro do aluno: o campo fica visível na tela mesmo
  // reaproveitando responsável/endereço.
  if (!cpf)
    fail("Informe o CPF do responsável, no campo CPF da etapa Responsável.");
  const row = s.add("authorizations", {
    student_id: st.id,
    season: c.season,
    guardian,
    ...submittedAddress(st, d),
    whatsapp,
    email: email(d.email || (reuseGuardian ? st.email : "")),
    cpf,
    signature: clean(d.signature, 200, true),
    accepted: 1,
    link_status: "confirmed",
    image_consent: bool(d.image_consent) ? 1 : 0,
    terms,
    created_at: now(),
  });
  const released = ensureWristbands(s, c, st);
  const confirmConfig = wristbandConfig(s, c.season),
    confirmClass = s.get("classes", st.class_id);
  queueWhatsapp(s, c, {
    event: "authorization_confirmed",
    student_id: st.id,
    to: row.whatsapp || st.guardian_whatsapp || "",
    body: renderTemplate(confirmConfig.authorization_confirmed_message_template, {
      ALUNO: st.name,
      RESPONSAVEL: row.guardian || st.guardian_name || "responsável",
      ESCOLA: confirmClass ? s.get("schools", confirmClass.school_id)?.name || "" : "",
      TURMA: confirmClass?.name || "",
      ANO: String(c.season),
    }),
    template: "authorization_confirmed_message_template",
    variables: {
      aluno: st.name,
      responsavel: row.guardian || "",
      escola: confirmClass ? s.get("schools", confirmClass.school_id)?.name || "" : "",
      turma: confirmClass?.name || "",
    },
    dedupe_key: "authorization_confirmed:" + c.season + ":" + st.id,
  });
  return ok("Autorização recebida. Pulseiras gratuitas liberadas.", {
    id: row.id,
    wristbands: released?.wristband || null,
    whatsapp_message_status: released?.message?.status || "",
    whatsapp_provider_configured: whatsappProviderConfigured(),
    group: group(
      setting(
        s,
        "group_pais_" + (/9/.test(s.get("classes", st.class_id)?.name) ? 9 : 3),
        c.season,
      ),
    ),
  });
});
add("decline_authorization", "", true, (s, c, d) => {
  const st = publicStudent(s, c, d, "authorization_open");
  if (!bool(d.responsible) || !clean(d.signature, 200))
    fail("Declare ser o responsável e assine com seu nome completo para registrar a recusa.");
  if (acceptedAuthorization(s, st.id))
    fail(
      "Já recebemos a autorização deste aluno. Para mudar essa decisão, fale com a equipe do Se Ligue.",
      409,
    );
  const existing = declinedAuthorization(s, st.id);
  if (existing)
    return ok(
      "A recusa já estava registrada. Obrigado por avisar — se mudar de ideia, é só voltar a esta página e autorizar.",
      { id: existing.id, declined: true, already: true },
    );
  const reuseGuardian = bool(d.use_registered_guardian);
  // Quem recusa é quem assina (pode ser outro responsável que não o da
  // inscrição); o WhatsApp reaproveitado só serve de contato para a equipe.
  let guardian = clean(d.guardian, 180) || clean(d.signature, 200, true),
    whatsapp = "";
  if (String(d.whatsapp || "").trim()) whatsapp = phone(d.whatsapp);
  else if (reuseGuardian && String(st.guardian_whatsapp || "").trim())
    whatsapp = phone(st.guardian_whatsapp);
  const row = s.add("authorizations", {
    student_id: st.id,
    season: c.season,
    guardian,
    whatsapp,
    email: "",
    cpf: "",
    street: "",
    number: "",
    district: "",
    city: "",
    state: "",
    address: "",
    signature: clean(d.signature, 200, true),
    accepted: 0,
    link_status: "declined",
    image_consent: 0,
    terms: "",
    declined_at: now(),
    created_at: now(),
  });
  audit(s, c, "autorizacao_recusada", "students", st.id);
  return ok(
    "Recusa registrada. Obrigado por avisar — sem a autorização, as pulseiras gratuitas e o pacote de fotos não são liberados. Se mudar de ideia, é só voltar a esta página e autorizar.",
    { id: row.id, declined: true },
  );
});
add("contract", "", true, (s, c, d) => {
  const st = publicStudent(s, c, d, "contracts_open"),
    p = scoped(s, "packages", Number(d.package_id), c),
    terms = setting(s, "contract_terms", c.season);
  if (!bool(p.active)) fail("Escolha um pacote de fotos disponível.");
  // Pacote só depois da autorização do responsável (regra da formatura).
  const auth = acceptedAuthorization(s, st.id);
  if (!auth)
    fail(
      declinedAuthorization(s, st.id)
        ? "A autorização deste aluno foi recusada pelo responsável, então o pacote de fotos não pode ser contratado. Se a decisão mudou, primeiro autorize a participação na página de autorização e depois volte aqui."
        : "Para contratar o pacote de fotos, primeiro o responsável precisa autorizar a participação do aluno na página de autorização. Depois da autorização, volte aqui para contratar.",
      403,
    );
  if (!bool(d.responsible) || !clean(d.signature, 200))
    fail("Declare ser o responsável e assine com seu nome completo.");
  if (String(terms || "").trim() && !bool(d.consent))
    fail("Leia e aceite as condições apresentadas.");
  if (s.all("contracts").some((v) => v.student_id === st.id && !v.removed_at))
    fail("Já existe contratação para este aluno.", 409);
  const reuseGuardian = bool(d.use_registered_guardian),
    { guardian, whatsapp } = guardianData(st, d, auth),
    cpf = clean(d.cpf || (reuseGuardian ? auth.cpf : ""), 20);
  if (!cpf)
    fail("Informe o CPF do responsável, no campo CPF da etapa Responsável.");
  const total = Number(p.price),
    entry = Number(p.entry_amount || 0),
    balance = Math.max(0, total - entry),
    balanceDue = setting(s, "photo_balance_due", c.season, "");
  const r = s.add("contracts", {
    student_id: st.id,
    season: c.season,
    guardian,
    cpf,
    whatsapp,
    email: email(d.email || (reuseGuardian ? auth.email || st.email : "")),
    signature: clean(d.signature, 200, true),
    ...submittedAddress(st, d, auth),
    package_id: p.id,
    package_name: p.name,
    total,
    paid: 0,
    entry_amount: entry,
    balance_due: balanceDue,
    production: "Não iniciado",
    delivery: "Pendente",
    attendance: "Não iniciado",
    notes: "",
    created_at: now(),
    terms,
    image_consent: bool(d.image_consent) ? 1 : 0,
  });
  const brl = (v) =>
    Number(v || 0).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
  return ok(
    `Contratação registrada. Este envio ainda não é o pagamento: entrada de ${brl(entry)} e saldo de ${brl(balance)}${balanceDue ? `, com vencimento do saldo em ${balanceDue.split("-").reverse().join("/")}` : ""}. A equipe vai orientar como pagar e confirmar o recebimento.`,
    {
      id: r.id,
      payment: { total, entry_amount: entry, balance, balance_due: balanceDue },
    },
  );
});
function guestSave(s, c, d, publicMode = false) {
  if (publicMode) publicStudent(s, c, d, "guests_open");
  else requireUser(c, "guests", true);
  const st = scoped(s, "students", Number(d.student_id), c),
    id = Number(d.id) || 0;
  if (id) scoped(s, "guests", id, c);
  const data = {
    student_id: st.id,
    season: c.season,
    name: clean(d.name, 180, true),
    whatsapp: phone(d.whatsapp),
    email: email(d.email),
    quantity: Math.max(1, Math.min(100, Number(d.quantity) || 1)),
    amount: Math.max(0, Number(d.amount) || 0),
    paid: bool(d.paid) ? 1 : 0,
    present: bool(d.present) ? 1 : 0,
    created_at: id ? s.get("guests", id).created_at : now(),
  };
  const r = id ? s.put("guests", id, { ...data, id }) : s.add("guests", data);
  return ok("Convidado cadastrado.", { id: r.id });
}
add("save_guest", "guests", true, (s, c, d) => guestSave(s, c, d));
add("guest_public", "", true, (s, c, d) => {
  if (d.guests) {
    let rows;
    try {
      rows = JSON.parse(d.guests);
    } catch {
      fail("Lista inválida.");
    }
    if (!Array.isArray(rows) || rows.length > 50) fail("Lista inválida.");
    for (const g of rows) guestSave(s, c, { ...d, ...g, id: 0 }, true);
    return ok("Convidados cadastrados.");
  }
  return guestSave(s, c, d, true);
});
add("guest_batch", "guests", true, (s, c, d) => {
  let rows;
  try {
    rows = JSON.parse(d.guests);
  } catch {
    fail("Lista inválida.");
  }
  if (!Array.isArray(rows) || rows.length > 50)
    fail("Informe até 50 convidados.");
  for (const g of rows) guestSave(s, c, { ...d, ...g, id: 0 });
  return ok(rows.length + " convidados cadastrados.");
});
add("guest_presence", "guests", true, (s, c, d) => {
  const r = scoped(s, "guests", Number(d.id), c);
  s.put("guests", r.id, { ...r, present: bool(d.present) ? 1 : 0 });
  return ok();
});
add(
  "save_photo save_photo_finance save_photo_production save_photo_delivery",
  "",
  true,
  (s, c, d) => {
    const cap = c.action === "save_photo_finance" ? "finance" : "photos";
    requireUser(c, cap, true);
    const r = scoped(s, "contracts", Number(d.id), c),
      fields =
        c.action === "save_photo_finance"
          ? ["paid", "due_date", "notes"]
          : c.action === "save_photo_production"
            ? ["production", "notes"]
            : c.action === "save_photo_delivery"
              ? ["delivery", "notes"]
              : [
                  "paid",
                  "due_date",
                  "production",
                  "delivery",
                  "attendance",
                  "notes",
                ];
    if (
      d.paid !== undefined &&
      (!Number.isFinite(Number(d.paid)) ||
        Number(d.paid) < 0 ||
        Number(d.paid) > Number(r.total))
    )
      fail("Pagamento inválido.");
    s.put("contracts", r.id, {
      ...r,
      ...Object.fromEntries(
        fields
          .filter((k) => d[k] !== undefined)
          .map((k) => [k, k === "paid" ? Number(d[k]) : clean(d[k], 5000)]),
      ),
    });
    audit(s, c, "contrato_atualizado", "contracts", r.id);
    return ok("Contrato atualizado.");
  },
);
add("save_package", "admin", true, (s, c, d) => {
  const id = Number(d.id) || 0;
  if (id) scoped(s, "packages", id, c);
  const price = Number(d.price),
    entry = Number(d.entry_amount || 0);
  if (
    !Number.isFinite(price) ||
    price < 0 ||
    !Number.isFinite(entry) ||
    entry < 0 ||
    entry > price
  )
    fail("Confira os valores do pacote.");
  const v = {
    name: clean(d.name, 180, true),
    description: clean(d.description, 5000),
    price,
    entry_amount: entry,
    active: bool(d.active) ? 1 : 0,
    season: c.season,
  };
  const r = id ? s.put("packages", id, { ...v, id }) : s.add("packages", v);
  return ok("Pacote salvo.", { id: r.id });
});
add("delete_package", "admin", true, (s, c, d) => {
  const r = scoped(s, "packages", Number(d.id), c);
  if (d.confirmation !== "EXCLUIR") fail("Digite EXCLUIR.");
  if (s.all("contracts").some((v) => v.package_id === r.id))
    fail(
      "Este pacote tem contratos. Desative-o para preservar o histórico.",
      409,
    );
  s.remove("packages", r.id);
  return ok("Pacote excluído.");
});
add("school_overview", "schools", false, (s, c) => ({
  season: c.season,
  students_visible: can(c.user, "students"),
  authorization_visible:
    can(c.user, "students") && can(c.user, "authorizations"),
  rows: schoolTotals(s, c).map((v) => ({ school_id: v.id, ...v })),
}));
add("school_comparison", "schools", false, (s, c, d) => {
  const compare = seasonOf(d.compare);
  if (compare === c.season) fail("Escolha outro ano.");
  return {
    season: c.season,
    compare,
    students_visible: can(c.user, "students"),
    authorization_visible:
      can(c.user, "students") && can(c.user, "authorizations"),
    current: schoolTotals(s, c),
    previous: schoolTotals(s, c, compare),
    previous_exists: !!s.get("seasons", compare),
  };
});
add("school_detail", "schools", false, (s, c, d) => {
  const school = s.get("schools", Number(d.school_id));
  if (!school) fail("Escola não encontrada.", 404);
  const seasonStudents = s
    .all("students")
    .filter((v) => v.season === c.season && !v.removed_at);
  const classes = s
    .all("classes")
    .filter((v) => v.school_id === school.id)
    .map((cl) => {
      const st = seasonStudents.filter((v) => v.class_id === cl.id),
        auth = st.filter((v) => isAuthorized(s, v.id)).length;
      return {
        ...cl,
        ...(can(c.user, "students") ? { students: st.length } : {}),
        ...(can(c.user, "authorizations") && can(c.user, "students")
          ? { authorized: auth, pending: st.length - auth }
          : {}),
      };
    });
  return {
    school,
    season: c.season,
    classes,
    totals: schoolTotals(s, c).find((v) => v.id === school.id),
    students_visible: can(c.user, "students"),
    authorization_visible:
      can(c.user, "students") && can(c.user, "authorizations"),
  };
});
add("save_school", "schools", true, (s, c, d) => {
  const id = Number(d.id) || 0;
  if (id && !s.get("schools", id)) fail("Escola não encontrada.", 404);
  const name = clean(d.name, 180, true);
  const normalized = (v) => fold(v).replace(/[^a-z0-9]/g, "");
  if (
    s
      .all("schools")
      .some((v) => normalized(v.name) === normalized(name) && v.id !== id)
  )
    fail(
      "Já existe uma escola com nome igual ou muito parecido nesta temporada. Confira a lista antes de criar outra.",
      409,
    );
  const r = id
    ? s.put("schools", id, { ...s.get("schools", id), name })
    : s.add("schools", { name, hidden: 0 });
  return ok("Escola salva.", { id: r.id });
});
add("save_class rename_class", "schools", true, (s, c, d) => {
  const id = Number(d.id) || 0,
    old = id ? s.get("classes", id) : null;
  if (id && !old) fail("Turma não encontrada.", 404);
  const school = old?.school_id || Number(d.school_id),
    name = clean(d.name, 100, true);
  const plan = schoolClassPlan(s, school, name, false);
  if (plan.counts.existing && (!old || fold(old.name) !== fold(name)))
    fail("Já existe turma semelhante.", 409);
  const r = id
    ? s.put("classes", id, { ...old, name })
    : s.add("classes", { school_id: school, name });
  return ok("Turma salva.", { id: r.id });
});
add("school_visibility", "schools", true, (s, c, d) => {
  const r = s.get("schools", Number(d.id));
  if (!r) fail("Escola não encontrada.", 404);
  s.put("schools", r.id, { ...r, hidden: bool(d.hidden) ? 1 : 0 });
  return ok();
});
add(
  "school_classes_preview school_classes_save",
  "schools",
  true,
  (s, c, d) => {
    const school = Number(d.school_id),
      plan = schoolClassPlan(s, school, d.names, bool(d.suggest));
    if (c.action === "school_classes_preview") return plan;
    if (d.digest !== plan.digest)
      fail("Os dados mudaram. Gere outra prévia.", 409);
    if (plan.counts.invalid) fail("Corrija os nomes inválidos.");
    const created = plan.rows
      .filter((v) => v.state === "new")
      .map((v) => s.add("classes", { school_id: school, name: v.name }).id);
    return ok(created.length + " turmas criadas.", { created });
  },
);
add("school_contacts", "schools", false, (s, c, d) => {
  if (!s.get("schools", Number(d.school_id)))
    fail("Escola não encontrada.", 404);
  const contacts = s.setting("school_contacts_" + Number(d.school_id), []);
  return { contacts, revision: digest(contacts) };
});
add("school_contacts_save", "schools", true, (s, c, d) => {
  const school = Number(d.school_id);
  if (!s.get("schools", school)) fail("Escola não encontrada.", 404);
  let contacts;
  try {
    contacts = JSON.parse(d.contacts);
  } catch {
    fail("Contatos inválidos.");
  }
  if (!Array.isArray(contacts) || contacts.length > 20)
    fail("Cadastre até 20 contatos.");
  const old = s.setting("school_contacts_" + school, []);
  if (d.revision !== digest(old)) fail("Contatos alterados. Recarregue.", 409);
  contacts = contacts.map((v) => ({
    id: clean(v.id, 40) || token().slice(0, 16),
    name: clean(v.name, 180, true),
    role: clean(v.role, 80),
    phone: v.phone ? phone(v.phone) : "",
    email: email(v.email),
  }));
  s.set("school_contacts_" + school, contacts);
  return ok("Contatos atualizados.");
});
add("school_notes_list", "schools", false, (s, c, d) => {
  const id = Number(d.school_id);
  if (!s.get("schools", id)) fail("Escola não encontrada.", 404);
  const all = s
      .all("school_notes")
      .filter((n) => n.school_id === id && n.season === c.season),
    rows = all
      .filter(
        (n) =>
          (d.state === "removed" ? !!n.removed_at : !n.removed_at) &&
          (!d.q || fold(n.body).includes(fold(d.q))),
      )
      .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
  return {
    ...paginate(rows, { ...d, page_size: 15 }),
    active: all.filter((n) => !n.removed_at).length,
    removed: all.filter((n) => n.removed_at).length,
    season: c.season,
  };
});
add("school_note_history", "schools", false, (s, c, d) => {
  const r = scoped(s, "school_notes", d.id, c);
  if (r.school_id !== Number(d.school_id))
    fail("Anotação não encontrada.", 404);
  return paginate(
    s
      .all("note_history")
      .filter((v) => v.note_id === r.id)
      .reverse(),
    { ...d, page_size: 15 },
  );
});
add(
  "school_note_save school_note_remove school_note_restore",
  "schools",
  true,
  (s, c, d) => {
    const school = Number(d.school_id);
    if (!s.get("schools", school)) fail("Escola não encontrada.", 404);
    const id = String(d.id),
      old = s.get("school_notes", id),
      revision = Number(d.revision),
      action =
        c.action === "school_note_remove"
          ? "removed"
          : c.action === "school_note_restore"
            ? "restored"
            : old
              ? "edited"
              : "created";
    if (!/^[a-f0-9]{32}$/.test(id)) fail("Identificador inválido.");
    if (old && (old.school_id !== school || old.season !== c.season))
      fail("Anotação não encontrada.", 404);
    if (old && old.revision !== revision)
      fail("A anotação mudou. Reabra a versão atual antes de editar.", 409);
    if (!old && (revision !== 0 || action !== "created"))
      fail("Anotação não encontrada.", 404);
    if (old?.removed_at && action === "edited")
      fail("Restaure a anotação primeiro.", 409);
    const actor = { id: c.user.id, name: c.user.name },
      v = {
        ...old,
        id,
        school_id: school,
        season: c.season,
        body:
          action === "created" || action === "edited"
            ? clean(d.body, 4000, true)
            : old.body,
        revision: revision + 1,
        created_at: old?.created_at || now(),
        created_by: old?.created_by || actor,
        updated_at: now(),
        updated_by: actor,
        removed_at:
          action === "removed"
            ? now()
            : action === "restored"
              ? ""
              : old?.removed_at || "",
      };
    s.put("school_notes", id, v);
    s.add("note_history", {
      note_id: id,
      action,
      revision: v.revision,
      actor,
      at: now(),
    });
    return ok("Anotação atualizada.", { note: v });
  },
);
add("school_activity_summary", "schools", false, (s, c, d) =>
  schoolSummary(s, Number(d.school_id), c.season),
);
add("graduation_calendar_list", "schools", false, (s, c, d) => ({
  events: s
    .all("calendar")
    .filter(
      (e) =>
        e.season === c.season &&
        !e.deleted_at &&
        (!d.school_id || e.school_id === Number(d.school_id)) &&
        (!d.from || e.end >= d.from) &&
        (!d.to || e.start <= d.to) &&
        (!d.type || e.type === d.type) &&
        (!d.status || e.status === d.status),
    )
    .map((e) => ({
      ...e,
      school_name: s.get("schools", e.school_id)?.name || "Geral",
    })),
}));
add(
  "graduation_calendar_save graduation_calendar_delete",
  "schools",
  true,
  (s, c, d) => {
    const id = d.id || token().slice(0, 32),
      old = s.get("calendar", id);
    if (d.id && !old) fail("Atividade não encontrada.", 404);
    if (old && old.season !== c.season)
      fail("Atividade de outra temporada.", 404);
    if (old && d.revision !== digest(old))
      fail("A atividade mudou. Reabra-a para editar.", 409);
    if (c.action.endsWith("delete")) {
      s.put("calendar", id, { ...old, deleted_at: now() });
      return ok("Atividade removida.");
    }
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(d.start) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(d.end) ||
      d.end < d.start
    )
      fail("Confira o período.");
    const school = d.school_id ? Number(d.school_id) : null;
    if (school && !s.get("schools", school)) fail("Escola inválida.");
    if (
      !["planned", "done", "cancelled"].includes(d.status) ||
      !["visit", "parents", "photos", "delivery", "other"].includes(d.type)
    )
      fail("Tipo ou situação inválidos.");
    const v = {
      id,
      season: c.season,
      title: clean(d.title, 180, true),
      start: d.start,
      end: d.end,
      time: clean(d.time, 5),
      type: d.type,
      status: d.status,
      school_id: school,
      location: clean(d.location, 300),
      contact: clean(d.contact, 300),
      notes: clean(d.notes, 5000),
      created_at: old?.created_at || now(),
      updated_at: now(),
      deleted_at: "",
    };
    s.put("calendar", id, v);
    return ok("Atividade salva.", { id, revision: digest(v) });
  },
);
// Include optimistic revisions only in responses, never in stored records.
const calendarRead = handlers.get("graduation_calendar_list").fn;
handlers.get("graduation_calendar_list").fn = (s, c, d) => {
  const r = calendarRead(s, c, d);
  r.events = r.events.map((e) => ({
    ...e,
    revision: digest(s.get("calendar", e.id)),
  }));
  return r;
};
add("season_select", "", true, (s, c, d) => {
  const year = seasonOf(d.year);
  if (!s.get("seasons", year)) fail("Temporada não cadastrada.");
  const session = s.get("sessions", c.sessionId);
  s.put("sessions", c.sessionId, { ...session, season: year });
  return ok("Temporada selecionada.", { season: year });
});
add("season_workspace", "schools", false, (s, c) => ({
  season: c.season,
  seasons: s.all("seasons").sort((a, b) => b.year - a.year),
}));
function seasonPlan(s, c, d) {
  const target = seasonOf(d.target);
  if (target <= c.season) fail("Escolha um ano posterior ao atual.");
  if (
    s.get("seasons", target) ||
    s.all("students").some((v) => v.season === target)
  )
    fail("A temporada já existe. Selecione-a para revisar.", 409);
  const packages = bool(d.copy_packages)
      ? s.all("packages").filter((v) => v.season === c.season && bool(v.active))
      : [],
    v = {
      source: c.season,
      target,
      schools: s.all("schools").length,
      classes: s.all("classes").length,
      packages,
      copy_packages: bool(d.copy_packages),
    };
  return { ...v, digest: digest(v) };
}
add("season_prepare_preview season_prepare_apply", "admin", true, (s, c, d) => {
  const plan = seasonPlan(s, c, d);
  if (c.action.endsWith("preview")) return plan;
  if (plan.digest !== d.digest)
    fail("Os dados mudaram. Confira uma nova prévia.", 409);
  s.put("seasons", plan.target, {
    id: plan.target,
    year: plan.target,
    archived: false,
    created_at: now(),
  });
  for (const p of plan.packages) {
    const { id, ...rest } = p;
    s.add("packages", { ...rest, season: plan.target, active: 0 });
  }
  for (const k of [
    "registration_open",
    "authorization_open",
    "contracts_open",
    "guests_open",
  ])
    setSetting(s, k, "0", plan.target);
  return ok(
    "Temporada preparada com formulários fechados e pacotes inativos.",
    { year: plan.target },
  );
});
add("season_create", "admin", true, (s, c, d) => {
  const y = seasonOf(d.year);
  if (!s.get("seasons", y))
    s.put("seasons", y, { id: y, year: y, archived: false });
  return ok("Temporada cadastrada.");
});
add("season_archive_change", "admin", true, (s, c, d) => {
  const r = s.get("seasons", c.season);
  if (!r) fail("Temporada não encontrada.", 404);
  if (!["archive", "restore"].includes(d.state)) fail("Ação inválida.");
  s.put("seasons", c.season, {
    ...r,
    archived: d.state === "archive",
    archive:
      d.state === "archive" ? { at: now(), by: publicUser(c.user) } : null,
  });
  for (const k of [
    "registration_open",
    "authorization_open",
    "contracts_open",
    "guests_open",
  ])
    setSetting(s, k, "0", c.season);
  return ok(
    "Temporada atualizada. Os formulários continuam fechados até revisão.",
  );
});
add("settings", "admin", false, (s, c) => ({
  settings: [
    ...s
      .all("settings")
      .filter((v) => !String(v.name || "").includes("smtp_password")),
    ...[
      "public_url",
      "registration_open",
      "authorization_open",
      "contracts_open",
      "guests_open",
      "authorization_terms",
      "contract_terms",
      "guest_price",
      "max_extra_guests",
      ...publicConfigKeys,
      "wristband_message_template",
    ].map((name) => ({
      name,
      value: setting(
        s,
        name,
        c.season,
        name === "public_url" ? c.publicUrl : "",
      ),
    })),
  ],
  packages: s.all("packages").filter((v) => v.season === c.season),
  users: s.all("users").map(publicUser),
  form_windows: formWindows(s, c.season),
  public_base_url_configured: !!publicBaseUrl(s, c.season, c.publicUrl),
  effective_public_base_url: publicBaseUrl(s, c.season, c.publicUrl),
  photo_setup: {
    season: c.season,
    active_packages: catalog(s, c).packages.length,
    terms_ready: !!setting(s, "contract_terms", c.season),
  },
}));
add(
  "save_site_settings save_event_settings save_settings",
  "admin",
  true,
  (s, c, d) => {
    if (c.action === "save_site_settings") {
      const u = new URL(d.public_url);
      if (u.protocol !== "https:" && u.hostname !== "localhost")
        fail("Use endereço HTTPS.");
      s.set("public_url", u.href.replace(/\/$/, ""));
      const activated = activatePendingWhatsapp(s, c.publicUrl);
      return ok(
        "Configurações salvas." +
          (activated
            ? ` ${activated} mensagem(ns) pendente(s) liberada(s) para a fila.`
            : ""),
        { activated },
      );
    } else {
      validateFormWindowPairs(s, c.season, d);
          // Trava das condições: formulário de autorização/contratação aberto
      // exige condições publicadas — nem abrir sem texto, nem apagar o texto
      // com o formulário aberto (família não aceita caixa vazia).
      const resulting = (k) =>
          d[k] !== undefined ? d[k] : setting(s, k, c.season, ""),
        resultingOpen = (k) =>
          d[k] !== undefined
            ? bool(d[k])
            : setting(s, k, c.season, "0") === "1";
      if (
        resultingOpen("authorization_open") &&
        !clean(resulting("authorization_terms"), 15000)
      )
        fail(
          "Preencha as condições da autorização antes de abrir ou manter o formulário aberto.",
        );
      if (
        resultingOpen("contracts_open") &&
        (!catalog(s, c).packages.length ||
          !clean(resulting("contract_terms"), 15000))
      )
        fail("Revise os pacotes ativos e as condições antes de abrir.");
      for (const k of [
        "registration_open",
        "authorization_open",
        "contracts_open",
        "guests_open",
        "authorization_terms",
        "contract_terms",
        "guest_price",
        "max_extra_guests",
        ...publicConfigKeys,
        "wristband_message_template",
      ])
        if (d[k] !== undefined) {
          if (
            k.endsWith("_open") &&
            s.get("seasons", c.season)?.archived &&
            bool(d[k])
          )
            fail("Restaure a temporada antes de abrir formulários.", 409);
          if (
            (k.endsWith("_deadline") || k.endsWith("_opens_at")) &&
            clean(d[k], 60) &&
            parseConfiguredDate(d[k]) === null
          )
            fail("Confira as datas e prazos informados.");
          setSetting(
            s,
            k,
            k.endsWith("_open") ? (bool(d[k]) ? "1" : "0") : clean(d[k], 15000),
            c.season,
          );
        }
    }
    return ok("Configurações salvas.");
  },
);
add("site_overview", "", false, (s, c) => {
  const metrics = [];
  if (can(c.user, "students"))
    metrics.push({
      label: "Alunos inscritos",
      value: s.all("students").filter((v) => v.season === c.season).length,
      href: "alunos.php",
    });
  if (can(c.user, "students") && can(c.user, "authorizations"))
    metrics.push({
      label: "Alunos sem autorização",
      value: s
        .all("students")
        .filter((v) => v.season === c.season && !isAuthorized(s, v.id)).length,
      href: "alunos.php?authorization=pending",
    });
  const out = { graduation: { season: c.season, metrics } };
  if (c.user.role === "admin") {
    out.fejef = {
      ready: true,
      year: s.setting("fejef", defaults.fejef).year,
      metrics: ["volunteer", "visitor"].map((kind) => ({
        label: kind === "volunteer" ? "Voluntários" : "Visitantes",
        value: s
          .all("fejef_entries")
          .filter((v) => v.kind === kind && !v.deleted_at).length,
        href: "#fejef-" + (kind === "volunteer" ? "volunteers" : "visitors"),
      })),
    };
    out.study = {
      ready: true,
      metrics: [
        {
          label: "Questões publicadas",
          value: s.all("study_items").filter((v) => v.status === "published")
            .length,
          href: "#university",
        },
      ],
    };
  }
  return out;
});
add("panel_search", "", false, (s, c, d) => {
  const q = fold(clean(d.q, 180));
  if (q.length < 2) return { groups: [] };
  const groups = [];
  if (can(c.user, "schools")) {
    groups.push(
      {
        label: "Escolas",
        rows: s
          .all("schools")
          .filter((v) => fold(v.name).includes(q))
          .slice(0, 6)
          .map((v) => ({ ...v, href: "#schools/" + v.id + "/summary" })),
      },
      {
        label: "Turmas",
        rows: s
          .all("classes")
          .filter((v) => fold(v.name).includes(q))
          .slice(0, 6)
          .map((v) => ({
            ...v,
            description: s.get("schools", v.school_id)?.name,
            href: "#schools/" + v.school_id + "/classes",
          })),
      },
    );
  }
  for (const [kind, label, file] of [
    ["students", "Alunos", "alunos"],
    ["guests", "Convidados", "convidados"],
    ["authorizations", "Autorizações", "autorizacoes"],
  ])
    if (can(c.user, kind))
      groups.push({
        label,
        rows: listRows(s, kind, c, { q: d.q })
          .slice(0, 6)
          .map((v) => ({
            id: v.id,
            name: v.name || v.guardian,
            description: v.school_name + " · " + v.class_name,
            href:
              file +
              ".php?season=" +
              c.season +
              "&q=" +
              encodeURIComponent(v.name || v.guardian) +
              (kind === "students" ? "&detail=" + v.id : ""),
          })),
      });
  return { groups, season: c.season };
});
add("tags_list", "students", false, (s, c) => ({
  tags: setting(s, "tags", c.season, []).map((name) => ({ name })),
}));
add("tag_create", "students", true, (s, c, d) => {
  const name = clean(d.name, 160, true);
  if (name.includes(",")) fail("Crie uma etiqueta por vez.");
  const tags = setting(s, "tags", c.season, []);
  if (!tags.includes(name)) tags.push(name);
  setSetting(s, "tags", tags, c.season);
  return ok("Etiqueta criada.", { tags: tags.map((name) => ({ name })) });
});
add("profile", "", false, (s, c) => publicUser(c.user));
add("profile_save", "", true, (s, c, d) => {
  const u = s.get("users", c.user.id);
  s.put("users", u.id, {
    ...u,
    name: clean(d.name, 180, true),
    email: email(d.email, true),
  });
  return ok("Perfil atualizado.");
});
add("password_change", "", true, (s, c, d) => {
  const u = s.get("users", c.user.id);
  if (!passwordVerify(d.current_password, u.password))
    fail("Senha atual incorreta.");
  s.put("users", u.id, { ...u, password: passwordHash(d.new_password) });
  for (const sess of s.all("sessions"))
    if (sess.user_id === u.id && sess.id !== c.sessionId)
      s.remove("sessions", sess.id);
  return ok("Senha alterada e outras sessões encerradas.");
});
add("sessions", "", false, (s, c) =>
  s
    .all("sessions")
    .filter((v) => v.user_id === c.user.id)
    .map((v) => ({
      current: v.id === c.sessionId,
      created_at: v.created_at,
      last_seen: v.created_at,
      agent: v.agent,
    })),
);
add("revoke_sessions", "", true, (s, c) => {
  for (const v of s.all("sessions"))
    if (v.user_id === c.user.id && v.id !== c.sessionId)
      s.remove("sessions", v.id);
  return ok("Outras sessões encerradas.");
});
add(
  "save_user update_user delete_user session_admin_revoke",
  "admin",
  true,
  (s, c, d) => {
    const id = Number(d.id) || 0,
      u = id ? s.get("users", id) : null;
    if (id && !u) fail("Usuário não encontrado.", 404);
    if (
      id === c.user.id &&
      ["delete_user", "session_admin_revoke"].includes(c.action)
    )
      fail("Use seu perfil para encerrar sua sessão.");
    if (
      u?.role === "admin" &&
      (c.action === "delete_user" ||
        (d.role && d.role !== "admin") ||
        d.active === "0") &&
      s.all("users").filter((v) => v.role === "admin" && v.active).length <= 1
    )
      fail("Mantenha um administrador ativo.");
    if (c.action === "delete_user") s.remove("users", id);
    else if (c.action !== "session_admin_revoke") {
      const data = {
        ...u,
        name: clean(d.name, 180, true),
        email: email(d.email, true),
        role: roles[d.role] ? d.role : "leitura",
        active: d.active === undefined ? 1 : bool(d.active) ? 1 : 0,
        password: d.password ? passwordHash(d.password) : u?.password,
      };
      if (!data.password) fail("Informe uma senha inicial.");
      if (
        s
          .all("users")
          .some((v) => fold(v.email) === fold(data.email) && v.id !== id)
      )
        fail("E-mail já cadastrado.", 409);
      if (id) s.put("users", id, { ...data, id });
      else s.add("users", data);
    }
    if (id)
      for (const sess of s.all("sessions"))
        if (sess.user_id === id) s.remove("sessions", sess.id);
    return ok("Acesso atualizado.");
  },
);

add("graduation_overview", "dashboard", false, (s, c) => {
  const allowed = (cap) => can(c.user, cap),
    year = c.season;
  const students = s
    .all("students")
    .filter((v) => v.season === year && !v.removed_at);
  const authorized =
    allowed("authorizations") && allowed("students")
      ? students.filter((v) => isAuthorized(s, v.id)).length
      : null;
  const contracts = allowed("photos")
    ? s.all("contracts").filter((v) => v.season === year && !v.removed_at)
    : [];
  const auths = allowed("authorizations")
    ? s.all("authorizations").filter((v) => v.season === year && !v.removed_at)
    : [];
  const guests = allowed("guests")
    ? s.all("guests").filter((v) => v.season === year && !v.removed_at)
    : [];
  const metric = (key, label, value, href) => ({ key, label, value, href });
  const metrics = [];
  if (allowed("students"))
    metrics.push(
      metric("students", "Alunos inscritos", students.length, "alunos.php"),
    );
  if (authorized !== null)
    metrics.push(
      metric(
        "authorized",
        "Alunos autorizados",
        authorized,
        "alunos.php?authorization=received",
      ),
    );
  if (allowed("guests"))
    metrics.push(
      metric(
        "guests",
        "Convidados",
        guests.reduce((n, v) => n + Number(v.quantity || 1), 0),
        "convidados.php",
      ),
    );
  if (allowed("photos"))
    metrics.push(
      metric("photos", "Contratos de fotos", contracts.length, "#contracts"),
    );
  const tasks = [];
  if (authorized !== null)
    tasks.push(
      metric(
        "authorization",
        "Alunos sem autorização confirmada",
        students.length - authorized,
        "alunos.php?authorization=pending",
      ),
    );
  if (allowed("authorizations"))
    tasks.push(
      metric(
        "review",
        "Registros de autorização para conferir",
        auths.filter((v) => v.link_status === "review").length,
        "autorizacoes.php?link_status=review",
      ),
    );
  if (allowed("guests")) {
    const wristbands = s
      .all("wristbands")
      .filter((v) => v.season === year);
    tasks.push(
      metric(
        "wristbands",
        "Pulseiras liberadas e ainda não retiradas",
        wristbands.filter((v) => !v.holders?.every((h) => h.picked_up_at)).length,
        "#graduation-ops",
      ),
    );
  }
  if (allowed("photos"))
    tasks.push(
      metric(
        "delivery",
        "Contratos com entrega pendente",
        contracts.filter((v) => fold(v.delivery) !== "entregue").length,
        "#contracts",
      ),
    );
  const finance =
    allowed("finance") && allowed("photos")
      ? {
          total: contracts.reduce((n, v) => n + Number(v.total || 0), 0),
          paid: contracts.reduce((n, v) => n + Number(v.paid || 0), 0),
          outstanding: contracts.reduce(
            (n, v) =>
              n + Math.max(0, Number(v.total || 0) - Number(v.paid || 0)),
            0,
          ),
        }
      : null;
  if (finance)
    tasks.push(
      metric(
        "payment",
        "Contratos com saldo a receber",
        contracts.filter((v) => Number(v.total || 0) > Number(v.paid || 0))
          .length,
        "#finance",
      ),
    );
  const schoolMap = new Map(s.all("schools").map((v) => [v.id, v]));
  const classes = new Map(s.all("classes").map((v) => [v.id, v]));
  const schoolRows = new Map();
  if (allowed("schools") && allowed("students"))
    for (const st of students) {
      const sc = schoolMap.get(classes.get(st.class_id)?.school_id);
      if (!sc) continue;
      if (!schoolRows.has(sc.id))
        schoolRows.set(sc.id, {
          id: sc.id,
          name: sc.name,
          students: 0,
          ...(authorized !== null ? { authorized: 0, pending: 0 } : {}),
        });
      const row = schoolRows.get(sc.id);
      row.students++;
      if (authorized !== null) {
        if (isAuthorized(s, st.id)) row.authorized++;
        else row.pending++;
      }
    }
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const calendar = allowed("schools")
    ? s
        .all("calendar")
        .filter(
          (v) =>
            v.season === year &&
            !v.removed_at &&
            (v.end || v.start) >= today &&
            ![
              "cancelado",
              "cancelled",
              "canceled",
              "done",
              "realizada",
            ].includes(fold(v.status)),
        )
        .sort(
          (a, b) =>
            String(a.start).localeCompare(String(b.start)) ||
            String(a.time || "").localeCompare(String(b.time || "")),
        )
        .slice(0, 5)
        .map((v) => ({
          id: v.id,
          title: v.title,
          start: v.start,
          time: v.time,
          school: schoolMap.get(v.school_id)?.name || "",
          type: v.type,
        }))
    : null;
  // Blocos da página inicial da formatura: só contadores reais das coleções
  // existentes, cada um gated pela permissão da tela correspondente.
  const uploads = allowed("students")
    ? s.all("plaquinha_uploads").filter((v) => v.season === year && !v.removed_at)
    : [];
  const preRegs = allowed("students")
    ? s.all("pre_registrations").filter((v) => v.season === year && !v.removed_at)
    : [];
  const messages = allowed("admin")
    ? s.all("whatsapp_queue").filter((v) => v.season === year && !v.cancelled_at)
    : [];
  const byStatus = (rows, status) => rows.filter((v) => v.status === status).length;
  const contractedIds = new Set(contracts.map((v) => v.student_id));
  const home = {
    students: allowed("students")
      ? {
          total: students.length,
          schools: [...schoolMap.values()]
            .filter((v) => !v.removed_at)
            .map((v) => ({ id: v.id, name: v.name }))
            .sort((a, b) => String(a.name).localeCompare(String(b.name), "pt-BR")),
        }
      : null,
    pre_registration: allowed("students")
      ? {
          pending_review: byStatus(uploads, "pending_review"),
          approved: byStatus(uploads, "approved"),
          awaiting_student: byStatus(preRegs, "awaiting_student"),
          completed: byStatus(preRegs, "completed"),
        }
      : null,
    authorizations:
      authorized !== null
        ? {
            authorized,
            waiting: students.length - authorized,
            review: auths.filter((v) => v.link_status === "review").length,
            declined: auths.filter(
              (v) =>
                v.link_status === "declined" &&
                (!v.student_id || !isAuthorized(s, v.student_id)),
            ).length,
          }
        : null,
    messages: allowed("admin")
      ? (() => {
          const config = whatsappConfig(),
            daily = whatsappDailyStatus(s.all("whatsapp_queue"), config);
          return {
            queued: byStatus(messages, "queued"),
            sending: byStatus(messages, "sending"),
            pending_configuration: byStatus(messages, "pending_configuration"),
            missing_phone: byStatus(messages, "missing_phone"),
            failed: byStatus(messages, "failed"),
            sent: byStatus(messages, "sent"),
            delivered: byStatus(messages, "delivered"),
            read: byStatus(messages, "read"),
            opted_out: byStatus(messages, "opted_out"),
            held_by_daily_limit: messages.filter(
              (v) => v.status === "queued" && v.hold_reason === "daily_unique_limit",
            ).length,
            daily_unique_limit: daily.daily_unique_limit,
            unique_sent_24h: daily.unique_sent_24h,
            public_base_url_configured: !!publicBaseUrl(s, year, c.publicUrl),
            whatsapp_provider_configured: config.configured,
          };
        })()
      : null,
    photos: allowed("photos")
      ? {
          contracts: contracts.length,
          awaiting_contract:
            authorized !== null
              ? students.filter(
                  (v) => isAuthorized(s, v.id) && !contractedIds.has(v.id),
                ).length
              : null,
          finance,
        }
      : null,
  };
  return {
    season: year,
    home,
    metrics,
    tasks,
    finance,
    schools: [...schoolRows.values()].sort(
      (a, b) => (b.pending || 0) - (a.pending || 0) || b.students - a.students,
    ),
    calendar,
    authorization_records: allowed("authorizations")
      ? {
          total: auths.length,
          review: auths.filter((v) => v.link_status === "review").length,
          declined: auths.filter((v) => v.link_status === "declined").length,
        }
      : null,
    permissions: {
      schools: allowed("schools"),
      students: allowed("students"),
      photos: allowed("photos"),
    },
    updated_at: now(),
  };
});
