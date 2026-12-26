import { add } from "./api.mjs";
import { fail, digest, now, clean } from "./security.mjs";
const keys = [
  "privacidade",
  "lgpd",
  "termos-de-uso",
  "cookies",
  "termos-fotos",
  "termos-convites",
  "termos-participacao",
  "autorizacao-imagem",
];
function draft(s) {
  return s.setting("legal_draft", {
    profile: { controller: "", privacy_email: "", retention: "" },
    documents: Object.fromEntries(keys.map((k) => [k, ""])),
  });
}
add("legal_admin", "admin", false, (s) => ({
  draft: draft(s),
  revision: digest(draft(s)),
  published: { version: digest(s.setting("legal_published", {})) },
  published_revision: digest(s.setting("legal_published", {})),
  schema: [],
  documents: keys.map((key) => ({ key, label: key })),
}));
add("legal_history", "admin", false, (s) => ({
  rows: s
    .all("legal_versions")
    .map((v) => ({ id: v.id, version: v.id, created_at: v.created_at })),
}));
add("legal_save", "admin", true, (s, c, d) => {
  if (d.revision !== digest(draft(s)))
    fail("Os documentos mudaram. Recarregue.", 409);
  let v;
  try {
    v = JSON.parse(d.content);
  } catch {
    fail("Documentos inválidos.");
  }
  if (!v || typeof v !== "object" || JSON.stringify(v).length > 200000)
    fail("Conteúdo inválido.");
  s.set("legal_draft", v);
  return {
    message: "Rascunho salvo.",
    revision: digest(v),
    published_version: digest(s.setting("legal_published", {})),
  };
});
add("legal_publish", "admin", true, (s, c, d) => {
  if (d.reviewed !== "1") fail("Confirme a revisão dos documentos.");
  const v = draft(s);
  if (d.revision !== digest(v)) fail("Rascunho alterado. Recarregue.", 409);
  const id = digest(v);
  s.set("legal_profile", v.profile || {});
  s.set("legal_published", v.documents || v);
  s.set("legal_published_at", now());
  s.put("legal_versions", id, { id, content: v, created_at: now() });
  return {
    message: "Documentos publicados.",
    revision: id,
    published_version: id,
  };
});
add("legal_restore", "admin", true, (s, c, d) => {
  const v = s.get("legal_versions", d.id || d.version);
  if (!v) fail("Versão não encontrada.", 404);
  s.set("legal_draft", v.content);
  return { message: "Rascunho restaurado.", revision: digest(v.content) };
});
