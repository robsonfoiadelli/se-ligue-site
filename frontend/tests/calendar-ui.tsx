import { resolveControl } from './control';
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

let events: any[] = [],
  posts: any[] = [];
const catalog = { schools: [{ id: 7, name: 'Escola Teste' }] };
(globalThis as any).fetch = async (url: string, opts: any = {}) => {
  const action = new URL(url, location.href).searchParams.get('action');
  let data: any = {};
  if (action === 'graduation_calendar_list') data = { events };
  else {
    const f = Object.fromEntries(opts.body);
    posts.push({ action, ...f });
    if (action === 'graduation_calendar_save') {
      const item = {
        ...JSON.parse(String(f.data)),
        id: f.id || 'a'.repeat(32),
        revision: Number(f.revision || 0) + 1,
        school_name: 'Escola Teste',
      };
      events = [item];
      data = { message: 'Salva', event: item };
    } else {
      events = [];
      data = { message: 'Excluída' };
    }
  }
  return { ok: true, json: async () => data };
};
const React = await import('react'),
  { act } = React,
  { createRoot } = await import('react-dom/client'),
  { GraduationCalendar } = await import('../src/components/graduation-calendar');
const root = createRoot(document.getElementById('mount')!);
async function settle() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 25));
  });
}
async function click(text: string) {
  const b = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.textContent?.trim() === text,
  );
  assert(b, text);
  await act(async () => b.click());
  await settle();
}
async function field(id: string, v: string) {
  let e = document.getElementById(id) as HTMLInputElement;
  assert(e, id);
  e = resolveControl(e);
  const proto =
    e.tagName === 'SELECT'
      ? dom.window.HTMLSelectElement.prototype
      : dom.window.HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(e, v);
    e.dispatchEvent(
      new dom.window.Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
    );
  });
}
await act(async () =>
  root.render(<GraduationCalendar catalog={catalog} can={() => true} notify={() => {}} />),
);
await settle();
await click('Adicionar atividade');
await field('activity-title', 'Visita de teste');
await field('activity-school', '7');
await field('activity-type', 'visit');
await click('Salvar atividade');
assert.equal(posts.length, 1);
assert.equal(JSON.parse(posts[0].data).school_id, '7');
assert(!document.querySelector('[role=dialog]'));
await click('Lista');
const card = [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
  b.textContent?.includes('Visita de teste'),
);
assert(card);
await act(async () => card.click());
await settle();
await field('activity-state', 'done');
await click('Salvar atividade');
assert.equal(JSON.parse(posts[1].data).status, 'done');
assert.equal(posts[1].revision, '1');
const again = [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
  b.textContent?.includes('Visita de teste'),
)!;
await act(async () => again.click());
await settle();
await click('Excluir atividade');
assert(document.body.textContent?.includes('Excluir esta atividade do calendário?'));
await click('Excluir atividade');
assert.equal(posts[2].action, 'graduation_calendar_delete');
assert.equal(events.length, 0);
await act(async () =>
  root.render(<GraduationCalendar catalog={catalog} can={() => false} notify={() => {}} />),
);
await settle();
assert(
  ![...document.querySelectorAll('button')].some((b) =>
    b.textContent?.includes('Adicionar atividade'),
  ),
);
await act(async () => root.unmount());
console.log(
  'PASS calendar UI create, edit/status, revision payload, confirmation/delete, refresh and read-only controls.',
);
