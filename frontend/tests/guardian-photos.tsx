import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

// Regressões de tela da Frente B (responsável/fotos): caminho padrão com
// reaproveitamento, "Não autorizo", contratação sem autorização, link de
// pré-cadastro concluído, condições vazias e pagamento. Dados fictícios.
const dom = new JSDOM(
  '<!doctype html><html><body><script id="react-bootstrap" type="application/json">{"csrf":"test","season":2027,"page":"autorizacao","content":{}}</script><div id="mount"></div></body></html>',
  { url: 'https://test.invalid/autorizacao?season=2027&pre=tok-ficticio', pretendToBeVisual: true },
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
(globalThis as any).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
(dom.window.HTMLElement.prototype as any).scrollIntoView = () => {};
(dom.window.HTMLElement.prototype as any).hasPointerCapture = () => false;
(dom.window.HTMLElement.prototype as any).setPointerCapture = () => {};
(dom.window.HTMLElement.prototype as any).releasePointerCapture = () => {};

const calls: any[] = [];
let studentRow: any = {
  id: 42,
  name: 'Aluna Fictícia',
  authorized: false,
  declined: false,
  has_registered_guardian: true,
  has_registered_address: true,
  has_registered_cpf: false,
};
let preRow: any = {
  status: 'completed',
  completed: true,
  authorized: false,
  declined: false,
  name: 'Aluna Fictícia',
  school_id: 1,
  class_id: 10,
  whatsapp: '11999990001',
  whatsapp_owner: 'aluno',
};
const cat = {
  registration_open: true,
  authorization_open: true,
  contracts_open: true,
  guests_open: true,
  authorization_terms: '',
  contract_terms: '',
  max_extra_guests: 20,
  public_config: { photo_balance_due: '2027-11-20', help_whatsapp: '11999990003' },
  schools: [{ id: 1, name: 'Escola Fictícia' }],
  classes: [{ id: 10, school_id: 1, name: '3º A', school_name: 'Escola Fictícia' }],
  packages: [
    {
      id: 1,
      name: 'Pacote Fictício',
      description: 'Fotos fictícias',
      price: 300,
      entry_amount: 100,
    },
  ],
};
(globalThis as any).fetch = async (url: string, opts: any = {}) => {
  const a = new URL(url, location.href).searchParams.get('action'),
    body = opts.body
      ? opts.body instanceof FormData
        ? Object.fromEntries(opts.body)
        : Object.fromEntries(new URLSearchParams(opts.body))
      : {};
  calls.push({ a, body });
  let data: any = {};
  if (a === 'catalog') data = cat;
  if (a === 'search') data = [studentRow];
  if (a === 'pre_registration_get') data = preRow;
  if (a === 'decline_authorization')
    data = { declined: true, message: 'Recusa registrada. Obrigado por avisar.' };
  if (a === 'authorize') data = { message: 'Autorização recebida.', wristbands: null };
  if (a === 'contract')
    data = {
      message: 'Contratação registrada.',
      payment: { total: 300, entry_amount: 100, balance: 200, balance_due: '2027-11-20' },
    };
  if (a === 'city_verify') data = { city: 'Ferraz de Vasconcelos', uf: 'SP' };
  if (a === 'district_verify') data = { district: 'Centro' };
  return { ok: true, status: 200, json: async () => data };
};

const React = await import('react'),
  { act } = React,
  { createRoot } = await import('react-dom/client');
const { PublicForms, AcceptanceConditions, LegalConsent, PaymentHow } =
  await import('../src/public-forms');
const { boot } = await import('../src/lib/api');
let root = createRoot(document.getElementById('mount')!);
const settle = async (ms = 30) =>
  act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
async function mount(node: any) {
  await act(async () => root.render(node));
  await settle();
}
async function remount(node: any) {
  await act(async () => root.unmount());
  root = createRoot(document.getElementById('mount')!);
  await mount(node);
}
async function click(text: string) {
  const b = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => !b.closest('[hidden]') && b.textContent?.trim() === text,
  );
  assert(b, 'botão: ' + text);
  await act(async () => b!.click());
  await settle();
}
async function value(name: string, v: string) {
  const el = document.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
  assert(el, 'campo: ' + name);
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
  await settle(5);
}
async function pickStudent() {
  await value('school_id', '1');
  await value('class_id', '10');
  await value('student_search', 'Aluna');
  await settle(450);
  await click('Aluna Fictícia');
}
const text = () => document.body.textContent || '';

// Condições vazias: sem caixa vazia, sem "li e aceito". Com texto: caixa + aceite.
await mount(<AcceptanceConditions terms="" />);
assert(!document.querySelector('[name="consent"]'));
assert.match(text(), /ainda não publicou condições/);
await mount(<AcceptanceConditions terms="Condições fictícias de participação." />);
assert(document.querySelector('[name="consent"]'));
assert.match(text(), /Li e aceito as condições apresentadas/);

// Texto de imagem só com a pergunta correspondente (sem documento, sem pergunta).
await mount(<LegalConsent action="authorize" image />);
assert(!document.querySelector('[name="image_consent"]'));
assert.doesNotMatch(text(), /imagem/);

