import test from "node:test";
import assert from "node:assert/strict";
import { Snapshot } from "../server/store.mjs";
import { dispatch } from "../server/api.mjs";
import "../server/tickets.mjs";
import "../server/graduation-ops.mjs";
import { freeTickets } from "../server/tickets.mjs";
import { setSetting } from "../server/domain.mjs";

function fixture() {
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
  });
  for (const key of ["registration_open", "authorization_open", "contracts_open", "guests_open"])
    setSetting(s, key, "1", 2027);
  return s;
}
const admin = { user: { id: 1, name: "Equipe", role: "admin" }, season: 2027, write: true };
const pub = { user: null, season: 2027, write: true };

test("autorização recusada, em conferência ou sem aceite não libera pulseira nem WhatsApp", async () => {
  for (const auth of [
    { accepted: false, link_status: "declined" },
    { accepted: true, link_status: "review" },
    { link_status: "confirmed" },
    { accepted: 0, link_status: "confirmed" },
  ]) {
    const s = fixture();
    s.add("authorizations", { student_id: 1, season: 2027, ...auth });
    assert.equal(freeTickets(s, admin, s.get("students", 1)).state, "authorization");
    await assert.rejects(
      dispatch("student_free_prepare", s, { ...admin, action: "student_free_prepare" }, { student_id: 1 }),
      /aceita e confirmada/,
    );
    assert.equal(s.all("wristbands").length, 0);
    assert.equal(s.all("whatsapp_queue").length, 0);
  }
});

test("autorização aceita reaproveita dados, libera pulseiras e enfileira WhatsApp idempotente", async () => {
  const s = fixture();
  const out = await dispatch("authorize", s, { ...pub, action: "authorize" }, {
    student_id: 1,
    use_registered_guardian: "1",
    use_registered_address: "1",
    cpf: "529.982.247-25",
    signature: "Responsável Fictício",
    responsible: "1",
    consent: "1",
  });
  assert.equal(out.wristbands.holders.length, 3);
  assert.equal(out.whatsapp_message_status, "pending_configuration");
  assert.equal(s.all("authorizations")[0].street, "Rua Fictícia");
  assert.equal(s.all("authorizations")[0].guardian, "Responsável Fictício");
  // Rodada 2: confirmação ao responsável + aviso de retirada das pulseiras.
  assert.equal(s.all("whatsapp_queue").length, 2);

  await dispatch("student_free_prepare", s, { ...admin, action: "student_free_prepare" }, { student_id: 1 });
  assert.equal(s.all("wristbands").length, 1);
  assert.equal(s.all("whatsapp_queue").length, 2);

  const saved = await dispatch("wristband_config_save", s, { ...admin, action: "wristband_config_save" }, {
    wristband_pickup_location: "Secretaria fictícia",
    wristband_pickup_hours: "9h às 16h",
    wristband_pickup_deadline: "2020-01-01T12:00",
    help_whatsapp: "11999990003",
  });
  assert.equal(saved.activated, 1);
  const queue = s.all("whatsapp_queue").find((v) => v.event === "wristband_pickup");
  assert.equal(queue.status, "queued");
  assert.match(queue.body, /Secretaria fictícia/);
  assert.match(queue.body, /pulseiras dos pais passam a ser pagas/);

  const list = await dispatch("wristband_list", s, { ...admin, write: false, action: "wristband_list" }, {});
  assert.equal(list.rows[0].status, "expired_paid");
  assert.equal(list.rows[0].holders[0].payment_due, false);
  assert.equal(list.rows[0].holders[1].payment_due, true);
  await dispatch("wristband_paid", s, { ...admin, action: "wristband_paid" }, { ids: "[1]" });
  await dispatch("wristband_pickup", s, { ...admin, action: "wristband_pickup" }, { ids: "[1]" });
  const done = await dispatch("wristband_list", s, { ...admin, write: false, action: "wristband_list" }, {});
  assert.equal(done.rows[0].picked_up, true);
  assert.equal(done.rows[0].payment_due, false);
});

