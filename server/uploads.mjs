import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { add } from "./api.mjs";
import { fail, token } from "./security.mjs";
add("home_upload", "admin", true, async (s, c) => {
  const f = c.file;
  if (!f || f.size > 12 * 1024 * 1024)
    fail("Envie uma imagem PNG, JPEG, WebP ou GIF de até 12 MB.");
  const b = f.buffer;
  const ext = b
    .subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    ? "png"
    : b[0] === 255 && b[1] === 216 && b[2] === 255
      ? "jpg"
      : b.subarray(0, 4).toString() === "RIFF" &&
          b.subarray(8, 12).toString() === "WEBP"
        ? "webp"
        : /^GIF8[79]a/.test(b.subarray(0, 6).toString())
          ? "gif"
          : null;
  if (!ext) fail("Formato de imagem não aceito.");
  const name = token() + "." + ext;
  await mkdir(resolve(c.dataDir, "media"), { recursive: true, mode: 0o700 });
  await writeFile(resolve(c.dataDir, "media", name), b, {
    mode: 0o600,
    flag: "wx",
  });
  return { url: "media/" + name, message: "Imagem enviada." };
});
