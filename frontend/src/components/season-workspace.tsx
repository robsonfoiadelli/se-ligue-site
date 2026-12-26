import React, { useState } from 'react';
import { request, season, money } from '@/lib/api';
import { useQuery, ErrorBox, Busy } from './shared';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { confirmAction } from './confirmation';
export function SeasonWorkspace({ admin, onChange, notify }: any) {
  const [revision, refresh] = useState(0),
    [target, setTarget] = useState(String(season + 1)),
    [copy, setCopy] = useState(false),
    [plan, setPlan] = useState<any>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const state = useQuery('season_workspace', {}, false, revision),
    current = state.data?.seasons?.find((v: any) => Number(v.year) === season);
  async function mutate(action: string, data: any) {
    setBusy(true);
    setError('');
    try {
      const d = await request(action, data);
      if (action === 'season_prepare_preview') setPlan(d);
      else {
        setPlan(null);
        notify(d.message);
        refresh((v) => v + 1);
        onChange();
      }
    } catch (e: any) {
      setError(e.message);
      if (action === 'season_prepare_apply') setPlan(null);
    } finally {
      setBusy(false);
    }
  }
  async function archive() {
    if (
      !(await confirmAction(
        current?.archived
          ? 'Restaurar esta temporada? Os formulários continuarão fechados até você revisá-los.'
          : 'Arquivar a temporada ' +
              season +
              '? Os formulários de formatura serão fechados. Alunos, contatos, autorizações, agenda e pagamentos serão preservados. O acompanhamento interno continua disponível.',
        {
          title: current?.archived ? 'Restaurar temporada' : 'Arquivar temporada',
          confirmLabel: current?.archived ? 'Restaurar' : 'Arquivar',
        },
      ))
    )
      return;
    await mutate('season_archive_change', { state: current?.archived ? 'restore' : 'archive' });
  }
  return (
    <section
      className="space-y-4 rounded-xl border bg-white p-4 sm:p-5"
      aria-label="Organização das temporadas"
    >
      <h2 className="font-semibold">Temporadas e próximo ano</h2>
      <p className="text-sm text-muted-foreground">
        Arquivar preserva o histórico e fecha os formulários públicos de formatura. A equipe pode
        continuar o atendimento e os ajustes internos. FEJEF e AprovaQuest não são afetados.
      </p>
      {state.loading ? (
        <Busy />
      ) : state.error ? (
        <ErrorBox message={state.error} />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 p-4">
          <div>
            <strong>
              Temporada {season} · {current?.archived ? 'Arquivada' : 'Em acompanhamento'}
            </strong>
            {current?.archive && (
              <p className="mt-1 text-xs text-muted-foreground">
                Arquivada por {current.archive.by?.name} em {current.archive.at}
              </p>
            )}
          </div>
          {admin && (
            <Button disabled={busy || !current} variant="outline" onClick={archive}>
              {current?.archived ? 'Restaurar temporada' : 'Arquivar temporada'}
            </Button>
          )}
        </div>
      )}
      {state.refreshError && <ErrorBox message={state.refreshError} />}
      {error && <ErrorBox message={error} />}
      {admin && (
        <div className="space-y-4 border-t pt-4">
          <h3 className="text-sm font-semibold">Preparar uma nova temporada</h3>
          <p className="text-sm text-muted-foreground">
            Escolas, turmas e contatos institucionais continuam compartilhados. Alunos,
            responsáveis, autorizações, contratos, pagamentos, agenda, anotações, links de grupos e
            textos anuais não são copiados. Formulários novos começam fechados.
          </p>
          <div className="flex flex-wrap items-end gap-4">
            <label className="text-sm">
              Ano de destino
              <Input
                aria-label="Ano de destino"
                type="number"
                min={season + 1}
                max="2100"
                value={target}
                disabled={busy}
                onChange={(e) => {
                  setTarget(e.target.value);
                  setPlan(null);
                }}
                className="mt-2 w-32"
              />
            </label>
            <label className="flex min-h-10 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={copy}
                disabled={busy}
                onChange={(e) => {
                  setCopy(e.target.checked);
                  setPlan(null);
                }}
              />
              Copiar pacotes ativos como inativos
            </label>
            <Button
              disabled={busy || Number(target) <= season || Number(target) > 2100}
              variant="outline"
              onClick={() =>
                mutate('season_prepare_preview', { target, copy_packages: copy ? '1' : '0' })
              }
            >
              {busy ? 'Aguarde…' : 'Conferir preparação'}
            </Button>
          </div>
          {plan && (
            <div
              className="space-y-3 rounded-lg border border-sky-200 bg-sky-50 p-4"
              aria-label="Prévia da próxima temporada"
            >
              <h4 className="font-semibold">
                Prévia · {plan.source} → {plan.target}
              </h4>
              <p className="text-sm">
                {plan.schools} escolas e {plan.classes} turmas compartilhadas ·{' '}
                {plan.packages.length} pacotes serão copiados inativos · nenhum aluno ou pagamento
                copiado.
              </p>
              <p className="text-sm">
                Os valores dos pacotes precisam ser revisados antes da ativação. Você continuará na
                temporada atual após preparar.
              </p>
              {plan.packages?.length > 0 && (
                <ul className="max-h-48 overflow-y-auto text-sm">
                  {plan.packages.map((p: any, i: number) => (
                    <li key={i} className="py-1">
                      {p.name} · {money(p.price)} · entrada {money(p.entry_amount)}
                    </li>
                  ))}
                </ul>
              )}
              <Button
                disabled={busy}
                onClick={() =>
                  mutate('season_prepare_apply', {
                    target: plan.target,
                    copy_packages: plan.copy_packages ? '1' : '0',
                    digest: plan.digest,
                  })
                }
              >
                Preparar temporada {plan.target}
              </Button>
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Depois, selecione o novo ano no topo do painel e revise páginas, condições, grupos,
            pacotes e aberturas antes de divulgar inscrições.
          </p>
        </div>
      )}
    </section>
  );
}
