import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
const dom = new JSDOM(
  '<!doctype html><html><head></head><body><script id="react-bootstrap" type="application/json">{"csrf":"test-token","season":2026,"user":{"role":"admin"}}</script><div id="mount"></div></body></html>',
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
(dom.window.HTMLElement.prototype as any).scrollIntoView = () => {};
(dom.window.HTMLElement.prototype as any).hasPointerCapture = () => false;
(dom.window.HTMLElement.prototype as any).setPointerCapture = () => {};
(dom.window.HTMLElement.prototype as any).releasePointerCapture = () => {};
(globalThis as any).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

(globalThis as any).location = dom.window.location;
const React = await import('react'),
  { act } = React;
const { createRoot } = await import('react-dom/client');
const { Schools } = await import('../src/components/schools');
const { StudentDetail } = await import('../src/components/student-detail');
const { Records } = await import('../src/components/records');
const root = createRoot(document.getElementById('mount')!);
const calls: any[] = [];
const catalog = {
  schools: [
    { id: 1, name: 'Escola A' },
    { id: 2, name: 'Escola B' },
  ],
  classes: [
    { id: 1, name: '3º A', school_id: 1 },
    { id: 2, name: '9º A', school_id: 2 },
  ],
};
let readable = true;
(globalThis as any).fetch = async (url: string, opts: any = {}) => {
  const action = new URL(url, location.href).searchParams.get('action');
  calls.push({ action, data: opts.body ? Object.fromEntries(opts.body) : {} });
  let d: any = {};
  if (action === 'catalog') d = catalog;
  if (action === 'school_overview')
    d = {
      students_visible: readable,
      authorization_visible: readable,
      rows: [
        { school_id: 1, students: 30, authorized: 20 },
        { school_id: 2, students: 40, authorized: 10 },
      ],
    };
  if (action === 'student_detail')
    d = {
      student: {
        id: 1,
        name: 'Ana',
        school_id: 1,
        class_id: 1,
        school_name: 'Escola A',
        class_name: '3º A',
        whatsapp: '11999998888',
        guardian_name: 'Maria',
        guardian_whatsapp: '11988887777',
      },
      history: [],
      guests: [],
    };
  if (action === 'student_progress') d = { steps: [] };
  if (action === 'staff_address')
    d = { street: 'Rua teste', number: '10', city: 'Ferraz de Vasconcelos', district: 'Centro' };
  if (action === 'list')
    d = {
      rows: [{ id: 1, name: 'Ana', student_id: 1, whatsapp: '11999998888', authorized: 1 }],
      page: 1,
      pages: 1,
      total: 1,
    };
  if (action === 'tags_list') d = { tags: [] };
  return { ok: true, status: 200, json: async () => d };
};
async function settle() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 50));
  });
}
async function render(node: any) {
  await act(async () => root.render(node));
  await settle();
}
async function click(name: string) {
  const b = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
    (b) => b.getAttribute('aria-label') === name || b.textContent?.trim() === name,
  );
  assert(b, name);
  await act(async () => b!.click());
  await settle();
}
await render(<Schools catalog={catalog} onChange={() => {}} can={() => true} notify={() => {}} />);
assert(document.querySelector('table'), 'table default');
await click('Mostrar gráficos');
assert.match(
  document.querySelector('[role=img]')!.getAttribute('aria-label')!,
  /30 autorizações recebidas e 40 pendentes/,
);
await click('Filtrar escola Escola A');
assert.equal(
  document.querySelector('[role=img]')!.getAttribute('aria-label'),
  '20 autorizações recebidas e 10 pendentes',
);
assert.equal(document.querySelectorAll('tbody tr').length, 1);
await click('Cards');
assert(!document.querySelector('table'));
await click('Ocultar gráficos');
assert(!document.querySelector('[role=img]'));
await click('Mostrar gráficos');
assert(document.querySelector('[role=img]'));
const before = calls.length;
await click('Atualizar indicadores');
assert(calls.slice(before).some((c) => c.action === 'school_overview'));
await render(
  <StudentDetail
    id={1}
    can={() => true}
    onClose={() => {}}
    onChanged={() => {}}
    notify={() => {}}
  />,
);
assert(!document.body.textContent!.includes('Situação e etiquetas'));
await click('Editar cadastro do aluno');
assert(document.querySelector('.student-wizard'));
assert.equal(
  document.querySelector<HTMLInputElement>('[name=street]')!.value,
  'Rua teste',
  'full address loaded',
);
assert.equal(document.querySelector<HTMLInputElement>('[name=guardian_name]')!.value, 'Maria');
await click('Cancelar');
assert(document.querySelector('[aria-label="Dados do aluno, responsável e autorização"]'));
await render(<Records kind="students" catalog={catalog} can={() => true} notify={() => {}} />);
assert(
  !Array.from(document.querySelectorAll('tbody button')).some((b) => b.textContent === 'Editar'),
  'student edit removed from table',
);
await render(
  <Records key="guest" kind="guests" catalog={catalog} can={() => true} notify={() => {}} />,
);
assert(
  Array.from(document.querySelectorAll('tbody button')).some((b) => b.textContent === 'Editar'),
  'guest editing preserved',
);
readable = false;
await render(
  <Schools
    key="limited"
    catalog={catalog}
    onChange={() => {}}
    can={() => false}
    notify={() => {}}
  />,
);
assert(!document.querySelector('[role=img]'), 'authorization graph permission hidden');
assert(!document.body.textContent!.includes('Alunos no filtro'));
await act(async () => root.unmount());
console.log(
  'PASS school analytics: filtered counts/chart/table, table/cards, hide/retry, permission-safe stats; student editing inside detail with complete address, no metadata box/table edit, guest editing preserved.',
);
