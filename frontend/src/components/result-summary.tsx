import React from 'react';
export function ResultSummary({
  data,
  loading,
  label,
  active = false,
  guests = false,
  onClear,
}: any) {
  const m = data?.metrics;
  const n = (v: any) => Number(v ?? 0).toLocaleString('pt-BR');
  return (
    <section
      aria-label={'Resumo de ' + label}
      aria-busy={loading}
      className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border bg-white px-4 py-3"
    >
      <p role="status" className="text-base">
        <strong className="text-xl">{loading || !m ? '—' : n(active ? m.people : m.season_people)}</strong>{' '}
        {label}
        {active ? ' com os filtros escolhidos' : ' nesta temporada'}
      </p>
      {active && m && !loading && (
        <p className="text-sm text-muted-foreground">de {n(m.season_people)} no total</p>
      )}
      {guests && m && !loading && (
        <p className="text-sm text-muted-foreground">
          {n(m.records)} cadastros · conta a quantidade de convidados de cada cadastro
        </p>
      )}
      {active && onClear && (
        <button
          type="button"
          className="min-h-11 text-sm font-medium text-sky-700 underline"
          onClick={onClear}
        >
          Limpar filtros
        </button>
      )}
    </section>
  );
}
