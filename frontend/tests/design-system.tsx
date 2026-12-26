import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
const dom = new JSDOM(
  '<!doctype html><html><body><script id="react-bootstrap" type="application/json">{"csrf":"test-csrf","page":"cadastro","brand":"Se Ligue","auth":{}}</script><div id="mount"></div></body></html>',
  { url: 'http://localhost:3000', pretendToBeVisual: true },
);
for (const key of [
  'window',
  'document',
  'navigator',
  'HTMLElement',
  'HTMLInputElement',
  'HTMLSelectElement',
  'HTMLFormElement',
  'Element',
  'Node',
  'NodeFilter',
  'MutationObserver',
  'DocumentFragment',
  'Event',
  'CustomEvent',
  'KeyboardEvent',
  'MouseEvent',
  'getComputedStyle',
])
  Object.defineProperty(globalThis, key, { value: (dom.window as any)[key], configurable: true });
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as any).requestAnimationFrame = (f: any) => setTimeout(f, 0);
(globalThis as any).cancelAnimationFrame = clearTimeout;
(dom.window.HTMLElement.prototype as any).scrollIntoView = () => {};
(dom.window.HTMLElement.prototype as any).hasPointerCapture = () => false;
(dom.window.HTMLElement.prototype as any).setPointerCapture = () => {};
(dom.window.HTMLElement.prototype as any).releasePointerCapture = () => {};
const React = await import('react'),
  { act } = React,
  { createRoot } = await import('react-dom/client');
const { PanelSelect } = await import('../src/components/ui/panel-select');
const root = createRoot(document.getElementById('mount')!);
let submitted = false;
await act(async () =>
  root.render(
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submitted = true;
      }}
    >
      <label>
        Escola
        <PanelSelect name="school" defaultValue="" required>
          <option value="" disabled>
            Selecione
          </option>
          <option value="1">Escola teste</option>
          <option value="2" disabled>
            Escola indisponível
          </option>
        </PanelSelect>
      </label>
      <button type="submit">Enviar</button>
      <button type="reset">Limpar</button>
    </form>,
  ),
);
const form = document.querySelector('form')!,
  trigger = document.querySelector<HTMLButtonElement>('[role=combobox]')!;
await act(async () => form.requestSubmit());
assert.equal(submitted, false);
assert.ok(document.querySelector('[role=alert]')?.textContent?.includes('Selecione uma opção'));
assert.equal(trigger.getAttribute('aria-invalid'), 'true');
assert.equal(document.activeElement, trigger);
await act(async () =>
  trigger.dispatchEvent(
    new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
  ),
);
const option = [...document.querySelectorAll<HTMLElement>('[role=option]')].find(
  (x) => x.textContent === 'Escola teste',
)!;
assert.ok(option);
assert.equal(
  document.querySelector('[data-disabled][role=option]')?.getAttribute('aria-disabled'),
  'true',
);
await act(async () => option.click());
assert.equal(new dom.window.FormData(form).get('school'), '1');
assert.notEqual(trigger.getAttribute('aria-invalid'), 'true');
await act(async () => form.requestSubmit());
assert.equal(submitted, true);
await act(async () => form.reset());
assert.equal(new dom.window.FormData(form).get('school'), '');
await act(async () => root.unmount());
// Access screens use three fields only; there is no installation token to enter.
const { AccessPage } = await import('../src/components/access-page');
const accessRoot = createRoot(document.getElementById('mount')!);
await act(async () => accessRoot.render(<AccessPage />));
assert.deepEqual(
  [...document.querySelectorAll('input:not([type=hidden])')].map((x) => x.getAttribute('name')),
  ['name', 'email', 'password'],
);
assert.equal(document.querySelector('[name=setup_token]'), null);
assert.equal(document.body.dataset.surface, 'access');
assert.equal(document.querySelector<HTMLInputElement>('[name=password]')?.minLength, 12);
await act(async () =>
  document.querySelector<HTMLButtonElement>('[aria-label="Mostrar senha"]')!.click(),
);
assert.equal(document.querySelector('[name=password]')?.getAttribute('type'), 'text');
await act(async () => accessRoot.unmount());
console.log(
  'PASS design system: custom selector, disabled items, required validation, focus, FormData, reset and token-free first access.',
);
