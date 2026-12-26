import { resolveControl } from './control';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
const dom = new JSDOM(
  '<!doctype html><html><body><script id="react-bootstrap" type="application/json">{"csrf":"test-token","season":2026,"user":{"role":"admin"}}</script><div id="mount"></div></body></html>',
  { url: 'https://test.invalid/', pretendToBeVisual: true },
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
])
  Object.defineProperty(globalThis, k, { value: (dom.window as any)[k], configurable: true });
(globalThis as any).requestAnimationFrame = (fn: any) => setTimeout(fn, 0);
(globalThis as any).cancelAnimationFrame = clearTimeout;
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as any).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
(dom.window.HTMLElement.prototype as any).scrollIntoView = () => {};
(globalThis as any).addEventListener = dom.window.addEventListener.bind(dom.window);
(globalThis as any).removeEventListener = dom.window.removeEventListener.bind(dom.window);
(globalThis as any).location = dom.window.location;
(globalThis as any).confirm = () => true;
const calls: any[] = [],
  row = {
    id: 77,
    student_id: 5,
    student_name: 'Aluno Fotos',
    guardian: 'Maria Responsável',
    whatsapp: '11999998888',
    email: 'mae@example.test',
    school_id: 1,
    class_id: 10,
    school_name: 'Escola A',
    class_name: '3º A',
    package_name: 'Álbum',
    total: '500.00',
    paid: '10.00',
    entry_amount: '50.00',
    production: 'A produzir',
    delivery: 'Pendente',
    attendance: 'Não iniciado',
    created_at: '2026-01-01',
    terms: 'Termos originais aceitos.',
    signature: 'Maria Responsável',
  },
  catalog = {
    schools: [{ id: 1, name: 'Escola A' }],
    classes: [{ id: 10, school_id: 1, name: '3º A' }],
  };
(globalThis as any).fetch = async (url: string, opts: any = {}) => {
  const u = new URL(url, 'https://test.invalid/'),
    action = u.searchParams.get('action'),
    data = opts.body ? Object.fromEntries(opts.body) : null;
  calls.push({ action, data, params: Object.fromEntries(u.searchParams) });
  let result: any = {};
  if (action === 'list') result = { rows: [row], total: 1, page: 1, pages: 1 };
  if (action === 'settings')
    result = {
      packages: [
        {
          id: 1,
          name: 'Pacote Atual',
          price: 500,
          entry_amount: 50,
          active: 1,
          description: 'Descrição',
        },
      ],
    };
  if (action === 'templates')
    result = { templates: [{ key: 'cobranca', title: 'Cobrança', message: 'Olá {RESPONSAVEL}' }] };
  if (action === 'attendance_schools')
    result = [
      { id: 1, name: 'Escola A', contracts: 1, not_started: 1, in_progress: 0, completed: 0 },
    ];
  if (action === 'contacts')
    result = {
      rows: [
        { ...row, name: row.guardian, contact_id: 77, url: 'https://wa.me/5511999998888?text=Oi' },
      ],
      total: 1,
      page: 1,
      pages: 1,
    };
  return { ok: true, status: 200, json: async () => result };
};
const React = await import('react'),
  { act } = React;
