import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { ErrorBox } from './shared';
export function SchoolOverview({ schools, classes, data, loading, error, onSchool, onRetry }: any) {
  const studentsVisible = !!data?.students_visible,
    authorizationVisible = !!data?.authorization_visible;
  const items = schools.map((s) => {
    const row = data?.rows?.find((r) => Number(r.school_id) === Number(s.id));
    return {
      ...s,
      classes: classes.filter((c) => Number(c.school_id) === Number(s.id)).length,
      students: Number(row?.students || 0),
      authorized: Number(row?.authorized || 0),
    };
  });
  const sum = (key: string) => items.reduce((n, s) => n + s[key], 0),
    students = sum('students'),
    authorized = sum('authorized'),
    pending = Math.max(0, students - authorized),
    pct = students ? Math.round((100 * authorized) / students) : 0;
  const top = [...items]
      .sort(
        (a, b) =>
          (studentsVisible ? b.students - a.students : b.classes - a.classes) ||
          a.name.localeCompare(b.name, 'pt-BR'),
      )
      .slice(0, 5),
    max = Math.max(1, ...top.map((s) => (studentsVisible ? s.students : s.classes)));
  return (
    <div className="space-y-4">
      <div
        aria-label="Resumo das escolas filtradas"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        {[
          ['Escolas no filtro', items.length],
          ['Turmas no filtro', sum('classes')],
          ...(loading
            ? [
                ['Alunos', '…'],
                ['Autorizações', '…'],
              ]
            : studentsVisible
              ? [
                  ['Alunos no filtro', students],
                  ...(authorizationVisible ? [['Autorizações recebidas', authorized]] : []),
                ]
              : []),
        ].map(([label, value]) => (
          <Card key={String(label)}>
            <CardContent className="p-4 sm:p-4">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-2 text-2xl font-semibold tabular-nums">
                {typeof value === 'number' ? value.toLocaleString('pt-BR') : value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
      {error && <ErrorBox message={error} retry={onRetry} />}
      <div className={'grid gap-4 ' + (authorizationVisible ? 'lg:grid-cols-2' : '')}>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              {studentsVisible ? 'Alunos por escola' : 'Turmas por escola'}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Até cinco escolas do filtro. Clique para filtrar a lista.
            </p>
          </CardHeader>
          <CardContent spacing="below-header" className="space-y-3">
            {loading ? (
              <p className="text-sm text-muted-foreground">Carregando indicadores…</p>
            ) : !top.length ? (
              <p className="text-sm text-muted-foreground">Nenhuma escola corresponde ao filtro.</p>
            ) : (
              top.map((s) => (
                <Button
                  key={s.id}
                  variant="ghost"
                  className="h-auto w-full flex-col items-stretch gap-1.5 px-2 py-1.5 text-left font-normal"
                  onClick={() => onSchool(s.name)}
                  aria-label={'Filtrar escola ' + s.name}
                >
                  <span className="flex min-w-0 justify-between gap-3 text-xs">
                    <span className="truncate">{s.name}</span>
                    <strong>{studentsVisible ? s.students : s.classes}</strong>
                  </span>
                  <span
                    aria-hidden="true"
                    className="block h-2 w-full overflow-hidden rounded-sm bg-muted"
                  >
                    <span
                      className="block h-full rounded-sm bg-primary transition-[width] duration-200 motion-reduce:transition-none"
                      style={{
                        width: `${(100 * (studentsVisible ? s.students : s.classes)) / max}%`,
                      }}
                    />
                  </span>
                </Button>
              ))
            )}
          </CardContent>
        </Card>
        {authorizationVisible && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Autorizações de participação</CardTitle>
              <p className="text-xs text-muted-foreground">
                Entre os alunos das escolas no filtro, nesta temporada.
              </p>
            </CardHeader>
            <CardContent spacing="below-header">
              {loading ? (
                <p className="text-sm text-muted-foreground">Carregando indicadores…</p>
              ) : (
                <div className="space-y-5">
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-semibold tracking-tight tabular-nums">
                      {pct}%
                    </span>
                    <span className="text-xs text-muted-foreground">
                      dos alunos com autorização
                    </span>
                  </div>
                  <div
                    role="img"
                    aria-label={`${authorized} autorizações recebidas e ${pending} pendentes`}
                    className="flex h-3 overflow-hidden rounded-sm bg-muted"
                  >
                    <span
                      className="bg-emerald-500 transition-[width] duration-200 motion-reduce:transition-none"
                      style={{ width: `${students ? (100 * authorized) / students : 0}%` }}
                    />
                  </div>
                  <dl className="grid grid-cols-2 gap-4 border-t pt-4">
                    <div>
                      <dt className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="h-2 w-2 rounded-sm bg-emerald-500" />
                        Recebidas
                      </dt>
                      <dd className="mt-2 text-xl font-semibold tabular-nums">
                        {authorized.toLocaleString('pt-BR')}
                      </dd>
                    </div>
                    <div>
                      <dt className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="h-2 w-2 rounded-sm bg-muted-foreground/30" />
                        Pendentes
                      </dt>
                      <dd className="mt-2 text-xl font-semibold tabular-nums">
                        {pending.toLocaleString('pt-BR')}
                      </dd>
                    </div>
                  </dl>
                  <p className="text-xs text-muted-foreground">
                    {students.toLocaleString('pt-BR')} alunos nas escolas do filtro.
                  </p>
                </div>
              )}
              {!students && (
                <p className="mt-3 text-center text-xs text-muted-foreground">
                  Ainda não há alunos neste filtro.
                </p>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
