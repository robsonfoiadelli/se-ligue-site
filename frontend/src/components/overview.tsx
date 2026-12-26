import React, { useState } from 'react';
import {
  GraduationCap,
  Users,
  ShieldCheck,
  Camera,
  ArrowUpRight,
  Building2,
  Plus,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  useQuery,
  Busy,
  ErrorBox,
  ClassicLink,
  Field,
  SelectField,
  Modal,
  SaveButton,
} from './shared';
import { money, request, season } from '@/lib/api';
export function Overview({ can }: any) {
  const [expanded, setExpanded] = useState(false),
    [v, refresh] = useState(0),
    state = useQuery('summary', {}, false, v);
  if (state.loading) return <Busy />;
  if (state.error) return <ErrorBox message={state.error} retry={() => refresh((v) => v + 1)} />;
  const d = state.data;
  const cards = [
    {
      label: 'Alunos inscritos',
      value: d.students,
      icon: GraduationCap,
      color: 'bg-sky-100 text-sky-600',
      href: 'students',
      allowed: can('students'),
    },
    {
      label: 'Convidados',
      value: d.guests,
      icon: Users,
      color: 'bg-emerald-100 text-emerald-600',
      href: 'guests',
      allowed: can('guests'),
    },
    {
      label: 'Autorizações',
      value: d.authorizations,
      icon: ShieldCheck,
      color: 'bg-amber-100 text-amber-600',
      href: 'autorizacoes.php',
      allowed: can('authorizations'),
    },
    {
      label: 'Contratos de fotos',
      value: d.contracts,
      icon: Camera,
      color: 'bg-violet-100 text-violet-600',
      href: 'fotos.php',
      allowed: can('photos'),
    },
  ];
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.label} className="relative overflow-hidden shadow-sm">
            <CardContent className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">{c.label}</p>
                <p className="sl-metric-value mt-2 text-[28px] font-semibold tracking-tight">
                  {Number(c.value).toLocaleString('pt-BR')}
                </p>
                {c.allowed && (
                  <a
                    className="mt-3 inline-flex items-center text-xs text-sky-700 hover:underline"
                    href={c.href.endsWith('.php') ? c.href + '?season=' + season : '#' + c.href}
                  >
                    Ver registros <ArrowUpRight className="ml-1 h-3 w-3" />
                  </a>
                )}
              </div>
              <div className={'grid h-10 w-10 shrink-0 place-items-center rounded-lg ' + c.color}>
                <c.icon className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-4">
          <div>
            <CardTitle className="text-base">Suas escolas</CardTitle>
            <CardDescription className="mt-1">
              Alunos cadastrados na temporada {season}.
            </CardDescription>
          </div>
          {can('schools') && (
            <Button asChild variant="outline" size="sm">
              <a href="#schools">
                Gerenciar escolas <ArrowUpRight className="ml-2 h-4 w-4" />
              </a>
            </Button>
          )}
        </CardHeader>
        <CardContent spacing="below-header">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {(expanded ? d.schools : d.schools.slice(0, 3)).map((s) => (
              <div
                key={s.id}
                className="flex min-w-0 flex-col rounded-xl border bg-slate-50/40 p-5"
              >
                <p className="text-xs font-medium text-muted-foreground">Escola</p>
                <h3 className="mb-4 mt-2 min-h-12 break-words font-semibold">{s.name}</h3>
                <p className="text-3xl font-bold">{s.students}</p>
                <p className="text-xs text-muted-foreground">alunos inscritos</p>
                {can('students') && (
                  <a
                    className="mt-4 text-sm font-medium text-sky-700 hover:underline"
                    href={'alunos.php?season=' + season + '&school=' + s.id}
                  >
                    Ver alunos →
                  </a>
                )}
              </div>
            ))}
            {!d.schools.length && (
              <p className="text-sm text-muted-foreground">Nenhuma escola cadastrada.</p>
            )}
          </div>
          {d.schools.length > 3 && (
            <Button className="mt-4" variant="outline" onClick={() => setExpanded(!expanded)}>
              {expanded
                ? 'Mostrar menos escolas'
                : 'Mostrar todas as escolas (' + d.schools.length + ')'}
            </Button>
          )}
        </CardContent>
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardDescription>PRÓXIMOS PASSOS</CardDescription>
            <CardTitle>Organize as inscrições na escola</CardTitle>
          </CardHeader>
          <CardContent spacing="below-header" className="space-y-4">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Cadastre o aluno e o responsável mantendo escola e turma selecionadas entre os
              atendimentos.
            </p>
            {can('students', true) && (
              <Button asChild>
                <a href="#students">
                  Abrir alunos <ArrowUpRight className="ml-2 h-4 w-4" />
                </a>
              </Button>
            )}
          </CardContent>
        </Card>
        {can('finance') && (
          <Card>
            <CardHeader>
              <CardDescription>FINANCEIRO</CardDescription>
              <CardTitle>Recebimentos dos contratos</CardTitle>
            </CardHeader>
            <CardContent spacing="below-header" className="space-y-3">
              {[
                ['Contratado', d.finance.total],
                ['Recebido', d.finance.paid],
                ['A receber', Number(d.finance.total) - Number(d.finance.paid)],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between border-b pb-3 text-sm">
                  <span className="text-muted-foreground">{label}</span>
                  <strong>{money(value)}</strong>
                </div>
              ))}
              <ClassicLink href={'fotos.php?sec=financeiro&season=' + season}>
                Abrir financeiro
              </ClassicLink>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
export { Schools } from './schools';
