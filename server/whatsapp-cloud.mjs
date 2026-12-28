// Integração oficial com a WhatsApp Cloud API (Meta), direto, sem BSP.
//
// Regras de segurança desta integração:
// - Credenciais só vêm de variáveis de ambiente do servidor. Nada de token,
//   segredo ou número real no código, no banco de configurações ou no painel
//   (o painel só mostra ids mascarados).
// - Sem WHATSAPP_ACCESS_TOKEN + WHATSAPP_PHONE_NUMBER_ID a integração fica
//   pausada: a fila continua guardando as mensagens e nada é enviado,
//   exatamente como antes desta integração existir.
// - O envio usa templates de utilidade aprovados na Meta (pt_BR). Os textos
//   editáveis do painel continuam sendo a prévia guardada na fila; o texto
//   que a família recebe é o do template aprovado (ver WHATSAPP_TEMPLATES e
//   docs/WHATSAPP-CLOUD-API.md). Editar o texto no painel NÃO muda o template
//   na Meta — para mudar o texto enviado é preciso aprovar um template novo.
// - Logs nunca carregam telefone, nome ou corpo de mensagem.

import { createHmac, timingSafeEqual } from "node:crypto";
import { now } from "./security.mjs";

export const WHATSAPP_TEMPLATE_LANGUAGE = "pt_BR";
// Conta nova/sem verificação de negócio na Meta: 250 contatos únicos por
// janela móvel de 24h. O limite é configurável porque sobe com a verificação
// e com o uso (1.000 → 10.000 → 100.000 → ilimitado).
export const WHATSAPP_DEFAULT_DAILY_UNIQUE_LIMIT = 250;
const DAY_MS = 24 * 3600000;

