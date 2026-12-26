import { createStore } from "./store.mjs";
import { transportSend } from "./communications.mjs";
import { smtpConfig } from "./smtp.mjs";
import { now } from "./security.mjs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
export async function runMail(store, dataDir, limit = 20) {
  let sent = 0,
    failed = 0;
  for (let n = 0; n < limit; n++) {
    const next = await store.transaction((s) => {
      const r = s.all("mail_queue").find((v) => v.status === "pending");
      if (!r) return null;
      s.put("mail_queue", r.id, {
        ...r,
        status: "sending",
        attempts: (r.attempts || 0) + 1,
        claimed_at: now(),
      });
      return r;
    });
    if (!next) break;
    try {
      const cfg = await store.read((s) => smtpConfig(s, dataDir)),
        id = await transportSend(next.to, next.subject, next.body, cfg);
      await store.transaction((s) =>
        s.put("mail_queue", next.id, {
          ...s.get("mail_queue", next.id),
          status: "sent",
          message_id: id,
          sent_at: now(),
        }),
      );
      sent++;
    } catch (e) {
      await store.transaction((s) =>
        s.put("mail_queue", next.id, {
          ...s.get("mail_queue", next.id),
          status: "failed",
          error:
            "Falha no transporte. Confira o SMTP antes de tentar novamente.",
        }),
      );
      failed++;
    }
  }
  return {
    sent,
    failed,
    message:
      sent + " mensagem(ns) aceita(s) pelo servidor; " + failed + " falha(s).",
  };
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const store = await createStore();
  try {
    await runMail(store, process.env.DATA_DIR || "./data");
  } finally {
    await store.close();
  }
}
