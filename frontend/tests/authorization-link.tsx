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
const { AuthorizationLink } = await import('../src/components/authorization-link');
const root = createRoot(document.getElementById('mount')!);
const calls: string[] = [];
let saved = false;
const student = {
  id: 10,
  name: 'Aluna fictícia',
  school_name: 'Escola teste',
  class_name: '3 A',
  whatsapp: '11999991234',
};
(globalThis as any).fetch = async (url: any) => {
  const action = new URL(url, 'https://test.invalid').searchParams.get('action')!;
  calls.push(action);
  return {
    ok: true,
    json: async () =>
      action === 'list'
        ? { rows: [student] }
        : action === 'authorization_link_preview'
          ? { student, digest: 'preview-digest' }
          : { message: 'Confirmado' },
  };
};
const wait = async (ms = 40) =>
  act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
const button = (text: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;
const click = async (element: Element) => {
  assert.ok(element);
  await act(async () => (element as HTMLElement).click());
  await wait();
};
await act(async () =>
  root.render(
    <AuthorizationLink
      row={{
        id: 2,
        guardian: 'Responsável fictício',
        original_student_name: 'Aluna fictícia',
        original_school_name: 'Escola teste',
        original_class_name: '3 A',
      }}
      onSaved={() => {
        saved = true;
      }}
    />,
  ),
);
await wait(400);
assert.equal(button('Conferir e vincular').disabled, true);
await click(document.querySelector('input[type=radio]')!);
await click(button('Conferir e vincular'));
assert.ok(calls.includes('authorization_link_preview'));
assert.ok(!calls.includes('authorization_link_apply'));
assert.match(document.body.textContent!, /Escola teste/);
await click(button('Confirmar vínculo'));
assert.ok(calls.includes('authorization_link_apply'));
assert.equal(saved, true);
await act(async () => root.unmount());
console.log(
  'PASS historical authorization UI: original context, explicit student selection, server preview and confirmation before linking.',
);
