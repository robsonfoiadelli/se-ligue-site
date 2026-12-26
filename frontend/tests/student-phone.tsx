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

const React = await import('react'),
  { act } = React;
const { createRoot } = await import('react-dom/client');
const { StudentPhoneField } = await import('../src/components/student-phone');
const { TableRow, Table, TableBody, TableCell } = await import('../src/components/ui/table');
const { PublicWizard } = await import('../src/public-forms');
const { Records } = await import('../src/components/records');
const root = createRoot(document.getElementById('mount')!);
(globalThis as any).location = dom.window.location;
const requests: any[] = [],
  queries: any[] = [];
let fail = false;
let oldReply: any;
(globalThis as any).fetch = async (url: string) => {
  const u = new URL(url, 'https://test.invalid/'),
    a = u.searchParams.get('action');
  requests.push(Object.fromEntries(u.searchParams));
  let result: any = {};
  if (a === 'student_phone_check') {
    const phone = u.searchParams.get('whatsapp');
    queries.push(Object.fromEntries(u.searchParams));
    if (phone === '11988887777') await new Promise((r) => (oldReply = r));
    if (fail) throw Error('offline');
    result = {
      exists: phone === '11999998888',
      message:
        phone === '11999998888'
          ? 'Já existe uma inscrição de um aluno chamado João Teste com este WhatsApp. Se for você, pode ficar tranquilo: já recebemos sua inscrição.'
          : '',
    };
  }
  if (a === 'list')
    result = {
      rows: [
        {
          id: 1,
          name: 'Aluno autorizado',
          authorized: 1,
          status: 'inscrito',
          whatsapp: '11911112222',
        },
        { id: 2, name: 'Aluno pendente', authorized: 0, status: 'inscrito' },
      ],
      total: 2,
      page: 1,
      pages: 1,
    };
  if (a === 'tags_list') result = { tags: [] };
  return { ok: true, status: 200, json: async () => result };
};
async function wait(ms = 40) {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}
async function render(node: any) {
  await act(async () => root.render(node));
  await wait();
}
async function phone(v: string) {
  const e = document.querySelector<HTMLInputElement>('[name=whatsapp]')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!.call(
      e,
      v,
    );
    e.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
}
const input = () => document.querySelector<HTMLInputElement>('[name=whatsapp]')!;
const next = async () => {
  await act(async () =>
    Array.from(document.querySelectorAll('button'))
      .find((b) => b.textContent === 'Continuar →')!
      .click(),
  );
  await wait();
};
await render(
  <PublicWizard
    steps={[
      { title: 'Aluno', body: <StudentPhoneField /> },
      { title: 'Seguinte', body: <p>Segunda etapa</p> },
    ]}
    onSubmit={() => {}}
  />,
);
await phone('11999');
await wait(400);
assert.equal(queries.length, 0, 'no incomplete phone lookup');
await phone('11999998888');
await next();
assert.match(
  document.querySelector('.public-wizard-progress')!.textContent!,
  /Etapa 1/,
  'pending lookup prevents advancing',
);
await wait(420);
assert.match(document.getElementById('student-phone-feedback')!.textContent!, /João Teste/);
assert(!input().checkValidity(), 'duplicate blocks next');
await next();
assert.match(document.querySelector('.public-wizard-progress')!.textContent!, /Etapa 1/);
await phone('11988887777');
await wait(400);
await phone('11911112222');
await wait(400);
await act(async () => oldReply());
await wait();
assert.equal(input().validationMessage, '', 'late old response ignored');
assert(!document.getElementById('student-phone-feedback')!.textContent);
await next();
assert.match(document.querySelector('.public-wizard-progress')!.textContent!, /Etapa 2/);
await render(<StudentPhoneField key="edit" value="+55 (11) 91111-2222" excludeId={7} />);
await wait(420);
assert.equal(input().value, '(11) 91111-2222');
assert.equal(queries.at(-1).exclude_id, '7');
fail = true;
await phone('11922223333');
await wait(420);
assert(!input().checkValidity(), 'network failure cannot bypass validation');
assert.match(document.getElementById('student-phone-feedback')!.textContent!, /Não foi possível/);
fail = false;
await act(async () =>
  document.querySelector<HTMLButtonElement>('#student-phone-feedback button')!.click(),
);
await wait(420);
assert(input().checkValidity(), 'retry recovers');
let opened = 0,
  action = 0;
