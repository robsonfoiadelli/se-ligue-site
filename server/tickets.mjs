import PDFDocument from "pdfkit";
import { add, handlers } from "./api.mjs";
import { fail, clean, phone, now, token, requireUser } from "./security.mjs";
import { catalog, scoped, enrich, setting, bool, paginate, acceptedAuthorization, ensureWristbands, wristbandView, wristbandConfig, formatDateTimePtBr } from "./domain.mjs";
export function freeTickets(s, c, st) {
  const auth = acceptedAuthorization(s, st.id);
  if (!auth)
    return {
      state: "authorization",
      message: "Aguardando autorização aceita e confirmada do responsável.",
      wristbands: null,
    };
  const row = s
      .all("wristbands")
      .find((v) => v.student_id === st.id && v.season === c.season),
    legacy = s.all("free_groups").find((v) => v.student_id === st.id),
    config = wristbandConfig(s, c.season),
    view = row ? wristbandView(s, c, row) : null;
  return {
    state: "ready",
    message: view?.picked_up
      ? "Pulseiras gratuitas retiradas."
      : config.wristband_pickup_location
        ? "Pulseiras gratuitas liberadas para retirada em " +
          config.wristband_pickup_location +
          (config.wristband_pickup_deadline
            ? ". Prazo: " + formatDateTimePtBr(config.wristband_pickup_deadline) + "."
            : ".")
        : "Pulseiras gratuitas liberadas. Falta configurar o local de retirada para avisar a família pelo WhatsApp.",
    wristbands: view,
    pickup_location: config.wristband_pickup_location,
    pickup_hours: config.wristband_pickup_hours,
    pickup_deadline: view?.pickup_deadline || config.wristband_pickup_deadline,
    event_title: legacy ? s.get("events", legacy.event_id)?.title : undefined,
    link: legacy
      ? "ingressos.php?season=" + c.season + "#gratuitos=" + legacy.token
      : "",
    email: st.email,
    whatsapp: st.guardian_whatsapp || st.whatsapp,
  };
}
const studentDetail = handlers.get("student_detail").fn;
handlers.get("student_detail").fn = (s, c, d) => {
  const out = studentDetail(s, c, d);
  out.free_tickets = freeTickets(s, c, out.student);
  return out;
};
function ticketView(s, t) {
  const event = s.get("events", t.event_id),
    st = s.get("students", t.student_id);
  return {
    code: t.code,
    index: t.index,
    total: t.total || 1,
    name: t.name || st?.name,
    holder: t.holder || "Convidado",
    used: !!t.used_at,
    used_at: t.used_at,
    checked_in: !!t.used_at,
    event: {
      title: event?.title || "Formatura",
      starts_at: event?.starts_at,
      venue: event?.venue,
      address: event?.address,
    },
    student_name: st?.name,
  };
}
add("student_free_prepare", "guests", true, (s, c, d) => {
  const st = scoped(s, "students", Number(d.student_id), c);
  if (!acceptedAuthorization(s, st.id))
    fail("Só autorização aceita e confirmada libera as pulseiras gratuitas.");
  const released = ensureWristbands(s, c, st);
  return {
    message: "Pulseiras gratuitas liberadas automaticamente.",
    wristbands: released.wristband,
    whatsapp_message_status: released.message.status,
  };
});
add("free_admission_list", "", true, (s, c, d) => {
  const group = s
    .all("free_groups")
    .find((v) => v.token === d.token && v.season === c.season);
  if (!group) fail("Link de ingressos inválido.", 404);
  if (!acceptedAuthorization(s, group.student_id))
    fail("Autorização não confirmada para estes convites.", 403);
  return {
    tickets: s
      .all("admissions")
      .filter((v) => v.group_id === group.id)
      .map((t) => ticketView(s, t)),
  };
});
add("admission_verify", "", true, (s, c, d) => {
  const t = s
    .all("admissions")
    .find((v) => v.code === d.code && v.season === c.season);
  if (!t) fail("Código não encontrado.", 404);
  return ticketView(s, t);
});
add("admission_checkin", "guests", true, (s, c, d) => {
  const t = s
    .all("admissions")
    .find((v) => v.code === d.code && v.season === c.season);
  if (!t) fail("Código não encontrado.", 404);
  if (t.used_at) fail("Este ingresso já foi utilizado.", 409);
  s.put("admissions", t.id, { ...t, used_at: now(), checked_by: c.user.id });
  return {
    ...ticketView(s, s.get("admissions", t.id)),
    message: "Entrada confirmada.",
  };
});
add("checkin_summary", "guests", false, (s, c) => {
  const t = s.all("admissions").filter((v) => v.season === c.season);
  return {
    total: t.length,
    used: t.filter((v) => v.used_at).length,
    pending: t.filter((v) => !v.used_at).length,
    events: s.all("events").filter((v) => v.season === c.season),
  };
});
add("ticket_catalog", "", false, (s, c) => ({
  events: s.all("events").filter((v) => v.season === c.season && v.sales_open),
  classes: catalog(s, c).classes.map((v) => ({
    ...v,
    school_name: s.get("schools", v.school_id)?.name,
  })),
  schools: catalog(s, c).schools,
}));
add("ticket_admin", "admin", false, (s, c) => ({
  events: s.all("events").filter((v) => v.season === c.season),
  orders: s.all("orders").filter((v) => v.season === c.season),
}));
add("ticket_event_save", "admin", true, (s, c, d) => {
  const id = Number(d.id) || 0,
    old = id ? scoped(s, "events", id, c) : {};
  let classes;
  try {
    classes = JSON.parse(d.class_ids || "[]").map(Number);
  } catch {
    fail("Turmas inválidas.");
  }
  const v = {
    ...old,
    season: c.season,
    title: clean(d.title, 180, true),
    starts_at: clean(d.starts_at, 30, true),
    venue: clean(d.venue, 300),
    address: clean(d.address, 500),
    class_ids: classes,
    price_cents: Math.max(0, Math.round(Number(d.price_cents) || 0)),
    capacity: Math.max(0, Number(d.capacity) || 0),
    sales_open: bool(d.sales_open),
    hold_hours: Math.max(1, Math.min(72, Number(d.hold_hours) || 24)),
  };
  if (id) s.put("events", id, { ...v, id });
  else s.add("events", v);
  return { message: "Cerimônia salva." };
});
function receipt(s, c, t) {
  const r = s.all("orders").find((v) => v.token === t && v.season === c.season);
  if (!r) fail("Pedido não encontrado.", 404);
  return {
    ...r,
    receipt_token: r.token,
    event: s.get("events", r.event_id),
    student_name: s.get("students", r.student_id)?.name,
    pix_key: setting(s, "pix_key", c.season),
    pix_name: setting(s, "pix_name", c.season),
  };
}
add("ticket_receipt", "", true, (s, c, d) => receipt(s, c, d.receipt_token));
add("ticket_reserve", "", true, (s, c, d) => {
  if (s.get("seasons", c.season)?.archived) fail("Temporada arquivada.");
  const st = scoped(s, "students", Number(d.student_id), c),
    p = phone(d.student_phone);
  if (![st.whatsapp, st.guardian_whatsapp].includes(p))
    fail("Confira o telefone cadastrado.");
  const event = scoped(s, "events", Number(d.event_id), c);
  if (
    !event.sales_open ||
    (event.class_ids.length && !event.class_ids.includes(st.class_id))
  )
    fail("Vendas indisponíveis.");
  const quantity = Number(d.quantity);
  if (
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > Number(setting(s, "max_extra_guests", c.season, "20"))
  )
    fail("Quantidade inválida.");
  if (!bool(d.consent)) fail("Aceite as condições dos convites.");
  const sold = s
    .all("orders")
    .filter(
      (v) =>
        v.event_id === event.id &&
        v.status !== "cancelled" &&
        (v.status === "paid" || Date.parse(v.expires_at) > Date.now()),
    )
    .reduce((n, v) => n + v.quantity, 0);
  if (event.capacity && sold + quantity > event.capacity)
    fail("Quantidade indisponível.", 409);
  const old = s
    .all("orders")
    .find((v) => v.request_key && v.request_key === d.request_key);
  if (old) return { receipt: receipt(s, c, old.token) };
  const r = s.add("orders", {
    season: c.season,
    student_id: st.id,
    event_id: event.id,
    quantity,
    total_cents: quantity * event.price_cents,
    status: "pending",
    token: token(),
    request_key: clean(d.request_key, 100),
    created_at: now(),
    expires_at: new Date(Date.now() + event.hold_hours * 3600000).toISOString(),
  });
  return {
    receipt: receipt(s, c, r.token),
    message: "Reserva registrada. Aguarde a conferência do pagamento.",
  };
});
add("admission_list", "", true, (s, c, d) => {
  const r = receipt(s, c, d.receipt_token);
  if (r.status !== "paid") fail("Aguarde a confirmação do pagamento.", 409);
  return {
    tickets: s
      .all("admissions")
      .filter((v) => v.order_id === r.id)
      .map((v) => ticketView(s, v)),
  };
});
add("ticket_order_update", "finance", true, (s, c, d) => {
  const r = scoped(s, "orders", Number(d.id), c);
  if (!["paid", "cancelled"].includes(d.status)) fail("Situação inválida.");
  if (d.status === "paid" && r.status !== "paid") {
    for (let i = 0; i < r.quantity; i++)
      s.add("admissions", {
        season: c.season,
        student_id: r.student_id,
        event_id: r.event_id,
        order_id: r.id,
        index: i + 1,
        total: r.quantity,
        code: "FM7-" + r.id.toString(36) + "-" + token().slice(0, 32),
        used_at: "",
      });
  }
  s.put("orders", r.id, { ...r, status: d.status });
  return { message: "Pedido atualizado." };
});
function familyGroup(s, c, st) {
  let f = s.all("families").find((v) => v.student_id === st.id);
  if (!f)
    f = s.add("families", {
      student_id: st.id,
      season: c.season,
      token: token(),
    });
  return f;
}
add("family_staff", "admin", false, (s, c, d) => {
  const st = scoped(s, "students", Number(d.student_id), c),
    f = s.all("families").find((v) => v.student_id === st.id);
  return {
    link: f ? "familia.php?season=" + c.season + "#token=" + f.token : "",
    ready: !!f,
    message: f ? "" : "Gere o acesso pelo botão de renovar link.",
  };
});
add("family_rotate", "admin", true, (s, c, d) => {
  const st = scoped(s, "students", Number(d.student_id), c),
    f = familyGroup(s, c, st);
  s.put("families", f.id, { ...f, token: token() });
  return { message: "Novo link gerado." };
});
add("family_view", "", true, (s, c, d) => {
  const f = s
    .all("families")
    .find((v) => v.token === d.token && v.season === c.season);
  if (!f) fail("Link inválido ou revogado.", 404);
  const st = enrich(s, "students", scoped(s, "students", f.student_id, c)),
    p = s.all("contracts").find((v) => v.student_id === st.id),
    a = acceptedAuthorization(s, st.id);
  return {
    student: {
      name: st.name,
      school: st.school_name,
      class: st.class_name,
      season: c.season,
      status: st.status,
    },
    authorization: a ? { created_at: a.created_at } : null,
    photos: p ? { ...p } : null,
    guests: s
      .all("guests")
      .filter((v) => v.student_id === st.id)
      .map((v) => ({ name: v.name, quantity: v.quantity })),
    free_tickets: freeTickets(s, c, st),
    free_link:
      freeTickets(s, c, st).state === "ready"
        ? freeTickets(s, c, st).link
        : null,
  };
});
export function contractPdf(s, c, id) {
  const p = scoped(s, "contracts", Number(id), c),
    st = scoped(s, "students", p.student_id, c);
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48 }),
      chunks = [];
    doc.on("data", (v) => chunks.push(v));
    doc.on("error", reject);
    doc.on("end", () =>
      resolve({
        filename: "contrato-" + p.id + ".pdf",
        pdf: Buffer.concat(chunks).toString("base64"),
      }),
    );
    doc.fontSize(19).text("Grupo Se Ligue · Contrato de fotos");
    doc
      .moveDown()
      .fontSize(11)
      .text("Aluno: " + st.name)
      .text("Responsável: " + p.guardian)
      .text("Pacote: " + p.package_name)
      .text("Valor: R$ " + Number(p.total || 0).toFixed(2))
      .text("Pago: R$ " + Number(p.paid || 0).toFixed(2));
    doc.moveDown().text(p.terms || "Condições registradas na contratação.");
    doc
      .moveDown()
      .text(
        "Retirada no dia da formatura: exclusiva para alunos que fizeram a foto na escola e quitaram o contrato integralmente.",
      );
    doc
      .moveDown()
      .text(
        "Assinatura registrada: " +
          (p.signature || "Não informada no registro original."),
      );
    doc.end();
  });
}
add("family_contract_pdf", "", true, (s, c, d) => {
  const f = s
      .all("families")
      .find((v) => v.token === d.token && v.season === c.season),
    p = f && s.all("contracts").find((v) => v.student_id === f.student_id);
  if (!p) fail("Contrato não encontrado.", 404);
  return contractPdf(s, c, p.id);
});

add("family_email student_free_resend", "admin", true, (s, c, d) => {
  const st = scoped(s, "students", Number(d.student_id), c);
  if (!st.email) fail("Cadastre um e-mail válido antes de enviar o link.");
  let link;
  if (c.action === "family_email") {
    const f = familyGroup(s, c, st);
    link =
      c.publicUrl + "/familia.php?season=" + c.season + "#token=" + f.token;
  } else {
    const f = freeTickets(s, c, st);
    if (f.state !== "ready" || !f.link) fail("Não há link de ingressos para reenviar; use a mensagem de retirada da pulseira.");
    link = c.publicUrl + "/" + f.link;
  }
  s.add("mail_queue", {
    season: c.season,
    event: c.action,
    student_id: st.id,
    to: st.email,
    subject: "Se Ligue · acesso privado",
    body: "Olá " + st.name + "! Acesse seu link privado: " + link,
    status: "pending",
    attempts: 0,
    created_at: now(),
  });
  return {
    message:
      "Mensagem adicionada à fila. O envio ocorrerá pelo monitor de e-mails.",
  };
});
