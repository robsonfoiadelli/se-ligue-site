import React from 'react';

export const stageLabels: any = {
  official: 'Lista oficial',
  photographed: 'Fotografados',
  pre_registered: 'Pré-cadastrados (plaquinha)',
  enrolled: 'Cadastro completo / inscritos',
  authorized: 'Autorizados',
  packages: 'Pacotes de fotos',
  wristbands_released: 'Pulseiras liberadas',
  wristbands_picked_up: 'Retirada completa',
};

// A inscrição on-line e a contratação de fotos não são etapas obrigatórias em sequência.
// Exibe apenas relações com denominadores pertinentes; os totais da API permanecem intactos.
function stageRatioInfo(stages: any, key: string, officialComplete = true) {
  const denominators: Record<string, [string, string]> = {
    ...(officialComplete ? { photographed: ["official", "da lista"] as [string,string] } : {}),
    authorized: ["enrolled", "dos inscritos"],
    packages: ["enrolled", "dos inscritos"],
    wristbands_released: ["authorized", "dos autorizados"],
    wristbands_picked_up: ["wristbands_released", "dos liberados"],
  };
  const pair = denominators[key];
  if (!pair || !Number(stages?.[pair[0]])) return null;
  const ratio = Number(stages?.[key] || 0) / Number(stages[pair[0]]) * 100;
  if (!Number.isFinite(ratio) || ratio < 0 || ratio > 100) return null;
  return { ratio, text: ratio.toLocaleString("pt-BR", {maximumFractionDigits:1}) + "% " + pair[1] };
}
export function stageRatio(stages: any, key: string, officialComplete = true) {
  return stageRatioInfo(stages,key,officialComplete)?.text || null;
}

export function OfficialWarning({ meta }: any) {
  if (!meta || meta.complete) return null;
  const missing = meta.classes_without_official?.length || 0;
  return (
    <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
      <strong>Lista oficial incompleta.</strong>{' '}
      {missing
        ? `${missing} de ${meta.total_classes} turma(s) ainda sem lista oficial importada. `
        : 'nenhuma lista oficial importada ainda. '}
      A lista oficial é <strong>opcional</strong>: sem ela, fotografados já conta as
      plaquinhas aprovadas/pré-cadastrados e quem foi marcado como fotografado; só
      falta o total da turma para comparar e calcular a conversão.
    </p>
  );
}

// Funil total da temporada (todas as escolas/turmas), estilo demonstração:
// barras proporcionais à maior etapa + conversão da etapa anterior.
export function SeasonFunnel({ totals, meta, season }: any) {
  const keys = Object.keys(stageLabels);
  return (
    <div className="space-y-3">
      <OfficialWarning meta={meta} />
      <ol className="sl-funnel-grid grid grid-cols-2 gap-2 sm:grid-cols-4">
        {keys.map((key) => {
          const value = Number(totals?.[key] || 0);
          const conversion = stageRatioInfo(totals, key, !!meta?.complete);
          return (
            <li key={key} className="sl-funnel-stage flex min-w-0 flex-col gap-2 rounded-lg border p-3">
              <span className="min-h-9 text-xs font-medium leading-snug text-muted-foreground">{stageLabels[key]}</span>
              <span className="min-w-0">
                <strong className="text-lg leading-none">{value.toLocaleString('pt-BR')}</strong>
                {conversion != null && (
                  <span className="block text-xs text-muted-foreground">{conversion.text}</span>
                )}
              </span>
              {conversion && <span className="mt-auto h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true"><span className="block h-full rounded-full bg-primary" style={{ width: conversion.ratio + "%" }} /></span>}
            </li>
          );
        })}
      </ol>
      <p className="text-xs text-muted-foreground">
        Total da temporada {season}. Pulseiras são contadas por aluno; inscrição direta e fotos são caminhos independentes. Baile ainda não configurado.
      </p>
    </div>
  );
}
