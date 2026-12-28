import React, { useState } from 'react';
import {
  ArrowUpRight,
  GraduationCap,
  ShieldCheck,
  Camera,
  CalendarDays,
  RefreshCw,
  ScanLine,
  MessageCircle,
  AlertTriangle,
  Search,
} from 'lucide-react';
import { useQuery, Busy, ErrorBox } from './shared';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from './ui/table';
import { money, date, season } from '@/lib/api';
import { SeasonFunnel } from './season-funnel';

const num = (v: any) => Number(v || 0).toLocaleString('pt-BR');

function Stat({ label, value, tone }: { label: string; value: any; tone?: string }) {
  return (
    <div className="min-w-0">
      <p className={'text-2xl font-bold leading-none ' + (tone || '')}>{num(value)}</p>
      <p className="mt-1 text-xs leading-snug text-muted-foreground">{label}</p>
    </div>
  );
}

function Block({
  icon: Icon,
  title,
  hint,
  href,
  action,
  alert,
  children,
}: any) {
  return (
    <Card className={alert ? 'border-red-300 bg-red-50/60' : ''}>
      <CardContent className="space-y-4 pt-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={
                'rounded-xl p-2.5 ' +
                (alert ? 'bg-red-100 text-red-700' : 'bg-primary/10 text-primary')
              }
            >
              <Icon className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-lg font-bold leading-tight">{title}</h2>
              <p className="text-xs text-muted-foreground">{hint}</p>
            </div>
          </div>
          {alert && <AlertTriangle className="h-6 w-6 shrink-0 text-red-600" aria-label="Precisa de atenção" />}
        </div>
        {children}
        <Button asChild className="min-h-11 w-full sm:w-auto">
          <a href={href}>
            {action} <ArrowUpRight className="ml-2 h-4 w-4" />
          </a>
        </Button>
      </CardContent>
    </Card>
  );
}

