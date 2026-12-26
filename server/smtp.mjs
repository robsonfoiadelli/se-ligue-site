import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { randomBytes, createCipheriv, createDecipheriv } from "node:crypto";
import { fail } from "./security.mjs";
async function key(dir) {
  const path = resolve(dir, "keys", "smtp.key");
  await mkdir(resolve(dir, "keys"), { recursive: true, mode: 0o700 });
  try {
    return await readFile(path);
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
    const bytes = randomBytes(32);
    try {
      await writeFile(path, bytes, { mode: 0o600, flag: "wx" });
      return bytes;
    } catch (e) {
      if (e.code === "EEXIST") return readFile(path);
      throw e;
    }
  }
}
export async function encryptSmtp(password, dir) {
  const iv = randomBytes(12),
    c = createCipheriv("aes-256-gcm", await key(dir), iv),
    body = Buffer.concat([c.update(password, "utf8"), c.final()]);
  return [
    iv.toString("hex"),
    c.getAuthTag().toString("hex"),
    body.toString("hex"),
  ].join(".");
}
export async function smtpConfig(s, dir) {
  const cfg = s.setting("smtp", {});
  let password = process.env.SMTP_PASSWORD || "";
  if (!password && cfg.password) {
    try {
      const [iv, tag, body] = cfg.password.split("."),
        d = createDecipheriv(
          "aes-256-gcm",
          await key(dir),
          Buffer.from(iv, "hex"),
        );
      d.setAuthTag(Buffer.from(tag, "hex"));
      password = Buffer.concat([
        d.update(Buffer.from(body, "hex")),
        d.final(),
      ]).toString("utf8");
    } catch {
      fail(
        "Não foi possível abrir a senha SMTP. Reconfigure o transporte.",
        409,
      );
    }
  }
  return {
    host: process.env.SMTP_HOST || cfg.host || "",
    port: Number(process.env.SMTP_PORT || cfg.port || 465),
    username: process.env.SMTP_USER || cfg.username || "",
    password,
    from: process.env.SMTP_FROM || cfg.from || cfg.username || "",
  };
}
