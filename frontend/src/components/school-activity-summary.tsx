import React, { useState } from 'react';
import { useQuery, Busy, ErrorBox } from './shared';
import { Button } from './ui/button';
import { QueryActivity } from './list-tools';
import { schoolActivityHref, schoolHref } from '@/lib/school-workspace';
const labels: any = {
  visit: 'Visita à escola',
  parents: 'Reunião de pais',
  photos: 'Fotos',
  delivery: 'Entrega',
  other: 'Atividade',
};
const day = (v: string) => v?.split('-').reverse().join('/');
export function SchoolActivitySummary({ school }: any) {
  const [version, refresh] = useState(0),
    state = useQuery('school_activity_summary', { school_id: school.id }, false, version);
  if (state.loading) return <Busy />;
  if (state.error) return <ErrorBox message={state.error} retry={() => refresh((v) => v + 1)} />;
  const d = state.data;
  if (!d?.today)
    return (
      <ErrorBox
        message="Não foi possível consultar o resumo da agenda."
        retry={() => refresh((v) => v + 1)}
      />
    );
  return (
    <section aria-label="Acompanhamento da agenda" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">Agenda da escola</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Temporada selecionada · horários de Brasília.
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          disabled={state.refreshing}
          onClick={() => refresh((v) => v + 1)}
        >
          Atualizar agenda
        </Button>
      </div>
      <QueryActivity state={state} />
      <div className="grid gap-4 lg:grid-cols-2">
        {[
          ['next', 'Próxima atividade prevista'],
          ['last_done', 'Última atividade realizada'],
        ].map(([key, title]) => {
          const e = d[key];
          return (
            <article key={key} className="space-y-3 rounded-xl border bg-white p-5">
              <p
                className={
                  'text-xs font-semibold ' + (key === 'next' ? 'text-sky-700' : 'text-emerald-700')
                }
              >
                {title}
              </p>
              {e ? (
                <>
                  <h4 className="break-words font-semibold">{e.title}</h4>
                  <p className="text-sm text-muted-foreground">
                    {labels[e.type] || 'Atividade'} · {day(e.start)}
                    {e.start !== e.end ? ' a ' + day(e.end) : ''}
                    {e.time ? ' · ' + e.time : ''}
                  </p>
                  {e.ongoing && (
                    <p className="text-xs font-medium text-sky-700">Período em andamento</p>
                  )}
                  {e.location && <p className="break-words text-sm">{e.location}</p>}
                  <Button asChild variant="outline" size="sm">
                    <a href={schoolActivityHref(school.id, e.agenda_day, e.id)}>Ver na agenda</a>
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">
                    {key === 'next'
                      ? 'Nenhuma atividade prevista a partir de hoje.'
                      : 'Nenhuma atividade marcada como realizada até hoje.'}
                  </p>
                  <a
                    className="inline-block text-sm text-sky-700 underline"
                    href={schoolHref(school.id, 'agenda')}
                  >
                    Abrir agenda
                  </a>
                </>
              )}
            </article>
          );
        })}
      </div>
      {d.overdue > 0 && (
        <aside className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p>
            {d.overdue} atividade(s) de dias anteriores ainda marcada(s) como prevista(s). Confira
            se foram realizadas, adiadas ou canceladas.
          </p>
          <Button asChild size="sm" variant="outline">
            <a href={schoolActivityHref(school.id, d.overdue_day, '', 'planned')}>
              Conferir atividades
            </a>
          </Button>
        </aside>
      )}
    </section>
  );
}
