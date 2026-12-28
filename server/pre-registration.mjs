// Rodada 2: pré-cadastro pela foto da plaquinha.
//
// Fluxo: admin sobe as fotos das plaquinhas em lote (o QR é lido no navegador
// com jsQR e o código vem junto; o nome do arquivo SL27-XXXX é o reserva) ->
// tela de conferência com a foto ao lado dos campos editáveis -> OK gera o
// pré-cadastro e enfileira a 1ª mensagem de WhatsApp (texto muda conforme o
// dono do número) -> aluno completa com os dados do responsável -> êxito pro
// aluno + mensagem automática pro responsável (e botão wa.me na tela de
// sucesso pro aluno encaminhar) -> pai autoriza (fluxo existente) ->
// confirmação + pulseiras.
//
// Ponto de extensão: leitura automática dos campos escritos à mão (OCR/visão)
// NÃO está implementada — sem chave de API inventada. Quando houver provedor,
// preencher name/school_name/class_name/whatsapp em plaquinha_upload e a
// conferência continua obrigatória antes de qualquer mensagem.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { add } from "./api.mjs";
import { clean, email, fail, fold, now, phone, token } from "./security.mjs";
import {
  audit,
  bool,
  catalog,
  duplicatePhone,
  messageTemplates,
  publicLink,
  queueWhatsapp,
  renderTemplate,
  scoped,
  wristbandConfig,
} from "./domain.mjs";

const CODE_RE = /SL\d{2}-\d{3,6}/i;
export const codeFromText = (value) =>
  (String(value || "").match(CODE_RE)?.[0] || "").toUpperCase();
const OWNERS = ["aluno", "mae", "pai", "responsavel"];
const ownerOf = (v) => (OWNERS.includes(v) ? v : "aluno");

function imageExt(b) {
  return b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    ? "png"
    : b[0] === 255 && b[1] === 216 && b[2] === 255
      ? "jpg"
      : b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP"
        ? "webp"
        : null;
}
const classInfo = (s, classId) => {
  const cl = s.get("classes", classId);
  return {
    class_id: cl?.id || "",
    class_name: cl?.name || "",
    school_id: cl?.school_id || "",
    school_name: cl ? s.get("schools", cl.school_id)?.name || "" : "",
  };
};
function resolveClass(s, row) {
  if (row.class_id) {
    const cl = s.get("classes", Number(row.class_id));
    if (cl && (!row.school_id || Number(cl.school_id) === Number(row.school_id)))
      return cl;
  }
  const school =
    (row.school_id && s.get("schools", Number(row.school_id))) ||
    s.all("schools").find((v) => fold(v.name) === fold(row.school_name));
  if (!school) return null;
  return (
    s
      .all("classes")
      .find((v) => v.school_id === school.id && fold(v.name) === fold(row.class_name)) ||
    null
  );
}
const preView = (s, row) => ({
  ...row,
  ...classInfo(s, row.class_id),
  school_name: row.school_name || classInfo(s, row.class_id).school_name,
  class_name: row.class_name || classInfo(s, row.class_id).class_name,
});

add("plaquinha_upload", "students", true, async (s, c, d) => {
  const files = c.files?.length ? c.files : c.file ? [c.file] : [];
  if (!files.length) fail("Envie ao menos uma foto de plaquinha.");
  if (files.length > 60) fail("Envie no máximo 60 fotos por lote.");
  let codes = [];
  try {
    codes = JSON.parse(d.codes || "[]");
  } catch {
    codes = [];
  }
  const batchClass = d.class_id ? s.get("classes", Number(d.class_id)) : null;
  const dir = resolve(c.dataDir || ".", "plaquinhas");
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const created = [],
    errors = [];
  for (const [i, f] of files.entries()) {
    const ext = f.buffer?.length ? imageExt(f.buffer) : null;
    if (!ext || f.size > 12 * 1024 * 1024) {
      errors.push({ file: f.originalname || "", error: "Imagem inválida ou maior que 12 MB." });
      continue;
    }
    const stored = token() + "." + ext;
    await writeFile(resolve(dir, stored), f.buffer, { mode: 0o600, flag: "wx" });
    const qrCode = codeFromText(codes[i]),
      fileCode = codeFromText(f.originalname);
    const row = s.add("plaquinha_uploads", {
      season: c.season,
      file_name: clean(f.originalname, 240),
      stored_name: stored,
      code: qrCode || fileCode,
      code_source: qrCode ? "qr" : fileCode ? "filename" : "",
      name: "",
      school_id: batchClass?.school_id || (Number(d.school_id) || ""),
      school_name: batchClass ? s.get("schools", batchClass.school_id)?.name || "" : "",
      class_id: batchClass?.id || "",
      class_name: batchClass?.name || "",
      whatsapp: "",
      whatsapp_owner: "aluno",
      status: "pending_review",
      pre_registration_id: null,
      uploaded_by: c.user.id,
      created_at: now(),
    });
    created.push(row.id);
  }
  return {
    message: `${created.length} plaquinha(s) enviada(s) para conferência.` +
      (errors.length ? ` ${errors.length} arquivo(s) recusado(s).` : ""),
    created,
    errors,
  };
});