export function GraduationOverview() {
  const [version, refresh] = useState(0),
    [query, setQuery] = useState(''),
    [school, setSchool] = useState(''),
    state = useQuery('graduation_overview', {}, false, version),
    funnel = useQuery('graduation_funnel', {}, false, version);
  if (state.loading) return <Busy />;
  if (state.error) return <ErrorBox message={state.error} retry={() => refresh((v) => v + 1)} />;
  const d = state.data,
    home = d.home || {},
    msg = home.messages,
    msgProblems = msg
      ? Number(msg.failed || 0) +
        Number(msg.missing_phone || 0) +
        Number(msg.pending_configuration || 0)
      : 0,
    empty =
      home.students &&
      !home.students.total &&
      !home.pre_registration?.pending_review &&
      !home.pre_registration?.awaiting_student;
  const searchStudents = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams({ season: String(season) });
    if (query.trim()) params.set('q', query.trim());
    if (school) params.set('school', school);
    location.href = 'alunos.php?' + params.toString();
  };
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          O essencial da temporada {d.season}, sem precisar caçar nos menus.
        </p>
        <div className="flex flex-wrap gap-2">
          {d.permissions.schools && (
            <Button asChild variant="outline" className="min-h-11">
              <a href="#graduation-calendar">
                <CalendarDays className="mr-2 h-4 w-4" />
                Calendário
              </a>
            </Button>
          )}
          <Button
            variant="outline"
            className="min-h-11"
            disabled={state.refreshing}
            onClick={() => refresh((v) => v + 1)}
          >
            <RefreshCw className={'mr-2 h-4 w-4 ' + (state.refreshing ? 'animate-spin' : '')} />
            Atualizar
          </Button>
        </div>
      </div>

      {empty && (
        <p className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm leading-relaxed text-sky-900">
          Ainda não há alunos nesta temporada. O próximo passo é fotografar a primeira turma e
          enviar as fotos das plaquinhas no bloco <strong>Pré-cadastro por QR Code</strong> abaixo
          — ou aguardar as inscrições pelo site.
        </p>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-2">
        {home.students && (
          <Block
            icon={GraduationCap}
            title="Alunos"
            hint="Cadastro, pesquisa e filtro por escola"
            href={'alunos.php?season=' + season}
            action="Ver todos os alunos"
          >
            <div className="grid grid-cols-2 gap-4">
              <Stat label="alunos inscritos na temporada" value={home.students.total} />
              <Stat label="escolas no cadastro" value={home.students.schools.length} />
            </div>
            <form onSubmit={searchStudents} className="space-y-2">
              <label className="block text-sm font-medium" htmlFor="home-student-search">
                Achar um aluno
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="home-student-search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Nome ou WhatsApp do aluno"
                  className="min-h-11 flex-1 rounded-md border bg-background px-3 text-sm"
                />
                <select
                  aria-label="Filtrar por escola"
                  value={school}
                  onChange={(e) => setSchool(e.target.value)}
                  className="min-h-11 rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">Todas as escolas</option>
                  {home.students.schools.map((s: any) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <Button type="submit" variant="outline" className="min-h-11">
                  <Search className="mr-2 h-4 w-4" />
                  Buscar
                </Button>
              </div>
            </form>
          </Block>
        )}

        {home.pre_registration && (
          <Block
            icon={ScanLine}
            title="Pré-cadastro por QR Code"
            hint="Fotos das plaquinhas tiradas na escola"
            href="#students/plaquinhas"
            action={
              home.pre_registration.pending_review
                ? 'Conferir plaquinhas agora'
                : 'Enviar fotos das plaquinhas'
            }
            alert={home.pre_registration.pending_review > 0}
          >
            <div className="grid grid-cols-3 gap-4">
              <Stat
                label="aguardando conferência"
                value={home.pre_registration.pending_review}
                tone={home.pre_registration.pending_review ? 'text-red-700' : ''}
              />
              <Stat label="pré-cadastrados, falta completar" value={home.pre_registration.awaiting_student} />
              <Stat label="já completaram o cadastro" value={home.pre_registration.completed} />
            </div>
            {!!home.pre_registration.pending_review && (
              <p className="text-sm font-medium text-red-800">
                Tem plaquinha esperando conferência. Nada é enviado ao aluno antes do seu OK.
              </p>
            )}
          </Block>
        )}

        {home.authorizations && (
          <Block
            icon={ShieldCheck}
            title="Autorizações dos pais"
            hint="A inscrição só vale depois que o responsável autoriza"
            href={'alunos.php?authorization=pending&season=' + season}
            action="Ver quem falta autorizar"
          >
            <div className="grid grid-cols-3 gap-4">
              <Stat label="autorizados" value={home.authorizations.authorized} tone="text-emerald-700" />
              <Stat
                label="aguardando autorização"
                value={home.authorizations.waiting}
                tone={home.authorizations.waiting ? 'text-amber-800' : ''}
              />
              <Stat label="recusas registradas" value={home.authorizations.declined} />
            </div>
            {!!home.authorizations.review && (
              <p className="text-sm text-amber-900">
                {num(home.authorizations.review)} registro(s) de autorização para conferir na tela
                de Autorizações.
              </p>
            )}
          </Block>
        )}

        {msg && (
          <Block
            icon={MessageCircle}
            title="Mensagens WhatsApp"
            hint="Como estão as mensagens automáticas"
            href="#emails"
            action="Ver mensagens"
            alert={msgProblems > 0}
          >
            <div className="grid grid-cols-3 gap-4">
              <Stat label="na fila, aguardando envio" value={msg.queued} />
              <Stat
                label="aguardando configuração"
                value={msg.pending_configuration}
                tone={msg.pending_configuration ? 'text-red-700' : ''}
              />
              <Stat
                label="com problema (falhou, sem telefone ou sem configuração)"
                value={msgProblems}
                tone={msgProblems ? 'text-red-700' : ''}
              />
            </div>
            {msg.public_base_url_configured === false && (
              <p className="text-sm font-medium text-red-800" role="alert">
                Falta o endereço público do site: mensagens com link ficam pendentes de
                configuração. Abra “Ver mensagens” e preencha o endereço para liberá-las.
              </p>
            )}
            {!!msg.held_by_daily_limit && (
              <p className="text-sm font-medium text-red-800" role="alert">
                {num(msg.held_by_daily_limit)} mensagem(ns) represada(s) pelo limite de{' '}
                {num(msg.daily_unique_limit)} contatos únicos em 24h ({num(msg.unique_sent_24h)}{' '}
                já usados). Elas saem sozinhas quando a janela abrir.
              </p>
            )}
            {msgProblems > 0 ? (
              <p className="text-sm font-medium text-red-800">
                {num(msg.failed)} mensagem(ns) falharam, {num(msg.missing_phone)} estão sem
                telefone e {num(msg.pending_configuration)} aguardam configuração. Abra “Ver
                mensagens” para resolver.
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                Nenhuma mensagem com erro.{' '}
                {msg.whatsapp_provider_configured
                  ? `Envio automático pela Meta ativo: ${num(Number(msg.sent || 0) + Number(msg.delivered || 0) + Number(msg.read || 0))} aceita(s)/entregue(s)/lida(s) nesta temporada.`
                  : 'As mensagens ficam na fila até o envio ser ativado.'}
              </p>
            )}
          </Block>
        )}
      </div>

      {home.photos && (
        <Card className="border-emerald-200 bg-emerald-50/50">
          <CardContent className="space-y-4 pt-5">
            <div className="flex items-center gap-3">
              <span className="rounded-xl bg-emerald-100 p-2.5 text-emerald-800">
                <Camera className="h-6 w-6" />
              </span>
              <div>
                <h2 className="text-lg font-bold leading-tight">Fotos e pacotes</h2>
                <p className="text-xs text-muted-foreground">
                  Contratações dos pacotes de fotos — é daqui que vem a receita
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Stat label="pacotes contratados" value={home.photos.contracts} />
              {home.photos.awaiting_contract !== null && (
                <Stat
                  label="autorizados ainda sem pacote"
                  value={home.photos.awaiting_contract}
                  tone={home.photos.awaiting_contract ? 'text-amber-800' : ''}
                />
              )}
              {home.photos.finance && (
                <>
                  <div className="min-w-0">
                    <p className="text-2xl font-bold leading-none text-emerald-800">
                      {money(home.photos.finance.total)}
                    </p>
                    <p className="mt-1 text-xs leading-snug text-muted-foreground">
                      valor contratado em fotos
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-2xl font-bold leading-none">{money(home.photos.finance.paid)}</p>
                    <p className="mt-1 text-xs leading-snug text-muted-foreground">
                      já recebido · falta {money(home.photos.finance.outstanding)}
                    </p>
                  </div>
                </>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild className="min-h-11">
                <a href="#contracts">
                  Ver contratações de fotos <ArrowUpRight className="ml-2 h-4 w-4" />
                </a>
              </Button>
              {home.photos.finance && (
                <Button asChild variant="outline" className="min-h-11">
                  <a href="#finance">Acompanhar recebimentos</a>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {funnel.data && (
        <Card>
          <CardHeader>
            <CardTitle>Como está a temporada</CardTitle>
            <CardDescription>
              Todas as escolas e turmas somadas, da lista oficial às pulseiras retiradas.
            </CardDescription>
          </CardHeader>
          <CardContent spacing="below-header">
            <SeasonFunnel totals={funnel.data.totals} meta={funnel.data.official_meta} season={funnel.data.season} />
            <Button asChild variant="outline" className="mt-3 min-h-11">
              <a href="#graduation-ops">Ver por escola/turma e pendências</a>
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-2">
        {d.calendar && (
          <Card>
            <CardHeader>
              <CardTitle>Próximas atividades</CardTitle>
              <CardDescription>Visitas, reuniões e compromissos agendados nas escolas.</CardDescription>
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
                  <Button asChild variant="outline" className="min-h-11">
                    <a href="#graduation-calendar">Organizar calendário</a>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}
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
    </div>
  );
}
