import assert from 'node:assert/strict';
import { stageRatio } from '../src/components/season-funnel';
const stages = {official:7,photographed:5,pre_registered:0,enrolled:8,authorized:4,packages:1,wristbands_released:4,wristbands_picked_up:0};
assert.equal(stageRatio(stages,'wristbands_released'), '100% dos autorizados');
assert.equal(stageRatio(stages,'packages'), '12,5% dos inscritos');
assert.equal(stageRatio(stages,'photographed',false),null);
assert.equal(stageRatio(stages,'enrolled'),null);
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
const catalog = {
  seasons: [{ year: 2026 }],
  permissions: ['*'],
  schools: [{ id: 1, name: 'Escola A' }],
  classes: [{ id: 10, school_id: 1, name: '3º A' }],
};
let deleted = false;
(globalThis as any).fetch = async (url: string, opts: any = {}) => {
  const u = new URL(url, location.href),
    a = u.searchParams.get('action'),
    body = opts.body ? Object.fromEntries(opts.body) : {};
  calls.push({ a, body, url: u });
  let data: any = {};
  if (a === 'fejef_admin')
    data = {
      ready: true,
      revision: 'fejef-rev',
      editions: [2026],
      config: {
        year: 2026,
        title: 'Feira teste',
        intro: 'Apresentação',
        about: 'Sobre',
        date_label: 'Em breve',
        location: 'Ferraz',
        volunteers_open: false,
        visitors_open: false,
        areas: ['Recepção'],
        sizes: ['M'],
        partners: [],
        controller: 'Organização',
        privacy_email: 'teste@example.test',
        retention: '30 dias',
        privacy_extra: '',
      },
      layouts: Object.fromEntries(
        ['fejef', 'fejef-visitante', 'fejef-voluntario'].map((k) => [
          k,
          { layout: { blocks: {}, extra: [] }, revision: k + '-rev' },
        ]),
      ),
    };
  if (a === 'fejef_list') data = { counts: [] };
  if (a === 'fejef_save') data = { message: 'Feira salva' };
  if (a === 'catalog') data = catalog;
  if (a === 'site_overview')
    data = {
      graduation: { metrics: [] },
      fejef: { ready: false, year: 2026, metrics: [] },
      study: { ready: false, metrics: [] },
    };
  if (a === 'graduation_overview')
    data = {
      season: 2026,
      metrics: [{ key: 'students', label: 'Alunos inscritos', value: 200, href: 'alunos.php' }],
      tasks: [],
      finance: { total: 100, paid: 50, outstanding: 50 },
      schools: Array.from({ length: 7 }, (_, i) => ({
        id: i + 1,
        name: 'Escola ' + (i + 1),
        students: 20,
        authorized: 10,
        pending: 10,
      })),
      calendar: [],
      authorization_records: { total: 150, review: 10, declined: 2 },
      permissions: { schools: true, students: true, photos: true },
    };
  if (a === 'summary')
    data = {
      students: 200,
      guests: 300,
      authorizations: 150,
      contracts: 80,
      finance: { total: 100, paid: 50 },
      schools: Array.from({ length: 7 }, (_, i) => ({
        id: i + 1,
        name: 'Escola ' + (i + 1),
        students: 20 + i,
      })),
    };
  if (a === 'list')
    data = {
      rows: [],
      total: u.searchParams.get('q') ? 3 : 20,
      page: 1,
      pages: 1,
      metrics: {
        season_people: 200,
        season_records: 200,
        people: u.searchParams.get('q') ? 3 : 20,
        records: u.searchParams.get('q') ? 3 : 20,
      },
    };
  if (a === 'tags_list') data = { tags: [] };
  if (a === 'settings')
    data = {
      settings: [
        { name: 'site_name', value: 'Formatura Teste' },
        { name: 'public_url', value: 'https://test.invalid' },
        { name: 'authorization_terms', value: 'Condições teste' },
        { name: 'contract_terms', value: 'Condições fotos' },
        { name: 'guest_price', value: '10' },
        { name: 'max_extra_guests', value: '10' },
        { name: 'registration_open', value: '1' },
      ],
      packages: deleted
        ? []
        : [{ id: 1, name: 'Pacote Teste', price: 100, entry_amount: 20, active: 1 }],
      users: [],
    };
  if (a === 'plaquinha_list')
    data = { rows: [], totals: { pending_review: 0, approved: 0, awaiting_student: 0, completed: 0 }, pre_registrations: [] };
  if (a === 'wristband_config')
    data = { config: { public_base_url: 'https://test.invalid', wristband_pickup_location: 'Local teste' }, queue: {} };
  if (a === 'whatsapp_queue_list')
    data = { note: 'Sem envio real.', rows: [] };
  if (a === 'wristband_config_save') data = { message: 'Configuração salva.' };
  if (a === 'page_editor_get')
    data = {
      layout: { blocks: {}, extra: [] },
      key: 'inscricao',
      title: 'Inscrição teste',
      intro: 'Apresentação teste',
      revision: 'page-rev',
      open: true,
      terms: null,
      content: {
        eyebrow: 'Inscrição',
        overview_title: 'Sobre',
        overview: 'Texto',
        steps: [],
        faq: [],
        next_title: 'Antes',
        next_body: 'Anterior',
      },
      popup: {
        title: 'Pronto',
        message: 'Mensagem',
        next_title: 'Acompanhe',
        next_body: 'Próximo passo',
        button: 'Ok',
        show_group: true,
        group_button: 'Entrar no grupo',
      },
      groups: { alunos_9: 'https://chat.whatsapp.com/teste' },
    };
  if (a === 'page_editor_save') data = { message: 'Página salva', revision: 'page-rev-2' };
  if (a === 'smtp_admin') data = { revision: 'smtp-rev', mode: 'mail', security: 'ssl' };
  if (a === 'delete_package') {
    deleted = true;
    data = { message: 'Pacote excluído.' };
  }
  return { ok: true, status: 200, json: async () => data };
};
const React = await import('react'),
  { act } = React,
  { createRoot } = await import('react-dom/client');
