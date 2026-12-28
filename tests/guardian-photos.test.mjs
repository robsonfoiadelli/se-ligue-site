import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { Snapshot } from "../server/store.mjs";
import { createStore } from "../server/store.mjs";
import { createApp } from "../server/index.mjs";
import { dispatch } from "../server/api.mjs";
import "../server/graduation-ops.mjs";
import "../server/pre-registration.mjs";
import { setSetting } from "../server/domain.mjs";

// Regressões da Frente B (responsável/fotos), itens 2, 3, 6, 16, 17, 18 e 25
// do teste de fluxos. Dados 100% fictícios.
function fixture(studentExtra = {}) {
  const s = new Snapshot();
  s.put("seasons", 2027, { id: 2027, year: 2027, archived: false });
  s.add("schools", { name: "Escola Fictícia", hidden: 0 });
  s.add("classes", { name: "3º A", school_id: 1 });
  s.add("students", {
    name: "Aluna Fictícia",
    season: 2027,
    class_id: 1,
    whatsapp: "11999990001",
    guardian_name: "Responsável Fictício",
    guardian_whatsapp: "11999990002",
    email: "familia@example.test",
    street: "Rua Fictícia",
    number: "10",
    district: "Centro",
    city: "Ferraz de Vasconcelos",
    state: "SP",
    ...studentExtra,
  });
  s.add("packages", {
    season: 2027,
    name: "Pacote Fictício",
    description: "Fotos fictícias",
    price: 300,
    entry_amount: 100,
    active: 1,
  });
  for (const key of ["registration_open", "authorization_open", "contracts_open", "guests_open"])
    setSetting(s, key, "1", 2027);
  return s;
}
const admin = { user: { id: 1, name: "Equipe", role: "admin" }, season: 2027, write: true };
const pub = { user: null, season: 2027, write: true };
const act = (action, s, d, ctx = pub) =>
  dispatch(action, s, { ...ctx, action }, d);
const reuseAuthorize = {
  student_id: 1,
  use_registered_guardian: "1",
  use_registered_address: "1",
  cpf: "529.982.247-25",
  signature: "Responsável Fictício",
  responsible: "1",
  consent: "1",
};

test("caminho padrão: autorização reaproveita responsável/endereço sem redigitar (só CPF e assinatura)", async () => {
  const s = fixture();
  setSetting(s, "authorization_terms", "Condições fictícias de participação.", 2027);
  const out = await act("authorize", s, { ...reuseAuthorize });
  assert.ok(out.id);
  const row = s.all("authorizations")[0];
  assert.equal(row.guardian, "Responsável Fictício");
  assert.equal(row.whatsapp, "11999990002");
  assert.equal(row.street, "Rua Fictícia");
  assert.equal(row.address, "Rua Fictícia, 10, Centro, Ferraz de Vasconcelos");
  assert.equal(s.all("wristbands").length, 1);
});

test("reaproveitar sem dado cadastrado: erro manda preencher campo visível, nunca campo escondido", async () => {
  const semEndereco = fixture({ street: "", number: "", district: "", city: "" });
  await assert.rejects(
    act("authorize", semEndereco, { ...reuseAuthorize }),
    /Desmarque .* e preencha o endereço nesta tela/,
  );
  // Preenchendo o endereço visível, conclui.
  const okEndereco = await act("authorize", semEndereco, {
    ...reuseAuthorize,
    use_registered_address: "",
    street: "Rua Nova Fictícia",
    number: "20",
    district: "Centro",
    city: "Ferraz de Vasconcelos",
    state: "SP",
  });
  assert.ok(okEndereco.id);

  const semResponsavel = fixture({ guardian_name: "", guardian_whatsapp: "" });
  await assert.rejects(
    act("authorize", semResponsavel, { ...reuseAuthorize }),
    /Desmarque .* e preencha nome e WhatsApp nesta tela/,
  );

  const semCpf = fixture();
  await assert.rejects(
    act("authorize", semCpf, { ...reuseAuthorize, cpf: "" }),
    /campo CPF da etapa Responsável/,
  );
});

test("busca pública sinaliza reaproveitamento e situação sem expor dado cadastrado", async () => {
  const s = fixture();
  const rows = await act(
    "search",
    s,
    { school_id: 1, class_id: 1, q: "Aluna" },
    { ...pub, write: false },
  );
  assert.equal(rows.length, 1);
  assert.deepEqual(
    {
      authorized: rows[0].authorized,
      declined: rows[0].declined,
      guardian: rows[0].has_registered_guardian,
      address: rows[0].has_registered_address,
      cpf: rows[0].has_registered_cpf,
    },
    { authorized: false, declined: false, guardian: true, address: true, cpf: false },
  );
  assert.equal(rows[0].guardian_name, undefined);
  assert.equal(rows[0].street, undefined);
});