test("lista oficial, plaquinhas, fotografados e funil com baile sem dados", async () => {
  const s = fixture();
  const imported = await dispatch("official_students_import", s, { ...admin, action: "official_students_import" }, {
    class_id: 1,
    names: "nome\nAluna Fictícia\nAluno Fictício\nAluna Fictícia",
  });
  assert.deepEqual([imported.created, imported.skipped], [2, 1]);
  await dispatch("official_photographed_batch", s, { ...admin, action: "official_photographed_batch" }, { ids: "[1]" });
  const official = await dispatch("official_students_list", s, { ...admin, write: false, action: "official_students_list" }, {});
  assert.equal(official.plaquinhas[0].name, "Aluna Fictícia");
  assert.equal(official.rows[0].photographed, true);
  const funnel = await dispatch("graduation_funnel", s, { ...admin, write: false, action: "graduation_funnel" }, {});
  assert.equal(funnel.totals.official, 2);
  assert.equal(funnel.totals.photographed, 1);
  assert.equal(funnel.totals.enrolled, 1);
  assert.equal(funnel.baile.value, null);
  assert.equal(funnel.pendencies.not_enrolled.length, 1);
  // Total da temporada bate com a soma por turma e por escola.
  for (const key of ["official","photographed","pre_registered","enrolled","authorized","packages","wristbands_released","wristbands_picked_up"]) {
    assert.equal(funnel.totals[key], funnel.classes.reduce((n, r) => n + r.stages[key], 0), key);
    assert.equal(funnel.totals[key], funnel.schools.reduce((n, r) => n + r.stages[key], 0), key);
  }
  assert.equal(funnel.official_meta.complete, true);
});

test("funil total sinaliza turma sem lista oficial e mantém a soma", async () => {
  const s = fixture();
  s.add("classes", { name: "9º B", school_id: 1 });
  s.add("students", { name: "Aluno Sem Lista", season: 2027, class_id: 2, photographed_at: "2027-02-01" });
  const funnel = await dispatch("graduation_funnel", s, { ...admin, write: false, action: "graduation_funnel" }, {});
  assert.equal(funnel.official_meta.complete, false);
  assert.equal(funnel.official_meta.classes_without_official.length, 2);
  assert.equal(funnel.totals.photographed, funnel.classes.reduce((n, r) => n + r.stages.photographed, 0));
  assert.equal(funnel.totals.enrolled, 2);
});

test("escola duplicada normalizada é bloqueada", async () => {
  const s = fixture();
  await assert.rejects(
    dispatch("save_school", s, { ...admin, action: "save_school" }, { name: " escola-ficticia " }),
    /nome igual ou muito parecido/,
  );
});

test("funil fotografados conta plaquinha aprovada sem lista oficial, sem duplicar a pessoa", async () => {
  const s = fixture();
  s.add("pre_registrations", {
    season: 2027, code: "SL27-0100", name: "Aluno Fotografado", class_id: 1,
    whatsapp: "11999990010", status: "awaiting_student", plaquinha_id: 1,
    photographed_at: "2027-02-01T10:00:00.000Z", created_at: "2027-02-01T10:00:00.000Z",
  });
  let funnel = await dispatch("graduation_funnel", s, { ...admin, write: false, action: "graduation_funnel" }, {});
  assert.equal(funnel.totals.official, 0);
  assert.equal(funnel.totals.photographed, 1);
  assert.equal(funnel.totals.pre_registered, 1);
  // Mesma pessoa na lista oficial marcada e como aluno fotografado: continua 1.
  await dispatch("official_students_import", s, { ...admin, action: "official_students_import" }, {
    class_id: 1, names: "Aluno Fotografado",
  });
  await dispatch("official_photographed_batch", s, { ...admin, action: "official_photographed_batch" }, { ids: "[1]" });
  s.add("students", { name: "Aluno Fotografado", season: 2027, class_id: 1, photographed_at: "2027-02-01" });
  funnel = await dispatch("graduation_funnel", s, { ...admin, write: false, action: "graduation_funnel" }, {});
  assert.equal(funnel.totals.photographed, 1);
});

