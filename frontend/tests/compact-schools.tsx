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
const { StudentIdentity } = await import('../src/components/student-identity');
const { boot } = await import('../src/lib/api');
const root = createRoot(document.getElementById('mount')!);
const calls: any[] = [];
let updates = 0;
const catalog = {
  schools: [
    { id: 1, name: 'Escola Árvore', hidden: 0 },
    { id: 2, name: 'Escola Dois', hidden: 1 },
  ],
  classes: Array.from({ length: 20 }, (_, i) => ({
    id: i + 1,
    school_id: 1,
    name: 'Turma ' + (i + 1),
  })),
};
(globalThis as any).fetch = async (url: string, opts: any = {}) => {
  calls.push({
    action: new URL(url, location.href).searchParams.get('action'),
    data: opts.body ? Object.fromEntries(opts.body) : {},
  });
  const u = new URL(url, location.href),
    action = u.searchParams.get('action'),
    id = Number(u.searchParams.get('school_id'));
  const school = catalog.schools.find((s) => s.id === id),
    classes = catalog.classes
      .filter((c) => c.school_id === id)
      .map((c) => ({ ...c, students: 0, authorized: 0 }));
  const data =
    action === 'school_detail'
      ? {
          school,
          classes,
          totals: { classes: classes.length, students: 0, authorized: 0, pending: 0 },
          students_visible: boot.user.role === 'admin',
          authorization_visible: boot.user.role === 'admin',
        }
      : { message: 'Atualizado' };
  return { ok: true, status: 200, json: async () => data };
};
async function settle() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 30));
  });
}
async function render(node: any) {
  await act(async () => root.render(node));
  await settle();
}
async function click(label: string) {
  const b = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
    (b) => b.getAttribute('aria-label') === label || b.textContent?.trim() === label,
  );
  assert(b, label);
  await act(async () => b!.click());
  await settle();
}
async function fill(selector: string, v: string) {
  let e = document.querySelector<HTMLInputElement>(selector)!;
  assert(e, selector);
  e = resolveControl(e);
  const proto =
    e.tagName === 'SELECT'
      ? dom.window.HTMLSelectElement.prototype
      : dom.window.HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(e, v);
    e.dispatchEvent(
      new dom.window.Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
    );
  });
  await settle();
}
const node = () => (
  <Schools catalog={catalog} can={() => true} onChange={() => updates++} notify={() => {}} />
);
await render(node());
assert(!document.body.textContent!.includes('Turma 1'), 'class lists hidden on overview');
assert.match(document.body.textContent!, /20 turmas/);
await fill('input[placeholder="Buscar escola…"]', 'arvore');
assert(!document.body.textContent!.includes('Escola Dois'), 'accent-insensitive school search');
await click('Gerenciar turmas de Escola Árvore');
assert(document.querySelector('table[aria-label="Turmas da escola"]'));
assert.equal(
  document.querySelectorAll('tbody tr').length,
  15,
  'class list paginated on its dedicated page',
);
await fill('[aria-label="Buscar turma nesta escola"]', 'Turma 20');
assert.equal(document.querySelectorAll('table[aria-label="Turmas da escola"] tbody tr').length, 1);
await click('Editar turma Turma 20');
await fill('[name=name]', 'Turma vinte');
await click('Salvar');
assert.equal(
  calls
    .filter((c) => ['rename_class', 'save_class', 'school_visibility', 'delete'].includes(c.action))
    .at(-1).action,
  'rename_class',
);
assert.equal(
  calls
    .filter((c) => ['rename_class', 'save_class', 'school_visibility', 'delete'].includes(c.action))
    .at(-1).data.id,
  '20',
);
assert(
  document.querySelector('[aria-label="Buscar turma nesta escola"]'),
  'returns to management after edit',
);
await click('Nova turma');
assert.equal(
  resolveControl(document.querySelector<HTMLSelectElement>('[name=school_id]')!).value,
  '1',
  'selected school retained',
);
await fill('[name=name]', 'Turma nova');
await click('Salvar');
assert.equal(
  calls
    .filter((c) => ['rename_class', 'save_class', 'school_visibility', 'delete'].includes(c.action))
    .at(-1).data.school_id,
  '1',
);
assert.equal(
  calls
    .filter((c) => ['rename_class', 'save_class', 'school_visibility', 'delete'].includes(c.action))
    .at(-1).action,
  'save_class',
);
await click('Excluir turma Turma 20');
assert.equal(
  calls.filter((c) => c.action === 'delete').length,
  0,
  'opening deletion does not delete',
);
await click('Cancelar');
assert(document.querySelector('[aria-label="Buscar turma nesta escola"]'));
await act(async () =>
  document.querySelector<HTMLAnchorElement>('a[href="#schools/1/summary"]')!.click(),
);
await settle();
await act(async () => document.querySelector('summary')!.click());
await click('Ocultar dos formulários');
assert.equal(
  calls
    .filter((c) => ['rename_class', 'save_class', 'school_visibility', 'delete'].includes(c.action))
    .at(-1).action,
  'school_visibility',
);
assert.equal(updates, 3);
await act(async () => document.querySelector<HTMLAnchorElement>('a[href="#schools"]')!.click());
await settle();
await render(
  <StudentIdentity
    student={{
      name: 'Ana',
      whatsapp: '11999998888',
      guardian_name: 'Maria',
      guardian_whatsapp: '11988887777',
      address: 'Rua Um, 10',
    }}
    authorization={{ guardian: 'Maria', created_at: '2026-11-16' }}
    canReadAuthorization
  />,
);
assert.equal(document.querySelectorAll('section').length, 1, 'one shared box');
assert.match(document.body.textContent!, /Aluno/);
assert.match(document.body.textContent!, /Responsável/);
assert.match(document.body.textContent!, /Autorização/);
assert.match(document.body.textContent!, /16\/11\/2026/);
assert.equal(document.querySelectorAll('a[href^="https://wa.me/"]').length, 2);
await render(<StudentIdentity student={{ name: 'Ana' }} canReadAuthorization={false} />);
assert.match(document.body.textContent!, /Acesso restrito/);
assert(
  !document.body.textContent!.includes('Não autorizado'),
  'no permission is not missing authorization',
);
boot.user.role = 'school';
await render(<Schools catalog={catalog} can={() => false} onChange={() => {}} notify={() => {}} />);
await click('Ver turmas de Escola Dois');
assert.match(document.body.textContent!, /ainda não tem turmas/);
assert(
  !Array.from(document.querySelectorAll('button')).some((b) =>
    /Nova turma|Editar escola|Excluir escola/.test(b.textContent || ''),
  ),
  'read-only controls hidden',
);
await act(async () => root.unmount());
console.log(
  'PASS compact schools: counts/search, dedicated class page with pagination, rename/create school scope, deletion confirmation, visibility, return to manager, read-only/empty school; unified identity and permission-aware authorization.',
);
