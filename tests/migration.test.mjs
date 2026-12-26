import test from "node:test";
import assert from "node:assert/strict";
import { Snapshot } from "../server/store.mjs";
import { planImport, validateExport, sourceKey } from "../server/importer.mjs";
import { digest } from "../server/security.mjs";
import { dispatch } from "../server/api.mjs";
import "../server/operations.mjs";
const base = () => ({
  format: "se-ligue.wordpress-export",
  version: 1,
  export_id: "export-test-0001",
  source: { installation_id: "wordpress-test-0001" },
  tables: [
    {
      name: "wp_schools",
      entity: "schools",
      rows: [{ id: 1, data: { name: "Escola teste" } }],
    },
    {
      name: "wp_classes",
      entity: "classes",
      rows: [
        {
          id: 1,
          data: { name: "3 A", school_ref: { table: "wp_schools", id: 1 } },
        },
      ],
    },
    {
      name: "wp_students",
      entity: "students",
      season: 2026,
      rows: [
        {
          id: 10,
          data: {
            name: "Aluno teste",
            whatsapp: "11999991234",
            class_ref: { table: "wp_classes", id: 1 },
          },
        },
      ],
    },
  ],
});
const auth = (id, extra = {}, raw = { autorizo: "Sim" }) => ({
  id,
  data: {
    student_ref: { table: "wp_students", id: 10 },
    guardian: "Responsável teste",
    accepted: true,
    signature: "",
    created_at: "2026-06-01 12:00:00",
    whatsapp: "11988881234",
    ...extra,
  },
  raw,
});
test("aceite histórico exige evidência original; recusa, falta de data e vínculo não autorizam", async () => {
  for (const [row, expected] of [
    [auth(1), 1],
    [auth(1, { accepted: false }, { autorizo: "nao " }), 0],
    [auth(1, {}, {}), 0],
    [auth(1, { guardian: "" }), 0],
    [auth(1, { created_at: "" }), 0],
    [auth(1, { student_ref: { table: "wp_students", id: 999 } }), 0],
    [auth(1, { signature: "Assinatura real" }, {}), 1],
  ]) {
    const s = new Snapshot(),
      ex = base();
    ex.tables.push({
      name: "wp_autorizacoes",
      entity: "authorizations",
      season: 2026,
      rows: [row],
    });
    planImport(s, ex, { apply: true });
    assert.equal(
      s.all("authorizations").filter((a) => a.student_id).length,
      expected,
    );
    if (expected && !row.data.signature) {
      const a = s.all("authorizations")[0];
      assert.equal(a.evidence_type, "wordpress_historical");
      assert.equal(a.signature, "");
      assert.equal(a.created_at, row.data.created_at);
      assert.equal(a.accepted, true);
      assert.equal(a.image_consent, undefined);
      assert.equal(a.source.table, "wp_autorizacoes");
    }
  }
});
test("reimporta o mesmo arquivo de uma instalação 1.2.1: recupera pendências e cria contatos sem duplicar alunos", () => {
  const ex = base(),
    s = new Snapshot();
  ex.tables.push({
    name: "wp_autorizacoes",
    entity: "authorizations",
    season: 2026,
    rows: [auth(1)],
  });
  planImport(s, ex, { apply: true });
  const students = s.all("students").length;
  for (const a of s.all("authorizations")) s.remove("authorizations", a.id);
  s.remove(
    "import_links",
    sourceKey(ex.source.installation_id, "wp_autorizacoes", 1),
  );
  for (const b of ["contacts", "contact_import_links"])
    for (const c of s.all(b)) s.remove(b, c.id);
  // This is the exact digest stored before the contact/mode options existed.
  s.put("import_batches", ex.export_id, {
    id: ex.export_id,
    source: ex.source.installation_id,
    export_digest: digest(validateExport(ex)),
  });
  const r = planImport(s, { ...ex, mode: "all" }, { apply: true });
  assert.equal(r.tables.find((t) => t.entity === "authorizations").imported, 1);
  assert.equal(s.all("students").length, students);
  assert.equal(s.all("contacts").length, 2);
  const twice = planImport(s, ex, { apply: true });
  assert.equal(twice.totals.imported, 0);
  assert.equal(twice.contact_totals.created, 0);
  assert.equal(s.all("authorizations").length, 1);
});
test("contatos gerais: múltiplas tabelas, telefone com +55, homônimos e parentes, arquivo integral e exclusão preservada", async () => {
  const s = new Snapshot(),
    ex = base();
  ex.mode = "contacts_only";
  ex.tables = [
    {
      name: "wp_eja",
      entity: "legacy",
      rows: [
        {
          id: 1,
          data: {
            nome: "Ana",
            sobrenome: "Teste",
            whatsapp: "(11) 99999-1234",
            cct_created: "2025-01-10",
          },
        },
      ],
    },
    {
      name: "wp_convidados",
      entity: "legacy",
      rows: [
        {
          id: 2,
          data: { nome_completo: "Ana Teste", telefone: "+55 11 99999-1234" },
        },
        {
          id: 3,
          data: { nome_completo: "Responsável Teste", telefone: "11999991234" },
        },
        {
          id: 4,
          data: { nome_completo: "Ana Teste", telefone: "11977771234" },
        },
      ],
    },
    {
      name: "wp_eventos",
      entity: "legacy",
      rows: [{ id: 1, data: { titulo: "Evento sem dados pessoais" } }],
    },
  ];
  const r = planImport(s, ex, { apply: true });
  assert.equal(r.contact_totals.created, 3);
  assert.equal(r.contact_totals.linked, 1);
  assert.equal(r.contact_totals.without_contact, 1);
  assert.equal(s.all("contacts").length, 3);
  assert.equal(s.all("legacy").length, 5);
  assert.equal(s.all("students").length, 0);
  const ana = s.all("contacts").find((c) => c.created_at === "2025-01-10");
  assert.equal(ana.sources.length, 2);
  assert.equal(ana.preference, "unknown");
  const ctx = { user: { id: 1, name: "Admin", role: "admin" }, write: false };
  const detail = await dispatch(
    "directory_detail",
    s,
    { ...ctx, action: "directory_detail" },
    { contact_key: "node:" + ana.id },
  );
  assert.equal(detail.contact.name, "Ana Teste");
  assert.equal(detail.source_refs.length, 2);
  const filtered = await dispatch(
    "directory_list",
    s,
    { ...ctx, action: "directory_list" },
    { origin: "WordPress · wp_eja" },
  );
  assert.equal(filtered.total, 1);
  s.put("contacts", ana.id, { ...ana, removed_at: "2026-01-01" });
  planImport(s, { ...ex, export_id: "export-test-0002" }, { apply: true });
  assert.equal(s.all("contacts").length, 3);
  assert.ok(s.get("contacts", ana.id).removed_at);
});
test("JSON geral e mapeamento de colunas: campos não convencionais, telefone inválido e conta rejeitada", () => {
  const s = new Snapshot();
  const ex = {
    format: "se-ligue.contacts-export",
    version: 1,
    export_id: "general-export-0001",
    source: { installation_id: "wordpress-test-0001" },
    tables: [
      {
        name: "wp_curso",
        rows: [
          { id: 1, participante: "Pessoa teste", fone_contato: "11999991234" },
          { id: 2, participante: "Número ruim", fone_contato: "123" },
        ],
      },
    ],
    contact_mapping: {
      wp_curso: {
        enabled: true,
        name: "raw.participante",
        whatsapp: "raw.fone_contato",
      },
    },
  };
  const r = planImport(s, ex, { apply: true });
  assert.equal(r.contact_totals.created, 1);
  assert.equal(r.contact_totals.review, 1);
  assert.equal(s.all("contacts")[0].name, "Pessoa teste");
  assert.equal(s.all("legacy").length, 2);
  const invalid = structuredClone(ex);
  invalid.contact_mapping.wp_curso.name = "raw.inexistente";
  assert.throws(() => planImport(new Snapshot(), invalid), /Coluna/);
  const accounts = structuredClone(ex);
  accounts.tables[0].name = "wp_users";
  assert.throws(() => validateExport(accounts), /contas/);
});