// Templates de utilidade (categoria UTILITY) para cadastrar/aprovar no
// WhatsApp Manager, em pt_BR, com estes nomes exatos. `body` é o texto de
// cadastro na Meta ({{1}}, {{2}}... na ordem de `params`). `button`, quando
// existe, é botão de URL dinâmica: no cadastro, a URL é
// "<endereço público do site>/{{1}}" e o envio manda o caminho da página
// (ex.: "inscricao?season=2027&pre=TOKEN") como sufixo.
export const WHATSAPP_TEMPLATES = {
  pre_registration_message_template: {
    name: "forma_pre_cadastro_aluno",
    label: "Pré-cadastro · número do aluno",
    category: "UTILITY",
    language: WHATSAPP_TEMPLATE_LANGUAGE,
    body: "Olá, {{1}}! Aqui é da Forma Se Ligue. Fizemos a sua foto na escola ({{2}} · {{3}}) e esse já foi o seu pré-cadastro na formatura, que é gratuita. Toque no botão para completar o seu cadastro.",
    params: ["aluno", "escola", "turma"],
    button: { text: "Completar cadastro", url_suffix_param: "link_path" },
  },
  pre_registration_guardian_message_template: {
    name: "forma_pre_cadastro_responsavel",
    label: "Pré-cadastro · número do responsável",
    category: "UTILITY",
    language: WHATSAPP_TEMPLATE_LANGUAGE,
    body: "Olá! Aqui é da Forma Se Ligue, sobre a formatura de {{1}} ({{2}} · {{3}}), que é gratuita. Fizemos a foto dele(a) na escola e esse já foi o pré-cadastro. Toque no botão para completar o cadastro ou encaminhe o link para o aluno.",
    params: ["aluno", "escola", "turma"],
    button: { text: "Completar cadastro", url_suffix_param: "link_path" },
  },
  student_completed_message_template: {
    name: "forma_cadastro_concluido",
    label: "Confirmação da inscrição do aluno",
    category: "UTILITY",
    language: WHATSAPP_TEMPLATE_LANGUAGE,
    body: "Pronto, {{1}}! Aqui é da Forma Se Ligue: seu cadastro na formatura foi concluído. Agora falta só o seu responsável autorizar a sua participação. A gente avisa ele(a) por aqui também, você não precisa encaminhar nada.",
    params: ["aluno"],
    button: null,
  },
  guardian_authorization_message_template: {
    name: "forma_autorizacao_responsavel",
    label: "Solicitação de autorização ao responsável",
    category: "UTILITY",
    language: WHATSAPP_TEMPLATE_LANGUAGE,
    body: "Olá, {{1}}! Aqui é da Forma Se Ligue. {{2}} ({{3}} · {{4}}) fez a inscrição na formatura, que é gratuita. Para validar a inscrição, toque no botão e preencha a autorização.",
    params: ["responsavel", "aluno", "escola", "turma"],
    button: { text: "Autorizar participação", url_suffix_param: "link_path" },
  },
  authorization_confirmed_message_template: {
    name: "forma_autorizacao_confirmada",
    label: "Confirmação da autorização",
    category: "UTILITY",
    language: WHATSAPP_TEMPLATE_LANGUAGE,
    body: "Autorização confirmada, {{1}}! Aqui é da Forma Se Ligue: a participação de {{2}} na formatura está validada. Em breve avisamos por aqui sobre a retirada das pulseiras gratuitas.",
    params: ["responsavel", "aluno"],
    button: null,
  },
  wristband_message_template: {
    name: "forma_retirada_pulseiras",
    label: "Retirada das pulseiras",
    category: "UTILITY",
    language: WHATSAPP_TEMPLATE_LANGUAGE,
    body: "Olá, {{1}}! Aqui é da Forma Se Ligue. A autorização de {{2}} ({{3}} · {{4}}) foi confirmada e as pulseiras gratuitas do aluno, do pai e da mãe já estão liberadas para retirada em {{5}}. Horário: {{6}}. Prazo: {{7}}. Se o prazo passar, as pulseiras dos pais passam a ser pagas.",
    params: [
      "responsavel",
      "aluno",
      "escola",
      "turma",
      "local",
      "horario",
      "prazo_formatado",
    ],
    button: null,
  },
};
// A fila guarda `template` com a chave do painel, exceto a pulseira, que
// historicamente guarda o nome do evento. O evento também resolve, para
// linhas antigas ou futuras sem a chave.
const templateKeyByEvent = {
  pre_registration: "pre_registration_message_template",
  student_completed: "student_completed_message_template",
  guardian_authorization: "guardian_authorization_message_template",
  authorization_confirmed: "authorization_confirmed_message_template",
  wristband_pickup: "wristband_message_template",
};
export function whatsappTemplateFor(row) {
  const key = WHATSAPP_TEMPLATES[row?.template]
    ? row.template
    : templateKeyByEvent[row?.event];
  return key ? { key, ...WHATSAPP_TEMPLATES[key] } : null;
}

const cleanEnv = (v) => String(v ?? "").trim();
export function whatsappConfig(env = process.env) {
  const accessToken = cleanEnv(env.WHATSAPP_ACCESS_TOKEN),
    phoneNumberId = cleanEnv(env.WHATSAPP_PHONE_NUMBER_ID),
    wabaId = cleanEnv(env.WHATSAPP_WABA_ID),
    apiVersion = cleanEnv(env.WHATSAPP_API_VERSION) || "v21.0",
    webhookVerifyToken = cleanEnv(env.WHATSAPP_WEBHOOK_VERIFY_TOKEN),
    appSecret = cleanEnv(env.WHATSAPP_APP_SECRET),
    graphBaseUrl = (
      cleanEnv(env.WHATSAPP_GRAPH_BASE_URL) || "https://graph.facebook.com"
    ).replace(/\/+$/, ""),
    dailyUniqueLimit =
      Number(env.WHATSAPP_DAILY_UNIQUE_LIMIT) > 0
        ? Math.floor(Number(env.WHATSAPP_DAILY_UNIQUE_LIMIT))
        : WHATSAPP_DEFAULT_DAILY_UNIQUE_LIMIT;
  const missing = [];
  if (!accessToken) missing.push("WHATSAPP_ACCESS_TOKEN");
  if (!phoneNumberId) missing.push("WHATSAPP_PHONE_NUMBER_ID");
  return {
    accessToken,
    phoneNumberId,
    wabaId,
    apiVersion,
    webhookVerifyToken,
    appSecret,
    graphBaseUrl,
    dailyUniqueLimit,
    missing,
    // Envio só com token + número. WABA/verify/secret completam a operação
    // (webhook e conferência), mas não travam o envio sozinhos.
    configured: missing.length === 0,
  };
}
export const whatsappProviderConfigured = (env = process.env) =>
  whatsappConfig(env).configured;