await render(
  <Table>
    <TableBody>
      <TableRow onOpen={() => opened++}>
        <TableCell>Nome</TableCell>
        <TableCell>
          <button onClick={() => action++}>Editar</button>
          <input type="checkbox" />
          <a href="#whatsapp">WhatsApp</a>
        </TableCell>
      </TableRow>
    </TableBody>
  </Table>,
);
const row = document.querySelector('tbody tr')!;
await act(async () => {
  document.querySelector<HTMLButtonElement>('tbody button')!.click();
  document.querySelector<HTMLInputElement>('tbody input')!.click();
  document.querySelector<HTMLAnchorElement>('tbody a')!.click();
});
assert.equal(opened, 0, 'nested actions do not open row');
assert.equal(action, 1);
await act(async () => {
  row.querySelector('td')!.click();
  row.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  row.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: ' ', bubbles: true }));
});
assert.equal(opened, 3, 'mouse, Enter and Space open details');
await render(
  <Records
    kind="students"
    catalog={{ schools: [], classes: [] }}
    can={() => false}
    notify={() => {}}
  />,
);
assert.match(document.querySelector('tbody')!.textContent!, /Autorizado/);
assert.match(document.querySelector('tbody')!.textContent!, /Não autorizado/);
assert(
  !document.querySelector('tbody')!.textContent!.includes('inscrito'),
  'registration status replaced',
);
assert(
  !Array.from(document.querySelectorAll('tbody button')).some((b) => b.textContent === 'Detalhes'),
);
assert.equal(document.querySelectorAll('tbody [data-row-open]').length, 2);
// Search terms reach list and export in each requested context.
async function search(label: string, value: string) {
  const e = document.querySelector<HTMLInputElement>(`[aria-label="${label}"]`)!;
  assert(e, label);
  await act(async () => {
    Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!.call(
      e,
      value,
    );
    e.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
  await wait(420);
}
assert(document.querySelector('tbody td .bg-emerald-50'));
assert(document.querySelector('tbody td .bg-rose-50'));
await search('Buscar aluno por nome ou WhatsApp', '(11) 99999-8888');
assert.equal(requests.filter((r) => r.action === 'list').at(-1).q, '(11) 99999-8888');
assert(
  document
    .querySelector<HTMLAnchorElement>('a[href*="action=export"]')!
    .href.includes('q=%2811%29+99999-8888'),
);
await render(
  <Records
    key="guests"
    kind="guests"
    catalog={{ schools: [], classes: [] }}
    can={() => false}
    notify={() => {}}
  />,
);
await search('Buscar convidado ou aluno por nome ou WhatsApp', '11988887777');
assert.equal(requests.filter((r) => r.action === 'list').at(-1).kind, 'guests');
assert.equal(requests.filter((r) => r.action === 'list').at(-1).q, '11988887777');
const { Operations } = await import('../src/components/operations');
await render(
  <Operations
    mode="authorizations"
    catalog={{ schools: [], classes: [] }}
    can={() => false}
    notify={() => {}}
  />,
);
await search('Buscar autorização por aluno, responsável ou WhatsApp', 'Maria Responsável');
assert.equal(requests.filter((r) => r.action === 'list').at(-1).kind, 'authorizations');
assert.equal(requests.filter((r) => r.action === 'list').at(-1).q, 'Maria Responsável');
await act(async () => root.unmount());
console.log(
  'PASS phone UI: early duplicate, pending/incomplete block, stale response, country prefix, edit exclusion, offline/retry; table mouse/keyboard, isolated actions and authorization badges.',
);
