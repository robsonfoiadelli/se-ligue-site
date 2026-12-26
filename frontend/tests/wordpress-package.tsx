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
let done = 0;
const actions: string[] = [];
let job: any = {
  id: 'job-test',
  source: { installation_id: 'wordpress-test-0001' },
  status: 'ready',
  parts: [{ file: 'lote-00001.json' }, { file: 'lote-00002.json' }],
  tables: [{ name: 'wp_eja', rows: 2 }],
  contact_mappings: [],
  total_rows: 2,
  total_bytes: 1000,
  cursor: 0,
  processed_rows: 0,
  expires: Date.now() + 86400000,
  contact_totals: { created: 0, linked: 0, skipped: 0, review: 0, without_contact: 0, disabled: 0 },
  reports: [],
};
let release: () => void = () => {};
let holding = true;
(globalThis as any).fetch = async (url: any) => {
  const action = new URL(url, 'https://test.invalid').searchParams.get('action')!;
  actions.push(action);
  let data: any = { rows: [] };
  if (action === 'wp_package_prepare' || action === 'wp_package_status') data = job;
  if (action === 'wp_package_start') {
    job = { ...job, started_at: '2026-12-02', status: 'paused' };
    data = job;
  }
  if (action === 'wp_package_pause') {
    job = { ...job, status: 'paused' };
    data = job;
  }
  if (action === 'wp_package_step') {
    if (holding)
      await new Promise<void>((resolve) => {
        release = resolve;
      });
    job = {
      ...job,
      cursor: job.cursor + 1,
      processed_rows: job.cursor + 1,
      status: job.cursor + 1 === 2 ? 'completed' : 'running',
      contact_totals: { ...job.contact_totals, created: 1 },
    };
    const { parts, tables, contact_mappings, ...progress } = job;
    data = progress;
  }
  return { ok: true, json: async () => data };
};
const wait = async (ms = 40) =>
  act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
const button = (label: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)!;
async function click(label: string) {
  const b = button(label);
  assert.ok(b, label);
  await act(async () => b.click());
  await wait();
}
await act(async () => root.render(<WordPressImport notify={() => {}} onImported={() => done++} />));
await wait();
await click('Exportação completa ZIP');
const input = document.querySelector('input[aria-label="Pacote ZIP do WordPress"]')!;
Object.defineProperty(input, 'files', {
  configurable: true,
  value: [new dom.window.File(['fake-zip'], 'pacote.zip')],
});
await click('Conferir pacote ZIP');
assert.ok(!actions.includes('wp_package_step'));
await click('Importar pacote completo');
assert.ok(!actions.includes('wp_package_start'));
await click('Iniciar importação');
await click('Pausar após o lote atual');
await act(async () => {
  holding = false;
  release();
});
await wait(100);
assert.equal(actions.filter((a) => a === 'wp_package_step').length, 1);
assert.match(document.body.textContent!, /1 de 2 lotes concluídos/);
await click('Retomar importação');
await wait(100);
assert.match(document.body.textContent!, /Importação concluída/);
assert.match(document.body.textContent!, /2 de 2 lotes concluídos/);
assert.equal(done, 1);
assert.equal(actions.filter((a) => a === 'wp_package_step').length, 2);
assert.equal(actions.filter((a) => a === 'wp_package_start').length, 1);
await act(async () => root.unmount());
console.log(
  'PASS ZIP UI: upload without import, explicit confirmation, pause after atomic part, lightweight progress, resume and report.',
);
