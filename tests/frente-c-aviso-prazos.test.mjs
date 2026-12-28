import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Snapshot } from "../server/store.mjs";
import { dispatch } from "../server/api.mjs";
import "../server/graduation-ops.mjs";
import "../server/pre-registration.mjs";
import "../server/tickets.mjs";
import { freeTickets } from "../server/tickets.mjs";
import {
  catalog,
  formWindow,
  listRows,
  renderTemplate,
  setSetting,
  wristbandMessage,
} from "../server/domain.mjs";

function fixture({ publicBase = "https://example.test" } = {}) {
  const s = new Snapshot();
  s.put("seasons", 2027, { id: 2027, year: 2027, archived: false });
  s.add("schools", { name: "Escola Fictícia", hidden: 0 });
  s.add("classes", { name: "3º A", school_id: 1 });
  for (const key of [
    "registration_open",
    "authorization_open",
    "contracts_open",
    "guests_open",
  ])
    setSetting(s, key, "1", 2027);
  if (publicBase) setSetting(s, "public_base_url", publicBase, 2027);
  return s;
}
const admin = {
  user: { id: 1, name: "Equipe", role: "admin" },
  season: 2027,
  write: true,
};
const pub = { user: null, season: 2027, write: true };
const registration = (extra = {}) => ({
  school_id: 1,
  class_id: 1,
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
  ...extra,
});

test("inscrição direta enfileira aviso ao responsável igual à plaquinha, sem prometer envio", async () => {
  const s = fixture();
  const out = await dispatch(
    "register",
    s,
    { ...pub, action: "register" },
    registration(),
  );
  const queue = s.all("whatsapp_queue");
  assert.equal(queue.length, 1);
  assert.equal(queue[0].event, "guardian_authorization");
  assert.equal(queue[0].to, "11999990002");
  assert.equal(queue[0].status, "queued");
  assert.equal(queue[0].provider, "not_configured");
  assert.match(queue[0].body, /precisa preencher a autorização/);
  assert.match(queue[0].body, /https:\/\/example\.test\/autorizacao\?season=2027/);
  assert.equal(out.whatsapp_guardian_status, "queued");
  assert.equal(out.whatsapp_provider_configured, false);
  assert.equal(out.guardian_name, "Responsável Fictício");

  // Cadastro manual da equipe enfileira pela mesma regra automática.
  const s2 = fixture();
  await dispatch(
    "save_student",
    s2,
    { ...admin, action: "save_student" },
    registration(),
  );
  assert.equal(s2.all("whatsapp_queue").length, 1);
});

