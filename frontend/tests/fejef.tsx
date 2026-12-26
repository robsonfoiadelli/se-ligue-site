import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
const dom = new JSDOM(
  '<!doctype html><html><body><script id="react-bootstrap" type="application/json">{"csrf":"test","season":2026,"page":"fejef-visitante"}</script><div id="mount"></div></body></html>',
  { url: 'https://test.invalid/fejef-visitante.php', pretendToBeVisual: true },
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
  ResizeObserver: class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
});
dom.window.scrollTo = () => {};
(dom.window.HTMLElement.prototype as any).scrollIntoView = () => {};
const calls: any[] = [];
const config = {
  year: 2027,
  visitors_open: true,
  volunteers_open: true,
  controller: 'Organização Teste',
  privacy_email: 'privacidade@example.test',
  retention: '30 dias de teste',
  sizes: ['P', 'M'],
  areas: ['Recepção'],
  partners: ['Faculdade Teste'],
};
(globalThis as any).fetch = async (url: string, opts: any = {}) => {
  const action = new URL(url, location.href).searchParams.get('action');
  let data: any = {};
  if (action === 'fejef_catalog')
    data = { ready: true, config, revision: 'test-version', schools: ['Escola A'] };
  if (action === 'location_suggest') data = { suggestions: [] };
  if (action === 'city_verify') data = { valid: true, city: 'Ferraz de Vasconcelos', uf: 'SP' };
  if (action === 'district_verify') data = { valid: true, district: 'Centro' };
  if (action === 'fejef_submit') {
    calls.push(Object.fromEntries(opts.body));
    data = { message: 'Inscrição recebida.' };
  }
  return { ok: true, json: async () => data };
};
const React = await import('react'),
  { act } = React,
  { createRoot } = await import('react-dom/client'),
  { FejefForm } = await import('../src/fejef-public'),
  { boot } = await import('../src/lib/api');
