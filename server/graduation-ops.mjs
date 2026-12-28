import { add } from "./api.mjs";
import {
  can,
  clean,
  fail,
  fold,
  now,
  phone,
  requireUser,
} from "./security.mjs";
import {
  acceptedAuthorization,
  bool,
  ensureWristbands,
  isAuthorized,
  publicConfigKeys,
  queueWristbandWhatsapp,
  scoped,
  setSetting,
  setting,
  wristbandConfig,
  wristbandMessage,
  wristbandView,
} from "./domain.mjs";

const parseIds = (value) => {
  let ids = value;
  if (typeof value === "string") {
    try {
      ids = JSON.parse(value);
    } catch {
      ids = value.split(",");
    }
  }
  if (!Array.isArray(ids)) fail("Lista inválida.");
  return [...new Set(ids.map(Number).filter((id) => Number.isInteger(id) && id > 0))].slice(0, 1000);
};
const classInfo = (s, classId) => {
  const cl = s.get("classes", classId);
  return {
    class_id: classId || "",
    class_name: cl?.name || "",
    school_id: cl?.school_id || "",
    school_name: cl ? s.get("schools", cl.school_id)?.name || "" : "",
  };
};
const studentRow = (s, st) => ({
  id: st.id,
  name: st.name,
  guardian_name: st.guardian_name || "",
  guardian_whatsapp: st.guardian_whatsapp || "",
  whatsapp: st.whatsapp || "",
  ...classInfo(s, st.class_id),
});
function syncWristbands(s, c) {
  let created = 0,
    messages = 0;
  for (const st of s
    .all("students")
    .filter((v) => v.season === c.season && !v.removed_at)) {
    if (!acceptedAuthorization(s, st.id)) continue;
    const before = s
      .all("wristbands")
      .some((v) => v.student_id === st.id && v.season === c.season);
    const beforeMessages = s.all("whatsapp_queue").length;
    ensureWristbands(s, c, st);
    if (!before) created++;
    if (s.all("whatsapp_queue").length > beforeMessages) messages++;
  }
  return { created, messages };
}
function activateWhatsappQueue(s, c) {
  const config = wristbandConfig(s, c.season);
  if (!config.wristband_pickup_location) return 0;
  let changed = 0;
  for (const row of s
    .all("whatsapp_queue")
    .filter(
      (v) =>
        v.season === c.season &&
        v.event === "wristband_pickup" &&
        v.status === "pending_configuration",
    )) {
    const st = s.get("students", row.student_id);
    if (!st) continue;
    s.put("whatsapp_queue", row.id, {
      ...row,
      body: wristbandMessage(s, c.season, st, config),
      status: row.to ? "queued" : "missing_phone",
      updated_at: now(),
    });
    changed++;
  }
  return changed;
}

