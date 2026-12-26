import { add } from "./api.mjs";
import { catalog, setting, setSetting } from "./domain.mjs";
import { clean, phone, email, fail, digest } from "./security.mjs";
export const experienceFields = {
  calendar_event: "Atividade do calendário para data e local",
  date: "Data da formatura",
  location: "Local da formatura",
  deadline: "Prazo de inscrição",
  opening: "Previsão de abertura das inscrições",
  guests_opening: "Previsão de abertura de convidados",
  photos_opening: "Previsão de abertura das fotos",
  cost: "Custo da inscrição",
  clothing: "Roupa / beca",
  guest_limit: "Limite total de convidados por aluno",
  photo_payment: "Formas de pagamento das fotos",
  photo_delivery: "Entrega digital / impressa",
  photo_deadline: "Prazo de entrega das fotos",
  address_reason: "Finalidade do endereço completo",
};
export function publicExperience(s, c) {
  const saved = setting(s, "public_experience", c.season, {}),
    gates = catalog(s, c),
    home = s.setting("home", {});
  const configured = s.setting("public_help", {});
  const event = s
    .all("calendar")
    .find(
      (e) =>
        Number(e.season) === c.season &&
        !e.deleted_at &&
        e.status !== "cancelled" &&
        String(e.id) === String(saved.calendar_event || ""),
    );
  return {
    season: c.season,
    info: {
      ...saved,
      cost: saved.cost || "Inscrição gratuita",
      date:
        saved.date ||
        (event?.start
          ? event.start.split("-").reverse().join("/") +
            (event.time ? " · " + event.time : "")
          : ""),
      location: saved.location || event?.location || "",
    },
    help: {
      whatsapp: configured.whatsapp || home.whatsapp || "",
      email: configured.email || home.email || "",
      telephone: configured.telephone || "",
    },
    gates: {
      registration: gates.registration_open,
      authorization: gates.authorization_open,
      photos: gates.contracts_open,
      guests: gates.guests_open,
    },
    packages: s
      .all("packages")
      .filter((p) => Number(p.season) === c.season)
      .map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        price: p.price,
        entry_amount: p.entry_amount,
        active: !!Number(p.active),
      })),
  };
}
add("public_experience_get", "admin", false, (s, c) => ({
  ...publicExperience(s, c),
  fields: experienceFields,
  public_season: s.setting("public_season", ""),
  seasons: s
    .all("seasons")
    .filter((v) => !v.archived)
    .map((v) => v.year),
  calendar: s
    .all("calendar")
    .filter(
      (e) =>
        Number(e.season) === c.season &&
        !e.deleted_at &&
        e.status !== "cancelled",
    )
    .map((e) => ({ id: e.id, title: e.title })),
  revision: digest([
    setting(s, "public_experience", c.season, {}),
    s.setting("public_help", {}),
    s.setting("public_season", ""),
  ]),
}));
add("public_experience_save", "admin", true, (s, c, d) => {
  const old = [
    setting(s, "public_experience", c.season, {}),
    s.setting("public_help", {}),
    s.setting("public_season", ""),
  ];
  if (d.revision !== digest(old))
    fail("As informações mudaram. Reabra esta tela antes de salvar.", 409);
  const value = JSON.parse(d.data),
    info = {};
  for (const key of Object.keys(experienceFields))
    info[key] = clean(value.info?.[key], 1500);
  if (
    value.public_season &&
    !s
      .all("seasons")
      .some(
        (v) => Number(v.year) === Number(value.public_season) && !v.archived,
      )
  )
    fail("Escolha uma temporada existente e não arquivada.");
  if (
    info.guest_limit &&
    (!/^\d+$/.test(info.guest_limit) ||
      Number(info.guest_limit) < 1 ||
      Number(info.guest_limit) > 1000)
  )
    fail(
      "Informe o limite de convidados como um número inteiro entre 1 e 1000, ou deixe em branco.",
    );
  const help = {
    whatsapp: value.help?.whatsapp ? phone(value.help.whatsapp) : "",
    email: email(value.help?.email),
    telephone: clean(value.help?.telephone, 40),
  };
  setSetting(s, "public_experience", info, c.season);
  s.set("public_help", help);
  s.set(
    "public_season",
    value.public_season ? Number(value.public_season) : "",
  );
  return {
    message: "Informações públicas salvas.",
    revision: digest([info, help, s.setting("public_season", "")]),
  };
});
export const legalOutlines = {
  privacidade: [
    "Política de privacidade",
    "Quem trata os dados e contato",
    "Dados de alunos menores e de responsáveis: finalidade e base legal",
    "Nome, WhatsApp, CPF e endereço: necessidade e acesso",
    "Fotografias, compartilhamento, retenção e direitos",
  ],
  "termos-de-uso": [
    "Termos de uso",
    "Responsabilidades e funcionamento do site",
    "Inscrição de aluno e autorização do responsável",
    "Temporadas, regras de participação e canais de atendimento",
  ],
  cookies: [
    "Política de cookies",
    "Cookies de sessão e segurança",
    "Inventário e duração dos cookies utilizados",
    "Serviços de terceiros e escolhas do usuário",
  ],
  "termos-fotos": [
    "Condições da contratação de fotos",
    "Contratação antecipada, pacotes e valores",
    "Pagamento, cancelamento e atendimento",
    "Entrega digital / impressa e prazos",
    "Uso de imagem e responsabilidade pelo recebimento",
  ],
  "termos-convites": [
    "Condições de convidados e convites",
    "Limites e elegibilidade",
    "Convites gratuitos e extras: custos e liberação",
    "Identificação, ingresso e regras de acesso",
  ],
  "termos-participacao": [
    "Condições de participação",
    "Inscrição, autorização e participação de menores",
    "Datas, local, acompanhamento e segurança",
  ],
  "autorizacao-imagem": [
    "Autorização de imagem",
    "Finalidades e alcance de uso de imagem",
    "Manifestação do responsável e canais para direitos",
  ],
  lgpd: [
    "Central de privacidade",
    "Identificação do controlador e canal de atendimento",
    "Pedidos de acesso, correção, exclusão e demais direitos",
    "Verificação de identidade e atendimento de responsáveis",
  ],
};
export function legalPlaceholder(key) {
  const outline = legalOutlines[key];
  return outline
    ? {
        title: outline[0],
        body: outline
          .slice(1)
          .map((t) => "## " + t + "\n\n[REVISAR — texto jurídico pendente]")
          .join("\n\n"),
        version: "pendente",
        published_at: "Não publicado — revisão necessária",
        profile: {},
        labels: {},
      }
    : null;
}
