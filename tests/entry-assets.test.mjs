import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server/index.mjs";
import { createStore } from "../server/store.mjs";

// Regressão 28/12/2026: botão "Pré-cadastro por QR Code" não fazia nada.
// A página carregava panel.js?v=<hash>, mas os chunks lazy importam
// ../panel.js sem versão: o navegador podia executar uma cópia antiga em
// cache do entry, remontando um painel que não conhece a rota nova.
// Entry precisa ser a mesma URL que os chunks importam e nunca vir de cache.
test("entry do painel sem ?v e com Cache-Control no-cache", async () => {
  const dir = await mkdtemp(join(tmpdir(), "sl-entry-"));
  const store = await createStore({ path: dir });
  const { app } = await createApp({ store, dataDir: dir, publicUrl: "http://127.0.0.1" });
  const server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const base = "http://127.0.0.1:" + server.address().port;
  try {
    const home = await (await fetch(base + "/")).text();
    assert.match(home, /src="assets\/react\/public\.js"/);
    assert.doesNotMatch(home, /react\/(panel|public|university)\.js\?v=/);
    for (const name of ["panel.js", "public.js", "style.css"]) {
      const r = await fetch(base + "/assets/react/" + name);
      assert.equal(r.status, 200, name);
      assert.match(r.headers.get("cache-control") || "", /no-cache/, name);
      await r.arrayBuffer();
    }
  } finally {
    server.close();
    await store.close?.();
  }
});
