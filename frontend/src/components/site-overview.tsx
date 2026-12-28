import React, { useState } from 'react';
import { boot, season } from '@/lib/api';
import { useQuery, Busy, ErrorBox } from './shared';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';
import { QueryActivity } from './list-tools';
import { GraduationCap, Compass, BookOpen, ArrowUpRight } from 'lucide-react';
function url(href: string) {
  if (href.startsWith('#')) return href;
  const [path, hash] = href.split('#');
  return path + (path.includes('?') ? '&' : '?') + 'season=' + season + (hash ? '#' + hash : '');
}
export function SiteOverview({ can }: any) {
  const [version, refresh] = useState(0);
  const state = useQuery('site_overview', {}, false, version);
  if (state.loading) return <Busy />;
  if (state.error) return <ErrorBox message={state.error} retry={() => refresh((v) => v + 1)} />;
  const d = state.data;
  if (!d?.graduation || (boot.user.role === 'admin' && (!d.fejef || !d.study)))
    return (
      <ErrorBox
        message="Não foi possível obter os totais dos projetos. Confira se todos os arquivos da atualização foram enviados."
        retry={() => refresh((v) => v + 1)}
      />
    );
  const projects = [
    {
      key: 'graduation',
      title: 'Formaturas',
      description: 'Escolas, alunos e acompanhamento da temporada ' + season,
      icon: GraduationCap,
      href: can('dashboard') ? '#graduation-overview' : can('students') ? '#students' : '',
      data: d.graduation,
    },
    ...(boot.user.role === 'admin'
      ? [
          {
            key: 'fejef',
            title: 'FEJEF',
            description: 'Feira do estudante · edição ' + d.fejef?.year,
            icon: Compass,
            href: '#fejef',
            data: d.fejef,
          },
          {
            key: 'study',
            title: 'AprovaQuest',
            description: 'Preparação para vestibulares e central de questões',
            icon: BookOpen,
            href: '#university',
            data: d.study,
          },
        ]
      : []),
  ];
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Escolha uma área para começar.</p>
        <QueryActivity state={state} />
        <Button
          size="sm"
          variant="outline"
          disabled={state.refreshing}
          onClick={() => refresh((v) => v + 1)}
        >
          Atualizar indicadores
        </Button>
      </div>
      <div className="grid items-stretch gap-4 lg:grid-cols-3">
        {projects
          .filter((p) => p.href || p.data.metrics.length)
          .map((p) => (
            <Card key={p.key} className="flex flex-col">
              <CardContent className="flex flex-1 flex-col gap-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-sky-50 p-2.5 text-sky-700">
                    <p.icon className="h-5 w-5" />
                  </div>
                  <h2 className="text-base font-semibold">{p.title}</h2>
                </div>
                <p className="text-sm text-muted-foreground">{p.description}</p>
                {p.data.ready === false ? (
                  <p className="rounded-lg bg-slate-50 p-3 text-xs">
                    Ainda não ativado. Configure o projeto para começar.
                  </p>
                ) : (
                  <details className="sl-disclosure mt-auto">
                    <summary>Ver números e registros</summary>
                    <div className="space-y-2 pt-2">
                    {p.data.metrics.map((m: any) => (
                      <a
                        key={m.label}
                        href={url(m.href)}
                        className="sl-project-metric flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors hover:bg-sky-50 focus-visible:ring-2 focus-visible:ring-sky-500"
                      >
                        <span className="text-sm">{m.label}</span>
                        <span className="flex items-center gap-2 font-semibold">
                          {Number(m.value).toLocaleString('pt-BR')}
                          <ArrowUpRight className="h-4 w-4" />
                        </span>
                      </a>
                    ))}
                    </div>
                  </details>
                )}
                {p.href && (
                  <Button asChild variant={p.key === "graduation" ? "default" : "outline"} className="mt-auto w-full">
                    <a href={p.href}>
                      Abrir {p.title}
                      <ArrowUpRight className="ml-2 h-4 w-4" />
                    </a>
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
      </div>
    </div>
  );
}