test("contratação sem autorização é barrada; depois de autorizar, reaproveita tudo e explica o pagamento", async () => {
  const s = fixture();
  setSetting(s, "contract_terms", "Condições fictícias de fotos.", 2027);
  setSetting(s, "photo_balance_due", "2027-11-20", 2027);
  const contractData = {
    student_id: 1,
    package_id: 1,
    use_registered_guardian: "1",
    use_registered_address: "1",
    signature: "Responsável Fictício",
    responsible: "1",
    consent: "1",
  };
  await assert.rejects(act("contract", s, { ...contractData }), (e) => {
    assert.equal(e.status, 403);
    assert.match(e.message, /primeiro o responsável precisa autorizar/);
    return true;
  });
  assert.equal(s.all("contracts").length, 0);

  await act("authorize", s, { ...reuseAuthorize });
  // Sem redigitar responsável, CPF nem endereço (vêm da autorização/inscrição).
  const out = await act("contract", s, { ...contractData });
  assert.ok(out.id);
  assert.deepEqual(out.payment, {
    total: 300,
    entry_amount: 100,
    balance: 200,
    balance_due: "2027-11-20",
  });
  assert.match(out.message, /ainda não é o pagamento/);
  assert.match(out.message, /entrada de R\$\s?100,00/);
  assert.match(out.message, /saldo de R\$\s?200,00/);
  assert.match(out.message, /vencimento do saldo em 20\/11\/2027/);
  assert.match(out.message, /orientar como pagar e confirmar o recebimento/);
  const row = s.all("contracts")[0];
  assert.equal(row.cpf, "529.982.247-25");
  assert.equal(row.street, "Rua Fictícia");
  assert.equal(row.paid, 0);
});

test("não autorizo: registra recusa, não libera pulseira/pacote, painel mostra e dá para reconsiderar", async () => {
  const s = fixture();
  const decline = {
    student_id: 1,
    use_registered_guardian: "1",
    responsible: "1",
    signature: "Mãe Fictícia",
  };
  const out = await act("decline_authorization", s, { ...decline });
  assert.equal(out.declined, true);
  assert.match(out.message, /Recusa registrada/);
  assert.match(out.message, /mudar de ideia/);
  assert.equal(s.all("wristbands").length, 0);
  const row = s.all("authorizations")[0];
  assert.equal(row.accepted, 0);
  assert.equal(row.link_status, "declined");
  assert.equal(row.guardian, "Mãe Fictícia", "quem recusa é quem assinou");

  // Idempotente: recusar de novo não duplica.
  const again = await act("decline_authorization", s, { ...decline });
  assert.equal(again.already, true);
  assert.equal(s.all("authorizations").length, 1);

  // Pacote continua barrado, com mensagem da recusa.
  await assert.rejects(
    act("contract", s, {
      student_id: 1,
      package_id: 1,
      use_registered_guardian: "1",
      use_registered_address: "1",
      signature: "Responsável Fictício",
      responsible: "1",
      consent: "1",
    }),
    /autorização deste aluno foi recusada/,
  );

  // Home/painel e funil mostram a recusa.
  const overview = await act("graduation_overview", s, {}, { ...admin, write: false });
  assert.equal(overview.home.authorizations.declined, 1);
  assert.equal(overview.home.authorizations.authorized, 0);
  const progress = await act(
    "student_progress",
    s,
    { id: 1 },
    { ...admin, write: false },
  );
  assert.equal(
    progress.steps.find((v) => v.label === "Autorização").value,
    "Recusada pelo responsável",
  );
  const funnel = await act("graduation_funnel", s, {}, { ...admin, write: false });
  assert.equal(funnel.pendencies.not_authorized[0].declined, true);

  // Reconsiderar: autorizar depois funciona, libera pulseiras e a recusa sai da home.
  await act("authorize", s, { ...reuseAuthorize });
  assert.equal(s.all("wristbands").length, 1);
  const after = await act("graduation_overview", s, {}, { ...admin, write: false });
  assert.equal(after.home.authorizations.authorized, 1);
  assert.equal(after.home.authorizations.declined, 0);

  // Recusar depois de autorizado não apaga a autorização: orienta falar com a equipe.
  await assert.rejects(act("decline_authorization", s, { ...decline }), /fale com a equipe/);
});

