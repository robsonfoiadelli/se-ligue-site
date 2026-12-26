import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import seed from '../src/study-seed.json';
const dom = new JSDOM(
  '<!doctype html><html><body><script id="react-bootstrap" type="application/json">{"csrf":"test","season":2026,"user":{"role":"admin"}}</script><div id="mount"></div></body></html>',
  { url: 'https://test.invalid/universitarios.php', pretendToBeVisual: true },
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
const React = await import('react'),
  { act } = React,
  { createRoot } = await import('react-dom/client'),
  { StudyApp } = await import('../src/study-app'),
  { STUDY_KEY } = await import('../src/lib/study');
const config = {
    enabled: true,
    title: 'AprovaQuest',
    intro: 'Estudo no seu ritmo.',
    content: seed,
  },
  root = createRoot(document.getElementById('mount')!);
const settle = async (ms = 25) =>
  act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
async function click(text: string) {
  const b = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => !b.disabled && b.textContent?.trim() === text,
  );
  assert(b, text);
  await act(async () => b.click());
  await settle();
}
async function value(el: HTMLInputElement | HTMLTextAreaElement, text: string) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? dom.window.HTMLTextAreaElement.prototype
      : dom.window.HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, text);
    el.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
}
await act(async () => root.render(<StudyApp config={config} />));
await settle();
assert.match(document.body.textContent!, /0 XP/);
assert(!document.body.textContent!.includes('Camila'));
const start = [...document.querySelectorAll<HTMLButtonElement>('button')].filter((b) =>
  b.textContent?.includes('Começar etapa'),
);
assert(start[0] && !start[0].disabled && start[1].disabled);
await act(async () => start[0].click());
await settle();
assert(
  [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
    b.textContent?.includes('Conferir resposta'),
  )!.disabled,
);
for (let i = 0; i < seed.stages[0].questions.length; i++) {
  const radios = document.querySelectorAll<HTMLButtonElement>('[role=radio]');
  await act(async () => radios[seed.stages[0].questions[i].answer].click());
  await click('Conferir resposta');
  assert.match(document.body.textContent!, /Resposta correta!/);
  assert(document.body.textContent!.includes(seed.stages[0].questions[i].explanation));
  await click(i === seed.stages[0].questions.length - 1 ? 'Concluir etapa' : 'Próxima questão');
}
await click('Continuar jornada');
const stored = JSON.parse(localStorage.getItem(STUDY_KEY)!);
assert.equal(stored.completed.length, 1);
assert.equal(stored.streak, 1);
await click('Missões');
assert.match(document.body.textContent!, /Explore a trilha/);
await click('Resgatar recompensa');
assert(JSON.parse(localStorage.getItem(STUDY_KEY)!).claimed.includes('stage'));
await click('Foco e escrita');
const text = document.querySelector<HTMLTextAreaElement>('textarea')!;
await value(text, 'Minha tese desenvolvida em um parágrafo consistente. '.repeat(4));
assert(JSON.parse(localStorage.getItem(STUDY_KEY)!).drafts.r1);
await click('Salvar texto no histórico');
assert.equal(JSON.parse(localStorage.getItem(STUDY_KEY)!).essays.length, 1);
const before = JSON.parse(localStorage.getItem(STUDY_KEY)!).xp;
await click('Iniciar foco');
const actualNow = Date.now,
  elapsed = actualNow() + 16 * 60 * 1000;
Date.now = () => elapsed;
await settle(600);
Date.now = actualNow;
assert.equal(JSON.parse(localStorage.getItem(STUDY_KEY)!).focusTotal, 1);
assert.equal(JSON.parse(localStorage.getItem(STUDY_KEY)!).xp, before + 50);
await click('Conquistas');
assert.match(document.body.textContent!, /Lojinha de estudo/);
assert.match(document.body.textContent!, /Sem ranking simulado/);
const calls: any[] = [];
(globalThis as any).fetch = async (url: string, opts: any = {}) => {
  const a = new URL(url, location.href).searchParams.get('action');
  calls.push({ a, body: opts.body ? Object.fromEntries(opts.body) : {} });
  return {
    ok: true,
    status: 200,
    json: async () =>
      a === 'university_admin'
        ? { config, revision: 'study-rev' }
        : { message: 'Salvo', revision: 'study-rev-2' },
  };
};
const { UniversityAdmin } = await import('../src/components/university-admin');
await act(async () => root.render(<UniversityAdmin notify={() => {}} />));
await settle();
const name = [...document.querySelectorAll<HTMLLabelElement>('label')]
  .find((l) => l.textContent?.startsWith('Nome da ferramenta'))!
  .querySelector('input')!;
await value(name, 'Estudos Se Ligue');
await click('Salvar e publicar ferramenta');
const saved = calls.find((c) => c.a === 'university_save');
assert(saved);
assert.equal(JSON.parse(saved.body.data).title, 'Estudos Se Ligue');
assert.equal(saved.body.revision, 'study-rev');
assert.equal(JSON.parse(saved.body.data).content.stages.length, 5);
await act(async () => root.unmount());
console.log(
  'PASS study UI: real zero-start progress, locks, quiz feedback/persistence, mission claim, autosaved essay/history, elapsed focus reward, personal-only achievements and native admin publish payload.',
);
