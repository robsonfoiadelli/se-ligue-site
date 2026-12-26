import { resolveControl } from './control';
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
  'localStorage',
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
(globalThis as any).addEventListener = dom.window.addEventListener.bind(dom.window);
(globalThis as any).removeEventListener = dom.window.removeEventListener.bind(dom.window);
const React = await import('react'),
  { act } = React;
const { createRoot } = await import('react-dom/client');
const { Schools } = await import('../src/components/schools');
const { Records } = await import('../src/components/records');
const { schoolRoute, schoolStudentLink } = await import('../src/lib/school-workspace');
const { boot } = await import('../src/lib/api');
const root = createRoot(document.getElementById('mount')!);
let contacts: any[] = [],
  contactRev = 'v1',
  readOnly = false,
  changed = 0;
const calls: any[] = [];
const catalog: any = {
  permissions: ['*'],
  schools: [
    { id: 1, name: 'Escola A', hidden: 0 },
    { id: 2, name: 'Escola B', hidden: 0 },
  ],
  classes: [
    { id: 11, school_id: 1, name: '3º ANO A' },
    { id: 12, school_id: 1, name: '3º ANO B' },
    { id: 21, school_id: 2, name: '3º ANO A' },
  ],
};
(globalThis as any).fetch = async (url: any, opts: any = {}) => {
  const u = new URL(url, location.href),
    action = u.searchParams.get('action'),
    body = opts.body ? Object.fromEntries(opts.body) : {};
  calls.push({ action, params: Object.fromEntries(u.searchParams), body });
  let d: any = { message: 'Atualizado' };
  if (action === 'school_overview')
    d = {
      students_visible: !readOnly,
      authorization_visible: !readOnly,
      rows: [{ school_id: 1, students: 3, authorized: 1 }],
    };
  if (action === 'school_detail') {
    const id = Number(u.searchParams.get('school_id'));
    const classes = catalog.classes
      .filter((c: any) => c.school_id === id)
      .map((c: any) => ({ ...c, students: c.id === 11 ? 3 : 0, authorized: c.id === 11 ? 1 : 0 }));
    d = {
      school: catalog.schools.find((s: any) => s.id === id),
      season: 2026,
      classes,
      totals: { classes: classes.length, students: 3, authorized: 1, pending: 2 },
      students_visible: !readOnly,
      authorization_visible: !readOnly,
    };
  }
  if (action === 'school_contacts') d = { contacts, revision: contactRev };
  if (action === 'school_contacts_save') {
    assert.equal(body.revision, contactRev);
    contacts = JSON.parse(body.contacts as string).map((c: any, i: number) => ({
      ...c,
      id: c.id || String(i + 1),
    }));
    contactRev += 'x';
  }
  if (action === 'school_classes_preview')
    d = {
      counts: { new: 1, existing: 1, duplicate: 1, invalid: 0 },
      rows: [
        {
          input: '3º ano a',
          name: '3º ano a',
          state: 'existing',
          reason: 'Já cadastrada: 3º ANO A',
        },
        { input: '3º Ano C', name: '3º Ano C', state: 'new', reason: 'Será criada' },
        { input: '3º ano c', name: '3º ano c', state: 'duplicate', reason: 'Repetida nesta lista' },
      ],
      digest: 'review-digest',
    };
  if (action === 'school_classes_save') {
    assert.equal(body.digest, 'review-digest');
    catalog.classes.push({ id: 13, school_id: 1, name: '3º Ano C' });
    d = { message: '1 turma criada.', created: [13] };
  }
  if (action === 'graduation_calendar_list') d = { events: [] };
  if (action === 'locations_catalog') d = { cities: [], districts: [] };
  if (action === 'student_phone_check') d = { exists: false };
  if (action === 'list')
    d = { rows: [], metrics: { season_people: 3, people: 2 }, total: 0, page: 1, pages: 1 };
  if (action === 'tags_list') d = { tags: [] };
  return new Response(JSON.stringify(d), { headers: { 'Content-Type': 'application/json' } });
};
const settle = async () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 35));
  });