add("wristband_config", "admin", false, (s, c) => ({
  config: wristbandConfig(s, c.season),
  queue: {
    pending_configuration: s
      .all("whatsapp_queue")
      .filter((v) => v.season === c.season && v.status === "pending_configuration")
      .length,
    queued: s
      .all("whatsapp_queue")
      .filter((v) => v.season === c.season && v.status === "queued").length,
  },
}));
add("wristband_config_save", "admin", true, (s, c, d) => {
  for (const key of [
    ...publicConfigKeys,
    "public_base_url",
    "wristband_message_template",
    "pre_registration_message_template",
    "pre_registration_guardian_message_template",
    "student_completed_message_template",
    "guardian_authorization_message_template",
    "authorization_confirmed_message_template",
  ]) {
    if (d[key] === undefined) continue;
    let value = clean(d[key], key.endsWith("_template") ? 2000 : 500);
    if (key === "help_whatsapp" && value) value = phone(value);
    if (key.endsWith("_deadline") || key.endsWith("_opens_at")) {
      if (value && Number.isNaN(Date.parse(value)))
        fail("Confira as datas e prazos informados.");
    }
    setSetting(s, key, value, c.season);
  }
  const config = wristbandConfig(s, c.season);
  for (const row of s
    .all("wristbands")
    .filter((v) => v.season === c.season && !v.holders?.every((h) => h.picked_up_at))) {
    if (row.pickup_deadline !== config.wristband_pickup_deadline)
      s.put("wristbands", row.id, {
        ...row,
        pickup_deadline: config.wristband_pickup_deadline,
      });
  }
  const queuedBefore = s
    .all("whatsapp_queue")
    .filter((v) => v.season === c.season && v.status === "queued").length;
  const synced = syncWristbands(s, c);
  activateWhatsappQueue(s, c);
  const activated = Math.max(
    0,
    s.all("whatsapp_queue").filter((v) => v.season === c.season && v.status === "queued")
      .length - queuedBefore,
  );
  return {
    message:
      "Configuração salva." +
      (config.wristband_pickup_location
        ? ` ${activated} mensagem(ns) de WhatsApp liberada(s) para a fila.`
        : " TODO: informe o local de retirada para liberar as mensagens."),
    config,
    synced,
    activated,
  };
});
add("wristband_sync", "guests", true, (s, c) => {
  const synced = syncWristbands(s, c),
    activated = activateWhatsappQueue(s, c);
  return {
    message: `${synced.created} pulseira(s) liberada(s) automaticamente; ${activated} mensagem(ns) ativada(s).`,
    ...synced,
    activated,
  };
});
add("wristband_list", "guests", false, (s, c, d) => {
  const students = new Map(
      s
        .all("students")
        .filter((v) => v.season === c.season && !v.removed_at)
        .map((v) => [v.id, v]),
    ),
    messages = s.all("whatsapp_queue").filter((v) => v.season === c.season);
  let rows = s
    .all("wristbands")
    .filter((v) => v.season === c.season && students.has(v.student_id))
    .map((row) => {
      const st = students.get(row.student_id),
        view = wristbandView(s, c, row),
        message = messages
          .filter((v) => v.student_id === st.id && v.event === "wristband_pickup")
          .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0];
      return {
        ...view,
        student: studentRow(s, st),
        message_status: message?.status || "not_queued",
        message_id: message?.id || null,
      };
    });
  if (d.school_id) rows = rows.filter((v) => Number(v.student.school_id) === Number(d.school_id));
  if (d.class_id) rows = rows.filter((v) => Number(v.student.class_id) === Number(d.class_id));
  if (d.status) rows = rows.filter((v) => v.status === d.status || v.message_status === d.status);
  if (d.q) rows = rows.filter((v) => fold(v.student.name).includes(fold(d.q)));
  rows.sort(
    (a, b) =>
      a.student.school_name.localeCompare(b.student.school_name, "pt-BR") ||
      a.student.class_name.localeCompare(b.student.class_name, "pt-BR") ||
      a.student.name.localeCompare(b.student.name, "pt-BR"),
  );
  const authorized = [...students.values()].filter((st) =>
    acceptedAuthorization(s, st.id),
  );
  return {
    rows,
    config: wristbandConfig(s, c.season),
    totals: {
      authorized: authorized.length,
      released: rows.length,
      awaiting_sync: authorized.length - rows.length,
      picked_up: rows.filter((v) => v.picked_up).length,
      pending_pickup: rows.filter((v) => !v.picked_up).length,
      payment_due: rows.filter((v) => v.payment_due).length,
      pending_configuration: rows.filter(
        (v) => v.message_status === "pending_configuration",
      ).length,
      queued: rows.filter((v) => v.message_status === "queued").length,
    },
  };
});
add("wristband_pickup", "guests", true, (s, c, d) => {
  const ids = parseIds(d.ids || d.id),
    holderName = clean(d.holder, 40),
    picked = d.picked_up === undefined ? true : bool(d.picked_up);
  if (!ids.length) fail("Selecione ao menos um aluno.");
  let changed = 0;
  for (const id of ids) {
    const row = scoped(s, "wristbands", id, c);
    const holders = (row.holders || []).map((h) =>
      !holderName || h.holder === holderName
        ? {
            ...h,
            code: clean(d.code, 80) && ids.length === 1 && h.holder === holderName ? clean(d.code, 80) : h.code,
            picked_up_at: picked ? h.picked_up_at || now() : "",
            picked_by: picked ? c.user.id : "",
          }
        : h,
    );
    s.put("wristbands", id, { ...row, holders });
    changed++;
  }
  return { message: `${changed} registro(s) de retirada atualizado(s).`, changed };
});
add("wristband_paid", "guests", true, (s, c, d) => {
  const ids = parseIds(d.ids || d.id),
    holderName = clean(d.holder, 40);
  let changed = 0;
  for (const id of ids) {
    const row = scoped(s, "wristbands", id, c);
    s.put("wristbands", id, {
      ...row,
      holders: (row.holders || []).map((h) =>
        h.holder !== "Aluno" && (!holderName || h.holder === holderName)
          ? { ...h, paid_at: h.paid_at || now(), paid_by: c.user.id }
          : h,
      ),
    });
    changed++;
  }
  return { message: `${changed} pagamento(s) de pulseira registrado(s).`, changed };
});
add("wristband_whatsapp_resend", "guests", true, (s, c, d) => {
  const st = scoped(s, "students", Number(d.student_id), c);
  if (!acceptedAuthorization(s, st.id))
    fail("Só autorização aceita e confirmada libera a mensagem.");
  ensureWristbands(s, c, st);
  const message = queueWristbandWhatsapp(s, c, st, { resend: true });
  return {
    message:
      message.status === "pending_configuration"
        ? "Mensagem guardada como pendente: configure o local de retirada para liberar o envio."
        : "Mensagem de WhatsApp enfileirada novamente.",
    status: message.status,
  };
});
add("whatsapp_queue_list", "admin", false, (s, c) => ({
  rows: s
    .all("whatsapp_queue")
    .filter((v) => v.season === c.season)
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .slice(0, 500)
    .map((row) => ({
      ...row,
      student_name: s.get("students", row.student_id)?.name || "",
    })),
  provider_configured: false,
  note: "Provedor oficial ainda não configurado; mensagens ficam enfileiradas, sem envio real.",
}));