export function maskId(value) {
  const v = cleanEnv(value);
  if (!v) return "";
  if (v.length <= 4) return "••••";
  return "••••" + v.slice(-4);
}
// Estado seguro para o painel: nunca devolve token/segredo, só presença e
// ids mascarados.
export function whatsappIntegrationStatus(config = whatsappConfig()) {
  return {
    provider: "whatsapp_cloud_api",
    configured: config.configured,
    missing: config.missing,
    api_version: config.apiVersion,
    phone_number_id_masked: maskId(config.phoneNumberId),
    waba_id_masked: maskId(config.wabaId),
    waba_configured: !!config.wabaId,
    webhook_verify_token_configured: !!config.webhookVerifyToken,
    app_secret_configured: !!config.appSecret,
    daily_unique_limit: config.dailyUniqueLimit,
    webhook_path: "webhooks/whatsapp",
    templates: Object.entries(WHATSAPP_TEMPLATES).map(([key, t]) => ({
      key,
      name: t.name,
      label: t.label,
      category: t.category,
      language: t.language,
      body: t.body,
      params: t.params,
      button: t.button ? { text: t.button.text } : null,
    })),
  };
}

// Números da fila são nacionais (DDD + número). A Cloud API quer E.164 sem
// "+": 55 + DDD + número. Devolve null para número que não dá para enviar.
export function normalizeWhatsappNumber(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (/^55\d{10,11}$/.test(digits)) return digits;
  if (/^\d{10,11}$/.test(digits)) return "55" + digits;
  return null;
}
// Parâmetro de template na Meta: sem quebra de linha, sem tab, sem 4+
// espaços seguidos e nunca vazio.
export function templateParam(value) {
  const text = String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1024);
  return text || "—";
}
function formatPrazo(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (/^\d{2}\/\d{2}\/\d{4}/.test(raw)) return raw;
  const at = Date.parse(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(raw)
      ? raw + (raw.length === 16 ? ":00" : "") + "-03:00"
      : raw,
  );
  if (Number.isNaN(at)) return raw;
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(new Date(at))
    .replace(",", " às");
}
// Linhas antigas da fila podem não ter escola/turma/prazo formatado nas
// variáveis; completa a partir do aluno quando a coleção está carregada.
function enrichedVariables(s, row) {
  const variables = { ...(row.variables || {}) };
  if (!variables.prazo_formatado && variables.prazo)
    variables.prazo_formatado = formatPrazo(variables.prazo);
  if (s && row.student_id && (!variables.escola || !variables.turma)) {
    try {
      const student = s.get("students", row.student_id),
        cl = student ? s.get("classes", student.class_id) : null,
        sc = cl ? s.get("schools", cl.school_id) : null;
      if (!variables.aluno && student?.name) variables.aluno = student.name;
      if (!variables.responsavel && student?.guardian_name)
        variables.responsavel = student.guardian_name;
      if (!variables.turma && cl?.name) variables.turma = cl.name;
      if (!variables.escola && sc?.name) variables.escola = sc.name;
    } catch {
      // Coleção fora do escopo: segue com o que a linha já guarda.
    }
  }
  return variables;
}
export function buildTemplateMessage(row, s = null) {
  const template = whatsappTemplateFor(row);
  if (!template) return null;
  const to = normalizeWhatsappNumber(row.to);
  if (!to) return null;
  const variables = enrichedVariables(s, row),
    components = [
      {
        type: "body",
        parameters: template.params.map((key) => ({
          type: "text",
          text: templateParam(variables[key]),
        })),
      },
    ];
  const suffix = template.button
    ? String(variables[template.button.url_suffix_param] || "").replace(
        /^\/+/,
        "",
      )
    : "";
  if (template.button && suffix)
    components.push({
      type: "button",
      sub_type: "url",
      index: "0",
      parameters: [{ type: "text", text: suffix }],
    });
  return {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to,
    type: "template",
    template: {
      name: template.name,
      language: { code: template.language },
      components,
    },
  };
}