test("tela de sucesso é honesta sem provedor e ajuda inexistente não é citada", async () => {
  const source = await readFile(
    new URL("../frontend/src/public-forms.tsx", import.meta.url),
    "utf8",
  );
  assert.match(source, /ainda não foi enviado automaticamente/);
  assert.match(source, /A equipe enviará o aviso de autorização/);
  assert.match(source, /compartilhar o link de autorização/);
  // "Já avisamos" só no ramo com provedor configurado.
  assert.match(source, /provider\s*\n?\s*\? 'Já avisamos por você/);
  assert.doesNotMatch(source, /WhatsApp de ajuda no topo/);
  assert.match(source, /WhatsApp de ajuda ainda não informado aqui/);
  assert.match(source, /procure a equipe da formatura na escola/);
});

test("endereço público vazio: mensagem com link fica pendente sinalizada e ativa ao configurar", async () => {
  const s = fixture({ publicBase: "" });
  const out = await dispatch(
    "register",
    s,
    { ...pub, action: "register" },
    registration(),
  );
  assert.equal(out.whatsapp_guardian_status, "pending_configuration");
  const row = s.all("whatsapp_queue")[0];
  assert.equal(row.status, "pending_configuration");
  assert.equal(row.configuration_issue, "public_base_url_missing");

  const config = await dispatch(
    "wristband_config",
    s,
    { ...admin, write: false, action: "wristband_config" },
    {},
  );
  assert.equal(config.config.public_base_url_configured, false);
  const queueList = await dispatch(
    "whatsapp_queue_list",
    s,
    { ...admin, write: false, action: "whatsapp_queue_list" },
    {},
  );
  assert.equal(queueList.public_base_url_configured, false);
  assert.equal(queueList.provider_configured, false);
  const overview = await dispatch(
    "graduation_overview",
    s,
    { ...admin, write: false, action: "graduation_overview" },
    {},
  );
  assert.equal(overview.home.messages.pending_configuration, 1);
  assert.equal(overview.home.messages.public_base_url_configured, false);

  await assert.rejects(
    dispatch(
      "wristband_config_save",
      s,
      { ...admin, action: "wristband_config_save" },
      { public_base_url: "example.test/sem-https" },
    ),
    /endereço público/,
  );

  const saved = await dispatch(
    "wristband_config_save",
    s,
    { ...admin, action: "wristband_config_save" },
    { public_base_url: "https://example.test/" },
  );
  assert.equal(saved.activated, 1);
  const activated = s.all("whatsapp_queue")[0];
  assert.equal(activated.status, "queued");
  assert.equal(activated.configuration_issue, "");
  assert.match(
    activated.body,
    /https:\/\/example\.test\/autorizacao\?season=2027/,
  );
});

test("endereço do sistema serve de reserva para os links das mensagens", async () => {
  const s = fixture({ publicBase: "" });
  s.set("public_url", "https://sistema.example.test");
  const out = await dispatch(
    "register",
    s,
    { ...pub, action: "register" },
    registration(),
  );
  assert.equal(out.whatsapp_guardian_status, "queued");
  assert.match(
    s.all("whatsapp_queue")[0].body,
    /https:\/\/sistema\.example\.test\/autorizacao/,
  );

  const s2 = fixture({ publicBase: "" });
  const out2 = await dispatch(
    "register",
    s2,
    { ...pub, action: "register", publicUrl: "https://public.example.test" },
    registration(),
  );
  assert.equal(out2.whatsapp_guardian_status, "queued");
  assert.match(
    s2.all("whatsapp_queue")[0].body,
    /https:\/\/public\.example\.test\/autorizacao/,
  );
});

test("abertura/prazo governam inscrição, autorização e fotos; interruptor fecha sempre", async () => {
  // Sem prazo configurado, temporada não fecha sozinha.
  const s = fixture();
  assert.equal(catalog(s, pub).registration_open, true);
  assert.equal(formWindow(s, 2027, "registration").state, "open");

  // Prazo vencido fecha mesmo com interruptor ligado, com mensagem clara.
  setSetting(s, "registration_deadline", "2020-12-20T18:00", 2027);
  const closed = catalog(s, pub);
  assert.equal(closed.registration_open, false);
  assert.equal(closed.form_windows.registration.state, "deadline_passed");
  await assert.rejects(
    dispatch("register", s, { ...pub, action: "register" }, registration()),
    /prazo das inscrições terminou em 20\/12\/2020 às 18h/,
  );

  // Abertura futura fecha até a data.
  const s2 = fixture();
  setSetting(s2, "registration_opens_at", "2099-02-01T08:00", 2027);
  setSetting(s2, "registration_deadline", "2099-03-01T18:00", 2027);
  assert.equal(catalog(s2, pub).registration_open, false);
  await assert.rejects(
    dispatch("register", s2, { ...pub, action: "register" }, registration()),
    /inscrições abrem em 01\/02\/2099 às 8h/,
  );

  // Interruptor desligado fecha mesmo dentro da janela.
  const s3 = fixture();
  setSetting(s3, "registration_open", "0", 2027);
  assert.equal(catalog(s3, pub).registration_open, false);
  assert.equal(
    catalog(s3, pub).form_windows.registration.state,
    "manual_closed",
  );

  // Autorização e fotos seguem a mesma regra no servidor.
  const s4 = fixture();
  const student = s4.add("students", {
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
  setSetting(s4, "authorization_deadline", "2020-12-20T18:00", 2027);
  await assert.rejects(
    dispatch(
      "authorize",
      s4,
      { ...pub, action: "authorize" },
      {
        student_id: student.id,
        use_registered_guardian: "1",
        use_registered_address: "1",
        cpf: "529.982.247-25",
        signature: "Responsável Fictício",
        responsible: "1",
        consent: "1",
      },
    ),
    /prazo das autorizações terminou em 20\/12\/2020 às 18h/,
  );
  const pkg = s4.add("packages", {
    name: "Pacote Fictício",
    price: 100,
    entry_amount: 10,
    active: 1,
    season: 2027,
  });
  setSetting(s4, "contracts_opens_at", "2099-02-01T08:30", 2027);
  await assert.rejects(
    dispatch(
      "contract",
      s4,
      { ...pub, action: "contract" },
      {
        student_id: student.id,
        package_id: pkg.id,
        use_registered_guardian: "1",
        use_registered_address: "1",
        cpf: "529.982.247-25",
        signature: "Responsável Fictício",
        responsible: "1",
        consent: "1",
      },
    ),
    /contratações de fotos abrem em 01\/02\/2099 às 8h30/,
  );

  // Abertura depois do prazo é recusada na configuração.
  await assert.rejects(
    dispatch(
      "wristband_config_save",
      s4,
      { ...admin, action: "wristband_config_save" },
      {
        registration_opens_at: "2099-03-02T08:00",
        registration_deadline: "2099-03-01T18:00",
      },
    ),
    /abertura precisa ser antes do prazo/,
  );
});

test("mensagem de pulseira com prazo humano e sem buracos quando vazio", () => {
  const s = fixture();
  const student = s.add("students", {
    name: "Aluna Fictícia",
    season: 2027,
    class_id: 1,
    whatsapp: "11999990001",
    guardian_name: "Responsável Fictício",
    guardian_whatsapp: "11999990002",
  });
  setSetting(s, "wristband_pickup_location", "Secretaria fictícia", 2027);
  setSetting(s, "wristband_pickup_deadline", "2027-12-20T18:00", 2027);
  const body = wristbandMessage(s, 2027, student);
  assert.match(body, /Prazo: 20\/12\/2027 às 18h\./);
  assert.doesNotMatch(body, /2027-12-20T18:00/);
  assert.doesNotMatch(body, /Horário:/);

  setSetting(s, "wristband_pickup_location", "", 2027);
  setSetting(s, "wristband_pickup_deadline", "", 2027);
  const empty = wristbandMessage(s, 2027, student);
  assert.doesNotMatch(empty, /Horário: \.|Prazo: \.|em \./);
  assert.doesNotMatch(empty, /Horário:|Prazo:/);

  assert.equal(
    renderTemplate("Retirada em {LOCAL}. Horário: {HORARIO}. Prazo: {PRAZO}.", {
      LOCAL: "",
      HORARIO: "",
      PRAZO: "",
    }),
    "Retirada.",
  );

  // Mensagem da família (pulseiras) também usa prazo humano.
  s.add("authorizations", {
    student_id: student.id,
    season: 2027,
    accepted: 1,
    link_status: "confirmed",
  });
  setSetting(s, "wristband_pickup_location", "Secretaria fictícia", 2027);
  setSetting(s, "wristband_pickup_deadline", "2027-12-20T18:00", 2027);
  assert.match(
    freeTickets(s, admin, student).message,
    /Prazo: 20\/12\/2027 às 18h\./,
  );
});

test("busca por WhatsApp sem DDD acha pelo sufixo e responsável é pesquisável", async () => {
  const s = fixture();
  s.add("students", {
    name: "Aluna Fictícia",
    season: 2027,
    class_id: 1,
    whatsapp: "5511999990001",
    guardian_name: "Maria Responsável",
    guardian_whatsapp: "11988887777",
  });
  const ctx = { ...admin, write: false };
  assert.equal(listRows(s, "students", ctx, { q: "99999-0001" }).length, 1);
  assert.equal(listRows(s, "students", ctx, { q: "98888-7777" }).length, 1);
  assert.equal(
    listRows(s, "students", ctx, { q: "maria responsavel" }).length,
    1,
  );
  assert.equal(listRows(s, "students", ctx, { q: "11999990001" }).length, 1);
  assert.equal(listRows(s, "students", ctx, { q: "0000" }).length, 0);

  const panel = await dispatch(
    "panel_search",
    s,
    { ...admin, write: false, action: "panel_search" },
    { q: "Maria Responsável" },
  );
  const studentsGroup = panel.groups.find((g) => g.label === "Alunos");
  assert.equal(studentsGroup.rows.length, 1);
});