const { default: App } = await import('../src/App');
const { PhotoPackages } = await import('../src/components/photo-packages');
const { StudentForm } = await import('../src/components/student-wizard');
let root = createRoot(document.getElementById('mount')!);
const settle = async (ms = 35) =>
  act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
async function click(text: string) {
  const b = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => !b.closest('[hidden]') && b.textContent?.trim() === text,
  );
  assert(b, text);
  await act(async () => b!.click());
  await settle();
}
async function link(hash: string) {
  const a = [...document.querySelectorAll<HTMLAnchorElement>('a')].find(
    (a) => !a.closest('[hidden]') && a.getAttribute('href') === hash,
  );
  assert(a, hash);
  await act(async () => a!.click());
  await settle();
}
async function value(name: string, v: string) {
  const el = document.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
  assert(el, name);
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
await act(async () => root.render(<App />));
await settle();
const nav = document.querySelector('aside nav')!;
for (const text of [
  'Eventos',
  'Operação',
  'Contatos gerais',
  'Relatórios gerais',
  'Área de formaturas',
  'Configurações do site',
  'Backups',
  'Meu perfil',
])
  assert(!nav.textContent!.includes(text));
for (const text of ['Cadastros', 'Fotos', 'Acompanhamento e agenda']) assert(nav.textContent!.includes(text));
assert(document.querySelector('header a[href="#contacts"]'));
await click('Formaturas');
await link('#graduation-overview');
assert.match(document.body.textContent!, /Precisa de atenção/);
assert(
  !calls.some((c) => c.a === 'summary'),
  'dedicated overview uses the real graduation endpoint',
);
assert.match(document.body.textContent!, /Financeiro de fotos/);
assert.equal(document.querySelectorAll('a[href^="#schools/"][href$="/summary"]').length, 7);
for (const name of ['Cadastros', 'Fotos', 'Acompanhamento e agenda']) {
  const group = [...nav.querySelectorAll('button')].find((b) => b.textContent!.trim() === name);
  assert(group && group.getAttribute('aria-expanded') === 'false', name + ' starts collapsed');
}
assert.equal(document.querySelectorAll('nav a[aria-current="page"]').length, 1);
await click('Cadastros');
await link('#students');
assert.match(
  document.querySelector('[aria-label="Resumo de alunos"]')!.textContent!,
  /200 alunos nesta temporada/,
);
const search = document.querySelector<HTMLInputElement>(
  '[aria-label="Buscar aluno por nome ou WhatsApp"]',
)!;
await act(async () => {
  Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!.call(
    search,
    'Fulano',
  );
  search.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
});
await settle(420);
assert.match(
  document.querySelector('[aria-label="Resumo de alunos"]')!.textContent!,
  /3 alunos com os filtros escolhidos/,
);
assert(
  document
    .querySelector('[aria-label="Resumo de alunos"]')!
    .parentElement!.classList.contains('space-y-5'),
);
await click('Limpar filtros');
await settle(420);
assert.equal(search.value, '');
assert(document.querySelector('a[href="#students/plaquinhas"]'));
await link('#students/plaquinhas');
assert(document.querySelector('#plaquinha_files'));
assert.match(document.querySelector('h1')!.textContent!, /Pré-cadastro por QR Code/);
assert(calls.some(c => c.a === 'plaquinha_list'));
await link('#students');
assert(document.querySelector('[aria-label="Resumo de alunos"]'));
await click('Fotos');
for (const hash of ['#contracts','#finance','#attendance','#packages'])
  assert(nav.querySelector('[aria-label="Fotos"] a[href="'+hash+'"]'));
assert(!nav.querySelector('.sl-nav-tools a[href="#attendance"]'));
assert(!nav.querySelector('.sl-nav-tools a[href="#packages"]'));
await click('Acompanhamento e agenda');
await link('#emails');
assert.match(document.body.textContent!, /Mensagens automáticas de WhatsApp/);
assert.match(document.body.textContent!, /API ainda não conectada/);
assert.match(document.body.textContent!, /Fila de WhatsApp/);
assert(!document.body.textContent!.includes('Grupos de WhatsApp'));
assert(!document.body.textContent!.includes('E-mails automáticos'));
assert(!calls.some(c => ['smtp_admin','mail_center_admin','mail_queue_list','communication_admin'].includes(c.a)));
assert(calls.some(c => c.a === 'whatsapp_queue_list'));
const urlField = document.querySelector<HTMLInputElement>('#cfg-public_base_url')!;
assert(urlField);
await act(async () => {
  Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!.call(urlField, 'https://novo.test.invalid');
  urlField.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
});
await click('Salvar modelos');
const update = calls.filter(c => c.a === 'wristband_config_save').at(-1);
assert.equal(update?.body.public_base_url, 'https://novo.test.invalid');
assert(!('wristband_pickup_location' in update.body));
assert(!calls.some(c => c.a === 'mail_queue_process'));
await click('Site e conta');
const dialog = document.querySelector('[role=dialog]')!;
assert(dialog.textContent!.includes('Configurações do site'));
assert(!dialog.textContent!.includes('Preferências da formatura'));
await link('#site-settings');
assert(document.body.textContent!.includes('Configurar SMTP'));
assert(!nav.textContent!.includes('Preferências da formatura'));
assert(!nav.textContent!.includes('Produção de fotos'));
assert(!nav.textContent!.includes('Entregas de fotos'));
await act(async () => root.render(<PhotoPackages notify={() => {}} />));
await settle();
await click('Excluir pacote');
await value('confirmation', 'EXCLUIR');
const submit = document.querySelector<HTMLButtonElement>('form button[data-variant=destructive]')!;
await act(async () => submit.click());
await settle();
assert.equal(calls.filter((c) => c.a === 'delete_package').length, 1);
assert.match(document.body.textContent!, /Nenhum pacote/);
await act(async () =>
  root.render(
    <StudentForm
      catalog={catalog}
      row={{ school_id: 1, class_id: 10 }}
      onsite
      onClose={() => {}}
      onSaved={() => {}}
    />,
  ),
);
await settle();
assert(!document.querySelector<HTMLInputElement>('[name=email]')!.required);
await value('name', 'Aluno sem e-mail');
await value('whatsapp', '11999998888');
await settle(420);
await click('Continuar');
assert.match(document.body.textContent!, /Etapa 3 de 5/);
const { PageEditor } = await import('../src/components/page-editor');
await act(async () => root.render(<PageEditor notify={() => {}} />));
await settle();
await click('Pop-up de confirmação');
const title = [...document.querySelectorAll<HTMLLabelElement>('label')]
  .find((l) => l.textContent?.startsWith('Título do pop-up'))!
  .querySelector('input')!;
await act(async () => {
  Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!.call(
    title,
    'Título no rascunho',
  );
  title.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
});
await click('Visualizar pop-up');
assert(document.querySelector('[role=dialog]')!.textContent!.includes('Título no rascunho'));
assert(document.querySelector('a[aria-disabled="true"]'));
assert(!document.querySelector('[role=dialog] a[href="https://chat.whatsapp.com/teste"]'));
await click('Ok');
await click('3. Seções e boxes');
await click('Adicionar box');
await click('Pop-up de confirmação');
assert(
  [...document.querySelectorAll<HTMLInputElement>('input')].some(
    (i) => i.value === 'Título no rascunho',
  ),
);
await click('Salvar página completa');
const saved = calls.find((c) => c.a === 'page_editor_save');
assert(saved);
assert.equal(JSON.parse(saved.body.data).popup.title, 'Título no rascunho');
assert.equal(saved.body.revision, 'page-rev');
assert.equal(JSON.parse(saved.body.data).layout.extra.length, 1);
assert(!calls.some((c) => c.a === 'public_layout_save'));
dom.window.history.replaceState({}, '', '/paginas.php?conteudo=inscricao&layout=1');
await act(async () => root.render(<PageEditor key="legacy-link" notify={() => {}} />));
await settle();
assert(document.body.textContent?.includes('Boxes adicionais'));
assert(document.querySelector('nav[aria-label="Partes do editor"]'));
assert(!document.querySelector('a[href*="layout=1"]'));
dom.window.history.replaceState({}, '', '/paginas.php?conteudo=fejef&layout=1');
await act(async () => root.render(<PageEditor key="fejef-editor" notify={() => {}} />));
await settle();
assert(document.body.textContent?.includes('5. Seções e boxes das páginas'));
await click('Adicionar box');
const form = document.querySelector('form')!;
await act(async () =>
  form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })),
);
await settle();
const feira = calls.find((c) => c.a === 'fejef_save');
assert(feira);
const layouts = JSON.parse(feira.body.layouts);
assert.equal(layouts.fejef.layout.extra.length, 1);
assert.equal(layouts['fejef-voluntario'].revision, 'fejef-voluntario-rev');
await act(async () => root.unmount());
console.log(
  'PASS organization: grouped graduation-only sidebar, external site/contact access, dedicated graduation overview and school table, live filter counters, direct QR workflow, grouped photo modules, WhatsApp templates and queue, SMTP separation, unified draft popup preview/save, package deletion and optional student e-mail.',
);
