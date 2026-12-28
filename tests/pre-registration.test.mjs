import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Snapshot } from "../server/store.mjs";
import { dispatch } from "../server/api.mjs";
import "../server/graduation-ops.mjs";
import "../server/pre-registration.mjs";
import { setSetting } from "../server/domain.mjs";

const JPEG = Buffer.from([255, 216, 255, 224, 0, 16, 74, 70, 73, 70, 0, 1]);
async function fixture() {
  const s = new Snapshot();
  s.put("seasons", 2027, { id: 2027, year: 2027, archived: false });
  s.add("schools", { name: "Escola Fictícia", hidden: 0 });
  s.add("classes", { name: "3º A", school_id: 1 });
  for (const key of ["registration_open", "authorization_open", "contracts_open", "guests_open"])
    setSetting(s, key, "1", 2027);
  setSetting(s, "public_base_url", "https://example.test", 2027);
  const dataDir = await mkdtemp(join(tmpdir(), "se-ligue-pre-"));
  return { s, dataDir };
}
const admin = (dataDir, extra = {}) => ({
  user: { id: 1, name: "Equipe", role: "admin" },
  season: 2027,
  write: true,
  dataDir,
  ...extra,
});
const pub = { user: null, season: 2027, write: true };
const file = (name) => ({ originalname: name, buffer: JPEG, size: JPEG.length });

async function uploadAndReview(s, dataDir, { owner = "aluno", whatsapp = "11999990001" } = {}) {
  const up = await dispatch(
    "plaquinha_upload",
    s,
    admin(dataDir, { action: "plaquinha_upload", files: [file("IMG_0001.jpg")] }),
    { codes: JSON.stringify(["SL27-0001"]), class_id: 1 },
  );
  const id = up.created[0];
  assert.equal(s.get("plaquinha_uploads", id).code, "SL27-0001");
  assert.equal(s.get("plaquinha_uploads", id).code_source, "qr");
  // Sem OK: nada gerado, nada enfileirado.
  assert.equal(s.all("pre_registrations").length, 0);
  assert.equal(s.all("whatsapp_queue").length, 0);
  await dispatch("plaquinha_save", s, admin(dataDir, { action: "plaquinha_save" }), {
    id,
    code: "SL27-0001",
    name: "Aluna Fictícia",
    school_id: 1,
    school_name: "Escola Fictícia",
    class_id: 1,
    class_name: "3º A",
    whatsapp,
    whatsapp_owner: owner,
  });
  assert.equal(s.all("pre_registrations").length, 0);
  return id;
}

test("upload → conferência/edição → OK gera pré-cadastro + 1 mensagem (idempotente)", async () => {
  const { s, dataDir } = await fixture();
  const id = await uploadAndReview(s, dataDir);
  const ok = await dispatch("plaquinha_approve", s, admin(dataDir, { action: "plaquinha_approve" }), {
    ids: JSON.stringify([id]),
  });
  assert.equal(ok.errors.length, 0);
  assert.equal(s.all("pre_registrations").length, 1);
  const pre = s.all("pre_registrations")[0];
  assert.equal(pre.status, "awaiting_student");
  assert.equal(pre.code, "SL27-0001");
  const queue = s.all("whatsapp_queue");
  assert.equal(queue.length, 1);
  assert.equal(queue[0].event, "pre_registration");
  assert.equal(queue[0].status, "queued");
  assert.equal(queue[0].provider, "not_configured");
  assert.match(queue[0].body, /Olá, Aluna Fictícia! Aqui é da Forma Se Ligue/);
  assert.match(queue[0].body, /inscricao\?season=2027&pre=/);
  // OK repetido não duplica pré-cadastro nem mensagem.
  const again = await dispatch("plaquinha_approve", s, admin(dataDir, { action: "plaquinha_approve" }), {
    ids: JSON.stringify([id]),
  });
  assert.equal(again.results[0].already, true);
  assert.equal(s.all("pre_registrations").length, 1);
  assert.equal(s.all("whatsapp_queue").length, 1);
});