test("link de pré-cadastro concluído informa já feito/falta autorizar em vez de formulário de novo", async () => {
  const s = fixture();
  s.add("pre_registrations", {
    season: 2027,
    code: "SL27-001",
    name: "Aluna Fictícia",
    school_id: 1,
    class_id: 1,
    whatsapp: "11999990001",
    whatsapp_owner: "aluno",
    token: "token-ficticio",
    status: "completed",
    student_id: 1,
  });
  const view = await act(
    "pre_registration_get",
    s,
    { token: "token-ficticio" },
    { ...pub, write: false },
  );
  assert.equal(view.completed, true);
  assert.equal(view.authorized, false);
  await assert.rejects(
    act("pre_registration_complete", s, { token: "token-ficticio" }),
    /já foi concluído\. Agora falta o responsável autorizar/,
  );
  await act("authorize", s, { ...reuseAuthorize });
  const done = await act(
    "pre_registration_get",
    s,
    { token: "token-ficticio" },
    { ...pub, write: false },
  );
  assert.equal(done.authorized, true);
});

test("condições vazias não exigem aceite; com condições, aceite é exigido; admin não abre/apaga sem texto", async () => {
  const s = fixture();
  // Sem condições publicadas: autoriza sem consent (nada de caixa vazia).
  const out = await act("authorize", s, { ...reuseAuthorize, consent: "" });
  assert.ok(out.id);

  const comTermos = fixture();
  setSetting(comTermos, "authorization_terms", "Condições fictícias.", 2027);
  await assert.rejects(
    act("authorize", comTermos, { ...reuseAuthorize, consent: "" }),
    /Leia e aceite as condições/,
  );

  // Trava no admin: abrir autorização sem condições falha...
  const adminS = fixture();
  setSetting(adminS, "authorization_open", "0", 2027);
  await assert.rejects(
    act("save_settings", adminS, { authorization_open: "1" }, admin),
    /condições da autorização/,
  );
  // ...e apagar as condições com o formulário aberto também.
  setSetting(adminS, "authorization_terms", "Condições fictícias.", 2027);
  setSetting(adminS, "authorization_open", "1", 2027);
  await assert.rejects(
    act("save_settings", adminS, { authorization_terms: "" }, admin),
    /condições da autorização/,
  );
  await assert.rejects(
    act("save_settings", adminS, { contracts_open: "1", contract_terms: "" }, admin),
    /pacotes ativos e as condições/,
  );
});

test("HTTP real: caminho padrão sem campos de endereço no payload conclui (causa raiz do item 2)", async () => {
  const dir = await mkdtemp(tmpdir() + "/sl-guardian-"),
    store = await createStore({ path: dir });
  let server;
  try {
    await store.transaction((s) => {
      s.put("seasons", 2027, { id: 2027, year: 2027, archived: false });
      s.set("public_season", 2027);
      s.put("schools", 1, { id: 1, name: "Escola Fictícia", hidden: 0 });
      s.put("classes", 1, { id: 1, name: "3º A", school_id: 1 });
      s.put("students", 1, {
        id: 1,
        name: "Aluna Fictícia",
        season: 2027,
        class_id: 1,
        whatsapp: "11999990001",
        guardian_name: "Responsável Fictício",
        guardian_whatsapp: "11999990002",
        street: "Rua Fictícia",
        number: "10",
        district: "Centro",
        city: "Ferraz de Vasconcelos",
        state: "SP",
      });
      setSetting(s, "authorization_open", "1", 2027);
      setSetting(s, "authorization_terms", "Condições fictícias.", 2027);
    });
    const { app } = await createApp({ store, dataDir: dir, publicUrl: "http://127.0.0.1" });
    server = app.listen(0, "127.0.0.1");
    await new Promise((r) => server.once("listening", r));
    const base = `http://127.0.0.1:${server.address().port}`;
    const page = await fetch(base + "/autorizacao?season=2027");
    const html = await page.text();
    const csrf = JSON.parse(
      html.match(/id="react-bootstrap" type="application\/json">(.*?)<\/script>/s)[1],
    ).csrf;
    const cookie = page.headers.get("set-cookie").split(";")[0];
    const res = await fetch(base + "/api?action=authorize&season=2027", {
      method: "POST",
      headers: {
        cookie,
        "X-CSRF-Token": csrf,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      // Sem street/number/district/city: reaproveitando o endereço cadastrado.
      body: new URLSearchParams({ ...reuseAuthorize }),
    });
    const data = await res.json();
    assert.equal(res.status, 200, JSON.stringify(data));
    assert.match(data.message, /Autorização recebida/);
    assert.equal(await store.read((s) => s.all("authorizations").length), 1);
    assert.equal(await store.read((s) => s.all("wristbands").length), 1);
  } finally {
    if (server) await new Promise((r) => server.close(r));
    await store.close();
    await rm(dir, { recursive: true, force: true });
  }
});