// Pagamento: entrada, saldo, vencimento configurado e "não é o pagamento".
await mount(<PaymentHow pkg={cat.packages[0]} balanceDue="2027-11-20" />);
assert.match(text(), /entrada de R\$\s?100,00/);
assert.match(text(), /saldo de R\$\s?200,00/);
assert.match(text(), /vencimento do saldo em 20\/11\/2027/);
assert.match(text(), /não é o pagamento/);

// "Não autorizo": confirmação antes, declaração/assinatura, registro e reconsideração.
boot.page = 'autorizacao';
await remount(<PublicForms />);
await pickStudent();
await click('Não autorizo');
assert.match(text(), /Confirmar: não autorizo/);
assert.match(text(), /NÃO autoriza a participação de Aluna Fictícia/);
let confirm = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
  (b) => b.textContent?.trim() === 'Confirmar: não autorizo',
)!;
assert(confirm.disabled, 'confirmação exige declaração e assinatura');
await value('decline_signature', 'Responsável Fictício');
await act(async () =>
  document.querySelector<HTMLInputElement>('[name="decline_responsible"]')!.click(),
);
await settle(5);
await click('Confirmar: não autorizo');
const declineCall = calls.find((c) => c.a === 'decline_authorization');
assert(declineCall, 'chamada decline_authorization');
assert.equal(declineCall.body.student_id, '42');
assert.match(text(), /Recusa registrada/);
assert.match(text(), /mudar de ideia/);

// Caminho padrão da autorização: reaproveita responsável/endereço, CPF visível.
calls.length = 0;
await remount(<PublicForms />);
await pickStudent();
await click('Continuar →');
assert(document.querySelector('[name="cpf"]'), 'CPF visível reaproveitando responsável');
assert(!document.querySelector('[name="guardian"]'), 'nome reaproveitado, sem redigitar');
assert(!document.querySelector('[name="whatsapp"]'), 'WhatsApp reaproveitado, sem redigitar');
await value('cpf', '52998224725');
await click('Continuar →');
assert(!document.querySelector('[name="street"]'), 'endereço reaproveitado, sem redigitar');
await click('Continuar →');
assert.match(text(), /o mesmo da inscrição/, 'revisão mostra reaproveitados');
assert(!document.querySelector('[name="consent"]'), 'condições vazias sem aceite');
await value('signature', 'Responsável Fictício');
await act(async () => document.querySelector<HTMLInputElement>('[name="responsible"]')!.click());
await settle(5);
await click('Autorizar participação');
const authCall = calls.find((c) => c.a === 'authorize');
assert(authCall, 'chamada authorize');
assert.equal(authCall.body.use_registered_guardian, '1');
assert.equal(authCall.body.use_registered_address, '1');
assert.equal(authCall.body.street, undefined);
assert.match(String(authCall.body.cpf), /529/);

// Contratação sem autorização: barrada na tela, com caminho para autorizar.
calls.length = 0;
boot.page = 'contratacao';
await remount(<PublicForms />);
await act(async () => document.querySelector<HTMLInputElement>('[name="package_id"]')!.click());
await settle(5);
assert.match(text(), /Como funciona o pagamento/);
await click('Continuar →');
await pickStudent();
assert.match(text(), /ainda não tem autorização do responsável/);
assert(document.querySelector('a[href*="autorizacao?season="]'), 'caminho para autorizar');
await click('Continuar →');
assert(document.querySelector('[name="cpf"]'), 'CPF visível na contratação sem CPF cadastrado');
await value('cpf', '52998224725');
await click('Continuar →');
await click('Continuar →');
assert.match(text(), /entrada de R\$\s?100,00/);
assert.match(text(), /vencimento do saldo em 20\/11\/2027/);
assert.match(text(), /Enviar não é pagar/);
await value('signature', 'Responsável Fictício');
await act(async () => document.querySelector<HTMLInputElement>('[name="responsible"]')!.click());
await settle(5);
await click('Contratar pacote');
assert(!calls.some((c) => c.a === 'contract'), 'contratação barrada na tela');
assert.match(text(), /primeiro o responsável precisa autorizar/);

// Link de pré-cadastro já concluído: "já feito, falta autorizar", sem formulário.
boot.page = 'inscricao';
preRow = { ...preRow, authorized: false };
await remount(<PublicForms />);
assert.match(text(), /Cadastro já feito — falta só autorizar/);
assert(document.querySelector('a[href*="autorizacao?season="]'));
assert(!document.querySelector('[name="name"]'), 'sem formulário de novo');
preRow = { ...preRow, authorized: true };
await remount(<PublicForms />);
assert.match(text(), /Já está tudo feito/);
assert.match(text(), /autorização do responsável já foi recebida/);

await act(async () => root.unmount());
console.log(
  'PASS guardian/photos: reaproveitamento com CPF visível, não autorizo com confirmação, contratação barrada sem autorização, pré-cadastro concluído, condições vazias e pagamento explicado.',
);
