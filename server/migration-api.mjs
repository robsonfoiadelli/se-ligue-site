import { mkdir, writeFile, readFile, unlink } from "node:fs/promises";
import { resolve } from "node:path";
import { add } from "./api.mjs";
import { validateExport, planImport } from "./importer.mjs";
import { Snapshot } from "./store.mjs";
import { requireUser, fail, token, digest, now } from "./security.mjs";
export async function migrationPreview(
  store,
  ctx,
  file,
  dataDir,
  options = {},
) {
  requireUser(ctx, "admin");
  if (
    !file ||
    !file.originalname.toLowerCase().endsWith(".json") ||
    file.size > 50 * 1024 * 1024
  )
    fail("Selecione um JSON do exportador, de até 50 MB.");
  let input;
  try {
    input = validateExport(file.buffer.toString("utf8"));
    if (options.mode) input.mode = options.mode;
    if (options.contact_mapping)
      input.contact_mapping = JSON.parse(options.contact_mapping);
    input = validateExport(input);
  } catch (e) {
    if (e instanceof SyntaxError) fail("O arquivo não contém um JSON válido.");
    throw e;
  }
  const id = token(),
    path = resolve(dataDir, "imports", id + ".json");
  await mkdir(resolve(dataDir, "imports"), { recursive: true, mode: 0o700 });
  await writeFile(path, JSON.stringify(input), { mode: 0o600, flag: "wx" });
  try {
    return await store.transaction((s) => {
      const clone = new Snapshot(
          [...s.docs].map(([k, v]) => {
            const [bucket, id] = k.split("\0");
            return { bucket, id, payload: JSON.stringify(v) };
          }),
          s.revision,
        ),
        plan = planImport(clone, input),
        hash = digest(input);
      s.put("import_previews", id, {
        id,
        user_id: ctx.user.id,
        path,
        hash,
        base_revision: s.revision,
        expires: Date.now() + 3600000,
        consumed: false,
      });
      return {
        ...plan,
        preview_id: id,
        digest: hash,
        expires_at: new Date(Date.now() + 3600000).toISOString(),
      };
    });
  } catch (e) {
    await unlink(path).catch(() => {});
    throw e;
  }
}
add("wp_import_apply", "admin", true, async (s, c, d) => {
  const p = s.get("import_previews", d.preview_id);
  if (!p || p.user_id !== c.user.id || p.consumed || p.expires < Date.now())
    fail("Prévia expirada ou indisponível. Confira o arquivo novamente.", 409);
  if (p.hash !== d.digest) fail("Prévia inválida.", 409);
  if (s.revision !== p.base_revision)
    fail(
      "Os dados mudaram depois da prévia. Confira o arquivo novamente antes de importar.",
      409,
    );
  let input;
  try {
    input = JSON.parse(await readFile(p.path, "utf8"));
  } catch {
    fail("O arquivo da prévia não está disponível. Envie novamente.", 409);
  }
  if (digest(input) !== p.hash) fail("O arquivo mudou. Envie novamente.", 409);
  const report = planImport(s, input, { apply: true, userId: c.user.id });
  s.put("import_previews", p.id, { ...p, consumed: true });
  return { message: "Importação concluída.", ...report };
});
add("wp_import_history", "admin", false, (s) => ({
  rows: s
    .all("import_batches")
    .filter((v) => !v.package_job)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 100),
}));
add("wp_import_report", "admin", false, (s, c, d) => {
  const r = s.get("import_batches", d.id);
  if (!r) fail("Importação não encontrada.", 404);
  return {
    ...r,
    contact_issues: s
      .all("legacy")
      .filter((v) => v.export_id === r.id && v.contact_state === "review")
      .map((v) => ({
        table: v.source_table,
        id: v.source_id,
        reason: v.contact_reason,
      })),
    issues: s
      .all("legacy")
      .filter(
        (v) =>
          v.export_id === r.id && ["review", "conflicts"].includes(v.state),
      )
      .map((v) => ({
        table: v.source_table,
        id: v.source_id,
        entity: v.entity,
        state: v.state,
        reason: v.reason,
      })),
  };
});
add("wp_import_records", "admin", false, (s, c, d) => {
  const all = s.all("legacy"),
    q = String(d.q || "").toLowerCase(),
    rows = all.filter(
      (v) =>
        (!d.table || v.source_table === d.table) &&
        (!d.year || String(v.season) === String(d.year)) &&
        (!q ||
          [v.source_table, v.source_id, JSON.stringify(v.raw)].some((x) =>
            String(x).toLowerCase().includes(q),
          )),
    );
  const size = 30,
    total = rows.length,
    pages = Math.max(1, Math.ceil(total / size)),
    page = Math.min(pages, Math.max(1, Number(d.page) || 1));
  return {
    rows: rows
      .slice((page - 1) * size, page * size)
      .map(({ raw, canonical, ...v }) => v),
    total,
    pages,
    page,
    tables: [...new Set(all.map((v) => v.source_table))],
    years: [...new Set(all.map((v) => v.season).filter(Boolean))].sort(),
  };
});
add("wp_import_record", "admin", false, (s, c, d) => {
  const r = s.get("legacy", d.id);
  if (!r) fail("Registro não encontrado.", 404);
  return r;
});
