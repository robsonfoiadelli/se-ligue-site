import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createStore } from "../server/store.mjs";
import { createApp } from "../server/index.mjs";
import { dispatch } from "../server/api.mjs";
import {
  publicExperience,
  legalPlaceholder,
} from "../server/public-experience.mjs";
import {
  validatePublicSubmission,
  validCPF,
} from "../server/public-validation.mjs";
import { setSetting } from "../server/domain.mjs";
test("UX pública: temporadas isoladas, pacotes inativos de referência, FEJEF sem escolas e revisão sem vínculo automático", async () => {
  const dir = await mkdtemp(tmpdir() + "/sl-public-ux-"),
    store = await createStore({ path: dir });
  const c = {
    season: 2027,
    user: { id: 1, name: "Teste", role: "admin", active: true },
    write: false,
  };
  let server;
  try {
    await store.transaction((s) => {
      s.put("seasons", 2026, { id: 2026, year: 2026 });
      s.put("seasons", 2027, { id: 2027, year: 2027 });
      s.set("public_season", 2027);
      s.put("students", 1, { id: 1, name: "Histórico fictício", season: 2026 });
      s.put("packages", 1, {
        id: 1,
        season: 2027,
        name: "Referência",
        price: 100,
        active: 0,
      });
      setSetting(s, "registration_open", "1", 2027);
      for (let id = 1; id <= 2; id++)
        s.put("authorizations", id, {
          id,
          season: 2027,
          guardian: "Responsável fictício",
          whatsapp: "11988880000",
          link_status: "review",
          created_at: "2027-01-01",
        });
    });
    const before = await store.read((s) => s.all("students"));
    const e = await store.read((s) => publicExperience(s, c));
    assert.equal(e.gates.registration, true);
    assert.equal(e.packages.length, 1);
    assert.equal(e.packages[0].active, false);
    assert.equal(e.info.cost, "Inscrição gratuita");
    const fejef = await store.read((s) => dispatch("fejef_catalog", s, c, {}));
    assert(Array.isArray(fejef.schools));
    const queue = await store.read((s) =>
      dispatch("authorization_review_queue", s, c, {}),
    );
    assert.equal(queue.rows.length, 2);
    assert(queue.rows.every((v) => v.review_priority === 1 && !v.student_id));
    assert.notEqual(
      legalPlaceholder("privacidade").body,
      legalPlaceholder("cookies").body,
    );
    const { app } = await createApp({
      store,
      dataDir: dir,
      publicUrl: "http://127.0.0.1",
    });
    server = app.listen(0, "127.0.0.1");
    await new Promise((r) => server.once("listening", r));
    for (const path of [
      "",
      "formatura",
      "inscricao",
      "autorizacao",
      "contratacao",
      "convidados-publico",
      "fejef-visitante",
      "fejef-voluntario",
      "privacidade",
      "cookies",
    ]) {
      const res = await fetch(
        `http://127.0.0.1:${server.address().port}/${path}`,
      );
      assert.equal(res.status, 200, path);
      const html = await res.text();
      const data = JSON.parse(
        html.match(
          /id="react-bootstrap" type="application\/json">(.*?)<\/script>/s,
        )[1],
      );
      assert.equal(data.season, 2027, path);
      assert(data.title);
    }
    assert.deepEqual(await store.read((s) => s.all("students")), before);
  } finally {
    if (server) await new Promise((r) => server.close(r));
    await store.close();
    await rm(dir, { recursive: true, force: true });
  }
});
test("validação de origem: WhatsApp móvel, CPF com dígitos verificadores; importação não é alterada", () => {
  assert(validCPF("529.982.247-25"));
  assert(!validCPF("111.111.111-11"));
  assert.throws(
    () => validatePublicSubmission("register", { whatsapp: "1133334444" }),
    /DDD/,
  );
  assert.throws(
    () => validatePublicSubmission("authorize", { cpf: "11111111111" }),
    /CPF/,
  );
  assert.doesNotThrow(() =>
    validatePublicSubmission("register", { whatsapp: "(11) 99999-0000" }),
  );
  assert.doesNotThrow(() =>
    validatePublicSubmission("wp_import_apply", { whatsapp: "antigo" }),
  );
});
test("configuração pública tem revisão; exclusão conserva cópia técnica e autor no armazenamento reservado", async () => {
  const dir = await mkdtemp(tmpdir() + "/sl-public-config-"),
    store = await createStore({ path: dir });
  const c = {
    season: 2027,
    user: {
      id: 1,
      name: "Administrador fictício",
      role: "admin",
      active: true,
    },
    write: false,
  };
  try {
    await store.transaction((s) => {
      s.put("seasons", 2027, { id: 2027, year: 2027 });
      s.put("authorizations", 1, {
        id: 1,
        season: 2027,
        guardian: "Registro fictício",
        link_status: "review",
      });
    });
    const config = await store.read((s) =>
      dispatch("public_experience_get", s, c, {}),
    );
    const payload = {
      revision: config.revision,
      data: JSON.stringify({
        ...config,
        info: { date: "Data fictícia de QA" },
        help: { email: "teste@example.org" },
        public_season: 2027,
      }),
    };
    await store.transaction((s) =>
      dispatch("public_experience_save", s, { ...c, write: true }, payload),
    );
    await assert.rejects(
      store.transaction((s) =>
        dispatch("public_experience_save", s, { ...c, write: true }, payload),
      ),
      /mudaram/,
    );
    const e = await store.read((s) => publicExperience(s, c));
    assert.equal(e.info.cost, "Inscrição gratuita");
    assert.equal(e.info.date, "Data fictícia de QA");
    const preview = await store.transaction((s) =>
      dispatch(
        "bulk_delete_preview",
        s,
        { ...c, write: true, action: "bulk_delete_preview" },
        { kind: "authorizations", ids: "[1]" },
      ),
    );
    assert.equal(preview.eligible, 1);
    assert.equal(preview.items[0].name, "Registro fictício");
    await store.transaction((s) =>
      dispatch(
        "bulk_delete",
        s,
        { ...c, write: true, action: "bulk_delete" },
        {
          kind: "authorizations",
          ids: "[1]",
          digest: preview.digest,
          confirmation: "EXCLUIR",
        },
      ),
    );
    const recovery = await store.read((s) => s.all("deleted_records"));
    assert.equal(recovery[0].record.guardian, "Registro fictício");
    assert.equal(recovery[0].deleted_by.id, 1);
    const activity = await store.read((s) => s.all("activity"));
    assert(!activity[0].details.includes("snapshot"));
    assert(activity[0].details.includes("recovery_id"));
  } finally {
    await store.close();
    await rm(dir, { recursive: true, force: true });
  }
});
test("convidados públicos validam WhatsApp na lista, conservam endereço e respeitam limite configurado sem alterar o histórico", async () => {
  const dir = await mkdtemp(tmpdir() + "/sl-public-guests-"),
    store = await createStore({ path: dir });
  const c = { season: 2027, user: null, write: true, action: "guest_public" };
  try {
    await store.transaction((s) => {
      s.put("schools", 1, { id: 1, name: "Escola fictícia" });
      s.put("classes", 1, { id: 1, school_id: 1, name: "3º A" });
      s.put("students", 1, {
        id: 1,
        class_id: 1,
        season: 2027,
        name: "Aluno fictício",
      });
      setSetting(s, "guests_open", "1", 2027);
      setSetting(s, "public_experience", { guest_limit: "1" }, 2027);
    });
    const data = {
      student_id: 1,
      city: "Ferraz de Vasconcelos",
      district: "Centro",
      street: "Rua fictícia",
      number: "123",
      guests: JSON.stringify([
        { name: "Convidado fictício", whatsapp: "1133334444" },
      ]),
    };
    await assert.rejects(
      store.transaction((s) => dispatch("guest_public", s, c, { ...data })),
      /DDD/,
    );
    assert.equal(await store.read((s) => s.all("guests").length), 0);
    data.guests = JSON.stringify([
      { name: "Convidado fictício", whatsapp: "11988887777" },
    ]);
    await store.transaction((s) => dispatch("guest_public", s, c, { ...data }));
    assert.equal(
      await store.read((s) => s.all("guests")[0].street),
      "Rua fictícia",
    );
    await assert.rejects(
      store.transaction((s) => dispatch("guest_public", s, c, { ...data })),
      /limite/,
    );
    assert.equal(await store.read((s) => s.all("guests").length), 1);
  } finally {
    await store.close();
    await rm(dir, { recursive: true, force: true });
  }
});
