import React from 'react';
import { CheckCircle2, Clock3, AlertCircle, MinusCircle } from 'lucide-react';
export function progressTone(step: { done?: boolean; value?: string }) {
  const value = String(step.value || '');
  if (/cancelad|recusad|bloquead|vencid|atrasad/i.test(value)) return 'danger';
  if (
    /não se aplica|sem contrat|não contrat|indisponível|restrito|não disponível|sem acesso/i.test(
      value,
    )
  )
    return 'neutral';
  return step.done ? 'success' : 'pending';
}
const tones = {
  success: {
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    Icon: CheckCircle2,
    label: 'Concluído',
  },
  pending: {
    className: 'border-amber-200 bg-amber-50 text-amber-900',
    Icon: Clock3,
    label: 'Pendente',
  },
  danger: {
    className: 'border-rose-200 bg-rose-50 text-rose-800',
    Icon: AlertCircle,
    label: 'Atenção',
  },
  neutral: {
    className: 'border-slate-200 bg-slate-50 text-slate-600',
    Icon: MinusCircle,
    label: 'Não se aplica ou indisponível',
  },
};
export function StudentProgress({ steps = [] }: any) {
  if (!steps.length) return null;
  return (
    <section aria-label="Resumo do acompanhamento" className="rounded-xl border bg-white p-4">
      <h3 className="mb-3 text-sm font-semibold">Acompanhamento</h3>
      <dl
        className={
          'grid grid-cols-2 gap-x-4 gap-y-3 ' +
          (steps.length === 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-3')
        }
      >
        {steps.map((step: any) => {
          const tone = tones[progressTone(step)],
            Icon = tone.Icon;
          return (
            <div key={step.label} className="min-w-0">
              <dt className="mb-1 text-xs text-muted-foreground">{step.label}</dt>
              <dd
                className={
                  'flex items-start gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium leading-relaxed ' +
                  tone.className
                }
              >
                <Icon aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{step.value || tone.label}</span>
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

/** The identity block owns authorization details; registration is implicit in this record. */
export function studentSummarySteps(steps: any[] = []) {
  return steps.filter((step) => !/^inscri|^autoriza/i.test(String(step.label || '').trim()));
}
