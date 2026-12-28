import test from "node:test";
import assert from "node:assert/strict";
import { Snapshot } from "../server/store.mjs";
import { dispatch } from "../server/api.mjs";
test("visão geral respeita temporada, permissões, alunos distintos, pendências, valores e calendário", async () => {
  const s = new Snapshot();
  s.add("schools", { name: "Escola teste" });
  s.add("classes", { name: "3 A", school_id: 1 });
  for (const name of ["Ana", "Bia"])
    s.add("students", { name, season: 2026, class_id: 1 });
  s.add("students", { name: "Ano anterior", season: 2025, class_id: 1 });
  for (let i = 0; i < 2; i++)
    s.add("authorizations", {
      student_id: 1,
      season: 2026,
      accepted: true,
      link_status: "confirmed",
    });
  s.add("authorizations", {
    student_id: null,
    season: 2026,
    accepted: true,
    link_status: "review",
  });
  s.add("authorizations", {
    student_id: null,
    season: 2026,
    accepted: false,
    link_status: "declined",
  });
  s.add("contracts", {
    student_id: 1,
    season: 2026,
    total: 100,
    paid: 40,
    delivery: "Pendente",
  });
  s.add("contracts", {
    student_id: 3,
    season: 2025,
    total: 10000,
    paid: 0,
    delivery: "Pendente",
  });
  s.add("guests", { season: 2026, quantity: 3 });
  for (const status of ["planned", "cancelled", "done"])
    s.add("calendar", {
      season: 2026,
      title: status,
      start: "2099-01-01",
      end: "2099-01-01",
      status,
      school_id: 1,
    });
  s.add("plaquinha_uploads", { season: 2026, status: "pending_review" });
  s.add("plaquinha_uploads", { season: 2026, status: "approved" });
  s.add("plaquinha_uploads", { season: 2025, status: "pending_review" });
  s.add("pre_registrations", { season: 2026, status: "awaiting_student" });
  s.add("pre_registrations", { season: 2026, status: "completed" });
  for (const status of ["queued", "pending_configuration", "missing_phone", "failed", "sent"])
    s.add("whatsapp_queue", { season: 2026, status });
  s.add("whatsapp_queue", { season: 2026, status: "failed", cancelled_at: "x" });
  const context = {
    user: { id: 1, role: "admin" },
    season: 2026,
    write: false,
    action: "graduation_overview",
  };
  const d = await dispatch("graduation_overview", s, context, {});
  assert.equal(d.metrics.find((v) => v.key === "students").value, 2);
  assert.equal(d.metrics.find((v) => v.key === "authorized").value, 1);
  assert.equal(d.metrics.find((v) => v.key === "guests").value, 3);
  assert.equal(d.tasks.find((v) => v.key === "authorization").value, 1);
  assert.deepEqual(d.finance, { total: 100, paid: 40, outstanding: 60 });
  assert.equal(d.calendar.length, 1);
  assert.equal(d.calendar[0].title, "planned");
  assert.equal(d.schools[0].pending, 1);
  assert.equal(d.authorization_records.total, 4);
  assert.equal(d.home.students.total, 2);
  assert.deepEqual(d.home.students.schools, [{ id: 1, name: "Escola teste" }]);
  assert.deepEqual(d.home.pre_registration, {
    pending_review: 1,
    approved: 1,
    awaiting_student: 1,
    completed: 1,
  });
  assert.deepEqual(d.home.authorizations, {
    authorized: 1,
    waiting: 1,
    review: 1,
    declined: 1,
  });
  assert.deepEqual(d.home.messages, {
    queued: 1,
    sending: 0,
    pending_configuration: 1,
    missing_phone: 1,
    failed: 1,
    sent: 1,
    delivered: 0,
    read: 0,
    opted_out: 0,
    held_by_daily_limit: 0,
    daily_unique_limit: 250,
    unique_sent_24h: 0,
    public_base_url_configured: false,
    whatsapp_provider_configured: false,
  });
  assert.equal(d.home.photos.contracts, 1);
  assert.equal(d.home.photos.awaiting_contract, 0);
  assert.deepEqual(d.home.photos.finance, { total: 100, paid: 40, outstanding: 60 });
  const restricted = await dispatch(
    "graduation_overview",
    s,
    { ...context, user: { id: 2, role: "fotos" } },
    {},
  );
  assert.equal(restricted.finance, null);
  assert.equal(restricted.authorization_records, null);
  assert.equal(
    restricted.metrics.some((v) => v.key === "authorized"),
    false,
  );
  assert.equal(restricted.schools[0].authorized, undefined);
  assert.equal(restricted.home.authorizations, null);
  assert.equal(restricted.home.messages, null);
  await assert.rejects(
    dispatch("graduation_overview", s, { ...context, user: null }, {}),
  );
});