const { createRoot } = await import('react-dom/client');
const { PhotoContract } = await import('../src/components/photo-contract');
const { PhotoPackages } = await import('../src/components/photo-packages');
const { PhotoWorkspace } = await import('../src/components/photos');
const root = createRoot(document.getElementById('mount')!);
const can = (m: string, w = false) => true;
let saves = 0;
async function settle(ms = 40) {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}
async function render(node: any) {
  await act(async () => root.render(node));
  await settle();
}
async function click(text: string) {
  const b = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
    (b) => b.textContent?.trim() === text && !b.hidden && !b.closest('[hidden]'),
  );
  assert(b, 'button ' + text);
  await act(async () => b!.click());
  await settle();
}
async function fill(selector: string, v: string) {
  let el = document.querySelector<any>(selector);
  assert(el, selector);
  el = resolveControl(el);
  const proto =
    el.tagName === 'SELECT'
      ? dom.window.HTMLSelectElement.prototype
      : el.tagName === 'TEXTAREA'
        ? dom.window.HTMLTextAreaElement.prototype
        : dom.window.HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, v);
    el.dispatchEvent(
      new dom.window.Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
    );
  });
  await settle();
}
await render(<PhotoContract row={row} can={can} onClose={() => {}} onSaved={() => saves++} />);
assert.match(document.body.textContent!, /Termos originais/);
await click('Financeiro');
await fill('#paid', 'R$ 75,00');
await fill('[name=payment_method]', 'PIX');
await fill('[name=payment_date]', '2026-11-11');
await click('Salvar etapa');
let saved = calls.find((c) => c.action === 'save_photo_finance');
assert(saved);
assert.equal(saved.data.paid, '75.00');
assert.equal(saved.data.id, '77');
assert.equal(saved.data.payment_method, 'PIX');
assert(!('production' in saved.data));
assert(!('total' in saved.data));
assert.equal(saves, 1);
await render(
  <PhotoContract
    key="production"
    row={row}
    can={(m, w) => m === 'photos'}
    onClose={() => {}}
    onSaved={() => saves++}
  />,
);
assert(
  !Array.from(document.querySelectorAll('button')).some((b) => b.textContent === 'Financeiro'),
  'photo staff cannot edit finance',
);
await click('Produção');
await fill('[name=production]', 'Pronto');
await act(async () => document.querySelector<HTMLInputElement>('[name=school_photo]')!.click());
await act(async () => document.querySelector<HTMLInputElement>('[name=album]')!.click());
await click('Salvar etapa');
saved = calls.find((c) => c.action === 'save_photo_production');
assert.equal(saved.data.production, 'Pronto');
assert.equal(saved.data.school_photo, '1');
assert.equal(saved.data.album, '1');
assert(!('paid' in saved.data));
await render(
  <PhotoContract
    key="delivery"
    row={row}
    can={can}
    initialSection="delivery"
    onClose={() => {}}
    onSaved={() => saves++}
  />,
);
await fill('[name=delivery]', 'Entregue');
await click('Salvar etapa');
assert(!calls.some((c) => c.action === 'save_photo_delivery'), 'date required for delivery');
await fill('[name=delivery_date]', '2026-11-11');
await act(async () => document.querySelector<HTMLInputElement>('[name=drive]')!.click());
await fill('[name=delivery_notes]', 'Entregue ao responsável');
await click('Salvar etapa');
saved = calls.find((c) => c.action === 'save_photo_delivery');
assert.equal(saved.data.delivery, 'Entregue');
assert.equal(saved.data.drive, '1');
assert.equal(saved.data.delivery_date, '2026-11-11');
assert(!('production' in saved.data));
await render(<PhotoPackages notify={() => {}} />);
await click('Editar pacote');
await fill('#price', 'R$ 250,00');
await fill('#entry_amount', 'R$ 300,00');
await click('Salvar');
assert(!calls.some((c) => c.action === 'save_package'), 'entry cannot exceed price');
await fill('#entry_amount', 'R$ 50,00');
await click('Salvar');
saved = calls.find((c) => c.action === 'save_package');
assert.equal(saved.data.price, '250.00');
assert.equal(saved.data.entry_amount, '50.00');
assert.equal(saved.data.id, '1');
assert(!('student_id' in saved.data));
await render(
  <PhotoWorkspace mode="production" catalog={catalog} can={(m, w) => !w} notify={() => {}} />,
);
await fill('[aria-label="Produção dos contratos"]', 'Pronto');
assert(calls.some((c) => c.action === 'list' && c.params.production === 'Pronto'));
assert(
  document
    .querySelector<HTMLAnchorElement>('a[href*="action=xlsx"]')!
    .href.includes('production=Pronto'),
);
await act(async () => document.querySelector<HTMLElement>('tbody tr[data-row-open]')!.click());
await settle();
assert(
  !Array.from(document.querySelectorAll('button')).some((b) =>
    ['Financeiro', 'Produção', 'Entrega', 'Salvar etapa'].includes(b.textContent || ''),
  ),
  'read-only cannot change stages',
);
await render(<PhotoWorkspace mode="attendance" catalog={catalog} can={can} notify={() => {}} />);
await click('Registrar atendimento');
await fill('[name=attendance]', 'Concluído');
await fill('[name=notes]', 'Responsável orientado');
await click('Salvar');
saved = calls.find((c) => c.action === 'contact_log');
assert.equal(saved.data.student_id, '5');
assert.equal(saved.data.attendance, 'Concluído');
await click('Editar mensagem');
await fill('[name=message]', 'Olá {ALUNO}, confira as fotos.');
await click('Salvar');
saved = calls.find((c) => c.action === 'template_save');
assert.equal(saved.data.key, 'cobranca');
assert.match(saved.data.message, /\{ALUNO\}/);
await act(async () => root.unmount());
console.log(
  'PASS photo React workflows: money mask, isolated stage payloads, payment/production/delivery, required delivery date, package entry limit, read-only controls, filter/export parity, attendance and templates.',
);
