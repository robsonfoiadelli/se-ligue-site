import React, { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { season } from '@/lib/api';
import { useQuery, useDebounce, ErrorBox, Busy, Modal } from './shared';
import { Input } from './ui/input';
import { Button } from './ui/button';
export function PanelSearch({ sections }: any) {
  const [open, setOpen] = useState(false),
    [q, setQ] = useState('');
  const input = useRef<HTMLInputElement>(null),
    query = useDebounce(q.trim());
  const state = useQuery('panel_search', { q: query }, false, 0, open && query.length >= 2);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !e.altKey) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  const fold = (v: string) =>
    v
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  const priority = [
    'overview',
    'schools',
    'students',
    'guests',
    'authorizations',
    'contacts',
    'graduation-calendar',
    'pages',
  ];
  const shortcuts = [...sections]
    .sort(
      (a: any, b: any) =>
        (priority.includes(a.id) ? priority.indexOf(a.id) : 99) -
        (priority.includes(b.id) ? priority.indexOf(b.id) : 99),
    )
    .filter((s: any) => {
      if (!q) return true;
      const aliases: Record<string, string> = {
        emails: 'whatsapp mensagens fila comunicacoes',
        students: 'alunos plaquinhas qr code pre-cadastro inscricoes',
        'graduation-ops': 'acompanhamento pulseiras prazos lista oficial plaquinhas funil pendencias',
        authorizations: 'autorizacoes responsaveis termos',
        contracts: 'fotos contratos pacotes',
      };
      return fold([s.title, s.navTitle || '', aliases[s.id] || ''].join(' ')).includes(fold(q));
    })
    .slice(0, 8);
  const groups = state.data?.groups || [],
    total = groups.reduce((n: number, g: any) => n + g.rows.length, 0);
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        aria-label="Buscar no painel"
      >
        <Search className="h-4 w-4" />
        <span className="hidden sm:inline">Buscar no painel</span>
        <kbd className="hidden text-xs text-muted-foreground xl:inline">Ctrl K</kbd>
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Buscar no painel"
        description={
          'Escolas, turmas, alunos, convidados, responsáveis nas autorizações e atalhos · temporada ' +
          season
        }
      >
        <div className="space-y-4">
          <Input
            autoFocus
            ref={input}
            aria-label="O que você procura?"
            placeholder="Nome, turma ou WhatsApp…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Digite pelo menos duas letras para buscar registros. Até seis resultados por grupo,
            conforme seu acesso. Contatos gerais, FEJEF e demais áreas podem ser abertos pelos
            atalhos abaixo.
          </p>
          {shortcuts.length > 0 && (
            <section aria-label="Atalhos do painel">
              <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                Ir para
              </h3>
              <div className="flex flex-wrap gap-2">
                {shortcuts.map((s: any) => (
                  <a
                    key={s.id}
                    href={'#' + s.id}
                    onClick={() => setOpen(false)}
                    className="rounded-lg border px-3 py-2 text-sm hover:bg-slate-50 focus-visible:outline"
                  >
                    {s.title}
                  </a>
                ))}
              </div>
            </section>
          )}
          {query.length >= 2 &&
            (q.trim() !== query || state.loading || state.refreshing ? (
              <Busy />
            ) : state.error ? (
              <ErrorBox message={state.error} />
            ) : (
              <div aria-live="polite" className="max-h-[45vh] space-y-4 overflow-y-auto">
                {!total && (
                  <p className="text-sm text-muted-foreground">
                    Nenhum registro encontrado nesta temporada. Tente parte do nome, confira o
                    WhatsApp ou altere a temporada no topo do painel.
                  </p>
                )}
                {groups
                  .filter((g: any) => g.rows.length)
                  .map((g: any) => (
                    <section key={g.label}>
                      <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                        {g.label}
                      </h3>
                      <ul className="divide-y rounded-lg border">
                        {g.rows.map((r: any) => (
                          <li key={r.id}>
                            <a
                              href={r.href}
                              onClick={() => setOpen(false)}
                              className="block p-3 hover:bg-slate-50 focus-visible:outline"
                            >
                              <span className="text-sm font-medium">{r.name}</span>
                              {r.description && (
                                <span className="mt-1 block text-xs text-muted-foreground">
                                  {r.description}
                                </span>
                              )}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
              </div>
            ))}
        </div>
      </Modal>
    </>
  );
}
