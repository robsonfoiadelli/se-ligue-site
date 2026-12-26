import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStore, Snapshot } from "../server/store.mjs";
import { validateExport, planImport } from "../server/importer.mjs";
import { dispatch } from "../server/api.mjs";
import { createApp } from "../server/index.mjs";
import { digest, passwordHash, passwordVerify } from "../server/security.mjs";
import { sealBackup, openBackup } from "../server/backups.mjs";
const model = JSON.parse(
  await readFile(
    new URL("../docs/wordpress-export-example.json", import.meta.url),
    "utf8",
  ),
);
test("importação conserva 2026, dependências, arquivo bruto, revisão e reimportação sem duplicar", async () => {
  const dir = await mkdtemp(join(tmpdir(), "sl-"));
  const store = await createStore({ path: dir });
  try {
    const preview = await store.read((s) => planImport(s, model));
    assert.equal(preview.totals.imported, 3);
    assert.equal(preview.totals.review, 1);
    assert.equal(await store.read((s) => s.all("students").length), 0);
    await store.transaction((s) =>
      planImport(s, model, { apply: true, userId: 1 }),
    );
    const data = await store.read((s) => ({
      students: s.all("students"),
      classes: s.all("classes"),
      raw: s.all("legacy"),
      links: s.all("import_links"),
    }));
    assert.equal(data.students[0].season, 2026);
    assert.equal(data.students[0].class_id, data.classes[0].id);
    assert.equal(data.raw.length, 4);
    const again = await store.transaction((s) =>
      planImport(
        s,
        { ...model, export_id: "outro-export-0002" },
        { apply: true },
      ),
    );
    assert.equal(again.totals.skipped, 4);
    assert.equal(await store.read((s) => s.all("students").length), 1);
    const changed = structuredClone(model);
    changed.export_id = "outro-export-0003";
    changed.tables[2].rows[0].data.name = "Nome alterado";
    const conflict = await store.transaction((s) =>
      planImport(s, changed, { apply: true }),
    );
    assert.equal(conflict.totals.conflicts, 1);
    assert.equal(
      await store.read((s) => s.all("students")[0].name),
      "Aluno fictício do modelo",
    );
  } finally {
    await store.close();
    await rm(dir, { recursive: true, force: true });
  }
});
test("validação não executa SQL, rejeita versão, IDs repetidos, dados de contas e perde zero registros em rollback", async () => {
  assert.throws(() => validateExport({ ...model, version: 2 }));
  const duplicate = structuredClone(model);
  duplicate.tables[0].rows.push(duplicate.tables[0].rows[0]);
  assert.throws(() => validateExport(duplicate));
  const accounts = structuredClone(model);
  accounts.tables[0].name = "wp_users";
  assert.throws(() => validateExport(accounts));
  assert.throws(() => validateExport("DROP TABLE wp_users;"));
  const dir = await mkdtemp(join(tmpdir(), "sl-")),
    store = await createStore({ path: dir });
  try {
    await assert.rejects(
      store.transaction((s) => {
        planImport(s, model, { apply: true });
        throw Error("falha simulada");
      }),
    );
    assert.equal(await store.read((s) => s.all("students").length), 0);
  } finally {
    await store.close();
    await rm(dir, { recursive: true, force: true });
  }
});
test("hash estável, senha scrypt e backup autenticado", () => {
  assert.equal(digest({ b: 2, a: 1 }), digest({ a: 1, b: 2 }));
  const p = passwordHash("Senha-ficticia-12345");
  assert.equal(passwordVerify("Senha-ficticia-12345", p), true);
  assert.equal(passwordVerify("errada", p), false);
  const data = { format: "se-ligue.node.backup", version: 1, documents: [] },
    bytes = sealBackup(data, "Backup-ficticio-12345");
  assert.deepEqual(openBackup(bytes, "Backup-ficticio-12345"), data);
  assert.throws(() => openBackup(bytes, "senha-errada-1234"));
});
test("API real Node: setup, sessão, CSRF, upload, prévia, commit, relatório e bloqueio para anônimo", async () => {
  const dir = await mkdtemp(join(tmpdir(), "sl-http-")),
    store = await createStore({ path: dir });
  const { app } = await createApp({
    store,
    dataDir: dir,
    publicUrl: "http://127.0.0.1",
  });
  const server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const base = "http://127.0.0.1:" + server.address().port;
  let cookie = "",
    csrf = "";
  async function page(path) {
    const r = await fetch(base + path, {
      headers: cookie ? { cookie } : {},
      redirect: "manual",
    });
    if (r.headers.get("set-cookie"))
      cookie = r.headers.get("set-cookie").split(";")[0];
    const text = await r.text();
    const payload = text.match(
      /<script id="react-bootstrap" type="application\/json">(.*?)<\/script>/s,
    );
    if (payload) csrf = JSON.parse(payload[1]).csrf;
    else csrf = text.match(/name="csrf" value="([^"]+)"/)?.[1] || csrf;
    return { r, text };
  }
  async function post(path, data, form = false) {
    const r = await fetch(base + path, {
      method: "POST",
      headers: {
        cookie,
        "X-CSRF-Token": csrf,
        ...(!form
          ? { "Content-Type": "application/x-www-form-urlencoded" }
          : {}),
      },
      body: form ? data : new URLSearchParams(data),
      redirect: "manual",
    });
    if (r.headers.get("set-cookie"))
      cookie = r.headers.get("set-cookie").split(";")[0];
    return r;
  }
  try {
    const initial = await page("/setup");
    assert.ok(initial.text.includes('"page":"cadastro"'));
    assert.ok(!initial.text.includes("setup_token"));

    let r = await post("/setup", {
      name: "Administrador de teste",
      email: "admin@example.test",
      password: "Senha-ficticia-12345",
    });
    assert.equal(r.status, 303);
    r = await post("/cadastro", {
      name: "Intruso",
      email: "outra@example.test",
      password: "Outra-senha-ficticia-123",
    });
    assert.equal(r.status, 409);
    assert.equal(await store.read((s) => s.all("users").length), 1);
    await page("/login");
    r = await post("/login", {
      email: "admin@example.test",
      password: "Senha-ficticia-12345",
    });
    assert.equal(r.status, 303);
    await page("/dashboard");
    r = await fetch(base + "/api?action=save_school", {
      method: "POST",
      headers: { cookie, "Content-Type": "application/x-www-form-urlencoded" },
      body: "name=Teste",
    });
    assert.equal(r.status, 403);
    const f = new FormData();
    f.set(
      "file",
      new Blob([JSON.stringify(model)], { type: "application/json" }),
      "modelo.json",
    );
    r = await post("/api?action=wp_import_preview", f, true);
    assert.equal(r.status, 200, await r.clone().text());
    const plan = await r.json();
    assert.equal(plan.totals.imported, 3);
    r = await post("/api?action=wp_import_apply", {
      preview_id: plan.preview_id,
      digest: plan.digest,
    });
    assert.equal(r.status, 200, await r.clone().text());
    assert.equal((await r.json()).totals.imported, 3);
    r = await fetch(base + "/api?action=wp_import_history", {
      headers: { cookie },
    });
    assert.equal((await r.json()).rows.length, 1);
    r = await post("/api?action=wp_import_apply", {
      preview_id: plan.preview_id,
      digest: plan.digest,
    });
    assert.equal(r.status, 409);
    r = await fetch(
      base + "/api?action=wp_import_report&id=" + model.export_id,
    );
    assert.equal(r.status, 401);
    assert.equal(await store.read((s) => s.all("students")[0].season), 2026);
  } finally {
    await new Promise((r) => server.close(r));
    await store.close();
    await rm(dir, { recursive: true, force: true });
  }
});
test("domínio Node: escola/turma, aluno e responsável, WhatsApp único por ano e permissões", async () => {
  const s = new Snapshot(),
    admin = { id: 1, name: "Equipe", role: "admin" },
    ctx = { user: admin, season: 2026, write: true, action: "save_school" };
  s.put("seasons", 2026, { id: 2026, year: 2026, archived: false });
  const school = await dispatch("save_school", s, ctx, {
      name: "Escola Teste",
    }),
    cl = await dispatch(
      "save_class",
      s,
      { ...ctx, action: "save_class" },
      { name: "3º A", school_id: school.id },
    );
  const d = {
    name: "Aluna fictícia",
    school_id: school.id,
    class_id: cl.id,
    whatsapp: "(11) 99999-1234",
    guardian_name: "Responsável fictício",
    guardian_whatsapp: "11988881234",
    street: "Rua do teste",
    number: "1",
    district: "Centro",
    city: "Ferraz de Vasconcelos",
    email: "",
  };
  const st = await dispatch(
    "save_student",
    s,
    { ...ctx, action: "save_student" },
    d,
  );
  assert.equal(s.get("students", st.id).guardian_name, d.guardian_name);
  assert.equal(s.get("students", st.id).email, "");
  await assert.rejects(
    dispatch(
      "save_student",
      s,
      { ...ctx, action: "save_student" },
      { ...d, name: "Outra grafia" },
    ),
    /Já existe uma inscrição/,
  );
  await assert.rejects(
    dispatch(
      "save_school",
      s,
      { ...ctx, user: { id: 2, role: "leitura" }, action: "save_school" },
      { name: "Sem acesso" },
    ),
    /acesso/,
  );
  await assert.rejects(
    dispatch(
      "save_student",
      s,
      { ...ctx, action: "save_student" },
      {
        ...d,
        name: "Novo nome para endereço",
        whatsapp: "11977771234",
        city: "Ferrazz",
      },
    ),
    /Cidade não encontrada/,
  );
  const other = await dispatch(
    "save_student",
    s,
    { ...ctx, season: 2025, action: "save_student" },
    d,
  );
  assert.equal(s.get("students", other.id).season, 2025);
});
test("prévia não migra aceite inexistente e conserva outras tabelas para consulta", () => {
  const s = new Snapshot(),
    ex = structuredClone(model);
  ex.tables.push({
    name: "wp_autorizacoes",
    entity: "authorizations",
    season: 2026,
    rows: [
      {
        id: 1,
        data: {
          student_ref: { table: "wp_formatura_alunos", id: "123" },
          guardian: "Responsável",
          signature: "",
          accepted: false,
        },
        raw: { recusou: true },
      },
    ],
  });
  const r = planImport(s, ex, { apply: true });
  assert.equal(s.all("authorizations").length, 0);
  assert.equal(r.totals.review, 2);
  assert.equal(
    s.all("legacy").find((v) => v.source_table === "wp_autorizacoes").raw
      .recusou,
    true,
  );
  assert.equal(
    r.totals.imported + r.totals.skipped + r.totals.conflicts + r.totals.review,
    r.totals.total,
  );
});