// Erros da Graph API: transitório tenta de novo com espera crescente;
// permanente para e mostra motivo legível para a equipe agir.
const transientCodes = new Set([
  4, // limite de chamadas do app
  17, // limite de chamadas do usuário
  32, // limite de chamadas da página/conta
  613, // limite de chamadas
  80007, // limite de taxa da conta WhatsApp
  130429, // limite de vazão (throughput)
  131056, // limite de pares (mesmo remetente/destinatário)
  133016, // limite de registro
  368, // temporariamente bloqueado por política
]);
const permanentMessages = {
  100: "A Meta recusou um parâmetro da mensagem. Confira o template aprovado e os dados da fila.",
  190: "Token de acesso inválido ou expirado. Gere um token novo na Meta e atualize WHATSAPP_ACCESS_TOKEN no servidor.",
  131026: "Número não recebe WhatsApp (não existe, sem WhatsApp ou bloqueado). Confira o número com a família.",
  131030: "Número fora da lista de teste da Meta. Em modo de teste, só números cadastrados recebem; para produção, conclua a configuração do número na Meta.",
  131047: "Fora da janela de 24h e o template não pôde ser usado. Confira se o template está aprovado.",
  131051: "Tipo de mensagem não suportado para este destinatário.",
  131052: "A Meta não conseguiu baixar a mídia da mensagem.",
  132000: "Quantidade de parâmetros diferente do template aprovado na Meta. Confira o template cadastrado.",
  132001: "Template não existe ou não está aprovado neste idioma na Meta. Cadastre/aprove o template antes de enviar.",
  132005: "Texto do template longo demais para a Meta.",
  132007: "Template recusado por política da Meta. Revise o texto do template.",
  132012: "Parâmetro do template em formato inválido para a Meta.",
  132015: "Template pausado pela Meta por baixa qualidade. Aguarde a liberação ou revise o texto.",
  132016: "Template desativado pela Meta. Cadastre um template novo.",
  133010: "Número de telefone ainda não registrado na Cloud API. Conclua o registro do número na Meta.",
  135000: "Erro genérico da Meta ao enviar. Confira a conta no WhatsApp Manager.",
};
export function classifyGraphError(status, payload) {
  const error = payload?.error || {},
    code = Number(error.code) || 0,
    subcode = Number(error.error_subcode) || 0;
  if (status === 429 || status >= 500 || transientCodes.has(code))
    return {
      transient: true,
      code,
      message:
        "Limite ou instabilidade temporária da Meta. A mensagem volta para a fila e tenta de novo sozinha.",
    };
  if (code === 131049)
    return {
      transient: true,
      code,
      message:
        "A Meta segurou esta mensagem para proteger a qualidade do número. Ela volta para a fila e tenta de novo depois.",
    };
  return {
    transient: false,
    code,
    message:
      permanentMessages[code] ||
      (code
        ? `A Meta recusou o envio (código ${code}${subcode ? "/" + subcode : ""}). Confira a conta e o template no WhatsApp Manager.`
        : "A Meta recusou o envio sem código de erro. Confira a conta no WhatsApp Manager."),
  };
}

