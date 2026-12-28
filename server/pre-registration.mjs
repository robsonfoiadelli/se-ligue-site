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
  acceptedAuthorization,
  audit,
  bool,
  catalog,
  declinedAuthorization,
  duplicatePhone,
  formWindow,
  messageTemplates,
  publicLink,
  queueGuardianAuthorizationWhatsapp,
  queueWhatsapp,
  renderTemplate,
  scoped,
  whatsappProviderConfigured,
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
    errors = [],
    duplicates = [],
    // Plaquinha repetida (mesmo código) não entra de novo na conferência.
    existingByCode = new Map(
      s
        .all("plaquinha_uploads")
        .filter((v) => v.season === c.season && !v.removed_at && v.code)
        .map((v) => [String(v.code).toUpperCase(), v]),
    );
  for (const [i, f] of files.entries()) {
    const ext = f.buffer?.length ? imageExt(f.buffer) : null;
    if (!ext || f.size > 12 * 1024 * 1024) {
      errors.push({ file: f.originalname || "", error: "Imagem inválida ou maior que 12 MB." });
      continue;
    }
    const qrCode = codeFromText(codes[i]),
      fileCode = codeFromText(f.originalname),
      code = qrCode || fileCode,
      existing = code ? existingByCode.get(code) : null;
    if (existing) {
      duplicates.push({
        file: f.originalname || "",
        code,
        existing_id: existing.id,
        existing_status: existing.status,
        existing_name: existing.name || "",
      });
      continue;
    }
    const stored = token() + "." + ext;
    await writeFile(resolve(dir, stored), f.buffer, { mode: 0o600, flag: "wx" });
    const row = s.add("plaquinha_uploads", {
      season: c.season,
      file_name: clean(f.originalname, 240),
      stored_name: stored,
      code,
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
    if (code) existingByCode.set(code, row);
  }
  const statusLabel = (v) =>
    v === "approved"
      ? "já aprovada, pré-cadastro já gerado"
      : "já aguardando conferência";
  return {
    message:
      (created.length
        ? `${created.length} plaquinha(s) nova(s) enviada(s) para conferência.`
        : "Nenhuma plaquinha nova enviada.") +
      (duplicates.length
        ? ` ${duplicates.length} repetida(s) não enviada(s) de novo: ` +
          duplicates
            .map((v) => `${v.code} (${statusLabel(v.existing_status)}${v.existing_name ? ", " + v.existing_name : ""})`)
            .join("; ") +
          ". Confira a que já está no painel; se a foto nova substitui a antiga, descarte a antiga e envie de novo."
        : "") +
      (errors.length ? ` ${errors.length} arquivo(s) recusado(s).` : ""),
    created,
    duplicates,
    errors,
  };
});

