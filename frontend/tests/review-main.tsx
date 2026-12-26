/** Isolated, synthetic UI review. No authentication or production API access. */
import React from 'react';
import { createRoot } from 'react-dom/client';
import '../src/index.css';
import '../src/panel-design.css';
async function startReview() {
  document.body.dataset.surface = 'panel';
  const realFetch = window.fetch.bind(window);
  const fixtures = await (
    await realFetch('assets/review/fixtures.json', { cache: 'no-store' })
  ).json();
  window.fetch = async (input, init) => {
    const url = new URL(String(input), location.href),
      action = url.searchParams.get('action') || '';
    if (init?.method === 'POST')
      return new Response(
        JSON.stringify({ error: 'Modo de revisão: nenhuma gravação é permitida.' }),
        { status: 403 },
      );
    const key =
      action === 'list'
        ? action + ':' + url.searchParams.get('kind')
        : action === 'student_detail' || action === 'student_progress'
          ? action + ':' + (url.searchParams.get('id') || '1')
          : action;
    const payload = fixtures[key];
    return new Response(
      JSON.stringify(
        payload ?? {
          error: 'Sem fixture para ' + key + '. Esta tela não foi validada por esta prévia.',
        },
      ),
      {
        status: payload === undefined ? 422 : 200,
        headers: { 'Content-Type': 'application/json' },
      },
    );
  };
  const { default: App } = await import('../src/App');
  createRoot(document.getElementById('react-root')!).render(
    <>
      <App />
      <p
        style={{ background: '#163f71', color: 'white', padding: '5px 12px', zIndex: 200 }}
        className="fixed bottom-0 left-0 right-0 z-[200] bg-sky-900 px-4 py-1 text-center text-[11px] text-white"
      >
        Revisão visual · dados fictícios · gravações desativadas
      </p>
    </>,
  );
}
startReview().catch(() => {
  const root = document.getElementById('react-root');
  if (root) root.textContent = 'Não foi possível carregar os dados fictícios da revisão.';
});
