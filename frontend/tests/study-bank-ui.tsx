import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
const dom = new JSDOM(
  '<!doctype html><html><body><script id="react-bootstrap" type="application/json">{"csrf":"test","season":2026,"section":"overview","guardianReady":true,"siteName":"Formatura Teste","brand":"Marca","user":{"id":1,"name":"Administrador Teste","role":"admin"}}</script><div id="mount"></div></body></html>',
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
const question = {
  id: 1,
  revision: 2,
  source_id: 0,
  batch_id: 1,
  status: 'draft',
  data: {
    prompt: 'Questão sintética de revisão',
    options: ['0', '4', '5', '6'],
    answer: 1,
    explanation: 'Explicação conferida.',
    discipline: 'Matemática',
    subject: 'Operações',
    kind: 'authorial',
    track: 'admission',
    rights_note: 'Exercício autoral de teste.',
    image_required: false,
    image_url: '',
    image_alt: '',
    answer_url: '',
    answer_verified: false,
    layout_verified: false,
    rights_verified: false,
  },
};
let reviewed = false;
(globalThis as any).fetch = async (url: string, opts: any = {}) => {
  const a = new URL(url, location.href).searchParams.get('action'),
    body = opts.body ? Object.fromEntries(opts.body) : {};
  calls.push({ a, body });
  let data: any = {},
    ok = true,
    status = 200;
  if (a === 'study_bank_status') data = { ready: true };
  if (a === 'study_bank_sources') data = { sources: [] };
  if (a === 'study_bank_list')
    data = {
      rows: [{ ...question, status: reviewed ? 'reviewed' : 'draft' }],
      counts: [{ status: reviewed ? 'reviewed' : 'draft', total: 1 }],
      page: 1,
      pages: 1,
      total: 1,
    };
  if (a === 'study_bank_detail') data = question;
  if (a === 'study_bank_batch') data = { data: { document: { pages: [] } } };
  if (a === 'study_bank_save') {
    const q = JSON.parse(body.data as string);
    if (
      body.status === 'reviewed' &&
      (!q.answer_verified || !q.layout_verified || !q.rights_verified)
    ) {
      ok = false;
      status = 422;
      data = { error: 'Confira as três revisões.' };
    } else {
      reviewed = true;
      data = { message: 'Revisada' };
    }
  }
  if (a === 'study_bank_publish_preview')
    data = { items: [{ ...question, status: 'reviewed' }], digest: 'digest-review' };
  if (a === 'study_bank_publish') data = { message: 'Publicada' };
  if (a === 'study_bank_import_preview')
    data = {
      items: [
        {
          data: JSON.parse(body.data as string).items[0],
          warnings: ['Conferir gabarito'],
          duplicate_id: null,
        },
      ],
      digest: 'digest-import',
      new_count: 1,
      duplicates: 0,
      conflicts: 0,
    };
  if (a === 'study_bank_import') data = { message: 'Importada', ids: [2] };
  return { ok, status, json: async () => data };
};
const React = await import('react'),
  { act } = React,
  { createRoot } = await import('react-dom/client'),
  { StudyBank } = await import('../src/components/study-bank');
const root = createRoot(document.getElementById('mount')!);
const settle = async (ms = 30) =>
  act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
async function click(text: string) {
  const el = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => !b.disabled && b.textContent?.trim() === text,
  );
  assert(el, text);
  await act(async () => el.click());
  await settle();
}
await act(async () => root.render(<StudyBank notify={() => {}} />));
await settle(60);
assert(document.querySelector<HTMLInputElement>('[aria-label="Selecionar questão 1"]')!.disabled);
await click('Revisar questão');
await click('Marcar como revisada');
assert.match(document.body.textContent!, /Confira as três revisões/);
for (const label of ['Conferi o gabarito', 'Conferi texto', 'Conferi e registrei']) {
  const input = [...document.querySelectorAll<HTMLLabelElement>('label')]
    .find((l) => l.textContent?.startsWith(label))!
    .querySelector('input')!;
  await act(async () => input.click());
}
await click('Marcar como revisada');
assert(
  calls
    .filter((c) => c.a === 'study_bank_save')
    .some((c) => JSON.parse(c.body.data).rights_verified),
);
await settle(60);
const check = document.querySelector<HTMLInputElement>('[aria-label="Selecionar questão 1"]')!;
assert(!check.disabled);
await act(async () => check.click());
await click('Conferir publicação (1)');
assert(!calls.some((c) => c.a === 'study_bank_publish'));
await click('Publicar questões revisadas');
assert.equal(calls.filter((c) => c.a === 'study_bank_publish').length, 1);
assert.equal(calls.find((c) => c.a === 'study_bank_publish').body.digest, 'digest-review');
await click('Importar lote');
const fileInput = document.querySelector<HTMLInputElement>('input[accept=".pdf,.csv,.json"]')!;
const { templateCsv } = await import('../src/lib/study-import');
Object.defineProperty(fileInput, 'files', {
  value: [new File([templateCsv()], 'questoes.csv')],
  configurable: true,
});
await act(async () => fileInput.dispatchEvent(new dom.window.Event('change', { bubbles: true })));
await settle();
assert.match(document.body.textContent!, /1 questões no lote/);
await click('Conferir prévia de importação');
assert(!calls.some((c) => c.a === 'study_bank_import'));
await click('Importar novas questões como rascunho');
assert.equal(calls.filter((c) => c.a === 'study_bank_import').length, 1);
assert.equal(calls.find((c) => c.a === 'study_bank_import').body.digest, 'digest-import');
await act(async () => root.unmount());
console.log(
  'PASS content-bank UI: draft selection disabled, backend review gate preserved, explicit review checkboxes/revision, publication preview before commit, CSV parse then server preview/digest before draft import.',
);