function officialRows(s, c) {
  const students = s
    .all("students")
    .filter((v) => v.season === c.season && !v.removed_at);
  return s
    .all("official_students")
    .filter((v) => v.season === c.season && !v.removed_at)
    .map((row) => {
      const matched =
        students.find((st) => st.id === row.student_id) ||
        students.find(
          (st) =>
            st.class_id === row.class_id && fold(st.name) === fold(row.name),
        );
      return {
        ...row,
        ...classInfo(s, row.class_id),
        student_id: matched?.id || row.student_id || null,
        enrolled: !!matched,
        photographed: !!(row.photographed_at || matched?.photographed_at),
      };
    })
    .sort(
      (a, b) =>
        a.school_name.localeCompare(b.school_name, "pt-BR") ||
        a.class_name.localeCompare(b.class_name, "pt-BR") ||
        a.name.localeCompare(b.name, "pt-BR"),
    );
}
add("official_students_list", "schools", false, (s, c, d) => {
  let rows = officialRows(s, c);
  if (d.school_id) rows = rows.filter((v) => Number(v.school_id) === Number(d.school_id));
  if (d.class_id) rows = rows.filter((v) => Number(v.class_id) === Number(d.class_id));
  return {
    rows,
    plaquinhas: rows.map((v) => ({
      name: v.name,
      class_name: v.class_name,
      school_name: v.school_name,
      photographed: v.photographed,
    })),
  };
});
add("official_students_import", "schools", true, (s, c, d) => {
  const cl = s.get("classes", Number(d.class_id));
  if (!cl) fail("Escolha a turma da lista oficial.");
  const text = clean(d.names, 100000, true),
    names = text
      .split(/\r?\n/)
      .map((line) => line.split(/[;,\t]/)[0].trim().replace(/^"|"$/g, ""))
      .filter(Boolean)
      .filter((name, i) => !(i === 0 && /^(nome|name|aluno)$/i.test(fold(name))));
  if (!names.length || names.length > 1000)
    fail("Informe de 1 a 1000 nomes, um por linha ou em CSV.");
  const existing = new Set(
      s
        .all("official_students")
        .filter((v) => v.season === c.season && v.class_id === cl.id && !v.removed_at)
        .map((v) => fold(v.name)),
    ),
    students = s
      .all("students")
      .filter((v) => v.season === c.season && v.class_id === cl.id && !v.removed_at);
  let created = 0,
    skipped = 0;
  for (const raw of names) {
    const name = clean(raw, 180, true),
      key = fold(name);
    if (existing.has(key)) {
      skipped++;
      continue;
    }
    existing.add(key);
    s.add("official_students", {
      season: c.season,
      class_id: cl.id,
      name,
      student_id: students.find((st) => fold(st.name) === key)?.id || null,
      photographed_at: "",
      created_at: now(),
    });
    created++;
  }
  return {
    message: `${created} nome(s) importado(s); ${skipped} repetido(s) ignorado(s).`,
    created,
    skipped,
  };
});
add("official_student_save", "schools", true, (s, c, d) => {
  const id = Number(d.id) || 0,
    old = id ? scoped(s, "official_students", id, c) : {},
    cl = s.get("classes", Number(d.class_id || old.class_id));
  if (!cl) fail("Escolha uma turma válida.");
  const name = clean(d.name, 180, true);
  if (
    s
      .all("official_students")
      .some(
        (v) =>
          v.season === c.season &&
          v.class_id === cl.id &&
          fold(v.name) === fold(name) &&
          v.id !== id &&
          !v.removed_at,
      )
  )
    fail("Este nome já está na lista oficial da turma.", 409);
  const matched = s
    .all("students")
    .find(
      (st) =>
        st.season === c.season &&
        st.class_id === cl.id &&
        fold(st.name) === fold(name) &&
        !st.removed_at,
    );
  const row = {
    ...old,
    season: c.season,
    class_id: cl.id,
    name,
    student_id: matched?.id || null,
    photographed_at:
      d.photographed === undefined
        ? old.photographed_at || ""
        : bool(d.photographed)
          ? old.photographed_at || now()
          : "",
    updated_at: now(),
  };
  const saved = id
    ? s.put("official_students", id, { ...row, id })
    : s.add("official_students", { ...row, created_at: now() });
  return { message: "Lista oficial atualizada.", id: saved.id };
});
add("official_student_delete", "schools", true, (s, c, d) => {
  const row = scoped(s, "official_students", Number(d.id), c);
  s.put("official_students", row.id, { ...row, removed_at: now() });
  return { message: "Nome removido da lista oficial." };
});
add("official_photographed_batch", "schools", true, (s, c, d) => {
  const ids = parseIds(d.ids),
    photographed = d.photographed === undefined ? true : bool(d.photographed);
  for (const id of ids) {
    const row = scoped(s, "official_students", id, c);
    s.put("official_students", id, {
      ...row,
      photographed_at: photographed ? row.photographed_at || now() : "",
      photographed_by: photographed ? c.user.id : "",
    });
    if (row.student_id) {
      const st = s.get("students", row.student_id);
      if (st)
        s.put("students", st.id, {
          ...st,
          photographed_at: photographed ? st.photographed_at || now() : "",
        });
    }
  }
  return { message: `${ids.length} aluno(s) marcado(s) como ${photographed ? "fotografado" : "não fotografado"}.` };
});
add("student_photographed_batch", "schools", true, (s, c, d) => {
  const ids = parseIds(d.ids),
    photographed = d.photographed === undefined ? true : bool(d.photographed);
  for (const id of ids) {
    const st = scoped(s, "students", id, c);
    s.put("students", id, {
      ...st,
      photographed_at: photographed ? st.photographed_at || now() : "",
    });
  }
  return { message: `${ids.length} aluno(s) atualizado(s).` };
});

