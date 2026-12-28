// WhatsApp Cloud API com a Graph API MOCKADA: nenhuma chamada real, nenhum
// número real, credenciais fictícias só neste arquivo de teste.
import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStore, Snapshot } from "../server/store.mjs";
import {
  whatsappConfig,
  whatsappProviderConfigured,
  whatsappIntegrationStatus,
  buildTemplateMessage,
  processWhatsappQueue,
  testWhatsappConnection,
  verifyWhatsappWebhook,
  verifyWhatsappSignature,
  applyWhatsappWebhook,
  normalizeWhatsappNumber,
} from "../server/whatsapp-cloud.mjs";

const fakeEnv = {
  WHATSAPP_ACCESS_TOKEN: "token-de-teste",
  WHATSAPP_PHONE_NUMBER_ID: "100000000000001",
  WHATSAPP_WABA_ID: "200000000000002",
  WHATSAPP_WEBHOOK_VERIFY_TOKEN: "verifica-de-teste",
  WHATSAPP_APP_SECRET: "segredo-de-teste",
};
const config = whatsappConfig(fakeEnv);

async function storeWith(rows) {
  const dir = await mkdtemp(join(tmpdir(), "sl-whatsapp-")),
    store = await createStore({ path: dir });
  await store.transaction((s) => {
    for (const row of rows) s.add("whatsapp_queue", row);
  });
  return store;
}
const queueRow = (extra = {}) => ({
  season: 2027,
  event: "guardian_authorization",
  student_id: 1,
  to: "11999990002",
  template: "guardian_authorization_message_template",
  body: "texto guardado na fila",
  variables: {
    aluno: "Aluna Fictícia",
    responsavel: "Responsável Fictício",
    escola: "Escola Fictícia",
    turma: "3º A",
    link: "https://example.test/autorizacao?season=2027",
    link_path: "autorizacao?season=2027",
  },
  status: "queued",
  dedupe_key: "guardian_authorization:2027:student:1",
  attempts: 0,
  created_at: "2027-02-01T12:00:00.000Z",
  ...extra,
});
const jsonResponse = (status, payload) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => payload,
});
function mockGraph(handler) {
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url, options, body: options.body ? JSON.parse(options.body) : null });
    return handler(url, options, calls.length);
  };
  return { calls, fetchImpl };
}
const sentOk = () =>
  jsonResponse(200, {
    messaging_product: "whatsapp",
    messages: [{ id: "wamid.teste123" }],
  });

test("sem configuração: pausa segura, fila intacta, nenhuma chamada", async () => {
  const empty = whatsappConfig({});
  assert.equal(empty.configured, false);
  assert.deepEqual(empty.missing, [
    "WHATSAPP_ACCESS_TOKEN",
    "WHATSAPP_PHONE_NUMBER_ID",
  ]);
  assert.equal(whatsappProviderConfigured({}), false);
  assert.equal(whatsappProviderConfigured(fakeEnv), true);
  const store = await storeWith([queueRow()]);
  const { calls, fetchImpl } = mockGraph(sentOk);
  const result = await processWhatsappQueue(store, { config: empty, fetchImpl });
  assert.equal(result.paused, true);
  assert.equal(calls.length, 0);
  const row = await store.read((s) => s.all("whatsapp_queue")[0]);
  assert.equal(row.status, "queued");
  assert.equal(row.attempts, 0);
  await store.close();
});

test("template: nome, idioma, parâmetros e botão URL mapeados", () => {
  const message = buildTemplateMessage(queueRow());
  assert.equal(message.to, "5511999990002");
  assert.equal(message.type, "template");
  assert.equal(message.template.name, "forma_autorizacao_responsavel");
  assert.equal(message.template.language.code, "pt_BR");
  assert.deepEqual(
    message.template.components[0].parameters.map((p) => p.text),
    ["Responsável Fictício", "Aluna Fictícia", "Escola Fictícia", "3º A"],
  );
  assert.deepEqual(message.template.components[1], {
    type: "button",
    sub_type: "url",
    index: "0",
    parameters: [{ type: "text", text: "autorizacao?season=2027" }],
  });
  assert.equal(normalizeWhatsappNumber("(11) 99999-0002"), "5511999990002");
  assert.equal(normalizeWhatsappNumber("123"), null);
  // Painel nunca recebe credencial: só ids mascarados e presença.
  const status = whatsappIntegrationStatus(config);
  assert.equal(status.phone_number_id_masked, "••••0001");
  assert.equal(JSON.stringify(status).includes("token-de-teste"), false);
  assert.equal(JSON.stringify(status).includes("segredo-de-teste"), false);
  assert.equal(status.templates.length, 6);
});

test("envio aceito grava id da Meta e não reenvia (idempotente)", async () => {
  const store = await storeWith([queueRow()]);
  const { calls, fetchImpl } = mockGraph(sentOk);
  const first = await processWhatsappQueue(store, { config, fetchImpl });
  assert.equal(first.sent, 1);
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/v21\.0\/100000000000001\/messages$/);
  assert.equal(calls[0].options.headers.Authorization, "Bearer token-de-teste");
  const row = await store.read((s) => s.all("whatsapp_queue")[0]);
  assert.equal(row.status, "sent");
  assert.equal(row.provider, "whatsapp_cloud");
  assert.equal(row.provider_message_id, "wamid.teste123");
  assert.ok(row.provider_accepted_at);
  const second = await processWhatsappQueue(store, { config, fetchImpl });
  assert.equal(second.sent, 0);
  assert.equal(calls.length, 1);
  await store.close();
});