add("plaquinha_list", "students", false, (s, c, d) => {
  let rows = s
    .all("plaquinha_uploads")
    .filter((v) => v.season === c.season && !v.removed_at)
    // Conferência na ordem do lote enviado (mais antigas primeiro),
    // com as pendentes na frente para não sumirem da primeira página.
    .sort(
      (a, b) =>
        (a.status === "pending_review" ? 0 : 1) -
          (b.status === "pending_review" ? 0 : 1) ||
        String(a.created_at).localeCompare(String(b.created_at)) ||
        a.id - b.id,
    );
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
      // approved pode passar de pre_registrations: plaquinha repetida
      // reaproveita o pré-cadastro existente em vez de gerar outro.
      pre_registrations: pre.length,
      awaiting_student: pre.filter((v) => v.status === "awaiting_student").length,
      completed: pre.filter((v) => v.status === "completed").length,
      already_enrolled: pre.filter((v) => v.status === "already_enrolled").length,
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

export function firstMessage(s, c, pre) {
  const config = wristbandConfig(s, c.season, c.publicUrl),
    linkPath = `inscricao?season=${c.season}&pre=${pre.token}`,
    link = publicLink(s, c.season, linkPath, c.publicUrl),
    // Número da mãe/pai/responsável: texto dirigido ao responsável.
    templateKey =
      pre.whatsapp_owner === "aluno"
        ? "pre_registration_message_template"
        : "pre_registration_guardian_message_template",
    template = config[templateKey];
  return {
    body: renderTemplate(template, {
      ALUNO: pre.name,
      RESPONSAVEL: "responsável",
      ESCOLA: pre.school_name,
      TURMA: pre.class_name,
      CODIGO: pre.code,
      LINK: link,
      ANO: String(c.season),
    }),
    templateKey,
    template,
    link,
    linkPath,
  };
}
export function firstMessageBody(s, c, pre) {
  return firstMessage(s, c, pre).body;
}

function approveOne(s, c, row) {
  if (row.status === "approved" && row.pre_registration_id)
    return {
      id: row.id,
      already: true,
      created: false,
      deduplicated: true,
      pre_registration_id: row.pre_registration_id,
    };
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
  const preExisted = !!pre;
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
    // Plaquinha repetida reaproveita o pré-cadastro: não enfileira outra
    // primeira mensagem, mesmo se o código da plaquinha for diferente.
    message =
      s
        .all("whatsapp_queue")
        .find(
          (v) =>
            v.event === "pre_registration" &&
            v.pre_registration_id === pre.id &&
            !v.cancelled_at,
        ) ||
      (() => {
        const first = firstMessage(s, c, pre);
        return queueWhatsapp(s, c, {
          event: "pre_registration",
          pre_registration_id: pre.id,
          to: whatsapp,
          body: first.body,
          template: first.templateKey,
          variables: {
            aluno: name,
            responsavel: "",
            escola: info.school_name,
            turma: info.class_name,
            codigo: code,
            link: first.link,
            link_path: first.linkPath,
          },
          dedupe_key: `pre_registration:${c.season}:${pre.id}`,
          requires_public_base_url: first.template.includes("{LINK}"),
        });
      })();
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
    created: !preExisted,
    deduplicated: preExisted,
    configuration_issue: message?.configuration_issue || "",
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
    let row = null;
    try {
      row = scoped(s, "plaquinha_uploads", id, c);
      results.push(approveOne(s, c, row));
    } catch (e) {
      errors.push({
        id,
        code: row?.code || "",
        name: row?.name || "",
        file_name: row?.file_name || "",
        error: e.message,
      });
    }
  }
  const fresh = results.filter((r) => r.created && r.status === "awaiting_student").length,
    alreadyEnrolled = results.filter((r) => r.created && r.status === "already_enrolled").length,
    deduplicated = results.filter((r) => !r.already && r.deduplicated).length,
    alreadyApproved = results.filter((r) => r.already).length,
    parts = [
      fresh
        ? `${fresh} pré-cadastro(s) novo(s) gerado(s), com mensagem enfileirada`
        : "",
      alreadyEnrolled
        ? `${alreadyEnrolled} aluno(s) já estava(m) inscrito(s): plaquinha ligada ao cadastro existente, nenhuma mensagem de completar enfileirada`
        : "",
      deduplicated
        ? `${deduplicated} plaquinha(s) repetida(s): o pré-cadastro já existia e foi reaproveitado, nada novo gerado nem enfileirado`
        : "",
      alreadyApproved
        ? `${alreadyApproved} plaquinha(s) já estava(m) aprovada(s), nada novo gerado`
        : "",
      results.filter((r) => r.message_status === "pending_configuration").length
        ? `${results.filter((r) => r.message_status === "pending_configuration").length} mensagem(ns) aguardando configuração do endereço público do site — configure em Comunicações para liberar a fila`
        : "",
      errors.length
        ? `${errors.length} com erro de conferência: ` +
          errors
            .map(
              (v) =>
                `${v.code || v.file_name || "plaquinha " + v.id}${v.name ? " (" + v.name + ")" : ""} — ${v.error}`,
            )
            .join("; ")
        : "",
    ].filter(Boolean);
  return {
    message: parts.length ? parts.join(". ") + "." : "Nenhuma plaquinha alterada.",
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
    // Link já concluído mostra "já feito, falta autorizar" (ou já autorizado
    // / recusa registrada) em vez do formulário de novo.
    completed: pre.status === "completed" || !!pre.student_id,
    authorized: pre.student_id
      ? !!acceptedAuthorization(s, pre.student_id)
      : false,
    declined: pre.student_id
      ? !!declinedAuthorization(s, pre.student_id)
      : false,
  };
});

add("pre_registration_complete", "", true, (s, c, d) => {
  const pre = preByToken(s, c, d);
  if (pre.status === "completed" || pre.student_id)
    fail(
      pre.student_id && acceptedAuthorization(s, pre.student_id)
        ? "Este cadastro já foi concluído e a autorização já foi recebida. Não precisa fazer de novo."
        : "Este cadastro já foi concluído. Agora falta o responsável autorizar a participação na página de autorização.",
      409,
    );
  const window = formWindow(s, c.season, "registration");
  if (!window.open) fail(window.message || "Inscrições encerradas.");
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
    linkPath = `autorizacao?season=${c.season}`,
    values = {
      ALUNO: name,
      RESPONSAVEL: guardianName,
      ESCOLA: pre.school_name,
      TURMA: pre.class_name,
      CODIGO: pre.code,
      LINK: publicLink(s, c.season, linkPath, c.publicUrl),
      ANO: String(c.season),
    };
  const success = queueWhatsapp(s, c, {
    event: "student_completed",
    student_id: student.id,
    pre_registration_id: pre.id,
    to: pre.whatsapp,
    body: renderTemplate(config.student_completed_message_template, values),
    template: "student_completed_message_template",
    variables: {
      aluno: name,
      responsavel: guardianName,
      escola: pre.school_name,
      turma: pre.class_name,
      codigo: pre.code,
      link: values.LINK,
      link_path: linkPath,
    },
    dedupe_key: `student_completed:${c.season}:${pre.code}`,
    requires_public_base_url:
      config.student_completed_message_template.includes("{LINK}"),
  });
  const guardianNotice = queueGuardianAuthorizationWhatsapp(
    s,
    c,
    { ...student, name, guardian_name: guardianName, guardian_whatsapp: guardianWhatsapp },
    { pre_registration_id: pre.id, code: pre.code },
  );
  const guardian = guardianNotice.message;
  audit(s, c, "pre_cadastro_concluido", "students", student.id);
  // O aviso ao responsável fica na fila da equipe (provedor ainda não
  // configurado): a tela de sucesso diz isso com honestidade e oferece o
  // compartilhamento como caminho alternativo, sem depender só do aluno.
  return {
    message: "Cadastro concluído! Agora falta só o responsável autorizar.",
    id: student.id,
    pre_registration_id: done.id,
    whatsapp_student_status: success.status,
    whatsapp_guardian_status: guardian.status,
    guardian_name: guardianName,
    guardian_whatsapp: guardianWhatsapp,
    authorization_link: guardianNotice.link,
    whatsapp_provider_configured: whatsappProviderConfigured(),
  };
});