async function graphRequest(config, path, { method = "GET", body } = {}, fetchImpl) {
  const doFetch = fetchImpl || globalThis.fetch;
  let response;
  try {
    response = await doFetch(
      `${config.graphBaseUrl}/${config.apiVersion}/${path}`,
      {
        method,
        headers: {
          Authorization: `Bearer ${config.accessToken}`,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(20000),
      },
    );
  } catch {
    return {
      ok: false,
      status: 0,
      payload: null,
      error: {
        transient: true,
        code: 0,
        message:
          "Sem resposta da Meta (rede ou tempo esgotado). A mensagem volta para a fila e tenta de novo sozinha.",
      },
    };
  }
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok || payload?.error)
    return {
      ok: false,
      status: response.status,
      payload,
      error: classifyGraphError(response.status, payload),
    };
  return { ok: true, status: response.status, payload };
}

export async function sendWhatsappTemplate(config, row, { fetchImpl, s } = {}) {
  const message = buildTemplateMessage(row, s);
  if (!message)
    return {
      ok: false,
      error: {
        transient: false,
        code: 0,
        message: whatsappTemplateFor(row)
          ? "Número de WhatsApp inválido para envio. Confira o DDD e o número."
          : "Tipo de mensagem sem template da Meta cadastrado no sistema.",
      },
    };
  const result = await graphRequest(
    config,
    `${config.phoneNumberId}/messages`,
    { method: "POST", body: message },
    fetchImpl,
  );
  if (!result.ok) return result;
  const providerMessageId = result.payload?.messages?.[0]?.id || "";
  if (!providerMessageId)
    return {
      ok: false,
      status: result.status,
      error: {
        transient: true,
        code: 0,
        message:
          "A Meta respondeu sem confirmar o envio. A mensagem volta para a fila para não duplicar sem certeza.",
      },
    };
  return { ok: true, providerMessageId, templateName: message.template.name };
}

// Testar conexão NÃO envia mensagem: só lê os dados do número (e da conta,
// se WHATSAPP_WABA_ID estiver configurado) na Graph API.
export async function testWhatsappConnection(config, { fetchImpl } = {}) {
  if (!config.configured)
    return {
      ok: false,
      configured: false,
      missing: config.missing,
      message:
        "Integração ainda não configurada no servidor. Faltam: " +
        config.missing.join(", ") +
        ". Nenhuma mensagem foi enviada.",
    };
  const phone = await graphRequest(
    config,
    `${config.phoneNumberId}?fields=display_phone_number,verified_name,quality_rating,name_status`,
    {},
    fetchImpl,
  );
  if (!phone.ok)
    return {
      ok: false,
      configured: true,
      message: "Não consegui falar com a Meta: " + phone.error.message,
      error_code: phone.error.code || null,
    };
  let waba = null;
  if (config.wabaId) {
    const account = await graphRequest(
      config,
      `${config.wabaId}?fields=name,currency,timezone_id`,
      {},
      fetchImpl,
    );
    if (account.ok)
      waba = {
        id_masked: maskId(config.wabaId),
        name: account.payload?.name || "",
      };
  }
  return {
    ok: true,
    configured: true,
    message:
      "Conexão com a Meta funcionando. Nenhuma mensagem foi enviada neste teste.",
    phone_number_id_masked: maskId(config.phoneNumberId),
    display_phone_number: phone.payload?.display_phone_number || "",
    verified_name: phone.payload?.verified_name || "",
    quality_rating: phone.payload?.quality_rating || "",
    waba,
  };
}

