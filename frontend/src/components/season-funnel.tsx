import React from 'react';

export const stageLabels: any = {
  official: 'Lista oficial',
  photographed: 'Fotografados',
  pre_registered: 'Pré-cadastrados (plaquinha)',
  enrolled: 'Cadastro completo / inscritos',
  authorized: 'Autorizados',
  packages: 'Pacotes de fotos',
  wristbands_released: 'Pulseiras liberadas',
  wristbands_picked_up: 'Pulseiras retiradas',
};

export function OfficialWarning({ meta }: any) {
  if (!meta || meta.complete) return null;
  const missing = meta.classes_without_official?.length || 0;
  return (
    <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
      <strong>Denominador incompleto:</strong>{' '}
      {missing
        ? `${missing} de ${meta.total_classes} turma(s) ainda sem lista oficial importada. `
        : 'nenhuma lista oficial importada ainda. '}
      Sem a lista, fotografados e conversões podem ficar abaixo do real.
    </p>
  );
}

// Funil total da temporada (todas as escolas/turmas), estilo demonstração:
// barras proporcionais à maior etapa + conversão da etapa anterior.
export function SeasonFunnel({ totals, meta, season }: any) {
  const keys = Object.keys(stageLabels);
  const max = Math.max(1, ...keys.map((k) => Number(totals?.[k] || 0)));
  return (
    <div className="space-y-3">
      <OfficialWarning meta={meta} />
      <ol className="space-y-2">
        {keys.map((key) => {
          const value = Number(totals?.[key] || 0);
          const conversion = totals?.conversions?.[key];
          return (
            <li key={key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
              <span className="min-w-0 truncate text-sm">{stageLabels[key]}</span>
              <span className="text-right">
                <strong className="text-lg leading-none">{value.toLocaleString('pt-BR')}</strong>
                {conversion != null && (
                  <span className="block text-xs text-muted-foreground">{conversion}% da etapa anterior</span>
                )}
              </span>
              <span className="col-span-2 h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                <span
                  className="block h-full rounded-full bg-primary transition-all"
                  style={{ width: `${Math.round((100 * value) / max)}%` }}
                />
              </span>
            </li>
          );
        })}
      </ol>
      <p className="text-xs text-muted-foreground">
        Total da temporada {season} · soma de todas as escolas e turmas. Baile ainda não configurado neste sistema.
      </p>
    </div>
  );
}
