import { resolveControl } from './control';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
const dom = new JSDOM(
  '<!doctype html><html><body><script id="react-bootstrap" type="application/json">{"csrf":"test","season":2026,"page":"inscricao","legal":{"version":"abc","published_at":"2026-11-11","hashes":{"participation":"authhash","photos":"photohash"}},"user":{"id":1,"role":"admin"}}</script><div id="mount"></div></body></html>',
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
  'location',
  'history',
])
  Object.defineProperty(globalThis, k, { value: (dom.window as any)[k], configurable: true });
(globalThis as any).requestAnimationFrame = (fn: any) => setTimeout(fn, 0);
(globalThis as any).cancelAnimationFrame = clearTimeout;
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as any).addEventListener = dom.window.addEventListener.bind(dom.window);
(globalThis as any).removeEventListener = dom.window.removeEventListener.bind(dom.window);
(globalThis as any).confirm = () => true;
(globalThis as any).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
(dom.window.HTMLElement.prototype as any).scrollIntoView = () => {};
const calls: any[] = [];
let holdUpload: any,
  reserveAttempts = 0;
const cat = {
  registration_open: true,
  authorization_open: true,
  contracts_open: true,
  guests_open: true,
  schools: [{ id: 1, name: 'Escola A' }],
  classes: [{ id: 10, school_id: 1, name: '3º A', school_name: 'Escola A' }],
  packages: [{ id: 1, name: 'Pacote A', price: 100, entry_amount: 20 }],
};
(globalThis as any).fetch = async (url: string, opts: any = {}) => {
  const a = new URL(url, location.href).searchParams.get('action'),
    body = opts.body ? Object.fromEntries(opts.body) : {};
  calls.push({ a, body, url });
  let data: any = {};
  if (a === 'catalog') data = cat;
  if (a === 'ticket_catalog')
    data = {
      ...cat,
      events: [
        {
          id: 1,
          title: 'Cerimônia Teste',
          starts_at: '2026-12-15',
          sales_until: '2026-12-14',
          venue: 'Local',
          address: 'Rua Evento',
          available: 10,
          student_limit: 3,
          price_cents: 1000,
          hold_hours: 24,
          accepting: true,
          class_ids: [10],
        },
      ],
    };
  if (a === 'ticket_reserve') {
    reserveAttempts++;
    if (reserveAttempts === 1)
      return { ok: false, status: 422, json: async () => ({ error: 'Teste de repetição' }) };
    data = {
      message: 'Reserva recebida',
      receipt: {
        id: 123,
        status: 'pending',
        event: { title: 'Cerimônia Teste' },
        student_name: 'Aluno Selecionado',
        quantity: 1,
        total_cents: 1000,
        expires_at: '2026-11-12',
        admissions_ready: false,
      },
    };
  }
  if (a === 'search' || a === 'ticket_search') data = [{ id: 42, name: 'Aluno Selecionado' }];
  if (a === 'home_get')
    data = {
      content: {
        brand: 'Marca',
        logo: '',
        gallery: [{ src: '', alt: 'Inicial', caption: '' }],
        sections: { gallery: true },
      },
      revision: 'revision-one',
      published_revision: 'published-one',
    };
  if (a === 'home_versions') data = { versions: [] };
  if (a === 'home_upload')
    return await new Promise(
      (r) =>
        (holdUpload = () =>
          r({ ok: true, status: 200, json: async () => ({ url: 'media/home/test.png' }) })),
    );
  if (a === 'city_verify') data = { city: 'Ferraz de Vasconcelos', uf: 'SP' };
  if (a === 'district_verify') data = { district: 'Centro' };
  if (a === 'register') data = { message: 'Cadastro recebido' };
  if (a === 'checkin_summary')
    data = {
      events: [{ id: 1, title: 'Cerimônia A' }],
      recent: [],
      checked: 0,
      issued: 1,
      free_issued: 3,
    };
  if (a === 'admission_verify')
    data = {
      code: 'FMF-a-' + 'a'.repeat(32),
      event_id: 1,
      student_name: 'Aluno Teste',
      valid: true,
      used: false,
      ticket_kind: 'student',
      ticket_label: 'ALUNO',
    };
  if (a === 'admission_checkin') data = { accepted: true, message: 'Entrada liberada.' };
  return { ok: true, status: 200, json: async () => data };
};
const React = await import('react'),
  { act } = React,
  { createRoot } = await import('react-dom/client');
const { PublicForms, StudentPicker, PublicWizard, LegalConsent, PublicConfirmation } =
  await import('../src/public-forms');
const { PublicTickets } = await import('../src/public-tickets');
const { boot } = await import('../src/lib/api');
const { ContentEditor } = await import('../src/components/content-editors');
const { Checkin, reference, Qr } = await import('../src/components/admissions');
let root = createRoot(document.getElementById('mount')!);
const settle = async (ms = 25) =>
  act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
