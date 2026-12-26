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

const { readFileSync } = await import('node:fs');
const defaults = JSON.parse(
  readFileSync(new URL('../../server/defaults.json', import.meta.url), 'utf8'),
);
const { boot } = await import('../src/lib/api');
boot.home = defaults.home;
boot.home.gallery = Array.from({ length: 9 }, (_, i) => ({
  src: `assets/home/momento-${i}.jpg`,
  alt: `Foto ${i}`,
}));
boot.universityEnabled = false;
boot.publicLayout = { blocks: {}, extra: [] };
const { Home } = await import('../src/public-home');
const root = createRoot(document.getElementById('mount')!);
await act(async () => root.render(<Home />));
assert.equal(document.querySelectorAll('h1').length, 1);
assert.equal(document.querySelectorAll('.sl-home-path').length, 3);
assert.equal(document.querySelectorAll('.native-moment-gallery figure').length, 6);
assert.equal(document.querySelectorAll('.institutional-study').length, 1);
assert(document.querySelector('a[href="formatura"]'));
assert(document.querySelector('a[href="fejef"]'));
assert(!document.querySelector('a[href="universitarios"]'));
assert(!document.querySelector<HTMLDetailsElement>('.sl-home-story-more')!.open);
assert(
  document
    .querySelector('.sl-home-story-more')!
    .textContent!.includes(defaults.home.institutional_history),
);
const more = document.querySelector<HTMLButtonElement>('.sl-photo-gallery__toggle')!;
await act(async () => more.click());
assert.equal(document.querySelectorAll('.native-moment-gallery figure').length, 9);
await act(async () => more.click());
assert.equal(document.querySelectorAll('.native-moment-gallery figure').length, 6);
const menu = document.querySelector<HTMLButtonElement>('.site-menu-toggle')!;
await act(async () => menu.click());
assert.equal(menu.getAttribute('aria-expanded'), 'true');
await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
assert.equal(menu.getAttribute('aria-expanded'), 'false');
boot.publicLayout.blocks['institutional-projects'] = { visible: false };
await act(async () => root.render(<Home key="hidden" />));
assert(!document.querySelector('#iniciativas'));
assert(document.querySelector('#sobre'));
await act(async () => root.unmount());
console.log(
  'PASS editorial home: project paths, disabled study access, compact/expanded gallery, story preservation, mobile menu and block visibility.',
);