// Contatos únicos que já receberam (aceitos pela Meta) na janela móvel de
// 24h — é assim que a Meta conta o limite do nível da conta.
export function uniqueRecipientsLast24h(rows, at = Date.now()) {
  const seen = new Set();
  for (const row of rows) {
    const acceptedAt = Date.parse(
      row.provider_accepted_at || row.sent_at || "",
    );
    if (!acceptedAt || acceptedAt < at - DAY_MS) continue;
    const to = normalizeWhatsappNumber(row.to);
    if (to) seen.add(to);
  }
  return seen;
}
export function whatsappDailyStatus(rows, config, at = Date.now()) {
  const unique = uniqueRecipientsLast24h(rows, at),
    held = rows.filter(
      (row) =>
        row.status === "queued" &&
        row.hold_reason === "daily_unique_limit" &&
        !row.cancelled_at,
    ).length;
  return {
    daily_unique_limit: config.dailyUniqueLimit,
    unique_sent_24h: unique.size,
    remaining_today: Math.max(0, config.dailyUniqueLimit - unique.size),
    held_by_daily_limit: held,
    limit_reached: unique.size >= config.dailyUniqueLimit,
  };
}

const backoffMs = (attempts) =>
  Math.min(3600000, 60000 * 2 ** Math.max(0, attempts - 1));

