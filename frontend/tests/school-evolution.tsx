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
const { SchoolComparison } = await import('../src/components/school-comparison');
const { SeasonWorkspace } = await import('../src/components/season-workspace');
const { PanelSearch } = await import('../src/components/panel-search');
const root = createRoot(document.getElementById('mount')!);
const calls: any[] = [];
let archived = false,
  prepared = false;
(globalThis as any).fetch = async (url: any, init: any = {}) => {
  const u = new URL(url, 'https://test.invalid/'),
    action = u.searchParams.get('action'),
    body = new URLSearchParams(init.body);
  calls.push({
    action,
    params: Object.fromEntries(u.searchParams),
    body: Object.fromEntries(body),
  });
  let d: any = {};
  if (action === 'school_comparison')
    d = {
      season: 2026,
      compare: 2025,
      students_visible: true,
      authorization_visible: true,
      previous_exists: true,
      current: [
        { id: 1, name: 'Escola Norte', classes: 2, students: 10, authorized: 7 },
        { id: 2, name: 'Escola Sul', hidden: 1, classes: 1, students: 0, authorized: 0 },
      ],
      previous: [{ id: 1, students: 5 }],
    };
  if (action === 'season_workspace') d = { seasons: [{ year: 2026, archived }], season: 2026 };
  if (action === 'season_prepare_preview')
    d = {
      source: 2026,
      target: 2027,
      schools: 2,
      classes: 3,
      packages: [{ name: 'Fotos' }],
      copy_packages: true,
      digest: 'preview-token',
    };
  if (action === 'season_prepare_apply') {
    prepared = true;
    d = { message: 'Preparada', year: 2027 };
  }
  if (action === 'season_archive_change') {
    archived = body.get('state') === 'archive';
    d = { message: 'Alterada' };
  }
  if (action === 'panel_search')
    d = {
      season: 2026,
      groups: [
        {
          label: 'Alunos',
          rows: [
            {
              id: 4,
              name: 'Joana Silva',
              description: 'Escola Norte · 3º A',
              href: 'alunos.php?season=2026&q=Joana&detail=4',
            },
          ],
        },
      ],
    };
  return { ok: true, json: async () => d };
};
async function flush(ms = 30) {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}
async function render(el: any) {
  await act(async () => root.render(el));
  await flush();
}
function button(label: string) {
  const b = [...document.querySelectorAll('button')].find((v) => v.textContent?.trim() === label);
  assert.ok(b, 'button ' + label);
  return b!;
}
async function click(el: Element) {
  await act(async () => {
    (el as HTMLElement).click();
  });
  await flush();
}
async function change(el: Element, value: string) {
  el = resolveControl(el);
  await act(async () => {
    const proto =
      el instanceof dom.window.HTMLSelectElement
        ? dom.window.HTMLSelectElement.prototype
        : dom.window.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
    el.dispatchEvent(
      new dom.window.Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
    );
  });
  await flush();
}
await render(<SchoolComparison catalog={{ seasons: [{ year: 2026 }, { year: 2025 }] }} />);
assert.match(document.body.textContent!, /2 escolas no filtro/);
const selects = document.querySelectorAll('[role=combobox]');
await act(async () =>
  selects[0].dispatchEvent(
    new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
  ),
);
assert.equal(document.querySelectorAll('[role=option]').length, 1);
await act(async () =>
  document.activeElement?.dispatchEvent(
    new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
  ),
);
await flush();
await change(selects[2], 'pending');
assert.match(document.body.textContent!, /1 escolas no filtro/);
await change(selects[1], 'pending');
assert.ok(
  [...document.querySelectorAll('a')].some(
    (v) => v.href.includes('authorization=pending') && v.href.includes('season=2026'),
  ),
);
await render(<SeasonWorkspace admin={true} notify={() => {}} onChange={() => {}} />);
await click(document.querySelector('input[type=checkbox]')!);
await click(button('Conferir preparação'));
assert.equal(prepared, false);
await click(button('Preparar temporada 2027'));
assert.ok(prepared);
const apply = calls.find((v) => v.action === 'season_prepare_apply');
assert.equal(apply.body.digest, 'preview-token');
assert.equal(apply.body.copy_packages, '1');
await click(button('Arquivar temporada'));
assert.equal(archived, false);
await click(button('Arquivar'));
assert.ok(archived);
await click(button('Restaurar temporada'));
await click(button('Restaurar'));
assert.equal(archived, false);
await render(<SeasonWorkspace admin={false} notify={() => {}} onChange={() => {}} />);
assert.ok(!document.body.textContent?.includes('Preparar uma nova temporada'));
await render(
  <PanelSearch
    sections={[
      { id: 'schools', title: 'Escolas e turmas' },
      { id: 'contacts', title: 'Contatos gerais' },
    ]}
  />,
);
await act(async () => {
  window.dispatchEvent(
    new dom.window.KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }),
  );
});
await flush();
assert.match(document.body.textContent!, /Contatos gerais/);
await change(document.querySelector('input[aria-label="O que você procura?"]')!, 'Joana');
await flush(450);
assert.match(document.body.textContent!, /Joana Silva/);
assert.ok([...document.querySelectorAll('a')].some((v) => v.href.includes('detail=4')));
await act(async () => root.unmount());
console.log(
  'PASS evolution UI: actionable comparisons, preview preparation, archive/restore confirmation, read-only seasons and keyboard search.',
);