test("erro transitório volta para a fila com espera e depois envia", async () => {
  const store = await storeWith([queueRow()]);
  const at = Date.parse("2027-02-01T13:00:00.000Z");
  let n = 0;
  const { calls, fetchImpl } = mockGraph(() =>
    ++n === 1
      ? jsonResponse(429, { error: { code: 130429, message: "rate" } })
      : sentOk(),
  );
  const first = await processWhatsappQueue(store, { config, fetchImpl, at });
  assert.equal(first.retried, 1);
  let row = await store.read((s) => s.all("whatsapp_queue")[0]);
  assert.equal(row.status, "queued");
  assert.equal(row.attempts, 1);
  assert.ok(Date.parse(row.next_attempt_at) > at);
  // Antes da espera acabar, não tenta de novo.
  const early = await processWhatsappQueue(store, { config, fetchImpl, at: at + 1000 });
  assert.equal(early.sent, 0);
  assert.equal(calls.length, 1);
  const later = await processWhatsappQueue(store, {
    config,
    fetchImpl,
    at: at + 61000,
  });
  assert.equal(later.sent, 1);
  row = await store.read((s) => s.all("whatsapp_queue")[0]);
  assert.equal(row.status, "sent");
  assert.equal(row.attempts, 2);
  await store.close();
});

test("erro permanente para com motivo legível; transitório esgota tentativas", async () => {
  const store = await storeWith([
    queueRow(),
    queueRow({
      to: "11999990003",
      dedupe_key: "guardian_authorization:2027:student:2",
      created_at: "2027-02-01T12:01:00.000Z",
    }),
  ]);
  const { fetchImpl } = mockGraph((url, options) =>
    JSON.parse(options.body).to.endsWith("0002")
      ? jsonResponse(400, { error: { code: 132001, message: "template" } })
      : jsonResponse(500, { error: { code: 131000, message: "boom" } }),
  );
  const at = Date.parse("2027-02-01T13:00:00.000Z");
  await processWhatsappQueue(store, { config, fetchImpl, at, maxAttempts: 1 });
  const rows = await store.read((s) => s.all("whatsapp_queue"));
  assert.equal(rows[0].status, "failed");
  assert.match(rows[0].error, /Template não existe ou não está aprovado/);
  assert.equal(rows[1].status, "failed");
  assert.match(rows[1].error, /depois de 1 tentativa/);
  await store.close();
});

test("limite de contatos únicos/24h represa contato novo e sinaliza", async () => {
  const limited = whatsappConfig({ ...fakeEnv, WHATSAPP_DAILY_UNIQUE_LIMIT: "1" });
  const store = await storeWith([
    queueRow(),
    queueRow({
      to: "11999990003",
      dedupe_key: "outro:2",
      created_at: "2027-02-01T12:01:00.000Z",
    }),
    queueRow({
      dedupe_key: "mesmo-contato:3",
      created_at: "2027-02-01T12:02:00.000Z",
    }),
  ]);
  const { calls, fetchImpl } = mockGraph(sentOk);
  const result = await processWhatsappQueue(store, {
    config: limited,
    fetchImpl,
    at: Date.parse("2027-02-01T13:00:00.000Z"),
  });
  // 1º contato consome a vaga; 2º (novo) fica represado; 3º é o mesmo
  // contato do 1º, não consome vaga nova e envia.
  assert.equal(result.sent, 2);
  assert.equal(result.held, 1);
  assert.equal(calls.length, 2);
  const rows = await store.read((s) => s.all("whatsapp_queue"));
  assert.equal(rows[1].status, "queued");
  assert.equal(rows[1].hold_reason, "daily_unique_limit");
  await store.close();
});

test("opt-out registrado impede envio sem chamar a Meta", async () => {
  const store = await storeWith([queueRow()]);
  await store.transaction((s) =>
    s.put("whatsapp_opt_outs", "5511999990002", {
      id: "5511999990002",
      phone: "5511999990002",
      source: "webhook",
      opted_out_at: "2027-02-01T12:30:00.000Z",
    }),
  );
  const { calls, fetchImpl } = mockGraph(sentOk);
  const result = await processWhatsappQueue(store, { config, fetchImpl });
  assert.equal(result.opted_out, 1);
  assert.equal(calls.length, 0);
  const row = await store.read((s) => s.all("whatsapp_queue")[0]);
  assert.equal(row.status, "opted_out");
  await store.close();
});

