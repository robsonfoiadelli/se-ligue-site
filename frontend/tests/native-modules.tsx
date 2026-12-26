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
  catalog = {
    schools: [{ id: 1, name: 'Escola A' }],
    classes: [{ id: 10, school_id: 1, name: '3º A' }],
    permissions: ['*'],
    seasons: [{ year: 2026 }],
  };
let preference = 'blocked';
const contact = () => ({
  contact_key: 'manual:' + 'a'.repeat(32),
  name: 'Maria Contato',
  whatsapp: '5511999998888',
  email: 'maria@example.test',
  category: 'Contato geral',
  origin: 'Cadastro manual',
  city: 'Ferraz de Vasconcelos',
  district: 'Centro',
  revision: 1,
  preference,
  created_at: '2026-01-01',
  notes: '',
  archived: 0,
});
(globalThis as any).fetch = async (url: string, opts: any = {}) => {
  const u = new URL(url, 'https://test.invalid/'),
    action = u.searchParams.get('action'),
    directory = u.pathname.includes('directory-api');
  const data = opts.body ? Object.fromEntries(opts.body) : null;
  calls.push({ action, data, params: Object.fromEntries(u.searchParams), directory });
  let result: any = {};
  if (action === 'catalog') result = catalog;
  if (action === 'search') result = [{ id: 5, name: 'Aluno Encontrado' }];
  if (action === 'city_verify') result = { valid: true, city: 'Ferraz de Vasconcelos', uf: 'SP' };
  if (action === 'district_verify') result = { valid: true, district: 'Centro' };
  if (action === 'list')
    result = directory
      ? {
          rows: [contact()],
          total: 1,
          page: 1,
          pages: 1,
          crm_ready: true,
          locations_ready: true,
          ready: true,
          imported: 10785,
          categories: ['Contato geral'],
          origins: ['Cadastro manual'],
          years: [2026],
          tags: ['Retornar'],
          cities: ['Ferraz de Vasconcelos'],
          districts: ['Centro'],
        }
      : {
          rows: [
            {
              id: 5,
              name: 'Aluno Encontrado',
              whatsapp: '11999998888',
              email: 'aluno@example.test',
              school_id: 1,
              class_id: 10,
              school_name: 'Escola A',
              class_name: '3º A',
              status: 'inscrito',
              tags: '',
            },
          ],
          page: 1,
          pages: 1,
          total: 1,
        };
  if (action === 'detail') result = { contact: contact(), original: contact(), tags: ['Retornar'] };
  if (action === 'save') {
    preference = String(data.preference);
    result = { contact_key: contact().contact_key };
  }
  if (action === 'prepare') result = { next: 0, total: 2 };
  if (action === 'import') result = { next: Number(data.cursor) + 1, total: 2 };
  if (action === 'locations_catalog') result = { cities: ['Ferraz de Vasconcelos'] };
  if (action === 'locations_variants') result = [{ value: 'Ferrazz', count: 3, addresses: 2 }];
  if (action === 'locations_preview')
    result = { digest: 'digest-places', contacts: 3, addresses: 2 };
  if (action === 'locations_apply') result = { message: 'Padronizado' };
  if (action === 'tags_list') result = { tags: [{ name: 'Retornar', count: 1 }] };
  if (action === 'bulk_delete_preview')
    result = {
      eligible: 1,
      blocked: 0,
      digest: 'digest-delete',
      items: [{ id: 5, name: 'Aluno Encontrado', blocked: '' }],
    };
  if (action === 'bulk_delete') result = { message: 'Excluído' };
  return { ok: true, status: 200, json: async () => result };
};
const React = await import('react'),
  { act } = React;
