import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStore } from "../server/store.mjs";
import { readBuckets } from "../server/read-scopes.mjs";
import { dispatch } from "../server/api.mjs";
import "../server/index.mjs";
test("leituras projetadas das tabelas são iguais às completas, não carregam acervo e não ficam desatualizadas", async () => {
  const dir = await mkdtemp(join(tmpdir(), "sl-projection-")),
    store = await createStore({ path: dir });
  const ctx = {
    user: { id: 1, name: "Admin teste", role: "admin" },
    season: 2026,
    write: false,
  };
  try {
    await writeFile(join(dir, "backup-test"), "fixture");
    await store.transaction((s) => {
      s.add("schools", { name: "Escola teste" });
      s.add("classes", { name: "3 A", school_id: 1 });
      s.add("students", {
        name: "Pessoa teste",
        season: 2026,
        class_id: 1,
        whatsapp: "11999991234",
      });
      s.add("contracts", { student_id: 1, season: 2026, total: 100, paid: 40 });
      s.add("contacts", {
        name: "Pessoa teste",
        origin: "Teste",
        created_at: "2026-01-01",
      });
      s.add("study_items", {
        status: "draft",
        data: { prompt: "Pergunta fictícia" },
      });
      s.add("import_batches", { source: "fixture-0001" });
      s.add("backups", { path: join(dir, "backup-test") });
      s.add("legacy", {
        raw: { nome: "Registro fictício", body: "texto ".repeat(1000) },
        source_table: "wp_teste",
      });
      s.add("plaquinha_uploads", {
        season: 2026,
        code: "SL27-0001",
        name: "Pessoa teste",
        class_id: 1,
        status: "pending_review",
        created_at: "2026-01-01",
      });
      s.add("pre_registrations", {
        season: 2026,
        code: "SL27-0001",
        name: "Pessoa teste",
        class_id: 1,
        token: "token-teste",
        status: "awaiting_student",
        created_at: "2026-01-01",
      });
      s.add("sessions", { user_id: 1 });
      s.add("users", { name: "Admin teste", role: "admin", active: true });
    });
    const params = {
      id: 1,
      school_id: 1,
      compare: 2025,
      edition: 2026,
      q: "Pessoa",
      class_id: 1,
      whatsapp: "11999991234",
      kind: "students",
      contact_key: "node:1",
      token: "token-teste",
    };
    const actions = [
      "catalog",
      "settings",
      "list",
      "contacts",
      "finance_schools",
      "attendance_schools",
      "graduation_overview",
      "school_overview",
      "school_comparison",
      "school_detail",
      "student_detail",
      "student_progress",
      "school_contacts",
      "school_notes_list",
      "graduation_calendar_list",
      "season_workspace",
      "tags_list",
      "search",
      "student_phone_check",
      "activity",
      "legacy_list",
      "legacy_detail",
      "error_list",
      "fejef_list",
      "fejef_admin",
      "study_bank_list",
      "study_bank_status",
      "study_bank_sources",
      "study_bank_detail",
      "mail_center_admin",
      "communication_admin",
      "mail_queue_list",
      "backup_list",
      "backup_download",
      "wp_import_history",
      "wp_import_report",
      "wp_import_records",
      "wp_import_record",
      "templates",
      "school_activity_summary",
      "panel_search",
      "site_overview",
      "directory_list",
      "directory_detail",
      "directory_export",
      // Regressão 28/12/2026: funil/plaquinhas liam pre_registrations fora
      // do escopo projetado e a tela quebrava no uso real.
      "graduation_funnel",
      "wristband_list",
      "official_students_list",
      "plaquinha_list",
      "pre_registration_get",
    ];
    for (const action of actions) {
      const full = await store.read((s) =>
        dispatch(action, s, { ...ctx, action }, params),
      );
      const projected = await store.read(
        (s) => dispatch(action, s, { ...ctx, action }, params),
        { buckets: readBuckets(action, params) },
      );
      // generated observation timestamps may differ; the records/metrics must match.
      delete full?.updated_at;
      delete projected?.updated_at;
      assert.deepEqual(projected, full, action);
    }
    const narrow = await store.read(
      (s) => ({ size: s.docs.size, session: s.get("sessions", 1) }),
      { buckets: ["sessions"] },
    );
    assert.equal(narrow.size, 1);
    assert.equal(narrow.session.user_id, 1);
    await assert.rejects(
      store.read((s) => s.all("legacy"), { buckets: ["students"] }),
      /escopo/,
    );
    await assert.rejects(
      store.read((s) => s.all("students"), {
        buckets: ["students'); DROP TABLE sl_documents;"],
      }),
      /Escopo/,
    );
    await store.transaction((s) =>
      s.put("users", 1, {
        id: 1,
        name: "Revogado",
        role: "admin",
        active: false,
      }),
    );
    assert.equal(
      (await store.read((s) => s.get("users", 1), { buckets: ["users"] }))
        .active,
      false,
    );
  } finally {
    await store.close();
    await rm(dir, { recursive: true, force: true });
  }
});
