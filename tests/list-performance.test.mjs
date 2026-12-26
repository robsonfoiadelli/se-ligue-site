import test from "node:test";
import assert from "node:assert/strict";
import { Snapshot } from "../server/store.mjs";
import {
  listRows,
  enrich,
  isAuthorized,
  schoolTotals,
} from "../server/domain.mjs";

test("listagem e contadores consultam autorizações uma vez; atualizações e remoções invalidam o índice", () => {
  const s = new Snapshot(),
    ctx = { user: { id: 1, role: "admin" }, season: 2026 };
  s.add("schools", { name: "Escola teste" });
  s.add("classes", { name: "3 A", school_id: 1 });
  for (let i = 1; i <= 1500; i++) {
    s.add("students", { name: "Aluno teste " + i, class_id: 1, season: 2026 });
    s.add("authorizations", {
      student_id: i,
      season: 2026,
      accepted: true,
      link_status: "confirmed",
    });
  }
  let scans = 0;
  const all = s.all.bind(s);
  s.all = (bucket) => {
    if (bucket === "authorizations") scans++;
    return all(bucket);
  };
  const rows = listRows(s, "students", ctx, {});
  assert.equal(rows.length, 1500);
  assert.equal(
    rows.every((r) => r.authorized === 1),
    true,
  );
  assert.equal(scans, 1);
  assert.equal(schoolTotals(s, ctx)[0].authorized, 1500);
  assert.equal(scans, 1);
  s.put("authorizations", 1, {
    id: 1,
    student_id: null,
    season: 2026,
    accepted: true,
    link_status: "review",
  });
  assert.equal(isAuthorized(s, 1), false);
  assert.equal(scans, 2);
  s.put("authorizations", 1, {
    id: 1,
    student_id: 1,
    season: 2026,
    accepted: true,
    link_status: "confirmed",
  });
  assert.equal(enrich(s, "students", s.get("students", 1)).authorized, 1);
  assert.equal(scans, 3);
  s.remove("authorizations", 1);
  assert.equal(isAuthorized(s, 1), false);
  assert.equal(scans, 4);
  const other = new Snapshot();
  other.add("authorizations", { student_id: 1, accepted: false });
  assert.equal(isAuthorized(other, 1), false);
  assert.equal(isAuthorized(s, 2), true);
});

test("atendimento e totais por escola não repetem cópias de contratos e alunos dentro dos laços", async () => {
  const { dispatch } = await import("../server/api.mjs");
  await import("../server/operations.mjs");
  const s = new Snapshot(),
    ctx = { user: { id: 1, role: "admin" }, season: 2026, write: false };
  for (let i = 1; i <= 20; i++) {
    s.add("schools", { name: "Escola " + i });
    s.add("classes", { name: "3 A", school_id: i });
  }
  for (let i = 1; i <= 1200; i++) {
    s.add("students", {
      name: "Aluno " + i,
      season: 2026,
      class_id: 1 + (i % 20),
    });
    s.add("contracts", { student_id: i, season: 2026, total: 100, paid: 40 });
  }
  const scans = new Map(),
    all = s.all.bind(s);
  s.all = (b) => {
    scans.set(b, (scans.get(b) || 0) + 1);
    return all(b);
  };
  const attendance = await dispatch(
    "contacts",
    s,
    { ...ctx, action: "contacts" },
    {},
  );
  assert.equal(attendance.total, 1200);
  assert.equal(scans.get("contracts"), 1);
  scans.clear();
  const finance = await dispatch(
    "finance_schools",
    s,
    { ...ctx, action: "finance_schools" },
    {},
  );
  assert.equal(finance.length, 20);
  assert.equal(
    finance.reduce((n, v) => n + v.total, 0),
    120000,
  );
  assert.equal(scans.get("contracts"), 1);
  assert.equal(scans.get("students"), 1);
});