const { createRoot } = await import('react-dom/client');
const { Contacts } = await import('../src/components/contacts');
const { Places } = await import('../src/components/contact-tools');
const { Records } = await import('../src/components/records');
const { GuestForm } = await import('../src/components/guest-form');
const root = createRoot(document.getElementById('mount')!);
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
  const el = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
    (b) => b.textContent?.trim() === text && !b.hidden && !b.closest('[hidden]'),
  );
  assert(el, 'button ' + text);
  await act(async () => el!.click());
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
await render(<Contacts notify={() => {}} />);
assert.equal(
  document.querySelector('a[href^="https://wa.me/"]'),
  null,
  'blocked contact has no WhatsApp action',
);
await act(async () => document.querySelector<HTMLElement>('tbody tr[data-row-open]')!.click());
await settle();
await click('Editar ficha');
assert.equal(
  document.querySelector<HTMLInputElement>('[name=whatsapp]')!.value,
  '+5511999998888',
  'international number preserved',
);
await fill('[name=preference]', 'allowed');
await click('Salvar');
assert(
  calls.some(
    (c) => c.action === 'save' && c.data.whatsapp === '+5511999998888' && c.data.revision === '1',
  ),
);
assert(!document.body.textContent!.includes('Importação e organização'));
assert(![...document.querySelectorAll('button')].some(b => b.textContent === 'Importar dados gerais'));
await render(<Places onClose={() => {}} onChanged={() => {}} />);
await fill('[name=target]', 'Ferraz de Vasconcelos');
await act(async () => document.querySelector<HTMLInputElement>('input[type=checkbox]')!.click());
await click('Conferir unificação');
assert.equal(
  Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
    (b) => b.textContent === 'Aplicar unificação',
  )!.disabled,
  false,
);
await fill('[name=target]', 'Suzano');
assert.equal(
  Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
    (b) => b.textContent === 'Aplicar unificação',
  )!.disabled,
  true,
  'changing plan invalidates digest',
);
await click('Conferir unificação');
await click('Aplicar unificação');
assert(
  calls.some(
    (c) =>
      c.action === 'locations_apply' &&
      c.data.digest === 'digest-places' &&
      c.data.target === 'Suzano',
  ),
);
await render(<Records kind="students" catalog={catalog} can={() => true} notify={() => {}} />);
await act(async () =>
  document.querySelector<HTMLInputElement>('[aria-label="Selecionar Aluno Encontrado"]')!.click(),
);
await click('Excluir selecionados');
await fill('[name=confirmation]', 'EXCLUIR');
await click('Excluir os registros liberados');
assert(
  calls.some(
    (c) => c.action === 'bulk_delete' && c.data.digest === 'digest-delete' && c.data.ids === '[5]',
  ),
);
await render(<GuestForm catalog={catalog} onClose={() => {}} onSaved={() => {}} />);
await fill('[name=school_id]', '1');
await fill('[name=class_id]', '10');
await fill('#guest-student-search', 'Aluno');
await settle(450);
await click('Aluno Encontrado');
await fill('[name=name-1]', 'Convidado Um');
await fill('[name=whatsapp-1]', '11999998888');
await fill('[name=email-1]', 'um@example.test');
await click('+ Outro convidado');
await fill('[name=name-2]', 'Convidado Dois');
await fill('[name=whatsapp-2]', '11988887777');
await fill('[name=email-2]', 'dois@example.test');
await fill('[name=city]', 'Ferraz de Vasconcelos');
await fill('[name=district]', 'Centro');
await fill('[name=street]', 'Rua Um');
await fill('[name=number]', '10');
await click('Salvar convidados');
const batch = calls.find((c) => c.action === 'guest_batch');
assert(batch);
assert.equal(batch.data.student_id, '5');
assert.equal(JSON.parse(batch.data.guests).length, 2);
assert.equal(batch.data.city, 'Ferraz de Vasconcelos');
await act(async () => root.unmount());
console.log(
  'PASS native modules: blocked contact links, international phone/revision, general JSON import entry, stale normalization preview, protected bulk deletion, guest batch/student linkage and address.',
);
