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
(globalThis as any).addEventListener = dom.window.addEventListener.bind(dom.window);
(globalThis as any).removeEventListener = dom.window.removeEventListener.bind(dom.window);
const React = await import('react'),
  { act } = React;
const { createRoot } = await import('react-dom/client');
const { confirmAction } = await import('../src/components/confirmation');
const { ActionForm } = await import('../src/components/admin-kit');
const { useUnsaved } = await import('../src/components/unsaved');
const { Records } = await import('../src/components/records');
const { StudentDetail } = await import('../src/components/student-detail');
const root = createRoot(document.getElementById('mount')!);
const calls: any[] = [];
let saved = 0;
const catalog = {
  schools: [{ id: 1, name: 'Escola A' }],
  classes: [{ id: 1, school_id: 1, name: '3º A' }],
};
(globalThis as any).confirm = () => {
  throw Error('Native confirm must not be used');
};
(globalThis as any).fetch = async (url: string, opts: any = {}) => {
  const a = new URL(url, location.href).searchParams.get('action');
  calls.push({ action: a, data: opts.body ? Object.fromEntries(opts.body) : {} });
  let d: any = {};
  if (a === 'catalog') d = catalog;
  if (a === 'tags_list') d = { tags: [] };
  if (a === 'list')
    d = { rows: [{ id: 1, name: 'Ana', authorized: 1 }], page: 1, pages: 1, total: 1 };
  if (a === 'student_detail')
    d = {
      student: { id: 1, name: 'Ana', school_name: 'Escola A', class_name: '3º A' },
      authorization: { guardian: 'Maria', created_at: '2026-11-16' },
      guests: [],
      history: [],
      free_tickets: {
        state: 'ready',
        message: 'Convites disponíveis',
        link: 'ingressos.php?token=fixture',
      },
    };
  if (a === 'student_progress')
    d = {
      steps: [
        { label: 'Inscrição', done: true, value: 'Inscrito' },
        { label: 'Autorização', done: true, value: 'Recebida' },
        { label: 'Pagamento', done: false, value: 'Pendente' },
      ],
    };
  return { ok: true, status: 200, json: async () => d };
};
async function settle() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 50));
  });
}
async function render(n: any) {
  await act(async () => root.render(n));
  await settle();
}
async function click(text: string, scope: ParentNode = document) {
  const b = Array.from(scope.querySelectorAll<HTMLButtonElement>('button')).find(
    (b) => b.textContent?.trim() === text,
  );
  assert(b, text);
  await act(async () => b!.click());
  await settle();
}
let promise: Promise<boolean>;
await act(async () => {
  promise = confirmAction('Descartar alterações?');
});
await settle();
assert(document.querySelector('[role=alertdialog]'));
assert.equal(document.activeElement?.textContent, 'Cancelar', 'safe focus');
assert.equal(await confirmAction('Outra ação'), false, 'does not queue duplicate actions');
await click('Cancelar', document.querySelector('[role=alertdialog]')!);
assert.equal(await promise!, false);
await act(async () => {
  promise = confirmAction('Publicar conteúdo?');
});
await settle();
await click('Confirmar', document.querySelector('[role=alertdialog]')!);
assert.equal(await promise!, true);
await render(
  <ActionForm
    title="Teste"
    action="fixture_save"
    fields={[{ name: 'name', label: 'Nome', required: true, value: 'Valor preservado' }]}
    confirmText="Confirma salvar?"
    onSaved={() => saved++}
    onClose={() => {}}
  />,
);
await click('Salvar');
assert.equal(calls.filter((c) => c.action === 'fixture_save').length, 0);
await click('Cancelar', document.querySelector('[role=alertdialog]')!);
assert.equal(saved, 0);
await click('Salvar');
await click('Confirmar', document.querySelector('[role=alertdialog]')!);
assert.equal(saved, 1);
assert.equal(
  calls.find((c) => c.action === 'fixture_save').data.name,
  'Valor preservado',
  'event currentTarget retained across await',
);
function Guard() {
  useUnsaved(true);
  return <a href="#next">Outra página</a>;
}
await render(<Guard />);
const anchor = document.querySelector<HTMLAnchorElement>('a')!;
await act(async () => anchor.click());
await settle();
await click('Cancelar', document.querySelector('[role=alertdialog]')!);
assert.equal(location.hash, '', 'cancel navigation retains page');
const unload = new dom.window.Event('beforeunload', { cancelable: true });
dom.window.dispatchEvent(unload);
assert(unload.defaultPrevented, 'tab close still protected');
await act(async () => anchor.click());
await settle();
await click('Sair sem salvar', document.querySelector('[role=alertdialog]')!);
assert.equal(location.hash, '#next', 'approved internal navigation');
await render(<Records kind="students" catalog={catalog} can={() => true} notify={() => {}} />);
assert(![...document.querySelectorAll('summary')].some(e => e.textContent?.includes('Exportação e etiquetas')));
assert(document.querySelector('a[href*=xlsx]'), 'export retained in toolbar');
assert(
  !document.body.textContent!.includes('selecionado(s) nesta página'),
  'bulk actions hidden until selection',
);
await act(async () =>
  document.querySelector<HTMLInputElement>('tbody input[type=checkbox]')!.click(),
);
await settle();
assert.match(document.body.textContent!, /1 selecionado/);
await render(
  <StudentDetail
    id={1}
    can={() => true}
    onClose={() => {}}
    onChanged={() => {}}
    notify={() => {}}
  />,
);
const summary = document.querySelector('[aria-label="Resumo do acompanhamento"]')!;
assert(summary);
assert(!summary.textContent!.includes('Inscrição'));
assert(!summary.textContent!.includes('Autorização'), 'authorization belongs to identity only');
assert(summary.textContent!.includes('Pagamento'));
assert(
  !document
    .querySelector('[aria-label="Dados do aluno, responsável e autorização"]')!
    .textContent!.includes('Ana'),
  'name shown in modal header only',
);
const extras = Array.from(document.querySelectorAll('details')).find((e) =>
  e.textContent?.includes('Convidados extras'),
)!;
assert(extras && !extras.open);
await act(async () => root.unmount());
console.log(
  'PASS panel polish: native confirm forbidden, cancel/approve and single dialog, focus, form data across await, guarded navigation/browser unload, grouped exports, conditional bulk tools, no duplicate identity/progress, expandable guests.',
);
