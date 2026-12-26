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
const { SchoolNotes } = await import('../src/components/school-notes');
const { Schools } = await import('../src/components/schools');
const { schoolRoute, schoolActivityHref } = await import('../src/lib/school-workspace');
const { writeStored } = await import('../src/lib/panel-state');
const { setSeason } = await import('../src/lib/api');
const root = createRoot(document.getElementById('mount')!);
const calls: any[] = [],
  history: any[] = [];
let notes: any[] = [],
  conflict = false;
const school = { id: 1, name: 'Escola Teste', hidden: 0 },
  catalog = { schools: [school], classes: [{ id: 11, school_id: 1, name: '3º A' }] },
  event = {
    id: 'c'.repeat(32),
    title: 'Reunião de pais',
    start: '2026-12-02',
    end: '2026-12-02',
    agenda_day: '2026-12-02',
    time: '19:00',
    type: 'parents',
    status: 'planned',
    location: 'Pátio',
    school_id: 1,
    school_name: 'Escola Teste',
  };
(globalThis as any).fetch = async (url: any, opts: any = {}) => {
  const u = new URL(url, location.href),
    a = u.searchParams.get('action'),
    p = opts.body ? Object.fromEntries(opts.body) : {},
    q = Object.fromEntries(u.searchParams);
  calls.push({ a, p, q });
  let d: any = { message: 'Atualizado.' };
  if (a === 'school_notes_list') {
    const rows = notes.filter(
      (n) =>
        (n.removed_at ? 'removed' : 'active') === (q.state || 'active') &&
        (!q.q || n.body.includes(q.q)),
    );
    d = {
      rows,
      total: rows.length,
      page: 1,
      pages: 1,
      active: notes.filter((n) => !n.removed_at).length,
      removed: notes.filter((n) => n.removed_at).length,
    };
  }
  if (a === 'school_note_save') {
    if (conflict)
      return new Response(
        JSON.stringify({ error: 'Esta anotação mudou. Atualize antes de salvar.' }),
        { status: 409 },
      );
    assert(!('created_by' in p));
    assert(/^[a-f0-9]{32}$/.test(p.id as string));
    let n = notes.find((n) => n.id === p.id),
      created = !n;
    if (!n) {
      n = {
        id: p.id,
        created_at: '2026-11-17 08:00:00',
        created_by: { id: 7, name: 'Autora original' },
        removed_at: '',
        revision: 0,
      };
      notes.push(n);
    }
    assert.equal(Number(p.revision), n.revision);
    n.body = p.body;
    n.revision++;
    n.updated_at = '2026-11-17 09:00:00';
    n.updated_by = { id: 8, name: 'Editora atual' };
    history.push({
      note_id: n.id,
      revision: n.revision,
      action: created ? 'created' : 'edited',
      at: n.updated_at,
      actor: n.updated_by,
    });
    d = { message: 'Salva.', note: n };
  }
  if (a === 'school_note_remove' || a === 'school_note_restore') {
    const n = notes.find((n) => n.id === p.id);
    assert.equal(Number(p.revision), n.revision);
    n.revision++;
    n.removed_at = a === 'school_note_remove' ? '2026-11-17 10:00:00' : '';
    n.updated_at = '2026-11-17 10:00:00';
    history.push({
      note_id: n.id,
      revision: n.revision,
      action: a === 'school_note_remove' ? 'removed' : 'restored',
      at: n.updated_at,
      actor: { id: 8, name: 'Editora atual' },
    });
    d = { note: n, message: 'Atualizada.' };
  }
  if (a === 'school_note_history') {
    const rows = history.filter((h) => h.note_id === q.id).reverse();
    d = { rows, total: rows.length, page: 1, pages: 1 };
  }
  if (a === 'school_detail')
    d = {
      school,
      classes: catalog.classes.map((c) => ({ ...c, students: 3, authorized: 2 })),
      totals: { students: 3, authorized: 2, pending: 1 },
      students_visible: true,
      authorization_visible: true,
    };
  if (a === 'school_activity_summary')
    d = {
      next: event,
      last_done: {
        ...event,
        id: 'd'.repeat(32),
        title: 'Visita realizada',
        start: '2026-11-16',
        end: '2026-11-16',
        agenda_day: '2026-11-16',
        status: 'done',
      },
      overdue: 1,
      overdue_day: '2026-11-10',
      today: '2026-11-17',
    };
  if (a === 'graduation_calendar_list') d = { events: [event] };
  return new Response(JSON.stringify(d), { headers: { 'Content-Type': 'application/json' } });
};
const wait = async () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 30));
  });