test("webhook: verificação, assinatura, status sem regressão e PARAR/VOLTAR", () => {
  assert.equal(
    verifyWhatsappWebhook(
      {
        "hub.mode": "subscribe",
        "hub.verify_token": "verifica-de-teste",
        "hub.challenge": "12345",
      },
      config,
    ),
    "12345",
  );
  assert.equal(
    verifyWhatsappWebhook(
      { "hub.mode": "subscribe", "hub.verify_token": "errado", "hub.challenge": "1" },
      config,
    ),
    null,
  );
  const raw = Buffer.from(JSON.stringify({ object: "whatsapp_business_account" }));
  const signature =
    "sha256=" + createHmac("sha256", "segredo-de-teste").update(raw).digest("hex");
  assert.equal(verifyWhatsappSignature(raw, signature, config), true);
  assert.equal(verifyWhatsappSignature(raw, "sha256=" + "0".repeat(64), config), false);
  assert.equal(verifyWhatsappSignature(raw, "", whatsappConfig(fakeEnv)), false);

  const s = new Snapshot();
  s.add("whatsapp_queue", {
    ...queueRow(),
    status: "sent",
    provider_message_id: "wamid.teste123",
  });
  s.add("whatsapp_queue", queueRow({ dedupe_key: "fila:2" }));
  const payload = (status) => ({
    entry: [
      {
        changes: [
          {
            value: {
              statuses: [{ id: "wamid.teste123", status, timestamp: "1790000000" }],
            },
          },
        ],
      },
    ],
  });
  applyWhatsappWebhook(s, payload("delivered"));
  assert.equal(s.all("whatsapp_queue")[0].status, "delivered");
  applyWhatsappWebhook(s, payload("read"));
  assert.equal(s.all("whatsapp_queue")[0].status, "read");
  applyWhatsappWebhook(s, payload("delivered")); // não regride
  assert.equal(s.all("whatsapp_queue")[0].status, "read");

  const inbound = (body) => ({
    entry: [
      {
        changes: [
          {
            value: {
              messages: [{ from: "5511999990002", type: "text", text: { body } }],
            },
          },
        ],
      },
    ],
  });
  const out = applyWhatsappWebhook(s, inbound("PARAR"));
  assert.equal(out.opt_outs, 1);
  assert.equal(s.all("whatsapp_queue")[1].status, "opted_out");
  assert.ok(s.get("whatsapp_opt_outs", "5511999990002"));
  const back = applyWhatsappWebhook(s, inbound("voltar"));
  assert.equal(back.opt_ins, 1);
  assert.equal(s.get("whatsapp_opt_outs", "5511999990002"), null);
});

test("testar conexão lê o número e não envia mensagem", async () => {
  const { calls, fetchImpl } = mockGraph((url) =>
    url.includes("200000000000002")
      ? jsonResponse(200, { name: "Forma Se Ligue (teste)" })
      : jsonResponse(200, {
          display_phone_number: "+55 11 99999-0000",
          verified_name: "Forma Se Ligue",
          quality_rating: "GREEN",
        }),
  );
  const result = await testWhatsappConnection(config, { fetchImpl });
  assert.equal(result.ok, true);
  assert.match(result.message, /Nenhuma mensagem foi enviada/);
  assert.equal(result.verified_name, "Forma Se Ligue");
  assert.equal(calls.every((c) => !c.url.includes("/messages")), true);
  const paused = await testWhatsappConnection(whatsappConfig({}), { fetchImpl });
  assert.equal(paused.ok, false);
  assert.equal(paused.configured, false);
});

test("HTTP: webhook verifica, exige assinatura e atualiza a fila", async () => {
  const { createApp } = await import("../server/index.mjs");
  const dir = await mkdtemp(join(tmpdir(), "sl-whatsapp-http-")),
    store = await createStore({ path: dir });
  await store.transaction((s) =>
    s.add("whatsapp_queue", {
      ...queueRow(),
      status: "sent",
      provider_message_id: "wamid.http123",
    }),
  );
  const { app } = await createApp({
    store,
    dataDir: dir,
    publicUrl: "http://127.0.0.1",
    whatsapp: { config, worker: false },
  });
  const server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const base = "http://127.0.0.1:" + server.address().port;
  try {
    const verify = await fetch(
      base +
        "/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=verifica-de-teste&hub.challenge=abc123",
    );
    assert.equal(verify.status, 200);
    assert.equal(await verify.text(), "abc123");
    const badVerify = await fetch(
      base + "/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=errado&hub.challenge=abc123",
    );
    assert.equal(badVerify.status, 403);

    const body = JSON.stringify({
      entry: [
        {
          changes: [
            {
              value: {
                statuses: [
                  { id: "wamid.http123", status: "delivered", timestamp: "1790000000" },
                ],
              },
            },
          ],
        },
      ],
    });
    const unsigned = await fetch(base + "/webhooks/whatsapp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    assert.equal(unsigned.status, 401);
    const signed = await fetch(base + "/webhooks/whatsapp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Hub-Signature-256":
          "sha256=" + createHmac("sha256", "segredo-de-teste").update(body).digest("hex"),
      },
      body,
    });
    assert.equal(signed.status, 200);
    const row = await store.read((s) => s.all("whatsapp_queue")[0]);
    assert.equal(row.status, "delivered");
    assert.ok(row.delivered_at);
  } finally {
    server.close();
    await store.close();
  }
});