async function render(node: any) {
  await act(async () => root.render(node));
  await settle();
}
async function button(label: string) {
  const el = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.textContent?.trim() === label || b.getAttribute('aria-label') === label,
  );
  assert(el, label);
  await act(async () => el.click());
  await settle();
}
async function link(label: string) {
  const el = [...document.querySelectorAll<HTMLAnchorElement>('a')].find(
    (b) => b.textContent?.trim() === label,
  );
  assert(el, label);
  await act(async () => el.click());
  await settle();
}
async function fill(selector: string, v: string) {
  let e = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
  assert(e, selector);
  e = resolveControl(e);
  const proto =
    e.tagName === 'TEXTAREA'
      ? dom.window.HTMLTextAreaElement.prototype
      : dom.window.HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(e, v);
    e.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
  await settle();
}
const can = (m: string, w = false) => !readOnly || (m === 'schools' && !w);
assert(schoolRoute('#schools/1/agenda').id === 1);
assert(schoolRoute('#schools/0/summary').invalid);
assert(schoolRoute('#schools/nope').invalid);
const target = new URL(schoolStudentLink(1, 11, true), 'https://test.invalid/');
assert.equal(target.searchParams.get('class'), '11');
assert.equal(target.searchParams.get('authorization'), 'pending');
await render(<Schools catalog={catalog} can={can} onChange={() => changed++} notify={() => {}} />);
await fill('[aria-label="Buscar escola"]', 'Escola A');
await button('Gerenciar turmas de Escola A');
assert.equal(location.hash, '#schools/1/classes');
assert(document.querySelector('[aria-label="Ficha da escola"]'));
assert(!document.querySelector('[role=dialog]'), 'school is a dedicated page');
assert(!document.querySelector('[aria-label="Buscar escola"]'));
assert.equal(document.querySelectorAll('table[aria-label="Turmas da escola"] tbody tr').length, 2);
const pendingLink = document.querySelector<HTMLAnchorElement>(
  '[aria-label="Ver pendentes da turma 3º ANO A"]',
)!;
assert.equal(new URL(pendingLink.href).searchParams.get('authorization'), 'pending');
assert.equal(new URL(pendingLink.href).searchParams.get('class'), '11');
assert.equal(pendingLink.textContent?.trim(), '2');
assert(
  !calls.some((c) => c.action === 'school_contacts' || c.action === 'graduation_calendar_list'),
  'inactive tabs do not load',
);
await link('Resumo');
assert(document.querySelector('[aria-current=page][href="#schools/1/summary"]'));
assert(document.body.textContent?.includes('Aguardando autorização'));
await link('Agenda');
assert.equal(
  calls.filter((c) => c.action === 'graduation_calendar_list').at(-1).params.school_id,
  '1',
);
const fixed = document.querySelector<HTMLSelectElement>('[name=calendar-school]')!;
assert(fixed.disabled && fixed.value === '1');
await button('Adicionar atividade');
assert.equal(
  resolveControl(document.querySelector<HTMLSelectElement>('[name=activity-school]')!).value,
  '1',
);
assert(document.querySelector<HTMLSelectElement>('[name=activity-school]')!.disabled);
await button('Fechar');
await link('Contatos');
await button('Adicionar contato');
await fill('[name=name]', 'Diretora Teste');
await fill('[name=role]', 'Direção');
await fill('[name=phone]', '11999998888');
await button('Salvar');
assert(document.body.textContent?.includes('Diretora Teste'));
assert.equal(contacts.length, 1);
assert(document.body.textContent?.includes('separados dos responsáveis pelos alunos'));
await link('Turmas e alunos');
await act(async () =>
  document
    .querySelector<HTMLButtonElement>('table[aria-label="Turmas da escola"] tbody tr button')!
    .click(),
);
await settle();
assert(document.querySelector('.student-wizard'));
assert(document.body.textContent?.includes('Inscrição presencial em lote'));
assert(document.body.textContent?.includes('Etapa 2 de 5'));
assert.equal(
  resolveControl(document.querySelector<HTMLSelectElement>('[name=school_id]')!).value,
  '1',
);
assert.equal(
  resolveControl(document.querySelector<HTMLSelectElement>('[name=class_id]')!).value,
  '11',
);
assert(document.body.textContent?.includes('mantidas para os próximos alunos'));
await button('Cancelar');
await button('Adicionar várias turmas');
await fill('[name=names]', '3º ano a\n3º Ano C\n3º ano c');
assert(!calls.some((c) => c.action === 'school_classes_save'));
await button('Conferir turmas');
assert(document.body.textContent?.includes('Já cadastrada'));
assert(document.body.textContent?.includes('Repetida nesta lista'));
await button('Criar 1 turma(s)');
assert.equal(calls.filter((c) => c.action === 'school_classes_save').length, 1);
assert.equal(document.querySelectorAll('table[aria-label="Turmas da escola"] tbody tr').length, 3);
assert(changed > 0);
await link('Voltar às escolas');
assert.equal(
  document.querySelector<HTMLInputElement>('[aria-label="Buscar escola"]')!.value,
  'Escola A',
);
assert.equal(document.querySelectorAll('tbody tr').length, 1, 'overview filter preserved');
// Deep links can be opened directly, and permissions hide student data and mutations.
readOnly = true;
await render(null);
await act(async () => {
  location.hash = '#schools/1/classes';
});
await render(<Schools catalog={catalog} can={can} onChange={() => {}} notify={() => {}} />);
assert(!document.body.textContent?.includes('Adicionar várias turmas'));
assert(!document.body.textContent?.includes('Inscrever nesta turma'));
assert(!document.querySelector('[aria-label="Ver pendentes da turma 3º ANO A"]'));
await render(null);
await act(async () => {
  location.hash = '#schools/0/summary';
});
await render(<Schools catalog={catalog} can={can} onChange={() => {}} notify={() => {}} />);
assert(document.body.textContent?.includes('endereço desta ficha é inválido'));
// Existing student list accepts class from URL and offers a scoped return to school.
readOnly = false;
await render(null);
dom.reconfigure({
  url: 'https://test.invalid/alunos.php?season=2026&school=1&class=11&authorization=pending&from_school=1',
});
await render(<Records kind="students" catalog={catalog} can={() => true} notify={() => {}} />);
const query = calls.filter((c) => c.action === 'list').at(-1).params;
assert.equal(query.school_id, '1');
assert.equal(query.class_id, '11');
assert.equal(query.authorization, 'pending');
assert(document.querySelector('a[href="dashboard.php?season=2026#schools/1/classes"]'));
await act(async () => root.unmount());
console.log(
  'PASS school workspace UI: dedicated routes/breadcrumb/return context, class metrics and links, lazy scoped agenda, institutional contact save, preselected batch student wizard, class preview/commit/refresh, permissions, invalid routes and school/class student filters.',
);