test("edição de contato importado preserva origem, endereço e data ausente; CSV respeita filtros e colunas", async () => {
  const s = new Snapshot(),
    c = s.add("contacts", {
      name: "Contato fictício",
      whatsapp: "11999991234",
      origin: "WordPress · wp_eja",
      sources: ["WordPress · wp_eja"],
      street: "Rua de teste",
      number: "15",
      created_at: null,
      preference: "blocked",
    });
  const ctx = { user: { id: 1, name: "Admin", role: "admin" }, write: true };
  await dispatch(
    "directory_save",
    s,
    { ...ctx, action: "directory_save" },
    {
      contact_key: "node:" + c.id,
      revision: 0,
      name: c.name,
      whatsapp: c.whatsapp,
    },
  );
  const saved = s.get("contacts", c.id);
  assert.equal(saved.origin, c.origin);
  assert.equal(saved.street, c.street);
  assert.equal(saved.number, c.number);
  assert.equal(saved.created_at, null);
  assert.equal(saved.preference, "blocked");
  const out = await dispatch(
    "directory_export",
    s,
    { ...ctx, write: false, action: "directory_export" },
    { origin: c.origin, columns: "name,origin" },
  );
  assert.ok(out._download.mime.includes("text/csv"));
  const csv = Buffer.from(out._download.data, "base64").toString("utf8");
  assert.ok(csv.includes(c.name));
  assert.ok(csv.includes("EJA · Sem ano"));
  assert.ok(!csv.includes(c.whatsapp));
});

