import React, { useState } from 'react';
import {
  ArrowUpRight,
  GraduationCap,
  ShieldCheck,
  Users,
  Camera,
  CalendarDays,
  RefreshCw,
} from 'lucide-react';
import { useQuery, Busy, ErrorBox } from './shared';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from './ui/table';
import { money, date, season } from '@/lib/api';
import { SeasonFunnel } from './season-funnel';
function href(path: string) {
  return path.startsWith('#') ? path : path + (path.includes('?') ? '&' : '?') + 'season=' + season;
}
export function GraduationOverview() {
  const [version, refresh] = useState(0),
    state = useQuery('graduation_overview', {}, false, version),
    funnel = useQuery('graduation_funnel', {}, false, version);
  if (state.loading) return <Busy />;
  if (state.error) return <ErrorBox message={state.error} retry={() => refresh((v) => v + 1)} />;
  const d = state.data,
    icons: any = {
      students: GraduationCap,
      authorized: ShieldCheck,
      guests: Users,
      photos: Camera,
    };
  return (
    <div className="space-y-5">
      {state.error && <ErrorBox message={state.error} retry={() => refresh((v) => v + 1)} />}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <div className="flex flex-wrap gap-2">
          {d.permissions.schools && (
            <Button asChild variant="outline" size="sm">
              <a href="#graduation-calendar">
                <CalendarDays className="mr-2 h-4 w-4" />
                Calendário
              </a>
            </Button>
          )}
          <Button asChild variant="outline" size="sm">
            <a href="#graduation-ops">Acompanhamento</a>
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={state.refreshing}
            onClick={() => refresh((v) => v + 1)}
          >
            <RefreshCw className={'mr-2 h-4 w-4 ' + (state.refreshing ? 'animate-spin' : '')} />
            Atualizar
          </Button>
        </div>
      </div>
      {funnel.data && (
        <Card>
          <CardHeader>
            <CardTitle>Funil total da temporada</CardTitle>
            <CardDescription>
              Todas as escolas e turmas somadas, da lista oficial às pulseiras retiradas.
            </CardDescription>
          </CardHeader>
          <CardContent spacing="below-header">
            <SeasonFunnel totals={funnel.data.totals} meta={funnel.data.official_meta} season={funnel.data.season} />
            <Button asChild variant="outline" size="sm" className="mt-3">
              <a href="#graduation-ops">Ver por escola/turma e pendências</a>
            </Button>
          </CardContent>
        </Card>
      )}
      <div className="sl-metric-strip grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border xl:grid-cols-4">
        {d.metrics.map((m: any) => {
          const Icon = icons[m.key];
          return (
            <div key={m.key} className="min-w-0 bg-card">
              <CardContent>
                <a
                  href={href(m.href)}
                  className="group flex items-start justify-between gap-3 rounded-md focus-visible:outline-primary"
                >
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">{m.label}</p>
                    <p className="sl-metric-value mt-1 text-2xl font-semibold">
                      {Number(m.value).toLocaleString('pt-BR')}
                    </p>
                    <span className="mt-2 inline-flex items-center gap-1 text-xs text-primary">
                      Ver registros{' '}
                      <ArrowUpRight className="h-3 w-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                    </span>
                  </div>
                  <span className="rounded-lg bg-primary/10 p-2.5 text-primary">
                    <Icon className="h-5 w-5" />
                  </span>
                </a>
              </CardContent>
            </div>
          );
        })}
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Precisa de atenção</CardTitle>
            <CardDescription>
              Pendências desta temporada, com acesso direto para resolver.
            </CardDescription>
          </CardHeader>
          <CardContent spacing="below-header" className="space-y-2">
            {d.tasks.filter((t: any) => Number(t.value) > 0).map((t: any) => (
              <a
                key={t.key}
                href={href(t.href)}
                className="flex items-center justify-between gap-4 rounded-lg border p-3 text-sm transition-colors hover:bg-slate-50"
              >
                <span>{t.label}</span>
                <span
                  className={
                    'flex shrink-0 items-center gap-2 font-semibold ' +
                    (t.value ? 'text-amber-800' : 'text-emerald-700')
                  }
                >
                  {t.value}
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </a>
            ))}
            {!!d.tasks.length && !d.tasks.some((t: any) => Number(t.value) > 0) && (
              <p className="rounded-lg bg-slate-50 p-3 text-sm">Nenhuma pendência nos indicadores disponíveis.</p>
            )}
            {d.tasks.some((t: any) => Number(t.value) === 0) && (
              <details className="sl-disclosure"><summary>Ver indicadores sem pendências</summary>
                <ul className="space-y-2 pt-2 text-sm text-muted-foreground">
                  {d.tasks.filter((t: any) => Number(t.value) === 0).map((t: any) => <li key={t.key}><a className="hover:underline" href={href(t.href)}>{t.label}: 0</a></li>)}
                </ul>
              </details>
            )}
            {!d.tasks.length && (
              <p className="text-sm text-muted-foreground">
                Nenhum indicador de pendência disponível para seu perfil.
              </p>
            )}
            {d.authorization_records && (
              <p className="pt-2 text-xs leading-relaxed text-muted-foreground">
                {d.authorization_records.total} registros de autorização ·{' '}
                {d.authorization_records.review} para conferir · {d.authorization_records.declined}{' '}
                recusas. O número de alunos autorizados considera vínculos confirmados, sem contar
                respostas repetidas.
              </p>
            )}
          </CardContent>
        </Card>
        {d.finance && (
          <Card>
            <CardHeader>
              <CardTitle>Financeiro de fotos</CardTitle>
              <CardDescription>Valores registrados nos contratos da temporada.</CardDescription>
            </CardHeader>
            <CardContent spacing="below-header">
              <dl className="space-y-4">
                {[
                  ['Contratado', d.finance.total],
                  ['Recebido', d.finance.paid],
                  ['A receber', d.finance.outstanding],
                ].map(([label, value]) => (
                  <div
                    key={String(label)}
                    className="flex flex-wrap justify-between gap-2 border-b pb-3 last:border-0"
                  >
                    <dt className="text-sm text-muted-foreground">{label}</dt>
                    <dd className="text-lg font-semibold">{money(value)}</dd>
                  </div>
                ))}
              </dl>
              <Button asChild variant="outline" size="sm" className="mt-4">
                <a href="#finance">
                  Acompanhar recebimentos <ArrowUpRight className="ml-2 h-4 w-4" />
                </a>
              </Button>
            </CardContent>
          </Card>
        )}
        {d.calendar && (
          <Card>
            <CardHeader>
              <CardTitle>Próximas atividades</CardTitle>
              <CardDescription>
                Visitas, reuniões e compromissos agendados nas escolas.
              </CardDescription>
            </CardHeader>
            <CardContent spacing="below-header" className="space-y-3">
              {d.calendar.map((v: any) => (
                <a
                  key={v.id}
                  href={'#graduation-calendar/' + v.start + '/' + v.id}
                  className="block rounded-lg border p-3 transition-colors hover:bg-slate-50"
                >
                  <p className="text-xs font-medium text-primary">
                    {date(v.start)}
                    {v.time ? ' · ' + v.time : ''}
                  </p>
                  <p className="mt-1 text-sm font-semibold">{v.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{v.school}</p>
                </a>
              ))}
              {!d.calendar.length && (
                <div className="space-y-3 text-sm text-muted-foreground">
                  <p>Nenhuma atividade futura cadastrada.</p>
                  <Button asChild size="sm" variant="outline">
                    <a href="#graduation-calendar">Organizar calendário</a>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
      {d.permissions.schools && d.permissions.students && (
        <Card>
          <CardHeader>
            <CardTitle>Acompanhamento por escola</CardTitle>
            <CardDescription>Priorize as escolas com mais autorizações pendentes.</CardDescription>
          </CardHeader>
          <CardContent spacing="below-header">
            <details className="sl-disclosure">
              <summary>Ver todas as escolas ({d.schools.length})</summary>
              <div className="overflow-x-auto pt-3">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Escola</TableHead>
                    <TableHead>Alunos</TableHead>
                    {d.schools.some((s: any) => s.authorized !== undefined) && (
                      <>
                        <TableHead>Autorizados</TableHead>
                        <TableHead>Pendentes</TableHead>
                      </>
                    )}
                    <TableHead>Acessar</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {d.schools.map((s: any) => (
                    <TableRow
                      key={s.id}
                      onOpen={() => {
                        location.hash = 'schools/' + s.id + '/summary';
                      }}
                      aria-label={'Abrir escola ' + s.name}
                    >
                      <TableCell className="min-w-48 font-medium">{s.name}</TableCell>
                      <TableCell>{s.students}</TableCell>
                      {s.authorized !== undefined && (
                        <>
                          <TableCell className="text-emerald-700">{s.authorized}</TableCell>
                          <TableCell className={s.pending ? 'font-semibold text-amber-800' : ''}>
                            {s.pending}
                          </TableCell>
                        </>
                      )}
                      <TableCell>
                        <a
                          className="whitespace-nowrap text-sm font-medium text-primary hover:underline"
                          href={'#schools/' + s.id + '/summary'}
                        >
                          Abrir escola
                        </a>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </div>
            </details>
            {!d.schools.length && (
              <p className="py-5 text-sm text-muted-foreground">
                Ainda não há alunos vinculados às escolas nesta temporada.
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
