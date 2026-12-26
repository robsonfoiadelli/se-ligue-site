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
const { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } =
  await import('../src/components/ui/table');
const { Button } = await import('../src/components/ui/button');
const root = createRoot(document.getElementById('mount')!);
let edits = 0,
  opens = 0;
await act(async () =>
  root.render(
    <>
      <Button>Salvar formulário</Button>
      <Table preferencesKey="icons-test">
        <TableHeader>
          <TableRow>
            <TableHead>Nome</TableHead>
            <>
              <TableHead>Escola</TableHead>
              <TableHead>Turma</TableHead>
            </>
            <TableHead>Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow onOpen={() => opens++}>
            <TableCell>Aluna teste</TableCell>
            <>
              <TableCell>Escola teste</TableCell>
              <TableCell>3 A</TableCell>
            </>
            <TableCell>
              <div>
                <Button onClick={() => edits++}>Editar</Button>
                <Button variant="destructive" disabled aria-label="Excluir contato de teste">
                  Excluir
                </Button>
                <Button asChild>
                  <a href="/fixture.pdf" download>
                    Baixar PDF
                  </a>
                </Button>
              </div>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </>,
  ),
);
const edit = document.querySelector<HTMLButtonElement>('button[aria-label="Editar"]')!;
assert.ok(edit.querySelector('svg'));
assert.equal(edit.title, 'Editar');
assert.ok(edit.querySelector('span.sr-only'));
assert.equal(edit.textContent, 'Editar');
await act(async () => edit.click());
assert.equal(edits, 1);
assert.equal(opens, 0);
assert.equal(
  document.querySelector<HTMLButtonElement>('[aria-label="Excluir contato de teste"]')!.disabled,
  true,
);
const download = document.querySelector<HTMLAnchorElement>('a[aria-label="Baixar PDF"]')!;
assert.equal(download.getAttribute('href'), '/fixture.pdf');
assert.ok(download.hasAttribute('download'));
assert.ok(download.querySelector('svg'));
assert.equal(
  document.querySelector('button[aria-label="Salvar formulário"]'),
  null,
  'non-table actions retain their visible labels',
);
assert.equal(
  document.querySelectorAll('tbody [data-icon-action]').length,
  3,
  'fragment columns retain action-column alignment',
);
await act(async () =>
  root.render(
    <Table preferencesKey="authorization-default-test" defaultHiddenLabels={['Conferência']}>
      <TableHeader>
        <TableRow>
          <TableHead>Aluno</TableHead>
          <TableHead>Conferência</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>Exemplo</TableCell>
          <TableCell>Conferir vínculo</TableCell>
        </TableRow>
      </TableBody>
    </Table>,
  ),
);
assert.equal(document.querySelectorAll('tbody td')[1].hasAttribute('hidden'), true);
const visibility = [...document.querySelectorAll('label')]
  .find((v) => v.textContent?.includes('Conferência'))!
  .querySelector('input')!;
await act(async () => visibility.click());
assert.equal(document.querySelectorAll('tbody td')[1].hasAttribute('hidden'), false);
await act(async () => root.unmount());
console.log(
  'PASS table action icons: column scoping, fragment alignment, labels/tooltips, disabled state, links/downloads and isolated row callbacks.',
);