test("prévia só expira por alteração de dados; sessões não invalidam a conferência", async () => {
  const { migrationPreview } = await import("../server/migration-api.mjs");
  const dir = await mkdtemp(join(tmpdir(), "sl-stale-")),
    store = await createStore({ path: dir });
  const c = {
    user: { id: 1, name: "Admin", role: "admin" },
    season: 2026,
    write: true,
  };
  const bytes = Buffer.from(JSON.stringify(model));
  try {
    const p = await migrationPreview(
      store,
      c,
      { originalname: "modelo.json", size: bytes.length, buffer: bytes },
      dir,
    );
    await store.transaction((s) =>
      s.put("sessions", "sessao-ficticia", { id: "sessao-ficticia" }),
    );
    await store.transaction((s) =>
      dispatch("wp_import_apply", s, c, {
        preview_id: p.preview_id,
        digest: p.digest,
      }),
    );
    const next = { ...model, export_id: "export-stale-0002" };
    const b = Buffer.from(JSON.stringify(next));
    const q = await migrationPreview(
      store,
      c,
      { originalname: "modelo.json", size: b.length, buffer: b },
      dir,
    );
    await store.transaction((s) => s.add("contacts", { name: "Novo contato" }));
    await assert.rejects(
      store.transaction((s) =>
        dispatch("wp_import_apply", s, c, {
          preview_id: q.preview_id,
          digest: q.digest,
        }),
      ),
      /dados mudaram/,
    );
    assert.equal(await store.read((s) => s.all("students").length), 1);
  } finally {
    await store.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test("arquivo de 10.785 registros conserva todas as linhas e reimportação não duplica", () => {
  const input = {
    ...model,
    export_id: "volume-10785-0001",
    tables: [
      {
        name: "wp_eja_teste",
        entity: "legacy",
        season: 2026,
        rows: Array.from({ length: 10785 }, (_, i) => ({
          id: String(i + 1),
          data: { nome: "Pessoa fictícia " + i },
        })),
      },
    ],
  };
  validateExport(input);
  const s = new Snapshot();
  const first = planImport(s, input, { apply: true, userId: 1 });
  assert.equal(first.totals.review, 10785);
  assert.equal(s.all("legacy").length, 10785);
  const repeat = planImport(
    s,
    { ...input, export_id: "volume-10785-0002" },
    { apply: true, userId: 1 },
  );
  assert.equal(repeat.totals.skipped, 10785);
  assert.equal(s.all("legacy").length, 10785);
});

test("contadores de tabela distinguem temporada, filtro e quantidade de convidados", async () => {
  const s = new Snapshot(),
    c = { user: { id: 1, role: "admin" }, season: 2026, write: false };
  s.add("schools", { name: "Escola de teste" });
  s.add("classes", { name: "3º A", school_id: 1 });
  s.add("students", { name: "Ana", class_id: 1, season: 2026 });
  s.add("students", { name: "Lucas", class_id: 1, season: 2026 });
  s.add("students", { name: "Ano anterior", class_id: 1, season: 2025 });
  let r = await dispatch("list", s, c, { kind: "students", q: "Ana" });
  assert.deepEqual(r.metrics, {
    records: 1,
    people: 1,
    season_records: 2,
    season_people: 2,
  });
  s.add("guests", {
    name: "Grupo A",
    student_id: 1,
    season: 2026,
    quantity: 3,
  });
  s.add("guests", {
    name: "Grupo B",
    student_id: 2,
    season: 2026,
    quantity: 2,
  });
  r = await dispatch("list", s, c, { kind: "guests", q: "Grupo A" });
  assert.deepEqual(r.metrics, {
    records: 1,
    people: 3,
    season_records: 2,
    season_people: 5,
  });
  assert.equal(r.total_people, 5);
});
