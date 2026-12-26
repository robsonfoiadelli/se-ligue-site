import { smtpConfig, encryptSmtp } from "./smtp.mjs";
import nodemailer from "nodemailer";
import { add } from "./api.mjs";
import {
  escapeHtml,
  fail,
  clean,
  email,
  digest,
  now,
  token,
} from "./security.mjs";
import { setting, setSetting, paginate, bool } from "./domain.mjs";
import { defaults, groups, pageData } from "./content.mjs";
const events = {
  student_registered: "Inscrição do aluno",
  authorization_received: "Autorização recebida",
  contract_created: "Contratação de fotos",
  guest_registered: "Convidados",
};
const defaultMail = {
  enabled: true,
  from: "",
  reply_to: "",
  from_name: "Grupo Se Ligue",
  templates: Object.fromEntries(
    Object.keys(events).map((key) => [
      key,
      {
        enabled: false,
        subject: events[key] + " · Se Ligue",
        body: "Olá {ALUNO}! Recebemos seus dados. Acompanhe as orientações da equipe.",
      },
    ]),
  ),
};
function mailConfig(s, c) {
  return { ...defaultMail, ...s.setting("mail_config_" + c.season, {}) };
}
export function mailPreview(s, c, d) {
  const cfg = mailConfig(s, c),
    key = d.key || d.event || "student_registered",
    tpl = cfg.templates[key] || defaultMail.templates.student_registered;
  const replace = (t) =>
    String(t || "")
      .replaceAll("{ALUNO}", "Aluno de demonstração")
      .replaceAll("{RESPONSAVEL}", "Responsável de demonstração")
      .replaceAll("{ANO}", String(c.season))
      .replaceAll("{ESCOLA}", "Escola de demonstração")
      .replaceAll("{TURMA}", "3º A");
  const subject = replace(d.subject || tpl.subject),
    body = replace(d.body || d.message || tpl.body);
  return {
    subject,
    body,
    html:
      '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><body><h2>' +
      escapeHtml(subject) +
      "</h2><p>" +
      escapeHtml(body).replaceAll("\n", "<br>") +
      "</p></body></html>",
    document: "",
    warnings: [],
  };
}
export async function transportSend(
  to,
  subject,
  body,
  config = {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 465),
    username: process.env.SMTP_USER,
    password: process.env.SMTP_PASSWORD,
    from: process.env.SMTP_FROM,
  },
) {
  email(to, true);
  if (!config.host || !config.username || !config.password || !config.from)
    fail(
      "Configure SMTP_HOST, SMTP_USER, SMTP_PASSWORD e SMTP_FROM na hospedagem.",
      409,
    );
  const port = Number(config.port || 465);
  if (![465, 587].includes(port)) fail("Use SMTP 465 ou 587.");
  const tx = nodemailer.createTransport({
    host: config.host,
    port,
    secure: port === 465,
    requireTLS: port === 587,
    auth: { user: config.username, pass: config.password },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 15000,
  });
  const info = await tx.sendMail({
    from: config.from,
    to,
    subject,
    text: body,
  });
  if (!info.accepted?.length)
    throw Error("Servidor SMTP não aceitou o destinatário.");
  return info.messageId;
}
add("mail_center_admin", "admin", false, (s, c) => {
  const cfg = mailConfig(s, c);
  return {
    ready: true,
    config: cfg,
    templates: Object.fromEntries(
      Object.entries(cfg.templates).map(([key, v]) => [
        key,
        { label: events[key] || key, ...v },
      ]),
    ),
    events: Object.entries(events).map(([key, label]) => ({ key, label })),
    stages: Object.fromEntries(
      Object.entries(events).map(([key, label]) => [key, { label }]),
    ),
    variables: ["ALUNO", "RESPONSAVEL", "ESCOLA", "TURMA", "ANO"],
    revision: digest(cfg),
    queue: {
      pending: s.all("mail_queue").filter((v) => v.status === "pending").length,
    },
    counts: {
      pending: s.all("mail_queue").filter((v) => v.status === "pending").length,
    },
  };
});
add("mail_center_save", "admin", true, (s, c, d) => {
  const old = mailConfig(s, c);
  if (d.revision && d.revision !== digest(old))
    fail("As mensagens mudaram. Recarregue.", 409);
  let cfg;
  try {
    cfg = d.templates
      ? {
          templates: JSON.parse(d.templates),
          from: email(d.from),
          name: clean(d.sender_name, 180),
          reply_to: email(d.reply_to),
          enabled: d.enabled === undefined ? true : bool(d.enabled),
          url: clean(d.url, 1000),
        }
      : JSON.parse(d.data || d.config || "{}");
  } catch {
    fail("Configuração inválida.");
  }
  s.set("mail_config_" + c.season, { ...old, ...cfg });
  return { message: "Mensagens salvas.", revision: digest(mailConfig(s, c)) };
});
add("mail_preview", "admin", true, mailPreview);
add("communication_admin", "admin", false, (s, c) => {
  const popups = Object.fromEntries(
      Object.keys(defaults.popups).map((k) => [k, pageData(s, c, k).popup]),
    ),
    g = groups(s, c);
  return { groups: g, popups, revision: digest([g, popups]), season: c.season };
});
add(
  "communication_groups_save communication_save",
  "admin",
  true,
  (s, c, d) => {
    for (const key of ["alunos_9", "alunos_3", "pais_9", "pais_3"])
      if (d["group_" + key] !== undefined) {
        const value = clean(d["group_" + key], 1000);
        if (value && !/^https:\/\//.test(value))
          fail("Use links HTTPS para os grupos.");
        setSetting(s, "group_" + key, value, c.season);
      }
    if (d.popups) {
      let p;
      try {
        p = JSON.parse(d.popups);
      } catch {
        fail("Popups inválidos.");
      }
      for (const key of Object.keys(defaults.popups))
        if (p[key]) setSetting(s, "popup_" + key, p[key], c.season);
    }
    return { message: "Grupos e confirmações salvos." };
  },
);
add("mail_queue_list", "admin", false, (s, c, d) => ({
  ...paginate(
    s
      .all("mail_queue")
      .filter((v) => v.season === c.season && (!d.event || v.event === d.event))
      .reverse(),
    d,
  ),
  pending: s
    .all("mail_queue")
    .filter((v) => v.season === c.season && v.status === "pending").length,
}));
add("mail_queue_detail", "admin", false, (s, c, d) => {
  const r = s.get("mail_queue", Number(d.id));
  if (!r || r.season !== c.season) fail("Mensagem não encontrada.", 404);
  return { ...r, html: "<p>" + escapeHtml(r.body) + "</p>" };
});
add("mail_queue_cancel mail_queue_retry", "admin", true, (s, c, d) => {
  const r = s.get("mail_queue", Number(d.id));
  if (!r || r.season !== c.season) fail("Mensagem não encontrada.", 404);
  if (r.status === "sent") fail("Esta mensagem já foi enviada.");
  s.put("mail_queue", r.id, {
    ...r,
    status: c.action === "mail_queue_cancel" ? "cancelled" : "pending",
  });
  return { message: "Fila atualizada." };
});
add("smtp_admin", "admin", false, async (s, c) => {
  const cfg = await smtpConfig(s, c.dataDir),
    stored = s.setting("smtp", {});
  return {
    mode: "smtp",
    host: cfg.host,
    port: cfg.port,
    security: cfg.port === 587 ? "tls" : "ssl",
    username: cfg.username,
    has_password: !!cfg.password,
    revision: digest(stored),
    environment: !!process.env.SMTP_HOST,
  };
});
add("smtp_save", "admin", true, async (s, c, d) => {
  if (process.env.SMTP_HOST)
    fail(
      "Este transporte está definido nas variáveis da hospedagem. Altere-o lá.",
      409,
    );
  const old = s.setting("smtp", {});
  if (d.revision !== digest(old)) fail("SMTP alterado. Recarregue.", 409);
  const host = clean(d.host, 253, true),
    port = Number(d.port);
  if (
    d.mode !== "smtp" ||
    !host.includes(".") ||
    /[\s/:]/.test(host) ||
    ![465, 587].includes(port)
  )
    fail("Use SMTP com servidor válido e porta 465 ou 587.");
  let cipher = old.password || "";
  if (d.password)
    cipher = await encryptSmtp(clean(d.password, 1000, true), c.dataDir);
  if (bool(d.clear_password)) cipher = "";
  if (!cipher) fail("Informe a senha da caixa de e-mail.");
  s.set("smtp", {
    host,
    port,
    username: email(d.username, true),
    password: cipher,
    from: email(d.username, true),
  });
  return {
    message: "SMTP salvo com senha criptografada.",
    revision: digest(s.setting("smtp")),
  };
});
add("smtp_test", "admin", true, async (s, c, d) => {
  await transportSend(
    email(d.recipient, true),
    "Teste Se Ligue",
    "Este é um teste individual de envio do novo aplicativo.",
    await smtpConfig(s, c.dataDir),
  );
  return {
    ok: true,
    message: "Teste aceito pelo servidor SMTP. Confira a caixa de entrada.",
  };
});
export function queueEvent(s, c, event, student) {
  const cfg = mailConfig(s, c),
    tpl = cfg.templates?.[event];
  if (!cfg.enabled || !tpl?.enabled || !student.email) return;
  const key = digest([event, student.id, c.season]);
  if (s.all("mail_queue").some((v) => v.dedupe_key === key)) return;
  s.add("mail_queue", {
    season: c.season,
    event,
    student_id: student.id,
    to: student.email,
    subject: String(tpl.subject)
      .replaceAll("{ALUNO}", student.name)
      .replaceAll("{ANO}", String(c.season)),
    body: String(tpl.body)
      .replaceAll("{ALUNO}", student.name)
      .replaceAll("{ANO}", String(c.season)),
    status: "pending",
    dedupe_key: key,
    created_at: now(),
    attempts: 0,
  });
}