test("dono do número mãe/pai/responsável muda o texto da primeira mensagem", async () => {
  for (const owner of ["mae", "pai", "responsavel"]) {
    const { s, dataDir } = await fixture();
    const id = await uploadAndReview(s, dataDir, { owner, whatsapp: "11999990002" });
    await dispatch("plaquinha_approve", s, admin(dataDir, { action: "plaquinha_approve" }), {
      ids: JSON.stringify([id]),
    });
    const body = s.all("whatsapp_queue")[0].body;
    assert.match(body, /sobre a formatura de Aluna Fictícia/);
    assert.doesNotMatch(body, /^Olá, Aluna/);
    assert.equal(s.all("whatsapp_queue")[0].to, "11999990002");
  }
});

test("aluno completa com responsável → êxito + mensagem automática ao responsável", async () => {
  const { s, dataDir } = await fixture();
  const id = await uploadAndReview(s, dataDir);
  await dispatch("plaquinha_approve", s, admin(dataDir, { action: "plaquinha_approve" }), {
    ids: JSON.stringify([id]),
  });
  const pre = s.all("pre_registrations")[0];
  const got = await dispatch("pre_registration_get", s, { ...pub, write: false, action: "pre_registration_get" }, {
    token: pre.token,
  });
  assert.equal(got.name, "Aluna Fictícia");
  assert.equal(got.school_name, "Escola Fictícia");
  const done = await dispatch("pre_registration_complete", s, { ...pub, action: "pre_registration_complete" }, {
    token: pre.token,
    name: "Aluna Fictícia",
    whatsapp: "11999990001",
    guardian_name: "Responsável Fictício",
    guardian_whatsapp: "11999990002",
    street: "Rua Fictícia",
    number: "10",
    district: "Centro",
    city: "Ferraz de Vasconcelos",
    state: "SP",
    data_consent: "1",
  });
  assert.equal(s.all("students").length, 1);
  assert.equal(s.get("students", done.id).plaquinha_code, "SL27-0001");
  assert.equal(s.all("pre_registrations")[0].status, "completed");
  const events = s.all("whatsapp_queue").map((v) => v.event).sort();
  assert.deepEqual(events, ["guardian_authorization", "pre_registration", "student_completed"]);
  const guardian = s.all("whatsapp_queue").find((v) => v.event === "guardian_authorization");
  assert.equal(guardian.to, "11999990002");
  assert.match(guardian.body, /precisa preencher a autorização/);
  // Aviso ao responsável na fila da equipe (provedor não configurado):
  // nome/número pra tela de sucesso confirmar, sem prometer envio.
  assert.equal(done.forward_whatsapp_url, undefined);
  assert.equal(done.guardian_name, "Responsável Fictício");
  assert.equal(done.guardian_whatsapp, "11999990002");
  assert.equal(done.whatsapp_provider_configured, false);
  assert.match(done.authorization_link, /^https:\/\/example\.test\/autorizacao/);
  // Completar de novo não duplica aluno nem mensagens.
  await assert.rejects(
    dispatch("pre_registration_complete", s, { ...pub, action: "pre_registration_complete" }, {
      token: pre.token,
      guardian_name: "Responsável Fictício",
      guardian_whatsapp: "11999990002",
      data_consent: "1",
    }),
    /já foi concluído/,
  );
  assert.equal(s.all("students").length, 1);
  assert.equal(s.all("whatsapp_queue").length, 3);
  return { s, studentId: done.id };
});