// Processador da fila. Idempotente: só reivindica linhas "queued" (marcando
// "sending" dentro da transação) e nunca reenvia quem já foi aceito pela
// Meta. Sem configuração, pausa sem tocar na fila. Em teste, chamar com
// fetchImpl mockado — nunca com a Graph API de verdade.
export async function processWhatsappQueue(
  store,
  {
    config = whatsappConfig(),
    fetchImpl,
    at = Date.now(),
    batch = 50,
    maxAttempts = 5,
  } = {},
) {
  if (!config.configured)
    return {
      paused: true,
      configured: false,
      missing: config.missing,
      sent: 0,
      failed: 0,
      retried: 0,
      held: 0,
      opted_out: 0,
      message:
        "WhatsApp ainda não configurado no servidor: a fila fica guardada, sem envio.",
    };
  let sent = 0,
    failed = 0,
    retried = 0,
    held = 0,
    optedOut = 0;
  // Reivindicação presa (processo caiu no meio do envio) volta para a fila.
  await store.transaction((s) => {
    for (const row of s.all("whatsapp_queue")) {
      if (
        row.status === "sending" &&
        Date.parse(row.claimed_at || "") < at - 10 * 60000
      )
        s.put("whatsapp_queue", row.id, {
          ...row,
          status: "queued",
          claimed_at: "",
          updated_at: now(),
        });
    }
  });
  for (let n = 0; n < batch; n++) {
    const claim = await store.transaction((s) => {
      const rows = s
          .all("whatsapp_queue")
          .filter((row) => !row.cancelled_at)
          .sort(
            (a, b) =>
              String(a.created_at).localeCompare(String(b.created_at)) ||
              a.id - b.id,
          ),
        optOuts = new Set(
          s.all("whatsapp_opt_outs").map((row) => row.phone),
        ),
        unique = uniqueRecipientsLast24h(rows, at);
      let heldNow = 0,
        optedNow = 0;
      for (const row of rows) {
        if (row.status !== "queued") continue;
        if (row.next_attempt_at && Date.parse(row.next_attempt_at) > at)
          continue;
        const to = normalizeWhatsappNumber(row.to);
        if (to && optOuts.has(to)) {
          s.put("whatsapp_queue", row.id, {
            ...row,
            status: "opted_out",
            hold_reason: "",
            error:
              "A pessoa pediu para não receber mensagens (respondeu PARAR). Não enviamos.",
            updated_at: now(),
          });
          optedNow++;
          continue;
        }
        // Limite de contatos únicos/24h: quem já recebeu na janela não
        // consome vaga nova; contato novo espera a janela abrir, com a
        // fila represada sinalizada (hold_reason) para o painel/home.
        if (to && !unique.has(to) && unique.size >= config.dailyUniqueLimit) {
          if (row.hold_reason !== "daily_unique_limit")
            s.put("whatsapp_queue", row.id, {
              ...row,
              hold_reason: "daily_unique_limit",
              held_at: now(),
              updated_at: now(),
            });
          heldNow++;
          continue;
        }
        const claimed = {
          ...row,
          status: "sending",
          hold_reason: "",
          attempts: (row.attempts || 0) + 1,
          claimed_at: new Date(at).toISOString(),
          updated_at: now(),
        };
        s.put("whatsapp_queue", row.id, claimed);
        return { row: claimed, heldNow, optedNow, snapshot: s };
      }
      return { row: null, heldNow, optedNow };
    });
    held = Math.max(held, claim.heldNow || 0);
    optedOut += claim.optedNow || 0;
    if (!claim.row) break;
    const row = claim.row;
    let result;
    try {
      result = await sendWhatsappTemplate(config, row, {
        fetchImpl,
        s: claim.snapshot,
      });
    } catch {
      result = {
        ok: false,
        error: {
          transient: true,
          code: 0,
          message:
            "Falha inesperada ao falar com a Meta. A mensagem volta para a fila e tenta de novo sozinha.",
        },
      };
    }
    await store.transaction((s) => {
      const current = s.get("whatsapp_queue", row.id);
      if (!current || current.status !== "sending") return;
      if (result.ok) {
        s.put("whatsapp_queue", row.id, {
          ...current,
          status: "sent",
          provider: "whatsapp_cloud",
          provider_message_id: result.providerMessageId,
          provider_template: result.templateName,
          provider_accepted_at: new Date(at).toISOString(),
          sent_at: new Date(at).toISOString(),
          claimed_at: "",
          next_attempt_at: "",
          error: "",
          updated_at: now(),
        });
        sent++;
      } else if (result.error.transient && row.attempts < maxAttempts) {
        s.put("whatsapp_queue", row.id, {
          ...current,
          status: "queued",
          claimed_at: "",
          next_attempt_at: new Date(at + backoffMs(row.attempts)).toISOString(),
          last_error: result.error.message,
          last_error_code: result.error.code || null,
          updated_at: now(),
        });
        retried++;
      } else {
        s.put("whatsapp_queue", row.id, {
          ...current,
          status: "failed",
          claimed_at: "",
          next_attempt_at: "",
          error: result.error.transient
            ? `Não conseguimos enviar depois de ${row.attempts} tentativa(s). Último motivo: ${result.error.message}`
            : result.error.message,
          last_error_code: result.error.code || null,
          failed_at: new Date(at).toISOString(),
          updated_at: now(),
        });
        failed++;
      }
    });
    // Erro transitório com espera futura: não gira em círculo na mesma
    // rodada se só restam mensagens esperando a próxima tentativa.
    if (!result.ok && result.error.transient && row.attempts < maxAttempts) {
      const remaining = await store.read((s) =>
        s
          .all("whatsapp_queue")
          .some(
            (v) =>
              v.status === "queued" &&
              !v.cancelled_at &&
              (!v.next_attempt_at || Date.parse(v.next_attempt_at) <= at),
          ),
      );
      if (!remaining) break;
    }
  }
  return {
    paused: false,
    configured: true,
    sent,
    failed,
    retried,
    held,
    opted_out: optedOut,
    message:
      `${sent} mensagem(ns) aceita(s) pela Meta, ${failed} falha(s) definitiva(s), ` +
      `${retried} aguardando nova tentativa` +
      (held
        ? `, ${held} represada(s) pelo limite de ${config.dailyUniqueLimit} contatos únicos em 24h`
        : "") +
      (optedOut ? `, ${optedOut} não enviada(s) por pedido de parada` : "") +
      ".",
  };
}