const root = createRoot(document.getElementById('mount')!);
async function settle() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 25));
  });
}
async function click(text: string) {
  const el = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (e) => e.textContent === text && !e.closest('[hidden]'),
  );
  assert(el, text);
  await act(async () => el.click());
  await settle();
}
async function value(name: string, v: string) {
  const el = document.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
  assert(el, name);
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      el.tagName === 'SELECT'
        ? dom.window.HTMLSelectElement.prototype
        : dom.window.HTMLInputElement.prototype,
      'value',
    )!.set!.call(el, v);
    el.dispatchEvent(
      new dom.window.Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
    );
  });
}
for (const volunteer of [false, true]) {
  boot.page = volunteer ? 'fejef-voluntario' : 'fejef-visitante';
  await act(async () => root.render(<FejefForm key={boot.page} />));
  await settle();
  assert(document.querySelector('progress'));
  assert(!document.querySelector<HTMLInputElement>('[name=email]')!.required);
  await value('name', 'Participante Teste');
  await value('phone', '11999998888');
  await value('instagram', 'teste');
  await value('school_choice', volunteer ? 'Escola A' : '__other__');
  if (!volunteer) await value('school_other', 'Escola fora da lista');
  assert(!document.querySelector('[name=age_group]'));
  assert(!document.querySelector('[name=guardian_name]'));
  await click('Continuar →');
  for (const [n, v] of [
    ['city', 'Ferraz'],
    ['district', 'Centro'],
    ['street', 'Rua Um'],
    ['number', '10'],
  ])
    await value(n, v);
  await click('Continuar →');
  if (volunteer) {
    assert(
      document
        .querySelector('[name=area]')!
        .compareDocumentPosition(document.querySelector('[name=shirt]')!) &
        dom.window.Node.DOCUMENT_POSITION_FOLLOWING,
    );
    await value('shirt', 'M');
    await value('area', 'Recepção');
    await click('Continuar →');
    assert(!document.querySelector('[name=share_consent]'));
  } else {
    const checkbox = document.querySelector<HTMLInputElement>('[name=share_consent]');
    assert(checkbox);
    assert(!checkbox.checked);
    assert(!checkbox.required);
    assert(!document.querySelector('[name=shirt]'));
  }
  await act(async () => document.querySelector<HTMLInputElement>('[name=privacy_ack]')!.click());
  await click('Enviar inscrição');
  assert.equal(calls.length, volunteer ? 2 : 1);
  const payload = calls.at(-1);
  assert.equal(payload.kind, volunteer ? 'volunteer' : 'visitor');
  assert.equal(payload.email, '');
  assert.equal(payload.city, 'Ferraz de Vasconcelos');
  assert.equal(payload.policy_version, 'test-version');
  assert.equal(payload.share_consent, undefined);
  assert.equal(payload.shirt, volunteer ? 'M' : undefined);
  assert.equal(payload.guardian_ack, undefined);
  assert.equal(payload.age_group, undefined);
  assert.equal(payload.school_choice, volunteer ? 'Escola A' : '__other__');
  assert.equal(payload.school_other, volunteer ? undefined : 'Escola fora da lista');
  assert.match(
    document.body.textContent || '',
    /Sua inscrição na FEJEF foi recebida|Recebemos sua candidatura/,
  );
  await click('Concluir');
  assert.equal(document.querySelector<HTMLInputElement>('[name=name]')!.value, '');
  assert.equal(document.querySelector<HTMLInputElement>('[name=phone]')!.value, '');
}
const { FejefConfirmation } = await import('../src/fejef-confirmation');
const group = { url: 'https://chat.whatsapp.com/TestOnlyGroup123', label: 'Grupo' };
await act(async () =>
  root.render(
    <FejefConfirmation
      kind="visitor"
      result={{ group, confirmation: { show_group: true } }}
      onClose={() => {}}
    />,
  ),
);
assert(!document.querySelector('a[href*="chat.whatsapp"]'));
await act(async () =>
  root.render(
    <FejefConfirmation
      kind="volunteer"
      preview
      result={{ group, confirmation: { show_group: true } }}
      onClose={() => {}}
    />,
  ),
);
const previewLink = document.querySelector<HTMLAnchorElement>('a[aria-disabled=true]');
assert(previewLink);
assert(!previewLink.getAttribute('href'));
await act(async () =>
  root.render(
    <FejefConfirmation
      kind="volunteer"
      result={{ group, confirmation: { show_group: true } }}
      onClose={() => {}}
    />,
  ),
);
assert.equal(document.querySelector('a[href*="chat.whatsapp"]')?.getAttribute('href'), group.url);
const { EditablePublic } = await import('../src/public-layout');
const { Button } = await import('../src/components/ui/button');
boot.publicLayout = {
  blocks: {
    'public-overview': { visible: false },
    inscricao: { visible: true, title: 'Título editado', body: 'Texto editado' },
  },
  extra: [{ title: 'Box extra', body: 'Corpo do box', button: 'Acessar', href: 'fejef.php' }],
};
await act(async () =>
  root.render(
    <EditablePublic>
      <section className="public-overview">
        <h2>Oculto</h2>
      </section>
      <article data-public-block="inscricao">
        <h3>Original</h3>
        <p>Anterior</p>
        <Button asChild>
          <a href="inscricao.php">Inscrever</a>
        </Button>
      </article>
      <form>
        <input name="protected" />
      </form>
    </EditablePublic>,
  ),
);
assert(!document.body.textContent?.includes('Oculto'));
assert(document.body.textContent?.includes('Título editado'));
assert(document.body.textContent?.includes('Texto editado'));
assert(document.body.textContent?.includes('Box extra'));
assert(document.querySelector('a[href="inscricao.php"]'));
assert(document.querySelector('[name=protected]'));
delete boot.publicLayout;
await act(async () => root.unmount());
console.log(
  'PASS public block visibility, text overrides, extra box, asChild button and protected form.',
);
console.log(
  'PASS FEJEF React: optional sharing/email, school list/other, no age prompt, volunteer field order, normalized address, payloads, confirmation and reset.',
);