export function graduationFunnel(s, c) {
  const classes = s.all("classes"),
    students = s
      .all("students")
      .filter((v) => v.season === c.season && !v.removed_at),
    official = officialRows(s, c),
    contracts = s
      .all("contracts")
      .filter((v) => v.season === c.season && !v.removed_at),
    wristbands = s
      .all("wristbands")
      .filter((v) => v.season === c.season);
  const classIds = new Set(classes.map((v) => v.id));
  const inClass = (classId, id) =>
    !classId ? true : classId === "__none__" ? !classIds.has(id) : id === classId;
  const stagesFor = (classId) => {
    const off = official.filter((v) => inClass(classId, v.class_id)),
      enrolled = students.filter((v) => inClass(classId, v.class_id)),
      enrolledIds = new Set(enrolled.map((v) => v.id)),
      authorized = enrolled.filter((st) => acceptedAuthorization(s, st.id)),
      packages = new Set(
        contracts
          .filter((v) => enrolledIds.has(v.student_id))
          .map((v) => v.student_id),
      ),
      released = wristbands.filter((v) => enrolledIds.has(v.student_id)),
      picked = released.filter((v) =>
        wristbandView(s, c, v).picked_up,
      );
    const photographed = off.length
      ? off.filter((v) => v.photographed).length
      : enrolled.filter((v) => v.photographed_at).length;
    const preRegistered = s
      .all("pre_registrations")
      .filter(
        (v) =>
          v.season === c.season &&
          !v.removed_at &&
          inClass(classId, v.class_id),
      ).length;
    const values = {
      official: off.length,
      photographed,
      pre_registered: preRegistered,
      enrolled: enrolled.length,
      authorized: authorized.length,
      packages: packages.size,
      wristbands_released: released.length,
      wristbands_picked_up: picked.length,
    };
    const order = [
      "official",
      "photographed",
      "pre_registered",
      "enrolled",
      "authorized",
      "packages",
      "wristbands_released",
      "wristbands_picked_up",
    ];
    return {
      ...values,
      conversions: Object.fromEntries(
        order.slice(1).map((key, i) => [
          key,
          values[order[i]] ? Math.round((1000 * values[key]) / values[order[i]]) / 10 : null,
        ]),
      ),
      baile: null,
    };
  };
  const rows = classes.map((cl) => ({
    ...classInfo(s, cl.id),
    stages: stagesFor(cl.id),
  }));
  const stageOrder = ["official","photographed","pre_registered","enrolled","authorized","packages","wristbands_released","wristbands_picked_up"];
  const aggregate = (stageList) => {
    const totals = Object.fromEntries(stageOrder.map((k) => [k, 0]));
    for (const stages of stageList)
      for (const key of stageOrder) totals[key] += stages[key] || 0;
    totals.conversions = Object.fromEntries(
      stageOrder.slice(1).map((key, i) => [
        key,
        totals[stageOrder[i]] ? Math.round((1000 * totals[key]) / totals[stageOrder[i]]) / 10 : null,
      ]),
    );
    totals.baile = null;
    return totals;
  };
  const schoolRows = s.all("schools").map((school) => {
    const ids = classes.filter((cl) => cl.school_id === school.id).map((cl) => cl.id);
    return {
      school_id: school.id,
      school_name: school.name,
      stages: aggregate(rows.filter((v) => ids.includes(v.class_id)).map((v) => v.stages)),
    };
  });
  // Total da temporada = soma das turmas + registros sem turma válida,
  // para bater com a soma por escola/turma exibida abaixo.
  const unassigned = stagesFor("__none__");
  const totals = aggregate([...rows.map((v) => v.stages), unassigned]);
  const classesWithOfficial = new Set(official.map((v) => v.class_id));
  const officialMeta = {
    total_classes: classes.length,
    classes_with_official: classes.filter((cl) => classesWithOfficial.has(cl.id)).length,
    classes_without_official: classes
      .filter((cl) => !classesWithOfficial.has(cl.id))
      .map((cl) => ({ ...classInfo(s, cl.id) })),
    complete: classes.length > 0 && classes.every((cl) => classesWithOfficial.has(cl.id)),
  };
  const pendencies = {
    not_photographed: official.filter((v) => !v.photographed),
    not_enrolled: official.filter((v) => !v.enrolled),
    pre_not_completed: s
      .all("pre_registrations")
      .filter((v) => v.season === c.season && v.status === "awaiting_student" && !v.removed_at)
      .map((v) => ({
        id: v.id,
        name: v.name,
        whatsapp: v.whatsapp,
        guardian_whatsapp: "",
        ...classInfo(s, v.class_id),
      })),
    not_authorized: students
      .filter((st) => !acceptedAuthorization(s, st.id))
      .map((st) => studentRow(s, st)),
    without_package: students
      .filter(
        (st) =>
          acceptedAuthorization(s, st.id) &&
          !contracts.some((v) => v.student_id === st.id),
      )
      .map((st) => studentRow(s, st)),
    wristband_not_released: students
      .filter(
        (st) =>
          acceptedAuthorization(s, st.id) &&
          !wristbands.some((v) => v.student_id === st.id),
      )
      .map((st) => studentRow(s, st)),
    wristband_not_picked_up: wristbands
      .filter((v) => !wristbandView(s, c, v).picked_up)
      .map((v) => {
        const st = students.find((x) => x.id === v.student_id);
        return st ? { ...studentRow(s, st), wristband_id: v.id, status: wristbandView(s, c, v).status } : null;
      })
      .filter(Boolean),
  };
  return {
    season: c.season,
    totals,
    official_meta: officialMeta,
    schools: schoolRows,
    classes: rows,
    pendencies,
    baile: {
      configured: false,
      label: "Baile não configurado / sem dados neste sistema",
      value: null,
    },
    config: wristbandConfig(s, c.season),
  };
}
add("graduation_funnel", "dashboard", false, (s, c) => {
  requireUser(c, "students");
  return graduationFunnel(s, c);
});
