import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

// Regressão: tela "Retirada de pulseiras" quebrava o painel com erro de hooks
// (useState/useEffect depois dos retornos de loading/erro em Wristbands).
// Este teste renderiza a tela, espera sair do loading, registra pagamento com
// valor e retirada, e confere fila de WhatsApp e contadores de plaquinhas.
const dom = new JSDOM(
  '<!doctype html><html><body><script id="react-bootstrap" type="application/json">{"csrf":"test","season":2027,"user":{"id":1,"name":"Equipe Teste","role":"admin"}}</script><div id="mount"></div></body></html>',
  { url: 'https://test.invalid/dashboard.php', pretendToBeVisual: true },
);
for (const k of [
  'window',
  'document',
  'navigator',
  'HTMLElement',
  'HTMLInputElement',
  'HTMLSelectElement',
  'HTMLTextAreaElement',
  'HTMLFormElement',
  'DocumentFragment',
  'Element',
  'Node',
  'NodeFilter',
  'MutationObserver',
  'CustomEvent',
  'Event',
  'MouseEvent',
  'KeyboardEvent',
  'FormData',
  'sessionStorage',
  'getComputedStyle',
  'location',
  'history',
])
  Object.defineProperty(globalThis, k, { value: (dom.window as any)[k], configurable: true });
Object.assign(globalThis, {
  requestAnimationFrame: (fn: any) => setTimeout(fn, 0),
  cancelAnimationFrame: clearTimeout,
  IS_REACT_ACT_ENVIRONMENT: true,
  addEventListener: dom.window.addEventListener.bind(dom.window),
  removeEventListener: dom.window.removeEventListener.bind(dom.window),
  confirm: () => true,
  ResizeObserver: class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
});
dom.window.scrollTo = () => {};
(dom.window.HTMLElement.prototype as any).scrollIntoView = () => {};

const calls: any[] = [];
const notices: string[] = [];
let paid = false;
let pickedUp = false;
const catalog = {
  schools: [{ id: 1, name: 'Escola Fictícia' }],
  classes: [{ id: 1, school_id: 1, name: '3º A' }],
};
const wristbandRow = () => ({
  id: 1,
  status: pickedUp ? 'picked_up' : 'expired_paid',
  message_status: 'queued',
  pickup_deadline: '2020-01-01T12:00',
  payment_due_count: paid || pickedUp ? 0 : 2,
  amount_due: paid || pickedUp ? 0 : 20,
  student: { id: 1, name: 'Aluna Fictícia', school_name: 'Escola Fictícia', class_name: '3º A' },
  holders: ['Aluno', 'Pai', 'Mãe'].map((holder) => ({
    holder,
    code: 'COD-' + holder,
    picked_up_at: pickedUp ? '2027-12-01T10:00:00.000Z' : '',
    paid_at: paid && holder !== 'Aluno' ? '2027-12-01T09:00:00.000Z' : '',
    payment_due: !paid && !pickedUp && holder !== 'Aluno',
  })),
});
(globalThis as any).fetch = async (url: string, opts: any = {}) => {
  const u = new URL(url, location.href),
    a = u.searchParams.get('action'),
    body = opts.body ? Object.fromEntries(opts.body) : {};
  calls.push({ a, body });
  let data: any = {};
  if (a === 'graduation_funnel')
    data = {
      season: 2027,
      totals: {
        official: 0,
        photographed: 4,
        pre_registered: 4,
        enrolled: 0,
        authorized: 0,
        packages: 0,
        wristbands_released: 0,
        wristbands_picked_up: 0,
      },
      official_meta: {
        complete: false,
        total_classes: 1,
        classes_without_official: [{ class_id: 1 }],
      },
      classes: [],
      pendencies: {},
    };
  if (a === 'wristband_list')
    data = {
      rows: [wristbandRow()],
      config: { wristband_pickup_location: 'Secretaria fictícia' },
      payment: { unit_price: 10, amount_due: paid || pickedUp ? 0 : 20 },
      totals: {
        released: 1,
        picked_up: pickedUp ? 1 : 0,
        pending_pickup: pickedUp ? 0 : 1,
        payment_due: paid || pickedUp ? 0 : 1,
        queued: 1,
        queued_messages: 2,
      },
    };
  if (a === 'wristband_paid') {
    paid = true;
    data = {
      message: 'Pagamento registrado: R$ 20,00 (2 pulseira(s) dos pais × R$ 10,00) de 1 aluno(s).',
    };
  }
  if (a === 'wristband_pickup') {
    pickedUp = true;
    data = { message: 'Retirada registrada (retirada): 3 pulseira(s) de 1 aluno(s).' };
  }
  if (a === 'wristband_config')
    data = {
      config: {
        public_base_url: 'https://test.invalid',
        wristband_pickup_location: 'Secretaria fictícia',
      },
      queue: {},
    };
  if (a === 'whatsapp_queue_list')
    data = {
      note: 'Provedor oficial ainda não configurado; mensagens ficam enfileiradas, sem envio real. Ordem: das mais antigas para as mais novas.',
      total: 2,
      shown: 2,
      counts: { queued: 2 },
      rows: [
        {
          id: 1,
          event: 'pre_registration',
          event_label: 'Pré-cadastro pela plaquinha',
          student_name: 'Aluna da Plaquinha',
          recipient_name: '',
          to: '11999990011',
          status: 'queued',
          body: 'Oi!',
          created_at: '2027-02-01T13:00:00.000Z',
        },
        {
          id: 2,
          event: 'guardian_authorization',
          event_label: 'Pedido de autorização ao responsável',
          student_name: 'Aluna Fictícia',
          recipient_name: 'Responsável Fictício',
          to: '11999990002',
          status: 'queued',
          body: 'Autorize',
          created_at: '2027-02-02T13:00:00.000Z',
        },
      ],
    };
  if (a === 'plaquinha_list')
    data = {
      rows: [],
      pre_registrations: [],
      totals: {
        pending_review: 0,
        approved: 5,
        pre_registrations: 4,
        awaiting_student: 4,
        completed: 0,
        already_enrolled: 0,
      },
    };
  return { ok: true, status: 200, json: async () => data };
};

