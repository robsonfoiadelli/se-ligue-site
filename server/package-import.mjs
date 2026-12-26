import { createReadStream } from "node:fs";
import { openSync, writeSync, closeSync } from "node:fs";
import { mkdir, readFile, rm, chmod } from "node:fs/promises";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { Unzip, UnzipInflate } from "fflate";
import { add } from "./api.mjs";
import { validateExport, planImport } from "./importer.mjs";
import { contactMapping } from "./import-contacts.mjs";
import { requireUser, fail, digest, token, now } from "./security.mjs";
export const PACKAGE_LIMITS = {
  compressed: 200 * 1024 * 1024,
  total: 1024 * 1024 * 1024,
  part: 8 * 1024 * 1024,
  parts: 500,
  rows: 500000,
};
const TTL = 7 * 86400000;
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
function publicJob(job) {
  const { directory, user_id, mapping, manifest_hash, ...out } = job;
  return { ...out, expired: job.expires < Date.now() };
}
function publicProgress(job) {
  const { parts, tables, contact_mappings, reports, ...out } = publicJob(job);
  return {
    ...out,
    part_count: parts.length,
    ...(job.status === "completed" ? { reports } : {}),
  };
}
function owned(s, c, id) {
  requireUser(c, "admin");
  const job = s.get("import_packages", id);
  if (!job || job.user_id !== c.user.id)
    fail("Pacote não encontrado para sua conta.", 404);
  return job;
}
export async function extractPackage(path, directory, limits = PACKAGE_LIMITS) {
  const entries = new Map(),
    handles = new Set();
  let total = 0,
    ended = 0;
  const unzip = new Unzip((file) => {
    if (
      !/^(manifest\.json|lote-\d{5}\.json)$/.test(file.name) ||
      entries.has(file.name)
    )
      fail("O ZIP contém nomes inválidos, repetidos ou arquivos inesperados.");
    if (entries.size >= limits.parts + 1 || ![0, 8].includes(file.compression))
      fail("ZIP excede o limite de lotes ou usa compressão não suportada.");
    const cap = file.name === "manifest.json" ? 1024 * 1024 : limits.part;
    if (file.originalSize > cap)
      fail("Um arquivo descompactado excede o limite permitido.");
    const fd = openSync(resolve(directory, file.name), "wx", 0o600),
      hash = createHash("sha256");
    handles.add(fd);
    const entry = { file: file.name, bytes: 0, sha256: "", done: false };
    entries.set(file.name, entry);
    file.ondata = (error, bytes, final) => {
      if (error) throw Error("Falha ao descompactar o pacote.");
      entry.bytes += bytes.length;
      if (file.name !== "manifest.json") total += bytes.length;
      if (entry.bytes > cap || total > limits.total)
        fail("O conteúdo descompactado excede o limite permitido.");
      hash.update(bytes);
      let pos = 0;
      while (pos < bytes.length)
        pos += writeSync(fd, bytes, pos, bytes.length - pos);
      if (final) {
        closeSync(fd);
        handles.delete(fd);
        entry.sha256 = hash.digest("hex");
        entry.done = true;
        ended++;
      }
    };
    file.start();
  });
  unzip.register(UnzipInflate);
  try {
    for await (const bytes of createReadStream(path, { highWaterMark: 16384 }))
      unzip.push(bytes, false);
    unzip.push(new Uint8Array(), true);
    if (ended !== entries.size || !entries.has("manifest.json"))
      fail("ZIP incompleto ou sem manifesto.");
    return entries;
  } finally {
    for (const fd of handles) closeSync(fd);
  }
}
export async function preparePackage(store, c, file, dataDir) {
  requireUser(c, "admin");
  if (
    !file?.path ||
    !file.originalname?.toLowerCase().endsWith(".zip") ||
    file.size > PACKAGE_LIMITS.compressed
  ) {
    if (file?.path) await rm(file.path, { force: true });
    fail("Selecione um ZIP do exportador Se Ligue de até 200 MB.");
  }
  const expired = await store.read(
    (s) => s.all("import_packages").filter((j) => j.expires < Date.now()),
    { buckets: ["import_packages"] },
  );
  for (const old of expired)
    if (old.directory?.startsWith(resolve(dataDir, "import-packages") + "/"))
      await rm(old.directory, { recursive: true, force: true });
  const directory = resolve(dataDir, "import-packages", token());
  await mkdir(directory, { recursive: true, mode: 0o700 });
  let saved = false;
  try {
    await chmod(file.path, 0o600);
    const entries = await extractPackage(file.path, directory);
    const manifestBytes = await readFile(resolve(directory, "manifest.json"));
    let m;
    try {
      m = JSON.parse(manifestBytes);
    } catch {
      fail("Manifesto inválido.");
    }
    if (
      !m ||
      typeof m !== "object" ||
      Array.isArray(m) ||
      m.format !== "se-ligue.wordpress-package" ||
      m.version !== 1 ||
      !/^[-a-zA-Z0-9_]{8,100}$/.test(m.package_id || "") ||
      !/^[-a-zA-Z0-9_]{8,100}$/.test(m.source?.installation_id || "")
    )
      fail(
        "Formato de pacote não reconhecido. Atualize o exportador WordPress.",
      );
    if (
      !Array.isArray(m.parts) ||
      !m.parts.length ||
      m.parts.length > PACKAGE_LIMITS.parts ||
      entries.size !== m.parts.length + 1
    )
      fail("A lista de lotes não corresponde aos arquivos do ZIP.");
    if (
      !Number.isInteger(m.total_rows) ||
      m.total_rows < 1 ||
      m.total_rows > PACKAGE_LIMITS.rows ||
      !Number.isInteger(m.total_bytes) ||
      m.total_bytes < 1 ||
      m.total_bytes > PACKAGE_LIMITS.total ||
      (m.source.site_url !== undefined && typeof m.source.site_url !== "string")
    )
      fail("Totais ou origem inválidos no manifesto.");
    const names = new Set(),
      exportIds = new Set(),
      recordIds = new Set(),
      tables = new Map(),
      mappings = new Map();
    let rows = 0,
      bytes = 0;
    for (const p of m.parts) {
      if (!/^lote-\d{5}\.json$/.test(p.file) || names.has(p.file))
        fail("Lote duplicado ou inválido no manifesto.");
      names.add(p.file);
      const actual = entries.get(p.file);
      if (!actual || actual.bytes !== p.bytes || actual.sha256 !== p.sha256)
        fail("Lote ausente ou corrompido: " + p.file);
      const input = validateExport(
        (await readFile(resolve(directory, p.file))).toString("utf8"),
      );
      if (
        input.source.installation_id !== m.source.installation_id ||
        input.total !== p.rows ||
        input.total > 5000 ||
        exportIds.has(input.export_id) ||
        input.tables.some((t) => t.entity !== "legacy")
      )
        fail(
          "Os lotes têm origens, IDs, quantidades ou destinos incompatíveis.",
        );
      exportIds.add(input.export_id);
      rows += input.total;
      bytes += actual.bytes;
      if (rows > PACKAGE_LIMITS.rows)
        fail("Pacote acima de 500 mil registros.");
      for (const t of input.tables) {
        tables.set(t.name, (tables.get(t.name) || 0) + t.rows.length);
        const config = contactMapping(t);
        const previous = mappings.get(t.name);
        if (
          previous &&
          JSON.stringify(previous.columns) !== JSON.stringify(config.columns)
        )
          fail(
            "As colunas mudaram entre lotes da tabela " +
              t.name +
              ". Gere outra exportação.",
          );
        mappings.set(t.name, config);
        for (const r of t.rows) {
          const key = digest([t.name, String(r.id)]);
          if (recordIds.has(key))
            fail("O pacote repete um ID dentro da mesma tabela.");
          recordIds.add(key);
        }
      }
    }
    if (rows !== m.total_rows || bytes !== m.total_bytes)
      fail("Os totais do manifesto não conferem.");
    if (
      !Array.isArray(m.tables) ||
      m.tables.length > 500 ||
      m.tables.some(
        (t) =>
          !t ||
          typeof t !== "object" ||
          !/^[-a-zA-Z0-9_]{1,120}$/.test(t.name || "") ||
          !Number.isInteger(t.rows) ||
          t.rows < 0,
      ) ||
      new Set(m.tables.map((t) => t.name)).size !== m.tables.length ||
      m.tables.some((t) => (tables.get(t.name) || 0) !== t.rows) ||
      [...tables.keys()].some((name) => !m.tables.some((t) => t.name === name))
    )
      fail("As tabelas do manifesto não conferem.");
    const id = digest([m.source.installation_id, m.package_id]),
      hash = sha(manifestBytes);
    const result = await store.transaction(
      (s) => {
        const old = s.get("import_packages", id);
        if (old && (old.user_id !== c.user.id || old.manifest_hash !== hash))
          fail(
            "Este pacote já está registrado com outro conteúdo ou conta.",
            409,
          );
        const job = {
          ...old,
          id,
          user_id: c.user.id,
          directory,
          manifest_hash: hash,
          package_id: m.package_id,
          source: m.source,
          parts: m.parts,
          tables: m.tables,
          contact_mappings: [...mappings.values()],
          total_rows: rows,
          total_bytes: bytes,
          cursor: old?.cursor || 0,
          processed_rows: old?.processed_rows || 0,
          status:
            old?.status === "completed"
              ? "completed"
              : old?.started_at
                ? "paused"
                : "ready",
          created_at: old?.created_at || now(),
          expires: Date.now() + TTL,
          contact_totals: old?.contact_totals || {
            created: 0,
            linked: 0,
            skipped: 0,
            review: 0,
            without_contact: 0,
            disabled: 0,
          },
          reports: old?.reports || [],
          mapping: old?.mapping || null,
        };
        s.put("import_packages", id, job);
        return { job: publicJob(job), previous: old?.directory };
      },
      { buckets: ["import_packages"] },
    );
    saved = true;
    if (result.previous && result.previous !== directory)
      await rm(result.previous, { recursive: true, force: true });
    return result.job;
  } catch (e) {
    if (e instanceof SyntaxError) fail("Um lote não contém JSON válido.");
    throw e;
  } finally {
    await rm(file.path, { force: true });
    if (!saved) await rm(directory, { recursive: true, force: true });
  }
}
add("wp_package_list", "admin", false, (s, c) => ({
  rows: s
    .all("import_packages")
    .filter((j) => j.user_id === c.user.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 30)
    .map((j) => ({
      id: j.id,
      source: j.source,
      status: j.status,
      cursor: j.cursor,
      total_rows: j.total_rows,
      part_count: j.parts.length,
      created_at: j.created_at,
      expired: j.expires < Date.now(),
    })),
}));
add("wp_package_status", "admin", false, (s, c, d) =>
  publicJob(owned(s, c, d.id)),
);
add("wp_package_start", "admin", true, (s, c, d) => {
  const job = owned(s, c, d.id);
  if (job.expires < Date.now())
    fail("Pacote expirado. Envie o mesmo ZIP novamente para retomar.", 409);
  if (job.started_at) return publicJob(job);
  let mapping = {};
  try {
    mapping = d.mapping ? JSON.parse(d.mapping) : {};
  } catch {
    fail("Mapeamento inválido.");
  }
  if (
    !mapping ||
    typeof mapping !== "object" ||
    Array.isArray(mapping) ||
    Object.keys(mapping).some(
      (name) => !job.contact_mappings.some((t) => t.name === name),
    )
  )
    fail("Mapeamento inválido.");
  for (const t of job.contact_mappings) {
    const custom = mapping[t.name];
    if (!custom) continue;
    if (
      typeof custom !== "object" ||
      Array.isArray(custom) ||
      Object.keys(custom).some(
        (k) => !["enabled", ...Object.keys(t.mapping)].includes(k),
      )
    )
      fail("Campos de mapeamento inválidos.");
    if (custom.enabled !== undefined && typeof custom.enabled !== "boolean")
      fail("Escolha de tabela inválida.");
    if (
      Object.entries(custom).some(
        ([k, v]) =>
          k !== "enabled" &&
          (typeof v !== "string" || (v && !t.columns.includes(v))),
      )
    )
      fail("Coluna inválida no mapeamento.");
  }
  const next = { ...job, mapping, started_at: now(), status: "paused" };
  s.put("import_packages", job.id, next);
  return publicJob(next);
});
add("wp_package_pause", "admin", true, (s, c, d) => {
  const job = owned(s, c, d.id);
  const next = {
    ...job,
    status: job.status === "completed" ? "completed" : "paused",
  };
  s.put("import_packages", job.id, next);
  return publicJob(next);
});
add("wp_package_step", "admin", true, async (s, c, d) => {
  const job = owned(s, c, d.id);
  if (!job.started_at || job.expires < Date.now())
    fail(
      "Confirme o pacote ou reenvie o ZIP expirado antes de continuar.",
      409,
    );
  const cursor = Number(d.cursor);
  if (!Number.isInteger(cursor) || cursor < 0 || cursor > job.cursor)
    fail("Posição do lote inválida.", 409);
  if (cursor < job.cursor || job.cursor === job.parts.length)
    return publicProgress(job);
  const part = job.parts[job.cursor];
  let bytes;
  try {
    bytes = await readFile(resolve(job.directory, part.file));
  } catch {
    fail(
      "O lote temporário não está disponível. Reenvie o mesmo ZIP para retomar.",
      409,
    );
  }
  if (bytes.length !== part.bytes || sha(bytes) !== part.sha256)
    fail("O lote está ausente ou mudou. Reenvie o ZIP original.", 409);
  const input = validateExport(bytes.toString("utf8"));
  input.mode = "contacts_only";
  input.contact_mapping = job.mapping;
  const report = planImport(s, input, { apply: true, userId: c.user.id });
  s.put("import_batches", input.export_id, {
    ...s.get("import_batches", input.export_id),
    package_job: job.id,
  });
  const totals = { ...job.contact_totals };
  for (const [key, value] of Object.entries(report.contact_totals))
    totals[key] += value;
  const next = {
    ...job,
    cursor: job.cursor + 1,
    processed_rows: job.processed_rows + input.total,
    status: job.cursor + 1 === job.parts.length ? "completed" : "running",
    contact_totals: totals,
    reports: [
      ...job.reports,
      {
        part: part.file,
        export_id: input.export_id,
        totals: report.totals,
        contact_totals: report.contact_totals,
      },
    ],
    updated_at: now(),
  };
  s.put("import_packages", job.id, next);
  return publicProgress(next);
});
add("wp_package_report", "admin", false, (s, c, d) =>
  publicJob(owned(s, c, d.id)),
);
