import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, rm, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { zipSync, strToU8 } from "fflate";
import { createHash } from "node:crypto";
import { createStore } from "../server/store.mjs";
import { preparePackage, extractPackage } from "../server/package-import.mjs";
import { dispatch } from "../server/api.mjs";
const sha = (b) => createHash("sha256").update(b).digest("hex");
const ctx = {
  user: { id: 1, name: "Admin", role: "admin" },
  season: 2026,
  write: true,
};
function bundle({ count = 2, large = false } = {}) {
  const source = {
      installation_id: "wordpress-package-test-0001",
      site_url: "https://example.invalid",
    },
    parts = [],
    files = {};
  for (let i = 0; i < count; i++) {
    const rows = large
      ? Array.from({ length: 60 }, (_, j) => ({
          id: i * 60 + j,
          data: { nome: "Pessoa " + (i * 60 + j), texto: "x".repeat(48000) },
          raw: { nome: "Pessoa " + (i * 60 + j), texto: "x".repeat(48000) },
        }))
      : [
          {
            id: i + 1,
            data: { nome: "Pessoa teste", whatsapp: "11999991234" },
            raw: { nome: "Pessoa teste", whatsapp: "11999991234" },
          },
        ];
    const file = "lote-" + String(i + 1).padStart(5, "0") + ".json",
      bytes = strToU8(
        JSON.stringify({
          format: "se-ligue.wordpress-export",
          version: 1,
          mode: "contacts_only",
          source,
          export_id: "package-part-test-" + i,
          tables: [{ name: "wp_eja", entity: "legacy", rows }],
        }),
      );
    files[file] = bytes;
    parts.push({
      file,
      rows: rows.length,
      bytes: bytes.length,
      sha256: sha(bytes),
    });
  }
  const total_rows = parts.reduce((n, p) => n + p.rows, 0),
    total_bytes = parts.reduce((n, p) => n + p.bytes, 0);
  const manifest = {
    format: "se-ligue.wordpress-package",
    version: 1,
    package_id: "package-test-0001",
    source,
    parts,
    tables: [{ name: "wp_eja", rows: total_rows }],
    total_rows,
    total_bytes,
  };
  files["manifest.json"] = strToU8(JSON.stringify(manifest));
  return { files, manifest };
}
async function stage(store, dir, fixture) {
  const bytes = zipSync(fixture.files),
    path = join(dir, "upload-" + Math.random() + ".zip");
  await writeFile(path, bytes);
  return preparePackage(
    store,
    ctx,
    { path, size: bytes.length, originalname: "export.zip" },
    dir,
  );
}
test("pacote completo: preparação sem gravar contatos, consentimento, pausa, retomada, reenvio e rejeição de lote adulterado", async () => {
  const dir = await mkdtemp(join(tmpdir(), "sl-package-")),
    store = await createStore({ path: dir });
  try {
    const fixture = bundle(),
      job = await stage(store, dir, fixture);
    assert.equal(job.total_rows, 2);
    assert.equal(await store.read((s) => s.all("contacts").length), 0);
    const run = (action, data = {}) =>
      store.transaction((s) =>
        dispatch(action, s, { ...ctx, action }, { id: job.id, ...data }),
      );
    await assert.rejects(run("wp_package_step", { cursor: 0 }), /Confirme/);
    await run("wp_package_start", { mapping: "{}" });
    let result = await run("wp_package_step", { cursor: 0 });
    assert.equal(result.cursor, 1);
    result = await run("wp_package_step", { cursor: 0 });
    assert.equal(result.cursor, 1, "retry does not process next part");
    const stored = await store.read((s) => s.get("import_packages", job.id));
    await writeFile(join(stored.directory, "lote-00002.json"), "adulterado");
    await assert.rejects(run("wp_package_step", { cursor: 1 }), /mudou/);
    assert.equal(await store.read((s) => s.all("legacy").length), 1);
    await store.transaction((s) =>
      s.put("import_packages", job.id, {
        ...s.get("import_packages", job.id),
        expires: 0,
      }),
    );
    await assert.rejects(run("wp_package_step", { cursor: 1 }), /expirado/);
    await run("wp_package_pause");
    assert.equal(
      (await stage(store, dir, fixture)).cursor,
      1,
      "reupload preserves checkpoint",
    );
    result = await run("wp_package_step", { cursor: 1 });
    assert.equal(result.status, "completed");
    assert.equal(result.contact_totals.created, 1);
    assert.equal(result.contact_totals.linked, 1);
    assert.equal(await store.read((s) => s.all("contacts").length), 1);
    assert.equal(await store.read((s) => s.all("legacy").length), 2);
    assert.equal((await stage(store, dir, fixture)).cursor, 2);
    await assert.rejects(
      store.read((s) =>
        dispatch(
          "wp_package_status",
          s,
          {
            ...ctx,
            write: false,
            user: { id: 2, role: "admin" },
            action: "wp_package_status",
          },
          { id: job.id },
        ),
      ),
      /não encontrado/,
    );
    const corrupt = bundle();
    corrupt.files["lote-00001.json"] = strToU8("{}");
    await assert.rejects(stage(store, dir, corrupt), /corrompido/);
    const traversal = bundle();
    traversal.files["../escape.json"] = strToU8("{}");
    await assert.rejects(stage(store, dir, traversal), /nomes inválidos/);
    const unzipDir = join(dir, "bounded");
    await mkdir(unzipDir);
    const path = join(dir, "limit.zip");
    await writeFile(path, zipSync(bundle().files));
    await assert.rejects(
      extractPackage(path, unzipDir, {
        compressed: 100000,
        total: 100,
        part: 100,
        parts: 10,
        rows: 100,
      }),
      /limite/,
    );
  } finally {
    await store.close();
    await rm(dir, { recursive: true, force: true });
  }
});
test("ZIP com mais de 50 MB descompactados é conferido em lotes limitados sem elevar o limite do JSON individual", async () => {
  const dir = await mkdtemp(join(tmpdir(), "sl-large-package-")),
    store = await createStore({ path: dir });
  try {
    const fixture = bundle({ count: 10, large: true });
    assert.ok(fixture.manifest.total_bytes > 50 * 1024 * 1024);
    const job = await stage(store, dir, fixture);
    assert.equal(job.total_rows, 600);
    assert.equal(job.parts.length, 10);
    assert.equal(await store.read((s) => s.all("contacts").length), 0);
  } finally {
    await store.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test("API HTTP recebe ZIP em disco e processa lotes com transação limitada, sem reler ou perder o acervo", async () => {
  const { createApp } = await import("../server/index.mjs");
  const dir = await mkdtemp(join(tmpdir(), "sl-package-http-")),
    store = await createStore({ path: dir });
  const { app } = await createApp({
      store,
      dataDir: dir,
      publicUrl: "http://127.0.0.1",
    }),
    server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const base = "http://127.0.0.1:" + server.address().port;
  let cookie = "",
    csrf = "";
  async function call(path, data) {
    const form = data instanceof FormData;
    const r = await fetch(base + path, {
      method: data ? "POST" : "GET",
      headers: {
        ...(cookie ? { cookie } : {}),
        ...(data ? { "X-CSRF-Token": csrf } : {}),
        ...(data && !form
          ? { "Content-Type": "application/x-www-form-urlencoded" }
          : {}),
      },
      body: data ? (form ? data : new URLSearchParams(data)) : undefined,
      redirect: "manual",
    });
    if (r.headers.get("set-cookie"))
      cookie = r.headers.get("set-cookie").split(";")[0];
    return r;
  }
  async function page(path) {
    const r = await call(path),
      text = await r.text(),
      script = text.match(
        /<script id="react-bootstrap" type="application\/json">(.*?)<\/script>/s,
      );
    if (script) csrf = JSON.parse(script[1]).csrf;
  }
  try {
    await page("/setup");
    await call("/setup", {
      name: "Admin teste",
      email: "admin@example.test",
      password: "Senha-teste-123456",
    });
    await page("/login");
    await call("/login", {
      email: "admin@example.test",
      password: "Senha-teste-123456",
    });
    await page("/dashboard");
    for (const route of ['/paginas.php?conteudo=inscricao', '/paginas?conteudo=contratacao', '/configuracoes.php?conteudo=fejef', '/paginas.php?conteudo=inicio']) {
      const response = await call(route);
      assert.equal(response.status, 200);
      const html = await response.text();
      const boot = JSON.parse(html.match(/<script id="react-bootstrap" type="application\/json">(.*?)<\/script>/s)[1]);
      assert.equal(boot.section, 'page-editor', route);
    }
    const indexHtml = await (await call('/paginas.php')).text();
    assert.equal(JSON.parse(indexHtml.match(/<script id="react-bootstrap" type="application\/json">(.*?)<\/script>/s)[1]).section, 'pages');
    assert.equal((await call('/renomeador-fotos.php')).status, 404);

    await store.transaction((s) =>
      s.put("legacy", "existing", {
        id: "existing",
        raw: { nome: "Histórico anterior" },
      }),
    );
    const bytes = zipSync(bundle().files),
      form = new FormData();
    form.set("file", new Blob([bytes]), "pacote.zip");
    let r = await call("/api?action=wp_package_prepare", form);
    assert.equal(r.status, 200, await r.clone().text());
    const job = await r.json();
    r = await call("/api?action=wp_package_start", {
      id: job.id,
      mapping: "{}",
    });
    assert.equal(r.status, 200, await r.clone().text());
    for (let cursor = 0; cursor < 2; cursor++) {
      r = await call("/api?action=wp_package_step", {
        id: job.id,
        cursor: String(cursor),
      });
      assert.equal(r.status, 200, await r.clone().text());
    }
    const result = await r.json();
    assert.equal(result.status, "completed");
    assert.equal(await store.read((s) => s.all("contacts").length), 1);
    assert.equal(await store.read((s) => s.all("legacy").length), 3);
    assert.equal(
      (await store.read((s) => s.get("legacy", "existing"))).raw.nome,
      "Histórico anterior",
    );
    await assert.rejects(
      store.transaction((s) => s.all("legacy"), {
        buckets: ["contacts"],
        writeOnlyBuckets: ["legacy"],
      }),
      /escopo/,
    );
    await assert.rejects(
      store.transaction(
        (s) => s.add("legacy", { raw: "unsafe sequential ID" }),
        { buckets: ["contacts"], writeOnlyBuckets: ["legacy"] },
      ),
      /escopo/,
    );
  } finally {
    await new Promise((r) => server.close(r));
    await store.close();
    await rm(dir, { recursive: true, force: true });
  }
});
