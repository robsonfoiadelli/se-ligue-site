import {
  randomBytes,
  scryptSync,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { gzipSync, gunzipSync } from "node:zlib";
import { add } from "./api.mjs";
import { fail, token, digest, now, passwordVerify } from "./security.mjs";
export function sealBackup(data, password) {
  if (
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 200
  )
    fail("Use uma senha de backup entre 12 e 200 caracteres.");
  const salt = randomBytes(16),
    iv = randomBytes(12),
    key = scryptSync(password, salt, 32),
    cipher = createCipheriv("aes-256-gcm", key, iv),
    body = Buffer.concat([
      cipher.update(gzipSync(Buffer.from(JSON.stringify(data)))),
      cipher.final(),
    ]);
  return Buffer.from(
    JSON.stringify({
      format: "se-ligue.node.encrypted-backup",
      version: 1,
      salt: salt.toString("hex"),
      iv: iv.toString("hex"),
      tag: cipher.getAuthTag().toString("hex"),
      body: body.toString("base64"),
    }),
  );
}
export function openBackup(bytes, password) {
  let v;
  try {
    v = JSON.parse(bytes.toString("utf8"));
    if (v.format !== "se-ligue.node.encrypted-backup" || v.version !== 1)
      throw Error();
    const key = scryptSync(password, Buffer.from(v.salt, "hex"), 32),
      dec = createDecipheriv("aes-256-gcm", key, Buffer.from(v.iv, "hex"));
    dec.setAuthTag(Buffer.from(v.tag, "hex"));
    const raw = Buffer.concat([
      dec.update(Buffer.from(v.body, "base64")),
      dec.final(),
    ]);
    const out = JSON.parse(
      gunzipSync(raw, { maxOutputLength: 128 * 1024 * 1024 }).toString("utf8"),
    );
    if (
      out.format !== "se-ligue.node.backup" ||
      out.version !== 1 ||
      !Array.isArray(out.documents) ||
      out.documents.length > 200000
    )
      throw Error();
    for (const d of out.documents)
      if (
        !/^[a-z][a-z0-9_-]{0,63}$/.test(d.bucket) ||
        typeof d.id !== "string" ||
        !d.value ||
        typeof d.value !== "object"
      )
        throw Error();
    return out;
  } catch {
    fail(
      "Senha incorreta ou backup inválido. Use um backup Node desta versão.",
    );
  }
}
const backupPath = (c) => resolve(c.dataDir, "backups");
async function getBackup(s, c, id, password) {
  const r = s.get("backups", id);
  if (!r) fail("Backup não encontrado.", 404);
  return openBackup(await readFile(r.path), password);
}
add("backup_list", "admin", false, (s) => ({
  backups: s
    .all("backups")
    .map(({ path, ...r }) => r)
    .reverse(),
  upload_limit: 50 * 1024 * 1024,
}));
add("backup_create", "admin", true, async (s, c, d) => {
  const id = token(),
    data = {
      format: "se-ligue.node.backup",
      version: 1,
      created_at: now(),
      documents: [...s.docs]
        .filter(
          ([k]) =>
            !["sessions", "import_previews", "backups"].includes(
              k.split("\0")[0],
            ),
        )
        .map(([k, value]) => {
          const [bucket, id] = k.split("\0");
          return { bucket, id, value };
        }),
    },
    bytes = sealBackup(data, d.backup_password),
    path = resolve(backupPath(c), id + ".slbackup");
  await mkdir(backupPath(c), { recursive: true, mode: 0o700 });
  await writeFile(path, bytes, { mode: 0o600, flag: "wx" });
  const media_count = 0;
  s.put("backups", id, {
    id,
    path,
    created_at: now(),
    reason: "Banco Node criptografado",
    bytes: bytes.length,
    media_count,
  });
  return {
    message:
      "Backup criptografado criado. As imagens físicas devem ser copiadas junto com DATA_DIR/media.",
  };
});
add("backup_download", "admin", false, async (s, c, d) => {
  const b = s.get("backups", d.id);
  if (!b) fail("Backup não encontrado.", 404);
  return {
    _download: {
      data: (await readFile(b.path)).toString("base64"),
      filename: "se-ligue-" + b.id + ".slbackup",
      mime: "application/octet-stream",
    },
  };
});
add("backup_inspect", "admin", true, async (s, c, d) => {
  const data = await getBackup(s, c, d.id, d.backup_password),
    counts = {};
  for (const v of data.documents)
    counts[v.bucket] = (counts[v.bucket] || 0) + 1;
  return {
    created_at: data.created_at,
    counts,
    tables: Object.entries(counts).map(([table, count]) => ({ table, count })),
    digest: digest(data),
    message:
      "Backup conferido. A restauração substituirá os dados do novo aplicativo; WordPress não é acessado.",
  };
});
add("backup_restore", "admin", true, async (s, c, d) => {
  if (!passwordVerify(d.current_password, c.user.password))
    fail("Senha atual de administrador incorreta.", 403);
  if (d.confirmation !== "RESTAURAR") fail("Digite RESTAURAR para confirmar.");
  const data = await getBackup(s, c, d.id, d.backup_password);
  if (d.digest && d.digest !== digest(data))
    fail("Backup alterado. Confira novamente.", 409);
  if (
    !data.documents.some(
      (v) => v.bucket === "users" && v.value.role === "admin" && v.value.active,
    )
  )
    fail("O backup não possui administrador ativo.");
  for (const [key] of s.docs) {
    const [bucket, id] = key.split("\0");
    if (!["backups"].includes(bucket)) s.remove(bucket, id);
  }
  for (const r of data.documents)
    if (!["backups", "sessions", "import_previews"].includes(r.bucket))
      s.put(r.bucket, r.id, r.value);
  return { message: "Backup restaurado. Entre novamente no painel." };
});
add("backup_upload", "admin", true, async (s, c, d) => {
  if (!c.file) fail("Selecione o arquivo de backup.");
  openBackup(c.file.buffer, d.backup_password);
  const id = token(),
    path = resolve(backupPath(c), id + ".slbackup");
  await mkdir(backupPath(c), { recursive: true, mode: 0o700 });
  await writeFile(path, c.file.buffer, { mode: 0o600, flag: "wx" });
  s.put("backups", id, {
    id,
    path,
    created_at: now(),
    reason: "Backup Node importado",
    bytes: c.file.size,
    media_count: 0,
  });
  return { message: "Backup importado. Confira antes de restaurar." };
});