async function mount(node: any) {
  await act(async () => root.render(node));
  await settle();
}
async function click(text: string) {
  const b = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => !b.closest('[hidden]') && b.textContent?.trim() === text,
  );
  assert(b, text);
  await act(async () => b!.click());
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
await mount(<PublicForms />);
await click('Continuar →');
assert.match(document.body.textContent!, /Etapa 1 de 5/);
await value('school_id', '1');
await value('class_id', '10');
await click('Continuar →');
await value('name', 'Aluno Público Teste');
await value('whatsapp', '11999998888');
await act(async () => {
  await new Promise((r) => setTimeout(r, 420));
});
await value('email', 'aluno@example.test');
await click('Continuar →');
assert.match(document.body.textContent!, /Etapa 3 de 5/);
await click('Continuar →');
assert.match(document.body.textContent!, /Etapa 3 de 5/);
await value('guardian_name', 'Responsável Público');
await value('guardian_whatsapp', '11988887777');
await click('Continuar →');
const addressNames = [...document.querySelectorAll('fieldset input')].map((e) =>
  e.getAttribute('name'),
);
assert(addressNames.indexOf('city') < addressNames.indexOf('district'));
for (const k of ['city', 'district', 'street', 'number'])
  assert(document.querySelector<HTMLInputElement>('[name=' + k + ']')?.required);
assert(!document.getElementById('cep')?.hasAttribute('required'));
await value('city', 'Ferraz de Vasconcelos');
await value('district', 'Centro');
await value('street', 'Rua Teste');
await value('number', '42');
await click('Continuar →');
await click('Enviar inscrição');
assert(!calls.some((c) => c.a === 'register'));
for (const name of ['data_consent', 'site_terms'])
  await act(async () => document.querySelector<HTMLInputElement>('[name=' + name + ']')!.click());
await click('Enviar inscrição');
const saved = calls.find((c) => c.a === 'register');
assert.equal(saved.body.guardian_name, 'Responsável Público');
assert.equal(saved.body.school_id, '1');
assert.equal(saved.body.street, 'Rua Teste');
assert.equal(saved.body.city, 'Ferraz de Vasconcelos');
assert.equal(saved.body.legal_version, 'abc');
assert.equal(document.querySelector<HTMLInputElement>('[name=name]')!.value, '');
assert.match(document.body.textContent!, /Etapa 1 de 5/);
await act(async () => root.unmount());
root = createRoot(document.getElementById('mount')!);
function PickerHarness() {
  const [s, ss] = React.useState('1'),
    [c, sc] = React.useState('10'),
    [student, setStudent] = React.useState(null);
  return (
    <PublicWizard
      steps={[
        {
          title: 'Selecionar',
          body: (
            <StudentPicker
              catalog={cat}
              school={s}
              setSchool={ss}
              cls={c}
              setCls={sc}
              student={student}
              setStudent={setStudent}
            />
          ),
        },
        { title: 'Próxima etapa', body: <p>Selecionado</p> },
      ]}
      onSubmit={() => {}}
    />
  );
}
await mount(<PickerHarness />);
await value('student_search', 'Aluno');
await click('Continuar →');
assert.match(document.body.textContent!, /Etapa 1 de 2/);
await settle(380);
await click('Aluno Selecionado');
await click('Continuar →');
assert.match(document.body.textContent!, /Etapa 2 de 2/);
await mount(<LegalConsent action="contract" image />);
assert.equal(
  document.querySelector<HTMLInputElement>('[name=conditions_hash]')!.value,
  'photohash',
);
assert(!document.querySelector<HTMLInputElement>('[name=image_consent]')!.required);
assert(document.querySelector('a[href*="termos-fotos?season=2026&v=abc"]'));
const code = 'FMF-a-' + 'a'.repeat(32);
assert.deepEqual(reference(code), { code });
assert.deepEqual(reference('https://test.invalid/ingressos?season=2026#codigo=' + code), {
  code,
});
assert.throws(
  () => reference('https://test.invalid/ingressos?season=2027#codigo=' + code),
  /temporada/,
);
assert.throws(() => reference('javascript:alert(1)'), /inválido/);
assert.throws(() => reference('inválido'), /inválido/);
const qrMath = (await import('qrcode')).default,
  decode = (await import('jsqr')).default,
  matrix = qrMath.create('https://test.invalid/#codigo=' + code, {
    errorCorrectionLevel: 'M',
  }).modules,
  n = matrix.size,
  scale = 5,
  side = (n + 8) * scale,
  pixels = new Uint8ClampedArray(side * side * 4).fill(255);
for (let y = 0; y < n; y++)
  for (let x = 0; x < n; x++)
    if (matrix.get(y, x))
      for (let dy = 0; dy < scale; dy++)
        for (let dx = 0; dx < scale; dx++) {
          const i = (((y + 4) * scale + dy) * side + (x + 4) * scale + dx) * 4;
          pixels[i] = pixels[i + 1] = pixels[i + 2] = 0;
        }
