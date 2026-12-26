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
const { useQuery } = await import('../src/lib/query-hooks');
const { usePanelState, usePanelScroll, scopeKey, readStored, writeStored } =
  await import('../src/lib/panel-state');
const { boot, setSeason } = await import('../src/lib/api');
const { ListTools } = await import('../src/components/list-tools');
const { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } =
  await import('../src/components/ui/table');
const { PublicWizard } = await import('../src/public-forms');
const { Field, PhoneField } = await import('../src/components/shared');
const { useFormDraft, DraftNotice, readDraft } = await import('../src/components/form-draft');
const { DetailTabs, DetailPanel } = await import('../src/components/detail-tabs');
const { SiteOverview } = await import('../src/components/site-overview');
const root = createRoot(document.getElementById('mount')!);
const pending: any[] = [];
(globalThis as any).fetch = async (url: any) =>
  new Promise((resolve, reject) =>
    pending.push({
      url,
      resolve: (d: any) =>
        resolve(
          new Response(JSON.stringify(d), { headers: { 'Content-Type': 'application/json' } }),
        ),
      reject,
    }),
  );
const settle = async (ms = 10) =>
  act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
async function mount(node: any) {
  await act(async () => root.render(node));
  await settle();
}
async function reset() {
  await mount(null);
}
async function click(text: string) {
  const el = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.textContent?.trim() === text,
  );
  assert(el, text);
  await act(async () => el.click());
  await settle();
}
async function value(el: HTMLInputElement | HTMLSelectElement, v: string) {
  el = resolveControl(el);
  assert(el);
  const proto =
    el.tagName === 'SELECT'
      ? dom.window.HTMLSelectElement.prototype
      : dom.window.HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, v);
    el.dispatchEvent(
      new dom.window.Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
    );
  });
}
function Query({ id = 1, version = 0, enabled = true }: any) {
  const q = useQuery('test_query', { id }, false, version, enabled);
  return (
    <div>
      <p data-data>{q.data?.name || ''}</p>
      <p data-error>{q.error || q.refreshError}</p>
      <p data-loading>{String(q.loading)}</p>
      <p data-refreshing>{String(!!q.refreshing)}</p>
    </div>
  );
}
await mount(<Query />);
assert.equal(pending.length, 1);
await act(async () => pending.shift().resolve({ name: 'Ana' }));
assert.equal(document.querySelector('[data-data]')!.textContent, 'Ana');
await mount(<Query version={1} />);
assert.equal(document.querySelector('[data-data]')!.textContent, 'Ana');
assert.equal(document.querySelector('[data-loading]')!.textContent, 'false');
assert.equal(document.querySelector('[data-refreshing]')!.textContent, 'true');
await act(async () => pending.shift().reject(new Error('Sem rede')));
assert.equal(document.querySelector('[data-data]')!.textContent, 'Ana');
assert.match(document.querySelector('[data-error]')!.textContent!, /Sem rede/);
await mount(<Query id={2} />);
assert.equal(document.querySelector('[data-data]')!.textContent, '');
const old = pending.shift();
setSeason(2025);
await mount(<Query id={2} />);
const current = pending.shift();
await act(async () => old.resolve({ name: 'Não deve aparecer' }));
assert.equal(document.querySelector('[data-data]')!.textContent, '');
await act(async () => current.resolve({ name: 'Temporada anterior' }));
boot.user.id = 9;
await mount(<Query id={2} />);
assert.equal(document.querySelector('[data-data]')!.textContent, '');
const abandoned = pending.shift();
await mount(<Query enabled={false} />);
await act(async () => abandoned.resolve({ name: 'Privado' }));
assert.equal(document.querySelector('[data-data]')!.textContent, '');
await reset();
setSeason(2026);
boot.user.id = 1;
function Persist() {
  const [v, set] = usePanelState('test-state', '');
  return <input aria-label="Persistir" value={v} onChange={(e) => set(e.target.value)} />;
}
await mount(<Persist />);
await value(document.querySelector('input')!, 'Ferraz');
await reset();
await mount(<Persist />);
assert.equal(document.querySelector('input')!.value, 'Ferraz');
setSeason(2025);
await mount(<Persist />);
assert.equal(document.querySelector('input')!.value, '');
setSeason(2026);
await mount(<Persist />);
assert.equal(document.querySelector('input')!.value, 'Ferraz');
writeStored('expired', 'x');
const k = scopeKey('expired');
sessionStorage.setItem(k, JSON.stringify({ value: 'x', expires: 1 }));
assert.equal(readStored('expired', 'fallback'), 'fallback');
assert.equal(sessionStorage.getItem(k), null);
await reset();
let applied: any = null;
await mount(
  <ListTools
    name="test"
    filters={{ school_id: '3', authorization: 'pending' }}
    onApply={(v: any) => (applied = v)}
  />,
);
await value(
  document.querySelector('[aria-label="Nome do filtro"]')! as HTMLInputElement,
  'Pendentes da escola',
);
await click('Salvar filtro atual');
const favorites = readStored<any[]>('favorites:test', [], true);
assert.equal(favorites.length, 1);
await reset();
await mount(<ListTools name="test" filters={{}} onApply={(v: any) => (applied = v)} />);
await value(
  document.querySelector('[aria-label="Filtro salvo"]')! as HTMLSelectElement,
  favorites[0].id,
);
await click('Aplicar');
assert.deepEqual(applied, { school_id: '3', authorization: 'pending' });
await click('Remover filtro');
assert.equal(readStored<any[]>('favorites:test', [], true).length, 0);
function ExampleTable() {
  return (
    <Table preferencesKey="test">
      <TableHeader>
        <TableRow>
          <TableHead>Aluno ↑</TableHead>
          <TableHead>Escola</TableHead>
          <TableHead>Ações</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>Ana</TableCell>
          <TableCell>Escola A</TableCell>
          <TableCell>
            <button>Abrir</button>
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
}
await reset();
await mount(<ExampleTable />);
assert.equal(document.querySelectorAll('label input[type=checkbox]').length, 2);
const school = document.querySelector('label input[type=checkbox]')! as HTMLInputElement;
await act(async () => school.click());
assert(document.querySelectorAll('th')[1].hidden);
assert(document.querySelectorAll('td')[1].hidden);
assert(!document.querySelectorAll('td')[0].hidden);
await reset();
await mount(<ExampleTable />);
assert(document.querySelectorAll('td')[1].hidden);
await click('Restaurar colunas');
assert(!document.querySelectorAll('td')[1].hidden);
function Tabs() {
  const [t, set] = React.useState('data');
  return (
    <>
      <DetailTabs
        tabs={[
          ['data', 'Dados'],
          ['photos', 'Fotos'],
        ]}
        value={t}
        onChange={set}
      />
      <DetailPanel value="data" active={t}>
        <input defaultValue="Em edição" />
      </DetailPanel>
      <DetailPanel value="photos" active={t}>
        Fotos do aluno
      </DetailPanel>
    </>
  );
}
await reset();
await mount(<Tabs />);
const first = document.querySelector('[role=tab]')! as HTMLButtonElement;
await act(async () =>
  first.dispatchEvent(
    new dom.window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
  ),
);
assert.equal(document.activeElement?.textContent, 'Fotos');
assert(document.querySelector<HTMLElement>('#student-panel-data')!.hidden);
assert.equal(document.querySelector('input')!.value, 'Em edição');
assert.equal(
  document.querySelector('[aria-selected=true]')!.getAttribute('aria-controls'),
  'student-panel-photos',
);
// PublicWizard draft saves only whitelisted basic enrollment fields; explicit restore remounts field state.
function DraftWizard({ save = async () => false }: any) {
  return (
    <PublicWizard
      draftKey="test-public"
      steps={[
        {
          title: 'Dados',
          body: (
            <>
              <Field name="name" label="Nome" />
              <PhoneField name="phone" label="Telefone" required={false} />
              <input name="cpf" defaultValue="12345678901" />
              <input name="password" defaultValue="segredo" />
              <input type="checkbox" name="site_terms" defaultChecked />
            </>
          ),
        },
      ]}
      onSubmit={save}
    />
  );
}
await reset();
await mount(<DraftWizard />);
await value(document.querySelector('[name=name]')! as HTMLInputElement, 'Pessoa de teste');
await value(document.querySelector('[name=phone]')! as HTMLInputElement, '11999998888');
await settle(550);
let draft = readDraft('test-public');
assert.equal(draft.values.name, 'Pessoa de teste');
assert(!('cpf' in draft.values));
assert(!('password' in draft.values));
assert(!('site_terms' in draft.values));
assert(draft.expires > Date.now() + 7100000);
await reset();
await mount(<DraftWizard />);
assert.equal(document.querySelector<HTMLInputElement>('[name=name]')!.value, '');
await click('Retomar rascunho');
assert.equal(document.querySelector<HTMLInputElement>('[name=name]')!.value, 'Pessoa de teste');
assert.match(document.querySelector<HTMLInputElement>('[name=phone]')!.value, /99999/);
// Expired and tampered consent fields cannot be restored.
const draftKey = scopeKey('draft:test-public');
sessionStorage.setItem(
  draftKey,
  JSON.stringify({
    values: { name: 'Nome', signature: 'Nunca', site_terms: '1' },
    expires: Date.now() + 1000,
  }),
);
assert.deepEqual(readDraft('test-public').values, { name: 'Nome' });
assert.equal(readDraft('test-public', Date.now() + 2000), null);
assert.equal(sessionStorage.getItem(draftKey), null);
await reset();
await mount(<DraftWizard save={async () => true} />);
await value(document.querySelector('[name=name]')! as HTMLInputElement, 'Nova pessoa');
await settle(550);
assert(readDraft('test-public'));
await click('Concluir');
assert.equal(readDraft('test-public'), null);
// Explicit failed send preserves draft for retry.
await value(document.querySelector('[name=name]')! as HTMLInputElement, 'Não enviada');
await settle(550);
await reset();
await mount(<DraftWizard save={async () => false} />);
await click('Retomar rascunho');
await click('Concluir');
assert(readDraft('test-public'));
await click('Voltar ao site').catch(() => {}); // asChild is an anchor, never submits the draft
await reset();
await mount(<DraftWizard />);
await click('Retomar rascunho');
await value(document.querySelector('[name=name]')! as HTMLInputElement, 'Saída rápida');
await reset();
assert.equal(
  readDraft('test-public').values.name,
  'Saída rápida',
  'last edit is flushed when leaving before debounce',
);
writeStored('link-state', 'Antigo');
function LinkState() {
  const [v, set] = usePanelState('link-state', 'Do indicador', false, true);
  return <input value={v} onChange={(e) => set(e.target.value)} />;
}
await mount(<LinkState />);
assert.equal(document.querySelector('input')!.value, 'Do indicador');
await value(document.querySelector('input')!, 'Mudou nesta navegação');
await reset();
await mount(<LinkState />);
assert.equal(document.querySelector('input')!.value, 'Mudou nesta navegação');
await reset();
// Browser storage can be unavailable without blocking form interaction.
const nativeSet = dom.window.Storage.prototype.setItem;
dom.window.Storage.prototype.setItem = function () {
  throw new Error('Storage unavailable');
};
await mount(<Persist />);
await value(document.querySelector('input')!, 'Ainda funciona');
assert.equal(document.querySelector('input')!.value, 'Ainda funciona');
await reset();
dom.window.Storage.prototype.setItem = nativeSet;
// Scroll survives route changes and is written on scroll (also covers full-page navigation).
Object.defineProperty(dom.window.document.documentElement, 'scrollHeight', {
  value: 3000,
  configurable: true,
});
Object.defineProperty(dom.window, 'scrollY', { value: 0, writable: true, configurable: true });
dom.window.scrollTo = ((x: number, y: number) => {
  (dom.window as any).scrollY = y;
}) as any;
function Scroll({ route }: any) {
  usePanelScroll(route);
  return <p>{route}</p>;
}
sessionStorage.setItem(scopeKey('scroll:students'), '500');
await mount(<Scroll route="students" />);
assert.equal(window.scrollY, 500);
await act(async () => {
  (window as any).scrollY = 640;
  window.dispatchEvent(new dom.window.Event('scroll'));
});
assert.equal(sessionStorage.getItem(scopeKey('scroll:students')), '640');
await mount(<Scroll route="schools" />);
assert.equal(window.scrollY, 0);
await mount(<Scroll route="students" />);
assert.equal(window.scrollY, 640);
await reset();
pending.length = 0;
await mount(<SiteOverview can={() => true} />);
await act(async () =>
  pending.shift().resolve({
    graduation: {
      metrics: [{ label: 'Sem autorização', value: 2, href: 'alunos.php?authorization=pending' }],
    },
    fejef: { ready: false, year: 2026, metrics: [] },
    study: {
      ready: true,
      metrics: [
        {
          label: 'Para revisar',
          value: 3,
          href: 'universitarios-admin.php?bank_status=draft#university',
        },
      ],
    },
  }),
);
assert(document.querySelector('a[href="alunos.php?authorization=pending&season=2026"]'));
assert(
  document.querySelector(
    'a[href="universitarios-admin.php?bank_status=draft&season=2026#university"]',
  ),
);
assert(!document.querySelector('details')?.open);
await act(async () => root.unmount());
console.log(
  'PASS panel experience: refresh retains data and reports errors, stale identity/season/user responses discarded, persistent filters scoped/expired, named favorites apply/remove, table columns persist, keyboard tabs retain fields, public drafts explicit/expired/PII whitelist/success-only clearing, actionable project links.',
);
