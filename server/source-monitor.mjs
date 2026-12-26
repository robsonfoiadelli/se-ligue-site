import https from "node:https";
import dns from "node:dns/promises";
import net from "node:net";
import { add } from "./api.mjs";
import { fail, digest, now } from "./security.mjs";
export function publicAddress(ip) {
  if (net.isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return !(
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224 ||
      (a === 198 && [18, 19].includes(b))
    );
  }
  if (net.isIP(ip) === 6) return !/^(?:0*:|::|f[cd]|fe[89ab]|ff)/i.test(ip);
  return false;
}
export async function sourceFetch(url, depth = 0) {
  const u = new URL(url);
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    (u.port && u.port !== "443") ||
    depth > 2
  )
    fail("Use uma página HTTPS pública sem credenciais.");
  const addresses = await dns.lookup(u.hostname, { all: true });
  if (!addresses.length || addresses.some((v) => !publicAddress(v.address)))
    fail("O endereço não pode apontar para uma rede privada.");
  const pinned = addresses[0];
  return new Promise((resolve, reject) => {
    const req = https.get(
      u,
      {
        signal: AbortSignal.timeout(8000),
        lookup: (hostname, options, cb) =>
          options.all
            ? cb(null, [pinned])
            : cb(null, pinned.address, pinned.family),
        headers: {
          "User-Agent": "SeLigue-SourceMonitor/1.0",
          Accept: "text/html",
        },
      },
      (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode)) {
          res.resume();
          sourceFetch(new URL(res.headers.location, u).href, depth + 1).then(
            resolve,
            reject,
          );
          return;
        }
        if (res.statusCode !== 200) {
          res.resume();
          reject(Error("A fonte retornou HTTP " + res.statusCode));
          return;
        }
        let bytes = 0;
        const chunks = [];
        res.on("data", (chunk) => {
          bytes += chunk.length;
          if (bytes > 1024 * 1024)
            req.destroy(Error("A página ultrapassa 1 MB."));
          else chunks.push(chunk);
        });
        res.on("end", () =>
          resolve({
            url: u.href,
            html: Buffer.concat(chunks).toString("utf8"),
          }),
        );
        res.on("error", reject);
      },
    );
    req.on("error", reject);
  });
}
export async function checkSource(store, id) {
  const src = await store.read((s) => s.get("study_sources", Number(id)));
  if (!src) fail("Fonte não encontrada.", 404);
  let result;
  try {
    const page = await sourceFetch(src.data.url),
      hash = digest(page.html),
      links = [
        ...page.html.matchAll(/href=["']([^"']+\.pdf(?:\?[^"']*)?)["']/gi),
      ]
        .slice(0, 50)
        .map((m) => new URL(m[1], page.url).href)
        .filter((v) => v.startsWith("https://"));
    result = {
      checked_at: now(),
      changed: !!src.data.content_hash && src.data.content_hash !== hash,
      content_hash: hash,
      pdfs: links,
      last_error: "",
    };
  } catch (e) {
    result = { checked_at: now(), last_error: String(e.message).slice(0, 300) };
  }
  await store.transaction((s) => {
    const latest = s.get("study_sources", Number(id));
    if (latest)
      s.put("study_sources", latest.id, {
        ...latest,
        data: { ...latest.data, ...result },
      });
  });
  return result;
}
// HTTP handler performs its fetch before the transactional API dispatch to avoid keeping a write lock across the network.