test("fila WhatsApp resolve nome da plaquinha, tipo, ordem cronológica e contador", async () => {
  const s = fixture();
  const pre = s.add("pre_registrations", {
    season: 2027, code: "SL27-0101", name: "Aluna da Plaquinha", class_id: 1,
    whatsapp: "11999990011", status: "awaiting_student",
  });
  s.add("whatsapp_queue", {
    season: 2027, event: "guardian_authorization", student_id: 1, to: "11999990002",
    body: "autorização", status: "queued", variables: { aluno: "Aluna Fictícia", responsavel: "Responsável Fictício" },
    created_at: "2027-02-02T10:00:00.000Z",
  });
  s.add("whatsapp_queue", {
    season: 2027, event: "pre_registration", pre_registration_id: pre.id, to: "11999990011",
    body: "pré-cadastro", status: "queued", variables: { aluno: "Aluna da Plaquinha" },
    created_at: "2027-02-01T10:00:00.000Z",
  });
  const queue = await dispatch("whatsapp_queue_list", s, { ...admin, write: false, action: "whatsapp_queue_list" }, {});
  assert.equal(queue.total, 2);
  assert.equal(queue.counts.queued, 2);
  assert.deepEqual(queue.rows.map((r) => r.event), ["pre_registration", "guardian_authorization"]);
  assert.equal(queue.rows[0].student_name, "Aluna da Plaquinha");
  assert.equal(queue.rows[0].event_label, "Pré-cadastro pela plaquinha");
  assert.equal(queue.rows[1].event_label, "Pedido de autorização ao responsável");
  assert.equal(queue.rows[1].recipient_name, "Responsável Fictício");
});

test("pulseiras: valor devido, pagamento e retirada repetidos não fingem ação nova", async () => {
  const s = fixture();
  setSetting(s, "guest_price", "10", 2027);
  s.add("wristbands", {
    season: 2027, student_id: 1, pickup_deadline: "2020-01-01T12:00",
    holders: ["Aluno", "Pai", "Mãe"].map((holder) => ({ holder, code: "COD-" + holder, picked_up_at: "", paid_at: "" })),
  });
  const list = await dispatch("wristband_list", s, { ...admin, write: false, action: "wristband_list" }, {});
  assert.equal(list.payment.unit_price, 10);
  assert.equal(list.rows[0].payment_due_count, 2);
  assert.equal(list.rows[0].amount_due, 20);
  const paid = await dispatch("wristband_paid", s, { ...admin, action: "wristband_paid" }, { ids: "[1]" });
  assert.equal(paid.holders_changed, 2);
  assert.equal(paid.amount, 20);
  assert.match(paid.message, /Pagamento registrado: R\$\s?20,00/);
  const paidAgain = await dispatch("wristband_paid", s, { ...admin, action: "wristband_paid" }, { ids: "[1]" });
  assert.equal(paidAgain.holders_changed, 0);
  assert.match(paidAgain.message, /Nada novo registrado/);
  assert.match(paidAgain.message, /já estava\(m\) paga/);
  const pickup = await dispatch("wristband_pickup", s, { ...admin, action: "wristband_pickup" }, { ids: "[1]" });
  assert.equal(pickup.holders_changed, 3);
  const pickupAgain = await dispatch("wristband_pickup", s, { ...admin, action: "wristband_pickup" }, { ids: "[1]" });
  assert.equal(pickupAgain.holders_changed, 0);
  assert.match(pickupAgain.message, /Nada novo registrado/);
});

test("cadastro manual pela equipe enfileira aviso ao responsável e responde pra equipe", async () => {
  const s = fixture();
  const data = {
    name: "Aluno Manual Fictício", school_id: 1, class_id: 1,
    whatsapp: "11999990020", guardian_name: "Mãe Fictícia", guardian_whatsapp: "11999990021",
    street: "Rua Fictícia", number: "10", district: "Centro",
    city: "Ferraz de Vasconcelos", state: "SP", email: "",
  };
  const saved = await dispatch("save_student", s, { ...admin, action: "save_student" }, data);
  assert.match(saved.message, /Aluno cadastrado pela equipe/);
  assert.match(saved.message, /Aviso de autorização enfileirado para Mãe Fictícia/);
  assert.doesNotMatch(saved.message, /Inscrição recebida/);
  const queue = s.all("whatsapp_queue").filter((v) => v.event === "guardian_authorization");
  assert.equal(queue.length, 1);
  assert.equal(queue[0].student_id, saved.id);
  assert.equal(queue[0].to, "11999990021");
  assert.match(queue[0].body, /Aluno Manual Fictício/);
  // Editar não enfileira de novo e avisa que já estava na fila.
  const edited = await dispatch("save_student", s, { ...admin, action: "save_student" }, { ...data, id: saved.id });
  assert.match(edited.message, /já estava na fila/);
  assert.equal(s.all("whatsapp_queue").filter((v) => v.event === "guardian_authorization").length, 1);
  // Duplicado em linguagem de equipe, sem texto público.
  await assert.rejects(
    dispatch("save_student", s, { ...admin, action: "save_student" }, { ...data, name: "Outro Nome" }),
    (e) => /Abra o cadastro existente/.test(e.message) && !/fique tranquilo/.test(e.message),
  );
});
