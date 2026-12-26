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
  await assert.rejects(
    dispatch("graduation_overview", s, { ...context, user: null }, {}),
  );
});