add("plaquinha_list", "students", false, (s, c, d) => {
  let rows = s
    .all("plaquinha_uploads")
    .filter((v) => v.season === c.season && !v.removed_at)
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  if (d.status) rows = rows.filter((v) => v.status === d.status);
  const pre = s
    .all("pre_registrations")
    .filter((v) => v.season === c.season && !v.removed_at);
  return {
    rows: rows.slice(0, 500).map(({ stored_name, ...row }) => row),
    pre_registrations: pre
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
      .slice(0, 500)
      .map((row) => preView(s, row)),
    totals: {
      pending_review: rows.filter((v) => v.status === "pending_review").length,
      approved: rows.filter((v) => v.status === "approved").length,
      awaiting_student: pre.filter((v) => v.status === "awaiting_student").length,
      completed: pre.filter((v) => v.status === "completed").length,
    },
    note: "O QR é lido no navegador. Nome, escola, série e WhatsApp escritos à mão são conferidos/editados aqui antes do OK; nada é enviado sem conferência.",
  };
});

add("plaquinha_photo", "students", false, async (s, c, d) => {
  const row = scoped(s, "plaquinha_uploads", Number(d.id), c);
  const ext = row.stored_name.split(".").pop();
  const mime = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
  const buf = await readFile(resolve(c.dataDir || ".", "plaquinhas", row.stored_name));
  return { data_url: `data:${mime};base64,` + buf.toString("base64") };
});

add("plaquinha_save", "students", true, (s, c, d) => {
  const row = scoped(s, "plaquinha_uploads", Number(d.id), c);
  if (row.status === "approved")
    fail("Plaquinha já aprovada; o pré-cadastro já foi gerado.", 409);
  const cl = d.class_id ? s.get("classes", Number(d.class_id)) : null;
  const saved = s.put("plaquinha_uploads", row.id, {
    ...row,
    code: codeFromText(d.code) || clean(d.code, 20).toUpperCase(),
    name: clean(d.name, 180),
    school_id: cl?.school_id || Number(d.school_id) || row.school_id || "",
    school_name: clean(d.school_name, 180) || (cl ? s.get("schools", cl.school_id)?.name || "" : ""),
    class_id: cl?.id || "",
    class_name: clean(d.class_name, 80) || cl?.name || "",
    whatsapp: d.whatsapp ? phone(d.whatsapp) : "",
    whatsapp_owner: ownerOf(d.whatsapp_owner),
    status: "pending_review",
    updated_at: now(),
    updated_by: c.user.id,
  });
  const { stored_name, ...view } = saved;
  return { message: "Conferência salva.", row: view };
});

add("plaquinha_discard", "students", true, (s, c, d) => {
  const row = scoped(s, "plaquinha_uploads", Number(d.id), c);
  if (row.status === "approved") fail("Plaquinha aprovada não pode ser descartada.", 409);
  s.put("plaquinha_uploads", row.id, { ...row, status: "discarded", removed_at: now() });
  return { message: "Plaquinha descartada." };
});

export function firstMessageBody(s, c, pre) {
  const config = wristbandConfig(s, c.season),
    link = publicLink(s, c.season, `inscricao?season=${c.season}&pre=${pre.token}`),
    values = {
      ALUNO: pre.name,
      ESCOLA: pre.school_name,
      TURMA: pre.class_name,
      CODIGO: pre.code,
      LINK: link,
      ANO: String(c.season),
    };
  if (pre.whatsapp_owner === "aluno")
    return renderTemplate(config.pre_registration_message_template, values);
  // Número da mãe/pai/responsável: texto dirigido ao responsável.
  return renderTemplate(config.pre_registration_guardian_message_template, values);
}