test("histórico mantém múltiplos registros e recusas, confere identidades, repara o vínculo 1.3.0 e permite revisão explícita", async () => {
  const ex = base(),
    s = new Snapshot();
  ex.tables[2].rows.push({
    id: 11,
    data: {
      ...ex.tables[2].rows[0].data,
      name: "Outra pessoa",
      whatsapp: "11977771234",
    },
  });
  const raw = {
    autorizo: "Sim",
    nome_aluno: "Outra",
    sobrenome_aluno: "pessoa",
    escola: "Escola teste",
    turma: "3 A",
  };
  ex.tables.push({
    name: "wp_autorizacoes",
    entity: "authorizations",
    season: 2026,
    rows: [
      auth(1, {}, raw),
      auth(2, {}, raw),
      auth(3, { accepted: false }, { ...raw, autorizo: "nao " }),
      auth(
        4,
        {},
        { ...raw, nome_aluno: "Nome", sobrenome_aluno: "desconhecido" },
      ),
      auth(5, { whatsapp: "123" }, raw),
    ],
  });
  const plan = planImport(s, ex, { apply: true });
  assert.equal(s.all("authorizations").length, 5);
  assert.deepEqual(plan.authorization_totals, {
    records: 5,
    confirmed: 3,
    review: 1,
    declined: 1,
    students: 1,
  });
  const other = s.all("students").find((v) => v.name === "Outra pessoa"),
    wrong = s.all("students").find((v) => v.name === "Aluno teste");
  const mapped = s.get(
    "import_links",
    sourceKey(ex.source.installation_id, "wp_autorizacoes", 1),
  );
  const a = s.get("authorizations", mapped.target_id);
  assert.equal(a.student_id, other.id);
  const old = { ...a, student_id: wrong.id };
  delete old.reconciliation_version;
  s.put("authorizations", a.id, old);
  planImport(s, ex, { apply: true });
  assert.equal(s.get("authorizations", a.id).student_id, other.id);
  assert.equal(s.get("authorizations", a.id).previous_student_id, wrong.id);
  assert.equal(s.all("authorizations").length, 5);
  const pending = s
    .all("authorizations")
    .find((v) => v.link_status === "review");
  const ctx = {
    user: { id: 1, name: "Admin", role: "admin" },
    season: 2026,
    write: true,
  };
  const p = await dispatch(
    "authorization_link_preview",
    s,
    { ...ctx, action: "authorization_link_preview" },
    { id: pending.id, student_id: other.id },
  );
  await assert.rejects(
    dispatch(
      "authorization_link_apply",
      s,
      { ...ctx, action: "authorization_link_apply" },
      { id: pending.id, student_id: other.id, digest: "stale" },
    ),
    /mudou/,
  );
  await dispatch(
    "authorization_link_apply",
    s,
    { ...ctx, action: "authorization_link_apply" },
    { id: pending.id, student_id: other.id, digest: p.digest },
  );
  assert.equal(s.get("authorizations", pending.id).link_method, "manual");
  planImport(s, ex, { apply: true });
  assert.equal(s.get("authorizations", pending.id).student_id, other.id);
  const refused = s
    .all("authorizations")
    .find((v) => v.link_status === "declined");
  await assert.rejects(
    dispatch(
      "authorization_link_preview",
      s,
      { ...ctx, action: "authorization_link_preview" },
      { id: refused.id, student_id: other.id },
    ),
    /aceite/,
  );
  assert.equal(refused.student_id, null);
  const listing = await dispatch(
    "list",
    s,
    { ...ctx, write: false, action: "list" },
    { kind: "authorizations", link_status: "declined" },
  );
  assert.equal(listing.total, 1);
  assert.equal(listing.rows[0].student_name, "Outra pessoa");
});
