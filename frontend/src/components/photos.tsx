import { SortIndicator } from './ui/sort-indicator';
import { PanelSelect } from '@/components/ui/panel-select';
import { usePanelState } from '@/lib/panel-state';
import { ListTools, QueryActivity } from './list-tools';
import React, { useEffect, useRef, useState } from 'react';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from './ui/table';
import { Busy, ErrorBox, Phone, Pager, Modal, Field, useQuery, useDebounce } from './shared';
import { PhotoContract, productionFlags, deliveryFlags } from './photo-contract';
import { PhotoPackages } from './photo-packages';
import { PhotoAttendance } from './photo-attendance';
import { boot, request, money, date, season } from '@/lib/api';
export function PhotoWorkspace(props: any) {
  return props.mode === 'packages' ? (
    <PhotoPackages notify={props.notify} />
  ) : props.mode === 'attendance' ? (
    <PhotoAttendance {...props} />
  ) : (
    <PhotoContracts {...props} />
  );
}
const sorts = [
  ['student_name', 'Aluno'],
  ['school_name', 'Escola'],
  ['class_name', 'Turma'],
  ['guardian', 'Responsável'],
  ['package_name', 'Pacote'],
  ['total', 'Contratado'],
  ['paid', 'Recebido'],
  ['balance', 'Saldo'],
  ['production', 'Produção'],
  ['delivery', 'Entrega'],
  ['attendance', 'Atendimento'],
  ['created_at', 'Criação'],
];
function FinanceSummary({ version, onSchool }: any) {
  const state = useQuery('finance_schools', {}, false, version);
  if (state.loading) return <Busy />;
  if (state.error) return <ErrorBox message={state.error} />;
  const rows = state.data,
    totals = rows.reduce(
      (v, r) => ({
        total: v.total + Number(r.total),
        paid: v.paid + Number(r.paid),
        balance: v.balance + Number(r.balance),
      }),
      { total: 0, paid: 0, balance: 0 },
    );
  return (
    <div className="space-y-5">
      <p className="text-xs text-muted-foreground">
        Resumo de todas as escolas da temporada {season}. Os filtros abaixo se aplicam à listagem de
        contratos.
      </p>
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ['total', 'Contratado'],
          ['paid', 'Recebido'],
          ['balance', 'A receber'],
        ].map(([k, label]) => (
          <Card key={k}>
            <CardContent className="">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-2 text-2xl font-bold">{money(totals[k])}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold">Recebimentos por escola</h2>
            <div className="flex flex-wrap gap-2">
              {[
                ['csv', 'CSV'],
                ['xlsx', 'Excel'],
                ['print', 'Imprimir / PDF'],
              ].map(([format, label]) => (
                <Button key={format} asChild variant="outline" size="sm">
                  <a
                    href={
                      'api.php?' +
                      new URLSearchParams({
                        action: 'report_export',
                        format,
                        viewfinance: '1',
                        season: String(season),
                      })
                    }
                    target={format === 'print' ? '_blank' : undefined}
                    rel="noopener"
                  >
                    {label}
                  </a>
                </Button>
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onSchool(String(r.id))}
                aria-label={'Ver contratos da escola ' + r.name}
                className="rounded-lg border p-4 text-left transition-colors hover:border-primary/40 hover:bg-muted/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-sm font-medium leading-snug">{r.name}</h3>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {r.contracts} contratos
                  </span>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-3">
                  <div>
                    <dt className="text-xs text-muted-foreground">Recebido</dt>
                    <dd className="mt-1 font-semibold tabular-nums text-emerald-700">
                      {money(r.paid)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">A receber</dt>
                    <dd className="mt-1 font-semibold tabular-nums">{money(r.balance)}</dd>
                  </div>
                </dl>
                <p className="mt-3 border-t pt-2 text-xs text-muted-foreground">
                  Contratado <span className="float-right tabular-nums">{money(r.total)}</span>
                </p>
              </button>
            ))}
          </div>
          {!rows.length && (
            <p className="p-4 text-sm text-muted-foreground">Nenhum contrato nesta temporada.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
function PhotoContracts({ mode, catalog, can, notify }: any) {
  const linked =
    new URLSearchParams(location.search).has('school') ||
    new URLSearchParams(location.search).has('payment');
  const [filters, setFilters] = usePanelState(
      'photos:filters:' + location.search,
      {
        q: '',
        school_id: new URLSearchParams(location.search).get('school') || '',
        class_id: '',
        payment: new URLSearchParams(location.search).get('payment') || '',
        production: '',
        delivery: '',
      },
      false,
      linked,
    ),
    [sort, setSort] = usePanelState('photos:sort:' + location.search, 'student_name'),
    [direction, setDirection] = usePanelState('photos:direction:' + location.search, 'asc'),
    [page, setPage] = usePanelState('photos:page:' + location.search, 1, false, linked),
    [version, refresh] = useState(0),
    [selected, setSelected] = useState<number[]>([]),
    [contract, setContract] = useState<any>(null),
    [initialSection, setSection] = useState('detail'),
    [deletion, setDeletion] = useState<any>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [pageSize, setPageSize] = usePanelState('photos:size', 30, true);
  const q = useDebounce(filters.q),
    params = { kind: 'contracts', ...filters, q, sort, direction, page, page_size: pageSize },
    state = useQuery('list', params, false, version),
    anchor = useRef<HTMLDivElement>(null),
    admin = boot.user.role === 'admin';
  useEffect(() => setSelected([]), [JSON.stringify(params), version]);
  function filter(key: string, value: string) {
    setSelected([]);
    setFilters((f) => ({ ...f, [key]: value, ...(key === 'school_id' ? { class_id: '' } : {}) }));
    setPage(1);
  }
  function order(key: string) {
    setSort(key);
    setDirection(sort === key && direction === 'asc' ? 'desc' : 'asc');
    setPage(1);
  }
  const updated = () => {
    refresh((v) => v + 1);
    notify('Contrato atualizado.');
  };
  const url = (action: string) =>
    'api.php?' + new URLSearchParams({ action, season: String(season), ...params } as any);
  async function preview(ids: number[]) {
    setBusy(true);
    setError('');
    try {
      const p = await request('bulk_delete_preview', {
        kind: 'contracts',
        ids: JSON.stringify(ids),
      });
      setDeletion({ ...p, ids });
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }
  function open(row: any) {
    setSection(
      mode === 'production' && can('photos', true)
        ? 'production'
        : mode === 'delivery' && can('photos', true)
          ? 'delivery'
          : mode === 'finance' && can('finance', true)
            ? 'finance'
            : 'detail',
    );
    setContract(row);
  }
  return (
    <div className="space-y-6">
      {mode === 'finance' && (
        <FinanceSummary
          version={version}
          onSchool={(id) => {
            filter('school_id', id);
            anchor.current?.scrollIntoView({
              block: 'start',
              behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
                ? 'instant'
                : 'smooth',
            });
          }}
        />
      )}
      <QueryActivity state={state} />
      <div ref={anchor} className="scroll-mt-24">
        <Card>
          <CardContent className="space-y-5">
            <ListTools
              name="photos"
              filters={filters}
              onApply={(v: any) => {
                setFilters({ ...filters, ...v });
                setPage(1);
              }}
              pageSize={pageSize}
              onPageSize={(v: number) => {
                setPageSize(v);
                setPage(1);
              }}
            />
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <Input
                aria-label="Buscar contrato por aluno"
                value={filters.q}
                onChange={(e) => filter('q', e.target.value)}
                placeholder="Buscar nome do aluno…"
              />
              <PanelSelect
                aria-label="Escola dos contratos"
                value={filters.school_id}
                onChange={(e) => filter('school_id', e.target.value)}
              >
                <option value="">Todas as escolas</option>
                {catalog.schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </PanelSelect>
              <PanelSelect
                aria-label="Turma dos contratos"
                value={filters.class_id}
                onChange={(e) => filter('class_id', e.target.value)}
              >
                <option value="">Todas as turmas</option>
                {catalog.classes
                  .filter((c) => !filters.school_id || String(c.school_id) === filters.school_id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </PanelSelect>
              <PanelSelect
                aria-label="Pagamento dos contratos"
                value={filters.payment}
                onChange={(e) => filter('payment', e.target.value)}
              >
                <option value="">Todos os pagamentos</option>
                <option value="pending">Pendente / parcial</option>
                <option value="paid">Quitado</option>
              </PanelSelect>
              <PanelSelect
                aria-label="Produção dos contratos"
                value={filters.production}
                onChange={(e) => filter('production', e.target.value)}
              >
                <option value="">Todas as produções</option>
                {['A produzir', 'Em produção', 'Impresso', 'Pronto'].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </PanelSelect>
              <PanelSelect
                aria-label="Entrega dos contratos"
                value={filters.delivery}
                onChange={(e) => filter('delivery', e.target.value)}
              >
                <option value="">Todas as entregas</option>
                <option>Pendente</option>
                <option>Entregue</option>
              </PanelSelect>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <PanelSelect
                  aria-label="Ordenar contratos por"
                  className="w-40"
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value);
                    setPage(1);
                  }}
                >
                  {sorts.map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </PanelSelect>
                <PanelSelect
                  aria-label="Direção da ordenação dos contratos"
                  className="w-36"
                  value={direction}
                  onChange={(e) => {
                    setDirection(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="asc">Crescente</option>
                  <option value="desc">Decrescente</option>
                </PanelSelect>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => refresh((v) => v + 1)}>
                  Atualizar
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setFilters({
                      q: '',
                      school_id: '',
                      class_id: '',
                      payment: '',
                      production: '',
                      delivery: '',
                    });
                    setPage(1);
                  }}
                >
                  Limpar filtros
                </Button>
                <Button asChild variant="outline" size="sm">
                  <a href={url('xlsx')}>Excel</a>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <a href={url('export')}>CSV</a>
                </Button>
              </div>
            </div>
            {admin && (
              <div className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 p-3 text-xs">
                <span>{selected.length} selecionado(s) nesta página</span>
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={
                    busy ||
                    !selected.length ||
                    state.loading ||
                    state.refreshing ||
                    !!state.refreshError
                  }
                  onClick={() => preview(selected)}
                >
                  Excluir selecionados
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setSelected([])}>
                  Limpar seleção
                </Button>
              </div>
            )}
            {state.loading ? (
              <Busy />
            ) : state.error ? (
              <ErrorBox message={state.error} retry={() => refresh((v) => v + 1)} />
            ) : (
              <>
                <div className="overflow-x-auto rounded-xl border">
                  <Table preferencesKey="photo-contracts">
                    <TableHeader>
                      <TableRow>
                        {admin && (
                          <TableHead>
                            <input
                              type="checkbox"
                              aria-label="Selecionar contratos da página"
                              checked={
                                !!state.data.rows.length &&
                                selected.length === state.data.rows.length
                              }
                              onChange={(e) =>
                                setSelected(
                                  e.target.checked ? state.data.rows.map((r) => Number(r.id)) : [],
                                )
                              }
                            />
                          </TableHead>
                        )}
                        {[
                          ['student_name', 'Aluno / responsável'],
                          ['school_name', 'Escola / turma'],
                          ['package_name', 'Pacote'],
                          ['paid', 'Valores'],
                          [
                            mode === 'delivery' ? 'delivery' : 'production',
                            mode === 'delivery' ? 'Entrega' : 'Produção',
                          ],
                        ].map(([k, label]) => (
                          <TableHead
                            key={k}
                            aria-sort={
                              sort === k
                                ? direction === 'asc'
                                  ? 'ascending'
                                  : 'descending'
                                : 'none'
                            }
                          >
                            <button onClick={() => order(k)}>
                              {label} <SortIndicator active={sort === k} direction={direction} />
                            </button>
                          </TableHead>
                        ))}
                        <TableHead>Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {state.data.rows.map((r) => (
                        <TableRow
                          key={r.id}
                          onOpen={() => open(r)}
                          aria-label={'Abrir contrato de ' + r.student_name}
                        >
                          {admin && (
                            <TableCell>
                              <input
                                type="checkbox"
                                aria-label={'Selecionar contrato de ' + r.student_name}
                                checked={selected.includes(Number(r.id))}
                                onChange={(e) =>
                                  setSelected(
                                    e.target.checked
                                      ? [...selected, Number(r.id)]
                                      : selected.filter((id) => id !== Number(r.id)),
                                  )
                                }
                              />
                            </TableCell>
                          )}
                          <TableCell className="min-w-48">
                            <p className="font-medium">{r.student_name}</p>
                            <p className="my-1 text-xs text-muted-foreground">{r.guardian}</p>
                            <Phone value={r.whatsapp} />
                            <p className="text-xs text-muted-foreground">{r.email}</p>
                          </TableCell>
                          <TableCell className="min-w-36">
                            {r.school_name}
                            <p className="text-xs text-muted-foreground">{r.class_name}</p>
                          </TableCell>
                          <TableCell className="min-w-36">
                            {r.package_name}
                            <p className="mt-1 text-xs text-muted-foreground">
                              {date(r.created_at)}
                            </p>
                          </TableCell>
                          <TableCell className="min-w-40 text-xs">
                            <p>Total: {money(r.total)}</p>
                            <p className="mt-1">Recebido: {money(r.paid)}</p>
                            <p className="mt-1 font-semibold">
                              Saldo: {money(Number(r.total) - Number(r.paid))}
                            </p>
                            <Badge
                              className="mt-2"
                              variant={Number(r.paid) >= Number(r.total) ? 'secondary' : 'outline'}
                            >
                              {Number(r.paid) >= Number(r.total) ? 'Quitado' : 'Saldo pendente'}
                            </Badge>
                          </TableCell>
                          <TableCell className="min-w-48">
                            <Badge variant="secondary">
                              {mode === 'delivery' ? r.delivery : r.production}
                            </Badge>
                            <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                              {(mode === 'delivery' ? deliveryFlags : productionFlags).map(
                                ([k, label]) => (
                                  <li key={k}>
                                    {Number(r[k]) ? '✓' : '○'} {label}
                                  </li>
                                ),
                              )}
                            </ul>
                            {mode === 'delivery' && r.delivery_date && (
                              <p className="mt-2 text-xs">{date(r.delivery_date)}</p>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-2">
                              {admin && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  disabled={busy}
                                  onClick={() => preview([Number(r.id)])}
                                >
                                  Excluir
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {!state.data.rows.length && (
                    <p className="p-10 text-center text-sm text-muted-foreground">
                      Nenhum contrato com estes filtros.
                    </p>
                  )}
                </div>
                <Pager
                  page={state.data.page}
                  pages={state.data.pages}
                  total={state.data.total}
                  onPage={setPage}
                />
              </>
            )}
          </CardContent>
        </Card>
      </div>
      {contract && (
        <PhotoContract
          row={contract}
          can={can}
          initialSection={initialSection}
          onClose={() => setContract(null)}
          onSaved={updated}
        />
      )}{' '}
      {deletion && (
        <Modal
          title="Conferir exclusão de contratos"
          open
          onClose={() => setDeletion(null)}
          busy={busy}
          description="Contratos com recebimento ou entrega registrada serão preservados."
        >
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              setBusy(true);
              setError('');
              try {
                await request('bulk_delete', {
                  kind: 'contracts',
                  ids: JSON.stringify(deletion.ids),
                  digest: deletion.digest,
                  confirmation: new FormData(e.currentTarget).get('confirmation'),
                });
                setDeletion(null);
                updated();
              } catch (e: any) {
                setError(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <p className="text-sm">
              {deletion.eligible} podem ser excluídos. {deletion.blocked} serão preservados.
            </p>
            <ul className="max-h-60 space-y-2 overflow-auto rounded-lg border p-3 text-sm">
              {deletion.items.map((r) => (
                <li key={r.id}>
                  <strong>{r.name}</strong> · {r.blocked || 'Será excluído'}
                </li>
              ))}
            </ul>
            {deletion.eligible > 0 && (
              <Field
                label="Digite EXCLUIR para confirmar"
                name="confirmation"
                pattern="EXCLUIR"
                autoComplete="off"
              />
            )}
            {error && <ErrorBox message={error} />}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setDeletion(null)}
              >
                Cancelar
              </Button>
              {deletion.eligible > 0 && (
                <Button variant="destructive" type="submit" disabled={busy}>
                  Excluir os contratos liberados
                </Button>
              )}
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
