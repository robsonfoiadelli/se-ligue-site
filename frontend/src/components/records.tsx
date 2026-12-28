import { SortIndicator } from './ui/sort-indicator';
import { PanelSelect } from '@/components/ui/panel-select';
import { usePanelState } from '@/lib/panel-state';
import { ListTools, QueryActivity } from './list-tools';
import { SecondaryActions } from './secondary-actions';
import { ResultSummary } from './result-summary';
import React, { useEffect, useState } from 'react';
import { Plus, Search, RefreshCw, Download, ScanLine } from 'lucide-react';
import { Card, CardContent } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { Table, TableHeader, TableBody, TableHead, TableCell, TableRow } from './ui/table';
import {
  Field,
  Phone,
  Modal,
  SaveButton,
  Busy,
  ErrorBox,
  Pager,
  useQuery,
  useDebounce,
} from './shared';
import { StudentForm } from './student-wizard';
import { GuestForm } from './guest-form';
import { StudentDetail } from './student-detail';
import { request, season, boot, date } from '@/lib/api';
export { StudentForm };
export function Records({ kind, catalog, can, notify }: any) {
  const linked =
    new URLSearchParams(location.search).has('q') ||
    new URLSearchParams(location.search).has('school') ||
    new URLSearchParams(location.search).has('authorization');
  const [filters, setFilters] = usePanelState(
      'records:' + kind + ':filters:' + location.search,
      {
        q: new URLSearchParams(location.search).get('q') || '',
        school_id: new URLSearchParams(location.search).get('school') || '',
        class_id: new URLSearchParams(location.search).get('class') || '',
        status: '',
        authorization: new URLSearchParams(location.search).get('authorization') || '',
        tag: '',
      },
      false,
      linked,
    ),
    [page, setPage] = usePanelState(
      'records:' + kind + ':page:' + location.search,
      1,
      false,
      linked,
    ),
    [sort, setSort] = usePanelState('records:' + kind + ':sort:' + location.search, 'name'),
    [direction, setDirection] = usePanelState(
      'records:' + kind + ':direction:' + location.search,
      'asc',
    ),
    [pageSize, setPageSize] = usePanelState('records:' + kind + ':page-size', 30, true),
    [version, refresh] = useState(0),
    [editor, edit] = useState<any>(null),
    [detail, showDetail] = useState<number | null>(() =>
      kind === 'students' &&
      /^[1-9]\d*$/.test(new URLSearchParams(location.search).get('detail') || '')
        ? Number(new URLSearchParams(location.search).get('detail'))
        : null,
    ),
    [selected, select] = useState<number[]>([]),
    [deletion, setDeletion] = useState<any>(null),
    [advancedOpen, setAdvancedOpen] = useState(
      Boolean(filters.status || filters.tag || filters.authorization),
    ),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [tagEditor, setTagEditor] = useState(false);
  const q = useDebounce(filters.q),
    params = { kind, ...filters, q, page, sort, direction, page_size: pageSize },
    state = useQuery('list', params, false, version),
    tags = useQuery(can('students') ? 'tags_list' : 'catalog', {}, false, version),
    admin = boot.user.role === 'admin';
  const students = kind === 'students';
  useEffect(() => {
    if (filters.status || filters.tag || filters.authorization) setAdvancedOpen(true);
  }, [filters.status, filters.tag, filters.authorization]);
  useEffect(() => select([]), [JSON.stringify(params), version]);
  const updated = () => {
    refresh((v) => v + 1);
    notify('Cadastro atualizado.');
  };
  function filter(key: string, value: string) {
    select([]);
    setFilters((v) => ({ ...v, [key]: value, ...(key === 'school_id' ? { class_id: '' } : {}) }));
    setPage(1);
  }
  function order(key: string) {
    setSort(key);
    setDirection(sort === key && direction === 'asc' ? 'desc' : 'asc');
    setPage(1);
  }
  async function openEditor(row: any) {
    setBusy(true);
    try {
      const address = await request('staff_address', undefined, {
        table: students ? 'fm_students' : 'fm_guests',
        id: row.id,
      });
      edit({ row: { ...row, ...address } });
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }
  async function preview(ids: number[]) {
    setBusy(true);
    setError('');
    try {
      const result = await request('bulk_delete_preview', { kind, ids: JSON.stringify(ids) });
      setDeletion({ ...result, ids });
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }
  async function remove(e: any) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await request('bulk_delete', {
        kind,
        ids: JSON.stringify(deletion.ids),
        digest: deletion.digest,
        confirmation: new FormData(e.currentTarget).get('confirmation'),
      });
      setDeletion(null);
      select([]);
      updated();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const exportUrl = (action: string) =>
    'api.php?' + new URLSearchParams({ action, season: String(season), ...params } as any);
  return (
    <div className="space-y-5">
      {students &&
        /^[1-9]\d*$/.test(new URLSearchParams(location.search).get('from_school') || '') && (
          <nav aria-label="Retorno à escola" className="text-sm">
            <a
              className="text-sky-700 hover:underline"
              href={
                'dashboard.php?season=' +
                season +
                '#schools/' +
                new URLSearchParams(location.search).get('from_school') +
                '/classes'
              }
            >
              ← Voltar à escola ·{' '}
              {catalog.schools.find(
                (s: any) =>
                  String(s.id) === new URLSearchParams(location.search).get('from_school'),
              )?.name || 'Turmas e alunos'}
            </a>
          </nav>
        )}
      {students && can('students') && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
          <div>
            <p className="font-semibold">Pré-cadastro pelas fotos das plaquinhas</p>
            <p className="mt-1 text-sm text-muted-foreground">Envie as fotos, leia os QR Codes e confira os dados dos alunos.</p>
          </div>
          <Button asChild><a href="#students/plaquinhas" onClick={(e) => { if (location.hash === '#students/plaquinhas') { e.preventDefault(); dispatchEvent(new HashChangeEvent('hashchange')); } }}><ScanLine className="mr-2 h-4 w-4" />Pré-cadastro por QR Code</a></Button>
        </div>
      )}
      <QueryActivity state={state} />
      <ResultSummary
        data={state.data}
        loading={state.loading || filters.q !== q}
        label={students ? 'alunos' : 'convidados'}
        guests={!students}
        active={Object.values(filters).some(Boolean)}
        onClear={() => {
          setFilters({
            q: '',
            school_id: '',
            class_id: '',
            status: '',
            authorization: '',
            tag: '',
          });
          setPage(1);
        }}
      />
      <Card>
        <CardContent className="space-y-3">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                aria-label={
                  students
                    ? 'Buscar aluno por nome ou WhatsApp'
                    : 'Buscar convidado ou aluno por nome ou WhatsApp'
                }
                value={filters.q}
                placeholder={
                  students ? 'Nome ou WhatsApp do aluno…' : 'Nome ou WhatsApp do convidado / aluno…'
                }
                className="pl-9"
                onChange={(e) => filter('q', e.target.value)}
              />
            </div>
            <PanelSelect
              aria-label="Filtrar por escola"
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
              aria-label="Filtrar por turma"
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
          </div>
          <ListTools
            name={kind}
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
          <details
            className="sl-advanced-filters rounded-lg border px-3 py-2"
            open={advancedOpen}
            onToggle={(e) => setAdvancedOpen(e.currentTarget.open)}
          >
            <summary className="cursor-pointer">
              Outros filtros (situação, autorização, etiquetas)
              {filters.status || filters.tag || filters.authorization ? ' · filtros ativos' : ''}
            </summary>
            <div className="mt-3 space-y-3">
              {' '}
              {students && (
                <div className="grid gap-3 sm:grid-cols-3">
                  <PanelSelect
                    aria-label="Situação do aluno"
                    value={filters.status}
                    onChange={(e) => filter('status', e.target.value)}
                  >
                    <option value="">Todas as situações</option>
                    {['inscrito', 'confirmado', 'pendente', 'cancelado', 'ausente'].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </PanelSelect>
                  <PanelSelect
                    aria-label="Autorização do aluno"
                    value={filters.authorization}
                    onChange={(e) => filter('authorization', e.target.value)}
                  >
                    <option value="">Todas as autorizações</option>
                    <option value="pending">Pendente</option>
                    <option value="received">Recebida</option>
                  </PanelSelect>
                  <PanelSelect
                    aria-label="Etiqueta do aluno"
                    value={filters.tag}
                    onChange={(e) => filter('tag', e.target.value)}
                  >
                    <option value="">Todas as etiquetas</option>
                    {tags.data?.tags?.map((t) => (
                      <option key={t.name} value={t.name}>
                        {t.name} ({t.count})
                      </option>
                    ))}
                  </PanelSelect>
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <PanelSelect
                  aria-label="Ordenar registros por"
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value);
                    setPage(1);
                  }}
                >
                  {[
                    ['name', 'Nome'],
                    ['school_name', 'Escola'],
                    ['class_name', 'Turma'],
                    ['whatsapp', 'WhatsApp'],
                    ['email', 'E-mail'],
                    ['created_at', 'Criação'],
                    ...(students
                      ? [
                          ['status', 'Situação'],
                          ['tags', 'Etiquetas'],
                        ]
                      : [
                          ['student_name', 'Nome do aluno'],
                          ['quantity', 'Quantidade'],
                          ['present', 'Presença'],
                          ['amount', 'Valor dos convites'],
                        ]),
                  ].map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </PanelSelect>
                <PanelSelect
                  aria-label="Direção da ordenação dos registros"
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
            </div>
          </details>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-muted-foreground">Temporada {season}</span>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => refresh((v) => v + 1)}>
                <RefreshCw className="mr-2 h-4 w-4" />
                Atualizar
              </Button>
              <Button asChild size="sm" variant="outline">
                <a href={exportUrl('xlsx')}>Excel</a>
              </Button>
              <Button asChild size="sm" variant="outline">
                <a href={exportUrl('export')}>
                  <Download className="mr-2 h-4 w-4" />
                  CSV
                </a>
              </Button>
              {students && can('students', true) && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setError('');
                    setTagEditor(true);
                  }}
                >
                  Criar etiqueta
                </Button>
              )}
              {can(kind, true) && (
                <Button size="sm" onClick={() => edit({ row: {}, onsite: false })}>
                  <Plus className="mr-2 h-4 w-4" />
                  {students ? 'Adicionar aluno' : 'Adicionar convidados'}
                </Button>
              )}
              {students && can('students', true) && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    let scope = {};
                    try {
                      scope = JSON.parse(sessionStorage.getItem('react-onsite-' + season) || '{}');
                    } catch {}
                    edit({ row: scope, onsite: true });
                  }}
                >
                  Cadastro manual em lote
                </Button>
              )}
            </div>
          </div>

          {admin && selected.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 p-3 text-xs">
              <span>{selected.length} selecionado(s) nesta página</span>
              <Button
                size="sm"
                variant="destructive"
                disabled={
                  busy ||
                  !selected.length ||
                  state.loading ||
                  state.refreshing ||
                  !!state.refreshError ||
                  state.refreshing
                }
                onClick={() => preview(selected)}
              >
                Excluir selecionados
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={!selected.length}
                onClick={() => select([])}
              >
                Limpar seleção
              </Button>
            </div>
          )}
          {state.error ? (
            <ErrorBox message={state.error} retry={() => refresh((v) => v + 1)} />
          ) : state.loading ? (
            <Busy />
          ) : (
            <>
              <div className="overflow-x-auto rounded-xl border">
                <Table preferencesKey={kind}>
                  <TableHeader>
                    <TableRow>
                      {admin && (
                        <TableHead>
                          <input
                            type="checkbox"
                            aria-label="Selecionar página"
                            checked={
                              !!state.data.rows.length && selected.length === state.data.rows.length
                            }
                            onChange={(e) =>
                              select(
                                e.target.checked ? state.data.rows.map((r) => Number(r.id)) : [],
                              )
                            }
                          />
                        </TableHead>
                      )}
                      {[
                        ['name', 'Nome'],
                        ['school_name', 'Escola / turma'],
                        ['whatsapp', 'Contato'],
                        [students ? 'created_at' : 'quantity', students ? 'Cadastro' : 'Convites'],
                      ].map(([key, label]) => (
                        <TableHead
                          key={key}
                          aria-sort={
                            sort === key
                              ? direction === 'asc'
                                ? 'ascending'
                                : 'descending'
                              : 'none'
                          }
                        >
                          <button onClick={() => order(key)}>
                            {label} <SortIndicator active={sort === key} direction={direction} />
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
                        onOpen={() => showDetail(Number(students ? r.id : r.student_id))}
                        aria-label={'Abrir detalhes de ' + r.name}
                      >
                        {admin && (
                          <TableCell>
                            <input
                              type="checkbox"
                              aria-label={'Selecionar ' + r.name}
                              checked={selected.includes(Number(r.id))}
                              onChange={(e) =>
                                select(
                                  e.target.checked
                                    ? [...selected, Number(r.id)]
                                    : selected.filter((id) => id !== Number(r.id)),
                                )
                              }
                            />
                          </TableCell>
                        )}
                        <TableCell className="min-w-44 font-medium">
                          {r.name}
                          {students ? (
                            <div className="mt-1 flex flex-wrap gap-1">
                              <Badge
                                variant="outline"
                                className={
                                  Number(r.authorized)
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                    : 'border-rose-200 bg-rose-50 text-rose-800'
                                }
                              >
                                {Number(r.authorized) ? 'Autorizado' : 'Não autorizado'}
                              </Badge>
                              {r.tags && (
                                <span className="text-xs font-normal text-muted-foreground">
                                  {r.tags}
                                </span>
                              )}
                            </div>
                          ) : (
                            <p className="mt-1 text-xs font-normal text-muted-foreground">
                              Aluno: {r.student_name}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="min-w-40">
                          {r.school_name}
                          <p className="text-xs text-muted-foreground">{r.class_name}</p>
                        </TableCell>
                        <TableCell className="min-w-48">
                          <Phone value={r.whatsapp} />
                          <p className="mt-1 text-xs text-muted-foreground">{r.email}</p>
                          {r.guardian_name && (
                            <div className="mt-2 text-xs text-muted-foreground">
                              Responsável: {r.guardian_name}
                              <br />
                              <Phone value={r.guardian_whatsapp} />
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="min-w-32 text-xs">
                          {students ? (
                            date(r.created_at)
                          ) : (
                            <>
                              <p>
                                {r.quantity || 1} · {r.invitation_type}
                              </p>
                              <Badge variant={Number(r.present) ? 'secondary' : 'outline'}>
                                {Number(r.present) ? 'Presente' : 'Não confirmado'}
                              </Badge>
                            </>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-2">
                            {!students && can(kind, true) && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => openEditor(r)}
                              >
                                Editar
                              </Button>
                            )}
                            {!students && can('guests', true) && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={async () => {
                                  setBusy(true);
                                  try {
                                    await request('guest_presence', {
                                      id: r.id,
                                      present: Number(r.present) ? 0 : 1,
                                    });
                                    updated();
                                  } catch (e: any) {
                                    notify(e.message, true);
                                  } finally {
                                    setBusy(false);
                                  }
                                }}
                              >
                                {Number(r.present) ? 'Desmarcar presença' : 'Marcar presença'}
                              </Button>
                            )}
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
                    Nenhum registro encontrado.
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
      {editor &&
        (students ? (
          <StudentForm {...editor} catalog={catalog} onClose={() => edit(null)} onSaved={updated} />
        ) : (
          <GuestForm
            row={editor.row}
            catalog={catalog}
            onClose={() => edit(null)}
            onSaved={updated}
          />
        ))}
      {detail !== null && (
        <StudentDetail
          id={detail}
          can={can}
          notify={notify}
          onClose={() => showDetail(null)}
          onChanged={() => refresh((v) => v + 1)}
        />
      )}
      {deletion && (
        <Modal
          title="Conferir exclusão"
          open
          onClose={() => setDeletion(null)}
          busy={busy}
          description="A prévia preserva registros com vínculos ou histórico."
        >
          <form onSubmit={remove} className="space-y-4">
            <p className="text-sm">
              {deletion.eligible} podem ser excluídos. {deletion.blocked} serão preservados.
            </p>
            <ul className="max-h-56 space-y-2 overflow-auto rounded-lg border p-3 text-sm">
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
                <Button type="submit" variant="destructive" disabled={busy}>
                  Excluir os registros liberados
                </Button>
              )}
            </div>
          </form>
        </Modal>
      )}
      {tagEditor && (
        <Modal title="Criar etiqueta" open onClose={() => setTagEditor(false)} busy={busy}>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              setBusy(true);
              setError('');
              try {
                await request('tag_create', new FormData(e.currentTarget));
                setTagEditor(false);
                refresh((v) => v + 1);
                notify('Etiqueta criada.');
              } catch (e: any) {
                setError(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <Field label="Nome da etiqueta" name="name" maxLength={40} />
            {error && <ErrorBox message={error} />}
            <SaveButton busy={busy} />
          </form>
        </Modal>
      )}
    </div>
  );
}