function approveOne(s, c, row) {
  if (row.status === "approved" && row.pre_registration_id)
    return { id: row.id, already: true, pre_registration_id: row.pre_registration_id };
  const code = codeFromText(row.code) || clean(row.code, 20, true).toUpperCase(),
    name = clean(row.name, 180, true),
    whatsapp = phone(row.whatsapp),
    cl = resolveClass(s, row);
  if (!cl)
    fail(`Confira escola e turma de ${name}: não encontrei essa turma no cadastro.`);
  const info = classInfo(s, cl.id);
  // Dedupe: mesmo código ou mesmo WhatsApp+nome já pré-cadastrado.
  let pre = s
    .all("pre_registrations")
    .find(
      (v) =>
        v.season === c.season &&
        !v.removed_at &&
        (v.code === code || (v.whatsapp === whatsapp && fold(v.name) === fold(name))),
    );
  // Já inscrito pelo cadastro online: liga e não manda mensagem de completar.
  const student =
    duplicatePhone(s, c, whatsapp) ||
    s
      .all("students")
      .find(
        (v) =>
          v.season === c.season &&
          v.class_id === cl.id &&
          fold(v.name) === fold(name) &&
          !v.removed_at,
      );
  if (!pre) {
    pre = s.add("pre_registrations", {
      season: c.season,
      code,
      name,
      school_id: info.school_id,
      school_name: info.school_name,
      class_id: cl.id,
      class_name: info.class_name,
      whatsapp,
      whatsapp_owner: ownerOf(row.whatsapp_owner),
      token: token(),
      status: student ? "already_enrolled" : "awaiting_student",
      student_id: student?.id || null,
      plaquinha_id: row.id,
      photographed_at: now(),
      created_at: now(),
      approved_by: c.user.id,
    });
  }
  if (student && !pre.student_id)
    pre = s.put("pre_registrations", pre.id, {
      ...pre,
      student_id: student.id,
      status: pre.status === "awaiting_student" ? "already_enrolled" : pre.status,
    });
  // Marca fotografado na lista oficial e no aluno, quando existirem.
  const official = s
    .all("official_students")
    .find(
      (v) =>
        v.season === c.season &&
        v.class_id === cl.id &&
        fold(v.name) === fold(name) &&
        !v.removed_at,
    );
  if (official)
    s.put("official_students", official.id, {
      ...official,
      photographed_at: official.photographed_at || now(),
      student_id: official.student_id || student?.id || null,
    });
  if (student && !student.photographed_at)
    s.put("students", student.id, { ...student, photographed_at: now(), plaquinha_code: code });
  let message = null;
  if (pre.status === "awaiting_student") {
    message = queueWhatsapp(s, c, {
      event: "pre_registration",
      pre_registration_id: pre.id,
      to: whatsapp,
      body: firstMessageBody(s, c, pre),
      variables: { aluno: name, escola: info.school_name, turma: info.class_name, codigo: code },
      dedupe_key: `pre_registration:${c.season}:${code}`,
    });
  }
  s.put("plaquinha_uploads", row.id, {
    ...row,
    code,
    name,
    whatsapp,
    school_id: info.school_id,
    school_name: info.school_name,
    class_id: cl.id,
    class_name: info.class_name,
    status: "approved",
    pre_registration_id: pre.id,
    approved_at: now(),
    approved_by: c.user.id,
  });
  audit(s, c, "pre_cadastro_aprovado", "pre_registrations", pre.id);
  return {
    id: row.id,
    pre_registration_id: pre.id,
    status: pre.status,
    message_status: message?.status || "",
  };
}

add("plaquinha_approve", "students", true, (s, c, d) => {
  let ids = d.ids;
  if (typeof ids === "string") {
    try {
      ids = JSON.parse(ids);
    } catch {
      ids = ids.split(",");
    }
  }
  if (!Array.isArray(ids) || !ids.length) fail("Selecione ao menos uma plaquinha conferida.");
  const results = [],
    errors = [];
  for (const id of [...new Set(ids.map(Number))].slice(0, 200)) {
    try {
      results.push(approveOne(s, c, scoped(s, "plaquinha_uploads", id, c)));
    } catch (e) {
      errors.push({ id, error: e.message });
    }
  }
  return {
    message:
      `${results.filter((r) => !r.already).length} pré-cadastro(s) gerado(s); ` +
      `${results.filter((r) => r.already).length} já estava(m) aprovado(s).` +
      (errors.length ? ` ${errors.length} com erro de conferência.` : ""),
    results,
    errors,
  };
});

const preByToken = (s, c, d) => {
  const pre = s
    .all("pre_registrations")
    .find(
      (v) =>
        v.season === c.season && v.token === clean(d.token, 200) && !v.removed_at,
    );
  if (!pre) fail("Link de pré-cadastro não encontrado. Confira o link da mensagem.", 404);
  return pre;
};