const React = await import('react'),
  { act } = React,
  { createRoot } = await import('react-dom/client');
const { GraduationOps } = await import('../src/components/graduation-ops');
const settle = async (ms = 40) =>
  act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
const text = () => document.body.textContent!.replace(/ /g, ' ');
async function clickButton(part: string) {
  const button = [...document.querySelectorAll('button')].find((b) =>
    b.textContent!.replace(/ /g, ' ').includes(part),
  );
  assert(button, 'botão não encontrado: ' + part + ' | tela: ' + text().slice(0, 600));
  await act(async () => {
    button!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await settle();
}

let root = createRoot(document.getElementById('mount')!);
await act(async () => {
  root.render(
    React.createElement(GraduationOps, {
      catalog,
      can: () => true,
      notify: (m: string) => notices.push(m),
    }),
  );
});
await settle();
assert(text().includes('Fotografados'), 'funil renderizou');
assert(text().includes('opcional'), 'aviso de lista oficial diz que é opcional');

// Abre a tela que quebrava: loading -> dados (mudança de hooks quebrava aqui).
await clickButton('Retirada de pulseiras');
assert(text().includes('Aluna Fictícia'), 'tela de pulseiras renderizou sem quebrar');
assert(text().includes('20,00'), 'valor devido aparece na tela');
assert(text().includes('Alunos com mensagem na fila'), 'contador de mensagens explicado por aluno');

const checkbox = document.querySelector('input[aria-label="Selecionar Aluna Fictícia"]') as any;
assert(checkbox, 'checkbox do aluno');
await act(async () => {
  checkbox.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
});
await settle();
await clickButton('Registrar pagamento dos pais');
assert(text().includes('Confirmar pagamento de R$ 20,00'), 'confirmação mostra o valor total');
await clickButton('Confirmar pagamento de');
assert(
  calls.some((c) => c.a === 'wristband_paid'),
  'pagamento registrado via ação',
);
assert(
  notices.some((m) => m.includes('Pagamento registrado: R$ 20,00')),
  'aviso com valor',
);

const checkbox2 = document.querySelector('input[aria-label="Selecionar Aluna Fictícia"]') as any;
await act(async () => {
  checkbox2.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
});
await settle();
await clickButton('Marcar retirada dos selecionados');
await clickButton('Confirmar retirada de 1 aluno(s)?');
assert(
  calls.some((c) => c.a === 'wristband_pickup' && c.body.ids === '[1]'),
  'retirada registrada via ação',
);
assert(
  notices.some((m) => m.includes('Retirada registrada')),
  'aviso de retirada',
);
assert(text().includes('3/3 retiradas'), 'tela mostra retirada completa após recarregar');
await act(async () => root.unmount());

// Fila de WhatsApp: nome, tipo, data, ordem e contador.
root = createRoot(document.getElementById('mount')!);
await act(async () => {
  root.render(
    React.createElement(GraduationOps, {
      catalog,
      can: () => true,
      notify: (m: string) => notices.push(m),
      mode: 'communication',
    }),
  );
});
await settle();
assert(text().includes('Mostrando 2 de 2 mensagem(ns)'), 'contador da fila');
assert(
  text().includes('Aluna da Plaquinha · Pré-cadastro pela plaquinha'),
  'nome do aluno da plaquinha + tipo',
);
assert(text().includes('Pedido de autorização ao responsável'), 'tipo da segunda mensagem');
assert(/01\/02\/2027/.test(text()), 'data da mensagem na fila');
await act(async () => root.unmount());

// Contadores de plaquinhas explicados.
root = createRoot(document.getElementById('mount')!);
await act(async () => {
  root.render(
    React.createElement(GraduationOps, {
      catalog,
      can: () => true,
      notify: (m: string) => notices.push(m),
      mode: 'plaquinhas',
    }),
  );
});
await settle();
assert(text().includes('5 plaquinha(s) aprovada(s)'), 'contador de aprovadas');
assert(text().includes('4 pré-cadastro(s) no total'), 'contador de pré-cadastros');
assert(
  text().includes('plaquinha repetida reaproveita o pré-cadastro existente'),
  'diferença explicada',
);
await act(async () => root.unmount());

console.log('graduation-ops: tela de pulseiras, fila e contadores OK');
