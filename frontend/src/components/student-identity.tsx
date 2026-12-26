import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Phone } from './shared';
import { Badge } from './ui/badge';
import { date } from '@/lib/api';
export function StudentIdentity({
  student: s,
  authorization,
  canReadAuthorization,
  showName = true,
}: any) {
  return (
    <section
      aria-label="Dados do aluno, responsável e autorização"
      className="space-y-4 rounded-xl border p-4"
    >
      <h3 className="font-semibold">Dados e autorização</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0 space-y-1.5">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Aluno
          </h4>
          {showName && <p className="font-medium">{s.name}</p>}
          <Phone value={s.whatsapp} />
          {s.email && (
            <p className="break-words">
              <a className="text-sky-700 hover:underline" href={'mailto:' + s.email}>
                {s.email}
              </a>
            </p>
          )}
          {s.instagram && (
            <p>
              <a
                className="text-sky-700 hover:underline"
                target="_blank"
                rel="noopener"
                href={
                  'https://www.instagram.com/' + encodeURIComponent(s.instagram.replace(/^@/, ''))
                }
              >
                Instagram ↗
              </a>
            </p>
          )}
        </div>
        <div className="min-w-0 space-y-1.5 border-t pt-4 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Responsável pelo aluno
          </h4>
          <p className="font-medium">{s.guardian_name || 'Não informado'}</p>
          <Phone value={s.guardian_whatsapp} />
        </div>
      </div>
      <div className="border-t pt-3">
        <p className="mb-1 text-xs font-medium text-muted-foreground">Endereço do aluno</p>
        <p className="break-words text-sm">
          {s.address ||
            [s.street, s.number, s.district, s.city].filter(Boolean).join(', ') ||
            'Não informado'}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t pt-3">
        <h4 className="text-sm font-medium">Autorização de participação</h4>
        <Badge
          variant="outline"
          className={
            authorization
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : canReadAuthorization
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-slate-200 bg-slate-50 text-slate-600'
          }
        >
          {authorization ? (
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 aria-hidden="true" className="h-3 w-3" />
              Recebida
            </span>
          ) : canReadAuthorization ? (
            'Não recebida'
          ) : (
            'Acesso restrito'
          )}
        </Badge>
        {authorization && (
          <p className="w-full text-xs leading-relaxed text-muted-foreground">
            Recebida em {date(authorization.created_at)} · Responsável que autorizou:{' '}
            {authorization.guardian}
            {authorization.evidence_type === 'wordpress_historical' && (
              <span className="mt-1 block font-medium text-amber-800">
                Autorização histórica — WordPress · aceite registrado no sistema antigo, sem
                assinatura armazenada.
              </span>
            )}
          </p>
        )}
      </div>
    </section>
  );
}