async function render(n: any) {
  await act(async () => root.render(n));
  await wait();
}
async function button(t: string) {
  const e = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (e) => e.textContent?.trim() === t,
  );
  assert(e, t);
  await act(async () => e.click());
  await wait();
}
async function fill(s: string, v: string) {
  let e = document.querySelector<any>(s);
  assert(e, s);
  e = resolveControl(e);
  const proto =
    e.tagName === 'SELECT'
      ? dom.window.HTMLSelectElement.prototype
      : e.tagName === 'TEXTAREA'
        ? dom.window.HTMLTextAreaElement.prototype
        : dom.window.HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(e, v);
    e.dispatchEvent(
      new dom.window.Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
    );
  });
  await wait();
}
async function options() {
  await act(async () => {
    const d = document.querySelector<HTMLDetailsElement>('article details')!;
    if (!d.open) d.querySelector('summary')!.click();
  });
}
await render(<SchoolNotes school={school} can={() => true} notify={() => {}} />);
assert(document.body.textContent?.includes('Nenhuma anotação cadastrada'));
await button('Adicionar anotação');
await fill('textarea', ' ');
assert(
  [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.textContent === 'Salvar',
  )!.disabled,
);
await fill('textarea', 'Combinado com a coordenação.');
await button('Salvar');
assert.equal(notes.length, 1);
assert(document.body.textContent?.includes('Autora original'));
assert(!document.querySelector('[role=dialog]'));
await options();
await button('Editar anotação');
await fill('textarea', 'Não perder em conflito.');
conflict = true;
await button('Salvar');
assert.equal(
  document.querySelector<HTMLTextAreaElement>('textarea')!.value,
  'Não perder em conflito.',
);
assert(document.body.textContent?.includes('Esta anotação mudou'));
await button('Cancelar');
await button('Confirmar');
conflict = false;
await options();
await button('Editar anotação');
await fill('textarea', 'Reunião alinhada para dezembro.');
await button('Salvar');
assert.equal(notes[0].revision, 2);
assert(document.body.textContent?.includes('Última alteração por Editora atual'));
await options();
await button('Remover anotação');
assert(!calls.some((c) => c.a === 'school_note_remove'));
await button('Confirmar');
assert(notes[0].removed_at);
assert(!document.querySelector('article'));
await fill('[aria-label="Situação das anotações"]', 'removed');
await button('Restaurar anotação');
assert.equal(
  resolveControl(
    document.querySelector<HTMLSelectElement>('[aria-label="Situação das anotações"]')!,
  ).value,
  'active',
);
assert(!notes[0].removed_at);
const mutations = () =>
  calls.filter((c) =>
    ['school_note_save', 'school_note_remove', 'school_note_restore'].includes(c.a),
  ).length;
const count = mutations();
await button('Histórico de alterações');
assert(document.body.textContent?.includes('Restaurou a anotação'));
assert(document.body.textContent?.includes('versão 4'));
assert.equal(mutations(), count);
await button('Fechar');
await render(null);
await render(<SchoolNotes school={school} can={(m: string, w: boolean) => !w} notify={() => {}} />);
assert(
  ![...document.querySelectorAll('button')].some((b) => b.textContent === 'Adicionar anotação'),
);
assert(!document.querySelector('article details'));
await button('Histórico de alterações');
await button('Fechar');
assert(schoolRoute('#schools/1/notes').tab === 'notes');
assert(schoolRoute('#schools/1/agenda?date=2026-02-31').invalid);
assert(schoolRoute('#schools/1/agenda?date=2026-12-02&activity=bad').invalid);
assert.equal(schoolRoute(schoolActivityHref(1, '2026-12-02', event.id)).activity, event.id);
writeStored('calendar:1:filters', { school_id: '1', type: 'photos', status: 'cancelled' });
await render(null);
await act(async () => {
  location.hash = '#schools/1/summary';
});
await render(<Schools catalog={catalog} can={() => true} onChange={() => {}} notify={() => {}} />);
assert(document.body.textContent?.includes('Última atividade realizada'));
const next = [...document.querySelectorAll<HTMLAnchorElement>('a')].find(
  (a) => a.textContent?.trim() === 'Ver na agenda',
)!;
assert(next);
await act(async () => next.click());
await wait();
assert(location.hash.includes('date=2026-12-02'));
const query = calls.filter((c) => c.a === 'graduation_calendar_list').at(-1).q;
assert.equal(query.from, '2026-12-02');
assert.equal(query.to, '2026-12-02');
assert.equal(query.school_id, '1');
assert.equal(query.type, '');
assert.equal(query.status, '');
assert(document.body.textContent?.includes('Atividade selecionada: Reunião de pais'));
assert(document.querySelector('.ring-sky-500'));
await render(null);
setSeason(2025);
await render(<SchoolNotes school={school} can={() => true} notify={() => {}} />);
assert.equal(calls.filter((c) => c.a === 'school_notes_list').at(-1).q.season, '2025');
await act(async () => root.unmount());
console.log(
  'PASS school follow-up UI: notes, server authors, conflict preserves edits, guarded discard, remove/restore, read-only history, permissions, season scope and calendar deep links overriding stale filters with activity highlight.',
);
