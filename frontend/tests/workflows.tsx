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
const saved: any[] = [];
(globalThis as any).fetch = async (url: string, opts: any = {}) => {
  const action = new URL(url, 'https://test.invalid/').searchParams.get('action');
  let data: any = {};
  if (action === 'city_verify') data = { valid: true, city: 'Ferraz de Vasconcelos', uf: 'SP' };
  if (action === 'district_verify')
    data = { valid: true, district: 'Centro', verified_by: 'cadastro' };
  if (action === 'save_student') {
    saved.push(Object.fromEntries(opts.body));
    data = { id: saved.length };
  }
  return { ok: true, status: 200, json: async () => data };
};
const React = await import('react');
const { act } = React;
const { createRoot } = await import('react-dom/client');
const { StudentForm } = await import('../src/components/student-wizard');
const root = createRoot(document.getElementById('mount')!);
let updated = 0;
const catalog = {
  schools: [
    { id: 1, name: 'Escola A' },
    { id: 2, name: 'Escola B' },
  ],
  classes: [
    { id: 10, school_id: 1, name: '3º A' },
    { id: 11, school_id: 1, name: '3º B' },
    { id: 20, school_id: 2, name: '9º A' },
  ],
};
const settle = async () => {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
};
async function click(text: string) {
  const button = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
    (b) => !b.hidden && !b.closest('[hidden]') && b.textContent?.trim() === text,
  );
  assert(button, 'button ' + text);
  await act(async () => button!.click());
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
await act(async () =>
  root.render(
    <StudentForm
      row={{ school_id: 1, class_id: 10 }}
      catalog={catalog}
      onsite
      onClose={() => {}}
      onSaved={() => updated++}
    />,
  ),
);
await settle();
assert.match(document.body.textContent!, /Etapa 2 de 5/);
assert.equal(
  resolveControl(document.querySelector<HTMLSelectElement>('[name=class_id]')!).value,
  '10',
);
// Empty required data cannot advance or reach the server.
await click('Continuar');
assert.match(document.body.textContent!, /Etapa 2 de 5/);
assert.equal(saved.length, 0);
await value('name', 'Aluno Teste Um');
await value('whatsapp', '11999998888');
await act(async () => {
  await new Promise((r) => setTimeout(r, 420));
});
await value('email', 'aluno@example.test');
await click('Continuar');
assert.match(document.body.textContent!, /Etapa 3 de 5/);
await value('guardian_name', 'Maria Teste Silva');
await value('guardian_whatsapp', '11988887777');
await click('Continuar');
assert.match(document.body.textContent!, /Etapa 4 de 5/);
await value('city', 'Ferraz de Vasconcelos');
await value('district', 'Centro');
await value('street', 'Rua Um');
await value('number', '10');
await click('Continuar');
assert.match(document.body.textContent!, /Etapa 5 de 5/);
assert.match(document.querySelector('.student-wizard')!.textContent!, /Aluno Teste Um/);
await click('Salvar e cadastrar próximo');
assert.equal(saved.length, 1);
assert.equal(saved[0].school_id, '1');
assert.equal(saved[0].class_id, '10');
assert.equal(saved[0].guardian_name, 'Maria Teste Silva');
assert.equal(updated, 1);
assert.equal(document.querySelector<HTMLInputElement>('[name=name]')!.value, '');
assert.equal(document.querySelector<HTMLInputElement>('[name=guardian_name]')!.value, '');
assert.equal(document.querySelector<HTMLInputElement>('[name=street]')!.value, '');
assert.equal(
  resolveControl(document.querySelector<HTMLSelectElement>('[name=class_id]')!).value,
  '10',
);
assert.match(document.body.textContent!, /Etapa 2 de 5/);
await click('Alterar escola / turma');
await value('school_id', '2');
assert.equal(
  resolveControl(document.querySelector<HTMLSelectElement>('[name=class_id]')!).value,
  '',
);
await value('class_id', '20');
await click('Continuar');
assert.match(document.body.textContent!, /Escola B/);
assert.match(document.body.textContent!, /9º A/);
assert.deepEqual(JSON.parse(sessionStorage.getItem('react-onsite-2026')!), {
  school_id: '2',
  class_id: '20',
});
await act(async () => root.unmount());
console.log(
  'PASS React student workflow: required steps, guardian, address verification, exact payload, save-next clears all PII, retained scope, explicit school/class change.',
);
