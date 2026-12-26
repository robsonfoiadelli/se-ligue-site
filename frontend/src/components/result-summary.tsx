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
      className="grid gap-3 sm:grid-cols-2"
    >
      <div className="rounded-xl border bg-white p-4">
        <p className="text-xs text-muted-foreground">Total na temporada</p>
        <p className="mt-2 text-2xl font-semibold">
          {loading || !m ? '—' : n(m.season_people)}{' '}
          <span className="text-sm font-normal text-muted-foreground">{label}</span>
        </p>
      </div>
      <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-sky-800">
            {active ? 'Resultado dos filtros' : 'Resultado atual'}
          </p>
          {active && onClear && (
            <button type="button" className="text-xs text-sky-700 underline" onClick={onClear}>
              Limpar filtros
            </button>
          )}
        </div>
        <p role="status" className="mt-2 text-2xl font-semibold">
          {loading || !m ? '—' : n(m.people)}{' '}
          <span className="text-sm font-normal text-muted-foreground">{label}</span>
        </p>
        {guests && m && !loading && (
          <p className="mt-1 text-xs text-muted-foreground">
            {n(m.records)} cadastros · considera a quantidade de convidados de cada cadastro
          </p>
        )}
      </div>
    </section>
  );
}
