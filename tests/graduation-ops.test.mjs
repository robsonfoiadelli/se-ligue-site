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
