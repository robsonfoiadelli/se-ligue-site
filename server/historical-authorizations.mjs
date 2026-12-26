import { clean, fold, phone, email, now } from "./security.mjs";
const positive = (v) =>
  ["sim", "yes", "1", "true"].includes(
    String(v ?? "")
      .trim()
      .toLowerCase(),
  );
const negative = (v) =>
  ["nao", "não", "no", "0", "false"].includes(
    String(v ?? "")
      .trim()
      .toLowerCase(),
  );
const identity = (name, school, klass, season) =>
  [season, fold(name), fold(school), fold(klass)].join("|");
export function historicalAuthorization(s, ex, t, row, explicit) {
  const d = row.data,
    raw = row.raw,
    season = Number(row.season ?? t.season);
  const originalName = [raw.nome_aluno, raw.sobrenome_aluno]
    .filter(Boolean)
    .join(" ")
    .trim();
  const originalSchool = clean(raw.escola, 190),
    originalClass = clean(raw.turma, 190);
  const fullIdentity = originalName && originalSchool && originalClass;
  const studentIdentity = (st) => {
    const klass = s.get("classes", st.class_id),
      school = klass && s.get("schools", klass.school_id);
    return identity(st.name, school?.name, klass?.name, st.season);
  };
  const wanted = identity(originalName, originalSchool, originalClass, season);
  let student =
    explicit &&
    explicit.season === season &&
    (!fullIdentity || studentIdentity(explicit) === wanted)
      ? explicit
      : null;
  let reason = "";
  if (!student && fullIdentity) {
    if (!s.historicalStudentIndex) {
      s.historicalStudentIndex = new Map();
      for (const st of s.all("students")) {
        const k = studentIdentity(st);
        if (!s.historicalStudentIndex.has(k))
          s.historicalStudentIndex.set(k, []);
        s.historicalStudentIndex.get(k).push(st);
      }
    }
    const matches = s.historicalStudentIndex.get(wanted) || [];
    if (matches.length === 1) student = matches[0];
    else
      reason =
        matches.length > 1
          ? "Há mais de um aluno com o mesmo nome, escola e turma."
          : "Nenhum aluno corresponde exatamente ao nome, escola e turma do original.";
  }
  if (!student && !reason)
    reason = "Aluno não identificado com segurança no original.";
  const yes =
    positive(raw.autorizo) && (d.accepted === true || d.accepted === 1);
  const no = negative(raw.autorizo);
  const guardian = clean(d.guardian, 180),
    created = clean(d.created_at, 100);
  const validation = [];
  let whatsapp = "",
    mail = "";
  try {
    if (d.whatsapp) whatsapp = phone(d.whatsapp);
  } catch {
    validation.push("WhatsApp original inválido; conferir contato.");
  }
  try {
    if (d.email) mail = email(d.email);
  } catch {
    validation.push("E-mail original inválido; conferir contato.");
  }
  if (!guardian || !created || !Number.isFinite(Date.parse(created)))
    reason = "Responsável ou data original ausente/inválida.";
  const confirmed =
    yes &&
    student &&
    guardian &&
    created &&
    Number.isFinite(Date.parse(created));
  const state = no ? "declined" : confirmed ? "confirmed" : "review";
  const school = s
    .all("schools")
    .find((v) => fold(v.name) === fold(originalSchool));
  const imageKeys = [
    "autorizo_uso_de_imagem",
    "uso_de_imagem",
    "autorizo_imagem",
  ];
  const image = imageKeys.some((k) => Object.hasOwn(raw, k))
    ? {
        image_consent:
          (d.image_consent === true || d.image_consent === 1) &&
          imageKeys.some((k) => positive(raw[k])),
      }
    : {};
  return {
    ...image,
    guardian,
    cpf: clean(d.cpf, 30),
    whatsapp,
    email: mail,
    whatsapp_original: d.whatsapp || "",
    email_original: d.email || "",
    street: clean(d.street, 190),
    number: clean(d.number, 190),
    district: clean(d.district, 190),
    city: clean(d.city, 190),
    season,
    created_at: created || null,
    imported_at: now(),
    signature: "",
    accepted: yes,
    student_id: confirmed ? student.id : null,
    original_student_name: originalName,
    original_school_name: originalSchool,
    original_class_name: originalClass,
    original_school_id: school?.id || null,
    evidence_type: "wordpress_historical",
    evidence_label: "Autorização histórica — WordPress",
    reconciliation_version: 2,
    link_status: state,
    review_reason:
      state === "review"
        ? reason || "Aceite positivo não comprovado no original."
        : state === "declined"
          ? "O original registra que não autoriza a participação."
          : "",
    validation_issues: validation,
    source: {
      installation_id: ex.source.installation_id,
      table: t.name,
      id: String(row.id),
    },
    terms: d.terms || "",
  };
}
export const isHistorical = (row) =>
  row.raw && Object.hasOwn(row.raw, "autorizo") && !String(row.data.signature ?? "").trim();