add("pre_registration_get", "", false, (s, c, d) => {
  const pre = preByToken(s, c, d);
  return {
    status: pre.status,
    code: pre.code,
    name: pre.name,
    school_id: pre.school_id,
    school_name: pre.school_name,
    class_id: pre.class_id,
    class_name: pre.class_name,
    whatsapp: pre.whatsapp,
    whatsapp_owner: pre.whatsapp_owner,
  };
});

add("pre_registration_complete", "", true, (s, c, d) => {
  const pre = preByToken(s, c, d);
  if (pre.status === "completed" || pre.student_id)
    fail("Este cadastro já foi concluído. Se precisar de ajuda, fale com a equipe.", 409);
  if (!catalog(s, c).registration_open) fail("Inscrições encerradas.");
  if (!bool(d.data_consent)) fail("Confirme a ciência sobre o uso dos dados.");
  const guardianName = clean(d.guardian_name, 180, true),
    guardianWhatsapp = phone(d.guardian_whatsapp),
    name = clean(d.name || pre.name, 180, true),
    studentWhatsapp = phone(d.whatsapp || (pre.whatsapp_owner === "aluno" ? pre.whatsapp : guardianWhatsapp));
  const existing =
    duplicatePhone(s, c, studentWhatsapp) ||
    s
      .all("students")
      .find(
        (v) =>
          v.season === c.season &&
          v.class_id === pre.class_id &&
          fold(v.name) === fold(name) &&
          !v.removed_at,
      );
  let student = existing;
  if (!student) {
    const address = Object.fromEntries(
      ["street", "number", "district", "city", "state"].map((k) => [
        k,
        clean(d[k], k === "number" ? 40 : 190, k !== "state"),
      ]),
    );
    student = s.add("students", {
      name,
      season: c.season,
      class_id: pre.class_id,
      whatsapp: studentWhatsapp,
      email: email(d.email),
      instagram: "",
      guardian_name: guardianName,
      guardian_whatsapp: guardianWhatsapp,
      ...address,
      address: [address.street, address.number, address.district, address.city]
        .filter(Boolean)
        .join(", "),
      status: "inscrito",
      tags: "",
      notes: "",
      plaquinha_code: pre.code,
      photographed_at: pre.photographed_at || now(),
      created_at: now(),
    });
    s.add("families", { student_id: student.id, season: c.season, token: token() });
  }
  const done = s.put("pre_registrations", pre.id, {
    ...pre,
    name,
    status: "completed",
    student_id: student.id,
    guardian_name: guardianName,
    guardian_whatsapp: guardianWhatsapp,
    completed_at: now(),
  });
  const config = wristbandConfig(s, c.season),
    values = {
      ALUNO: name,
      RESPONSAVEL: guardianName,
      ESCOLA: pre.school_name,
      TURMA: pre.class_name,
      CODIGO: pre.code,
      LINK: publicLink(s, c.season, `autorizacao?season=${c.season}`),
      ANO: String(c.season),
    };
  const success = queueWhatsapp(s, c, {
    event: "student_completed",
    student_id: student.id,
    pre_registration_id: pre.id,
    to: pre.whatsapp,
    body: renderTemplate(config.student_completed_message_template, values),
    variables: { aluno: name, responsavel: guardianName },
    dedupe_key: `student_completed:${c.season}:${pre.code}`,
  });
  const guardian = queueWhatsapp(s, c, {
    event: "guardian_authorization",
    student_id: student.id,
    pre_registration_id: pre.id,
    to: guardianWhatsapp,
    body: renderTemplate(config.guardian_authorization_message_template, values),
    variables: { aluno: name, responsavel: guardianName, link: values.LINK },
    dedupe_key: `guardian_authorization:${c.season}:${pre.code}`,
  });
  audit(s, c, "pre_cadastro_concluido", "students", student.id);
  // Botão "avisar meu pai/mãe": wa.me pronto pro aluno encaminhar.
  const forwardText =
    `Oi! Fiz minha inscrição na formatura do Se Ligue (é gratuita). ` +
    `Pra validar, você precisa preencher a autorização aqui: ${values.LINK}`;
  return {
    message: "Cadastro concluído! Agora falta só o responsável autorizar.",
    id: student.id,
    pre_registration_id: done.id,
    whatsapp_student_status: success.status,
    whatsapp_guardian_status: guardian.status,
    guardian_whatsapp: guardianWhatsapp,
    authorization_link: values.LINK,
    forward_whatsapp_url:
      "https://wa.me/55" + guardianWhatsapp + "?text=" + encodeURIComponent(forwardText),
    forward_text: forwardText,
  };
});
