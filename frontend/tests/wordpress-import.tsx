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
const { WordPressImport } = await import('../src/components/wordpress-import');
const root = createRoot(document.getElementById('mount')!);
let imported = false,
  requests: any[] = [];
const summary = {
  source: { installation_id: 'wp-teste-0001', site_url: 'https://exemplo.invalid' },
  export_id: 'export-teste-0001',
  totals: { total: 3, imported: 2, skipped: 0, conflicts: 0, review: 1 },
  tables: [
    {
      name: 'wp_alunos',
      entity: 'students',
      total: 2,
      imported: 2,
      skipped: 0,
      conflicts: 0,
      review: 0,
    },
    {
      name: 'wp_eja',
      entity: 'legacy',
      total: 1,
      imported: 0,
      skipped: 0,
      conflicts: 0,
      review: 1,
    },
  ],
  contact_totals: { created: 2, linked: 1, skipped: 0, review: 0, without_contact: 0, disabled: 0 },
  contact_mappings: [
    {
      name: 'wp_eja',
      columns: ['data.nome', 'data.email'],
      mapping: { name: 'data.nome', email: 'data.email' },
      enabled: true,
    },
  ],
  issues: [{ table: 'wp_eja', id: '1', reason: 'Tabela preservada para consulta.' }],
};
(globalThis as any).fetch = async (url: any, init: any = {}) => {
  const action = new URL(url, 'https://test.invalid').searchParams.get('action');
  requests.push(action);
  let data: any = { rows: [] };
  if (action === 'wp_import_preview')
    data = { ...summary, preview_id: 'preview-do-teste', digest: 'digest-do-teste' };
  if (action === 'wp_import_apply') {
    imported = true;
    data = { ...summary, message: 'Concluída' };
  }
  return { ok: true, json: async () => data };
};
async function wait(ms = 30) {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}
function button(text: string) {
  const b = [...document.querySelectorAll('button')].find((v) => v.textContent?.trim() === text);
  assert.ok(b, text);
  return b!;
}
async function click(el: Element) {
  await act(async () => {
    (el as HTMLElement).click();
  });
  await wait();
}
await act(async () => root.render(<WordPressImport notify={() => {}} />));
await wait();
assert.match(document.body.textContent!, /Importar dados do WordPress/);
assert.match(document.body.textContent!, /temporada selecionada/);
const input = document.querySelector('input[type=file]')!;
Object.defineProperty(input, 'files', {
  configurable: true,
  value: [new dom.window.File(['{}'], 'export.json', { type: 'application/json' })],
});
await click(button('Conferir arquivo'));
assert.equal(imported, false);
assert.match(document.body.textContent!, /nenhum dado foi importado ainda/);
assert.match(document.body.textContent!, /wp_eja/);
assert.match(document.body.textContent!, /2 novas fichas/);
const toggle = document.querySelector<HTMLInputElement>('input[type=checkbox]')!;
await click(toggle);
assert.ok(
  !document.body.textContent!.includes('Importar 3 registros conferidos'),
  'mapping edit invalidates preview',
);
await click(button('Conferir arquivo'));
await click(button('Importar 3 registros conferidos'));
assert.equal(imported, false);
await click(button('Importar dados'));
assert.equal(imported, true);
assert.match(document.body.textContent!, /Resultado da importação/);
assert.ok(document.querySelector('a[href*="wp_import_report"]'));
assert.ok(!requests.includes('delete'));
await act(async () => root.unmount());
console.log(
  'PASS WordPress import UI: upload, no writes before confirmation, per-table review, report, history and no deletion requests.',
);