test("autorização confirmada → confirmação + pulseiras; recusada/pendente não libera", async () => {
  const { s, dataDir } = await fixture();
  const id = await uploadAndReview(s, dataDir);
  await dispatch("plaquinha_approve", s, admin(dataDir, { action: "plaquinha_approve" }), {
    ids: JSON.stringify([id]),
  });
  const pre = s.all("pre_registrations")[0];
  const done = await dispatch("pre_registration_complete", s, { ...pub, action: "pre_registration_complete" }, {
    token: pre.token,
    guardian_name: "Responsável Fictício",
    guardian_whatsapp: "11999990002",
    street: "Rua Fictícia",
    number: "10",
    district: "Centro",
    city: "Ferraz de Vasconcelos",
    state: "SP",
    data_consent: "1",
  });
  // Recusada/em conferência não libera nada.
  s.add("authorizations", { student_id: done.id, season: 2027, accepted: false, link_status: "declined" });
  s.add("authorizations", { student_id: done.id, season: 2027, accepted: true, link_status: "review" });
  assert.equal(s.all("wristbands").length, 0);
  const out = await dispatch("authorize", s, { ...pub, action: "authorize" }, {
    student_id: done.id,
    use_registered_guardian: "1",
    use_registered_address: "1",
    cpf: "529.982.247-25",
    signature: "Responsável Fictício",
    responsible: "1",
    consent: "1",
  });
  assert.equal(out.wristbands.holders.length, 3);
  const events = s.all("whatsapp_queue").map((v) => v.event);
  assert.ok(events.includes("authorization_confirmed"));
  assert.ok(events.includes("wristband_pickup"));
  const confirm = s.all("whatsapp_queue").find((v) => v.event === "authorization_confirmed");
  assert.equal(confirm.to, "11999990002");
  assert.match(confirm.body, /Autorização confirmada/);
});

test("código pelo nome do arquivo e dedupe com aluno já inscrito online", async () => {
  const { s, dataDir } = await fixture();
  s.add("students", {
    name: "Aluna Fictícia",
    season: 2027,
    class_id: 1,
    whatsapp: "11999990001",
    guardian_name: "Responsável Fictício",
    guardian_whatsapp: "11999990002",
  });
  const up = await dispatch(
    "plaquinha_upload",
    s,
    admin(dataDir, { action: "plaquinha_upload", files: [file("SL27-0007.jpg")] }),
    { class_id: 1 },
  );
  const id = up.created[0];
  assert.equal(s.get("plaquinha_uploads", id).code, "SL27-0007");
  assert.equal(s.get("plaquinha_uploads", id).code_source, "filename");
  await dispatch("plaquinha_save", s, admin(dataDir, { action: "plaquinha_save" }), {
    id,
    code: "SL27-0007",
    name: "Aluna Fictícia",
    class_id: 1,
    whatsapp: "11999990001",
    whatsapp_owner: "aluno",
  });
  await dispatch("plaquinha_approve", s, admin(dataDir, { action: "plaquinha_approve" }), {
    ids: JSON.stringify([id]),
  });
  assert.equal(s.all("pre_registrations")[0].status, "already_enrolled");
  assert.equal(s.all("students").length, 1);
  assert.equal(s.all("whatsapp_queue").length, 0);
});

test("plaquinha repetida no upload avisa e não entra de novo na conferência", async () => {
  const { s, dataDir } = await fixture();
  const id = await uploadAndReview(s, dataDir);
  const again = await dispatch(
    "plaquinha_upload",
    s,
    admin(dataDir, { action: "plaquinha_upload", files: [file("IMG_0002.jpg")] }),
    { codes: JSON.stringify(["SL27-0001"]), class_id: 1 },
  );
  assert.equal(again.created.length, 0);
  assert.equal(again.duplicates.length, 1);
  assert.equal(again.duplicates[0].existing_status, "pending_review");
  assert.match(again.message, /repetida\(s\) não enviada\(s\) de novo/);
  assert.match(again.message, /SL27-0001 \(já aguardando conferência, Aluna Fictícia\)/);
  assert.equal(s.all("plaquinha_uploads").length, 1);
  await dispatch("plaquinha_approve", s, admin(dataDir, { action: "plaquinha_approve" }), {
    ids: JSON.stringify([id]),
  });
  const afterApprove = await dispatch(
    "plaquinha_upload",
    s,
    admin(dataDir, { action: "plaquinha_upload", files: [file("IMG_0003.jpg")] }),
    { codes: JSON.stringify(["SL27-0001"]), class_id: 1 },
  );
  assert.equal(afterApprove.created.length, 0);
  assert.match(afterApprove.message, /já aprovada, pré-cadastro já gerado/);
});