// --- Webhook -------------------------------------------------------------
export function verifyWhatsappWebhook(query, config = whatsappConfig()) {
  const mode = String(query?.["hub.mode"] || ""),
    token = String(query?.["hub.verify_token"] || ""),
    challenge = String(query?.["hub.challenge"] || "");
  if (!config.webhookVerifyToken || mode !== "subscribe" || !challenge)
    return null;
  const expected = Buffer.from(config.webhookVerifyToken),
    given = Buffer.from(token);
  if (expected.length !== given.length || !timingSafeEqual(expected, given))
    return null;
  return challenge;
}
export function verifyWhatsappSignature(rawBody, header, config = whatsappConfig()) {
  if (!config.appSecret) return true; // sem segredo configurado, não exige
  const given = String(header || "").replace(/^sha256=/, "");
  if (!/^[a-f0-9]{64}$/i.test(given)) return false;
  const expected = createHmac("sha256", config.appSecret)
    .update(rawBody)
    .digest("hex");
  return timingSafeEqual(Buffer.from(expected), Buffer.from(given.toLowerCase()));
}
const statusRank = { queued: 0, sending: 1, sent: 2, delivered: 3, read: 4 };
const optOutWords = new Set([
  "parar",
  "pare",
  "sair",
  "stop",
  "cancelar",
  "remover",
  "descadastrar",
]);
const optInWords = new Set(["voltar", "start", "receber", "continuar"]);
const foldWord = (v) =>
  String(v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");
// Aplica o payload do webhook numa Snapshot (dentro de transação). Devolve
// só contagens — nenhum dado pessoal sai daqui para log/resposta.
export function applyWhatsappWebhook(s, payload) {
  let updated = 0,
    optOuts = 0,
    optIns = 0,
    ignored = 0;
  const rows = s.all("whatsapp_queue"),
    byProviderId = new Map(
      rows.filter((r) => r.provider_message_id).map((r) => [r.provider_message_id, r]),
    );
  for (const entry of payload?.entry || []) {
    for (const change of entry?.changes || []) {
      const value = change?.value || {};
      for (const status of value.statuses || []) {
        const row = byProviderId.get(status.id);
        if (!row) {
          ignored++;
          continue;
        }
        const next = String(status.status || "").toLowerCase(),
          at = status.timestamp
            ? new Date(Number(status.timestamp) * 1000).toISOString()
            : now();
        if (next === "failed") {
          if (row.status === "failed") continue;
          const code = Number(status.errors?.[0]?.code) || 0;
          s.put("whatsapp_queue", row.id, {
            ...row,
            status: "failed",
            error:
              permanentMessages[code] ||
              `A Meta informou falha na entrega${code ? ` (código ${code})` : ""}. Confira o número com a família.`,
            last_error_code: code || null,
            failed_at: at,
            updated_at: now(),
          });
          updated++;
          continue;
        }
        if (!["sent", "delivered", "read"].includes(next)) {
          ignored++;
          continue;
        }
        // Nunca regride (read não volta para delivered) nem revive falha.
        if (row.status === "failed" || (statusRank[next] ?? 0) <= (statusRank[row.status] ?? 0))
          continue;
        s.put("whatsapp_queue", row.id, {
          ...row,
          status: next,
          [`${next}_at`]: row[`${next}_at`] || at,
          updated_at: now(),
        });
        updated++;
      }
      for (const message of value.messages || []) {
        const from = normalizeWhatsappNumber(message.from),
          word = foldWord(message.text?.body || message.button?.text || "");
        if (!from || !word) continue;
        if (optOutWords.has(word)) {
          s.put("whatsapp_opt_outs", from, {
            id: from,
            phone: from,
            source: "webhook",
            opted_out_at: now(),
          });
          for (const row of rows)
            if (
              row.status === "queued" &&
              normalizeWhatsappNumber(row.to) === from
            )
              s.put("whatsapp_queue", row.id, {
                ...row,
                status: "opted_out",
                hold_reason: "",
                error:
                  "A pessoa pediu para não receber mensagens (respondeu PARAR). Não enviamos.",
                updated_at: now(),
              });
          optOuts++;
        } else if (optInWords.has(word)) {
          if (s.get("whatsapp_opt_outs", from)) {
            s.remove("whatsapp_opt_outs", from);
            optIns++;
          }
        }
      }
    }
  }
  return { updated, opt_outs: optOuts, opt_ins: optIns, ignored };
}
