import React, { useMemo, useState } from 'react';
import { season } from '@/lib/api';
import { useQuery, Busy, ErrorBox } from './shared';
import { Button } from './ui/button';
import { SelectField as BaseSelect } from './shared';
function SelectField({ options, label, ...props }: any) {
  return (
    <BaseSelect name={'comparison-' + label.replace(/\s/g, '-')} label={label} {...props}>
      {options.map((o: any) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </BaseSelect>
  );
}
import { Input } from './ui/input';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from './ui/table';
import { schoolHref } from '@/lib/school-workspace';
export function SchoolComparison({ catalog }: any) {
  const years = catalog.seasons.map((s: any) => Number(s.year)).filter((y: number) => y !== season);
  const [compare, setCompare] = useState(
      years.find((y: number) => y < season) || years[0] || season - 1,
    ),
    [metric, setMetric] = useState('students'),
    [query, setQuery] = useState(''),
    [filter, setFilter] = useState('all'),
    [revision, refresh] = useState(0);
  const state = useQuery('school_comparison', { compare }, false, revision);
  const d = state.data;
  const metrics = [
    ...(d?.students_visible ? [['students', 'Alunos inscritos']] : [['classes', 'Turmas']]),
    ...(d?.authorization_visible
      ? [
          ['pending', 'Autorizações pendentes'],
          ['rate', 'Autorizados (%)'],
        ]
      : []),
  ];
  const selected = metrics.some(([k]) => k === metric) ? metric : metrics[0][0];
  const rows = useMemo(
    () =>
      (d?.current || [])
        .map((r: any) => {
          const p = d.previous.find((v: any) => Number(v.id) === Number(r.id)) || {};
          const count = Number(r.students || 0),
            previous = Number(p.students || 0);
          return {
            ...r,
            students: count,
            previous,
            delta: count - previous,
            pending: Math.max(0, count - Number(r.authorized || 0)),
            rate: count ? Math.round((100 * Number(r.authorized || 0)) / count) : null,
          };
        })
        .filter(
          (r: any) =>
            r.name
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .toLowerCase()
              .includes(
                query
                  .normalize('NFD')
                  .replace(/[\u0300-\u036f]/g, '')
                  .toLowerCase(),
              ) &&
            (filter === 'all' ||
              (filter === 'pending' && r.pending > 0) ||
              (filter === 'empty' && r.students === 0) ||
              (filter === 'hidden' && Number(r.hidden))),
        )
        .sort(
          (a: any, b: any) =>
            Number(b[selected] || 0) - Number(a[selected] || 0) ||
            a.name.localeCompare(b.name, 'pt-BR'),
        ),
    [d, query, filter, selected],
  );
  function href(r: any) {
    return selected === 'pending'
      ? `alunos.php?season=${season}&school=${r.id}&from_school=${r.id}&authorization=pending`
      : schoolHref(r.id, 'summary');
  }
  function exportCsv() {
    const keys = [
      'Escola',
      'Turmas',
      ...(d.students_visible ? ['Alunos ' + season, 'Alunos ' + compare, 'Variação'] : []),
      ...(d.authorization_visible ? ['Autorizados', 'Pendentes', 'Autorizados (%)'] : []),
    ];
    const safe = (v: any) =>
      '"' + String(/^\s*[=+\-@]/.test(String(v)) ? '\u200b' + v : v).replace(/"/g, '""') + '"';
    const lines = [
      keys,
      ...rows.map((r: any) => [
        r.name,
        r.classes,
        ...(d.students_visible
          ? [r.students, d.previous_exists ? r.previous : '', d.previous_exists ? r.delta : '']
          : []),
        ...(d.authorization_visible ? [r.authorized, r.pending, r.rate ?? ''] : []),
      ]),
    ];
    const u = URL.createObjectURL(
      new Blob(['\ufeff' + lines.map((v) => v.map(safe).join(';')).join('\r\n')], {
        type: 'text/csv;charset=utf-8',
      }),
    );
    const a = document.createElement('a');
    a.href = u;
    a.download = `escolas-${season}-comparativo.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  }
  return (
    <section
      className="space-y-5 rounded-xl border bg-white p-4 sm:p-5"
      aria-label="Comparativo das escolas"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Comparar e priorizar escolas</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Números da temporada {season}. Clique na escola para acompanhar ou nas pendências para
            consultar os alunos.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => refresh((v) => v + 1)}>
          Atualizar comparação
        </Button>
      </div>
      <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Input
          aria-label="Buscar escola no comparativo"
          placeholder="Buscar escola…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <SelectField
          label="Comparar com"
          value={compare}
          onChange={(e) => setCompare(Number(e.target.value))}
          options={(years.length ? years : [season - 1]).map((y) => ({
            value: y,
            label: String(y),
          }))}
        />
        <SelectField
          label="Ordenar indicador"
          value={selected}
          onChange={(e) => setMetric(e.target.value)}
          options={metrics.map(([value, label]) => ({ value, label }))}
        />
        <SelectField
          label="Prioridade"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          options={[
            { value: 'all', label: 'Todas as escolas' },
            ...(d?.authorization_visible
              ? [{ value: 'pending', label: 'Com autorizações pendentes' }]
              : []),
            ...(d?.students_visible
              ? [{ value: 'empty', label: 'Sem alunos nesta temporada' }]
              : []),
            { value: 'hidden', label: 'Ocultas nos formulários' },
          ]}
        />
      </div>
      {state.refreshError && <ErrorBox message={state.refreshError} />}
      {state.loading ? (
        <Busy />
      ) : state.error ? (
        <ErrorBox message={state.error} />
      ) : (
        <>
          {!d?.previous_exists && (
            <p role="status" className="text-sm text-amber-800">
              A temporada {compare} não está cadastrada. Não há base anterior para calcular a
              variação.
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            {rows.length} escolas no filtro · Turmas são compartilhadas entre temporadas. Variação
            compara inscritos, não mede desempenho da escola.
          </p>
          <div className="grid gap-2 sm:grid-cols-2" aria-label="Indicador por escola">
            {rows.slice(0, 8).map((r: any) => (
              <a
                key={r.id}
                href={href(r)}
                className="rounded-lg border p-3 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <span className="flex justify-between gap-3 text-sm">
                  <span>{r.name}</span>
                  <strong>
                    {r[selected] ?? '—'}
                    {selected === 'rate' && r.rate !== null ? '%' : ''}
                  </strong>
                </span>
                <span
                  aria-hidden="true"
                  className="mt-3 block h-2 overflow-hidden rounded-sm bg-muted"
                >
                  <span
                    className="block h-full rounded-sm bg-primary transition-[width] duration-200 motion-reduce:transition-none"
                    style={{
                      width: `${(100 * Number(r[selected] || 0)) / Math.max(1, ...rows.map((v: any) => Number(v[selected] || 0)))}%`,
                    }}
                  />
                </span>
              </a>
            ))}
          </div>
          <div className="flex justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              Gráfico: até oito escolas. Tabela e exportação: todas do filtro.
            </p>
            <Button size="sm" variant="outline" disabled={!rows.length} onClick={exportCsv}>
              Exportar comparação
            </Button>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Escola</TableHead>
                  <TableHead>Turmas</TableHead>
                  {d?.students_visible && (
                    <>
                      <TableHead>Alunos {season}</TableHead>
                      <TableHead>Alunos {compare}</TableHead>
                      <TableHead>Variação</TableHead>
                    </>
                  )}
                  {d?.authorization_visible && (
                    <>
                      <TableHead>Autorizados</TableHead>
                      <TableHead>Pendentes</TableHead>
                    </>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r: any) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <a
                        className="font-medium text-primary underline-offset-4 hover:underline"
                        href={schoolHref(r.id, 'summary')}
                      >
                        {r.name}
                      </a>
                      {Number(r.hidden) !== 0 && (
                        <p className="text-xs text-muted-foreground">Oculta nos formulários</p>
                      )}
                    </TableCell>
                    <TableCell>{r.classes}</TableCell>
                    {d?.students_visible && (
                      <>
                        <TableCell>{r.students}</TableCell>
                        <TableCell>{d.previous_exists ? r.previous : '—'}</TableCell>
                        <TableCell>
                          {d.previous_exists ? (r.delta > 0 ? '+' : '') + r.delta : '—'}
                        </TableCell>
                      </>
                    )}
                    {d?.authorization_visible && (
                      <>
                        <TableCell>
                          {r.authorized} · {r.rate === null ? '—' : r.rate + '%'}
                        </TableCell>
                        <TableCell>
                          <a
                            className="text-amber-800 underline"
                            href={`alunos.php?season=${season}&school=${r.id}&from_school=${r.id}&authorization=pending`}
                          >
                            {r.pending} · Ver alunos
                          </a>
                        </TableCell>
                      </>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {!rows.length && (
              <p className="p-5 text-sm text-muted-foreground">
                Nenhuma escola corresponde aos filtros.
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