test("OK em plaquinha repetida reaproveita pré-cadastro e contadores explicam a diferença", async () => {
  const { s, dataDir } = await fixture();
  const first = await uploadAndReview(s, dataDir);
  await dispatch("plaquinha_approve", s, admin(dataDir, { action: "plaquinha_approve" }), {
    ids: JSON.stringify([first]),
  });
  const up = await dispatch(
    "plaquinha_upload",
    s,
    admin(dataDir, { action: "plaquinha_upload", files: [file("IMG_0010.jpg")] }),
    { codes: JSON.stringify(["SL27-0002"]), class_id: 1 },
  );
  const second = up.created[0];
  await dispatch("plaquinha_save", s, admin(dataDir, { action: "plaquinha_save" }), {
    id: second, code: "SL27-0002", name: "Aluna Fictícia", class_id: 1,
    whatsapp: "11999990001", whatsapp_owner: "aluno",
  });
  const ok = await dispatch("plaquinha_approve", s, admin(dataDir, { action: "plaquinha_approve" }), {
    ids: JSON.stringify([second]),
  });
  assert.equal(ok.results[0].created, false);
  assert.equal(ok.results[0].deduplicated, true);
  assert.match(ok.message, /repetida\(s\): o pré-cadastro já existia e foi reaproveitado/);
  assert.doesNotMatch(ok.message, /novo\(s\) gerado/);
  assert.equal(s.all("pre_registrations").length, 1);
  assert.equal(s.all("whatsapp_queue").length, 1);
  const list = await dispatch("plaquinha_list", s, admin(dataDir, { write: false, action: "plaquinha_list" }), {});
  assert.equal(list.totals.approved, 2);
  assert.equal(list.totals.pre_registrations, 1);
});

test("erro de conferência em lote diz qual plaquinha e o motivo; conferência segue a ordem do lote", async () => {
  const { s, dataDir } = await fixture();
  const up = await dispatch(
    "plaquinha_upload",
    s,
    admin(dataDir, {
      action: "plaquinha_upload",
      files: [file("a.jpg"), file("b.jpg"), file("c.jpg")],
    }),
    { codes: JSON.stringify(["SL27-0020", "SL27-0021", "SL27-0022"]), class_id: 1 },
  );
  const list = await dispatch("plaquinha_list", s, admin(dataDir, { write: false, action: "plaquinha_list" }), {});
  assert.deepEqual(list.rows.map((r) => r.code), ["SL27-0020", "SL27-0021", "SL27-0022"]);
  const [good, bad] = up.created;
  await dispatch("plaquinha_save", s, admin(dataDir, { action: "plaquinha_save" }), {
    id: good, code: "SL27-0020", name: "Aluna Boa Fictícia", class_id: 1,
    whatsapp: "11999990030", whatsapp_owner: "aluno",
  });
  await dispatch("plaquinha_save", s, admin(dataDir, { action: "plaquinha_save" }), {
    id: bad, code: "SL27-0021", name: "Aluno Sem Turma", class_id: "", school_id: "",
    class_name: "", whatsapp: "11999990031", whatsapp_owner: "aluno",
  });
  const ok = await dispatch("plaquinha_approve", s, admin(dataDir, { action: "plaquinha_approve" }), {
    ids: JSON.stringify([good, bad]),
  });
  assert.equal(ok.errors.length, 1);
  assert.equal(ok.errors[0].code, "SL27-0021");
  assert.match(ok.message, /SL27-0021 \(Aluno Sem Turma\) — Confira escola e turma/);
});