assert.equal(decode(pixels, side, side)?.data, 'https://test.invalid/#codigo=' + code);
await mount(<Qr value={'https://test.invalid/#codigo=' + code} />);
assert(document.querySelector('svg path')?.getAttribute('d')?.startsWith('M'));
await mount(<Checkin />);
const select = resolveControl(document.querySelector('[role=combobox]')!);
await act(async () => {
  Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!.call(
    select,
    '1',
  );
  select.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
});
await value('code', code);
await click('Conferir ingresso');
assert(!calls.some((c) => c.a === 'admission_checkin'));
let confirmButton = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
  (b) => b.textContent === 'Confirmar entrada',
)!;
assert(confirmButton.disabled);
await act(async () => document.querySelector<HTMLInputElement>('input[type=checkbox]')!.click());
await click('Confirmar entrada');
assert.equal(calls.filter((c) => c.a === 'admission_checkin').length, 1);
assert.equal(calls.find((c) => c.a === 'admission_checkin').body.student_verified, '1');
assert.match(document.body.textContent!, /Entrada liberada/);
boot.confirmation = {
  title: 'Confirmação personalizada de convite',
  message: 'Reserva recebida',
  next_title: 'Próximo passo',
  next_body: 'Consulte https://exemplo.invalid/ajuda',
  button: 'Entendi',
};
await mount(<PublicTickets />);
await click('Solicitar convites');
await value('school_id', '1');
await value('class_id', '10');
await value('student_search', 'Aluno');
await settle(380);
await click('Aluno Selecionado');
await value('student_phone', '11999998888');
await click('Continuar →');
await value('guardian', 'Comprador Teste');
await value('whatsapp', '11988887777');
await value('email', 'comprador@example.test');
await click('Continuar →');
await value('city', 'Ferraz de Vasconcelos');
await value('district', 'Centro');
await value('street', 'Rua Comprador');
await value('number', '20');
await click('Continuar →');
for (const name of ['consent', 'site_terms'])
  await act(async () => document.querySelector<HTMLInputElement>('[name=' + name + ']')!.click());
await click('Reservar convites');
assert.match(document.body.textContent!, /Teste de repetição/);
await click('Reservar convites');
assert.equal(reserveAttempts, 2);
const reserves = calls.filter((c) => c.a === 'ticket_reserve');
assert.equal(reserves[0].body.receipt_token, reserves[1].body.receipt_token);
assert.match(reserves[0].body.receipt_token, /^[a-f0-9]{64}$/);
assert.match(document.body.textContent!, /Confirmação personalizada de convite/);
assert(document.querySelector('a[href="https://exemplo.invalid/ajuda"]'));
assert.match(document.body.textContent!, /Pedido #123/);
await click('Entendi');
boot.confirmation = {
  title: 'Inscrição recebida',
  show_group: true,
  group_button: 'Acessar grupo correto',
  button: 'Concluir',
};
await mount(
  <PublicConfirmation
    result={{ group: { url: 'https://chat.whatsapp.com/grupo3', label: 'Grupo' } }}
    onClose={() => {}}
  />,
);
assert(document.querySelector('a[href="https://chat.whatsapp.com/grupo3"]'));
assert.match(document.body.textContent!, /Acessar grupo correto/);
boot.confirmation.show_group = false;
await mount(
  <PublicConfirmation
    result={{ group: { url: 'https://chat.whatsapp.com/grupo3' } }}
    onClose={() => {}}
  />,
);
assert(!document.querySelector('a[href="https://chat.whatsapp.com/grupo3"]'));
await mount(<ContentEditor mode="home-editor" notify={() => {}} />);
await settle();
const input = document.querySelector<HTMLInputElement>('input[type=file]')!;
assert(input);
Object.defineProperty(input, 'files', {
  value: [new dom.window.File(['test'], 'test.png', { type: 'image/png' })],
  configurable: true,
});
await act(async () => input.dispatchEvent(new dom.window.Event('change', { bubbles: true })));
await settle();
assert(
  [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.textContent === 'Publicar',
  )!.disabled,
);
assert(
  [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.textContent === 'Salvar rascunho',
  )!.disabled,
);
await act(async () => holdUpload());
await settle();
assert.equal(
  document.querySelector<HTMLInputElement>('input[value="media/home/test.png"]')?.value,
  'media/home/test.png',
);
assert(
  ![...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.textContent === 'Publicar',
  )!.disabled,
);
await act(async () => root.unmount());
console.log(
  'PASS remaining React workflows: public multistep/guardian/address/legal/reset, mandatory student selection, safe references and native QR, check-in identification and explicit confirmation, publishing blocked during uploads.',
);
