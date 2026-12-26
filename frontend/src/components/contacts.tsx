import { SortIndicator } from './ui/sort-indicator';
import { PanelSelect } from '@/components/ui/panel-select';
import { usePanelState } from '@/lib/panel-state';
import { ListTools, QueryActivity } from './list-tools';
import { confirmAction } from '@/components/confirmation';
import React, { useEffect, useState } from 'react';
import { Plus, RefreshCw, Search, Download } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import {
  Field,
  PhoneField,
  Phone,
  Modal,
  ErrorBox,
  SaveButton,
  Busy,
  Pager,
  ClassicLink,
  useQuery,
  useDebounce,
} from './shared';
import { Suggest } from './address';
import { request, date } from '@/lib/api';
import { Places, PendingDistricts, ImportContacts, ExportContacts } from './contact-tools';
function EditContact({ detail, onClose, onSaved }: any) {
  const r = detail?.contact || {};
  const [city, setCity] = useState(r.city || ''),
    [district, setDistrict] = useState(r.district || ''),
    [uf, setUf] = useState(''),
    [archived, setArchive] = useState(Number(r.archived) === 1),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [dirty, setDirty] = useState(false);
  useEffect(() => {
    const f = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    addEventListener('beforeunload', f);
    return () => removeEventListener('beforeunload', f);
  }, [dirty]);
  const close = async () => {
    if (!dirty || (await confirmAction('Descartar as alterações ainda não salvas?'))) onClose();
  };
  async function submit(e: any) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const f = new FormData(e.currentTarget);
      f.set('archived', archived ? '1' : '0');
      if (city) {
        const c = await request('city_verify', undefined, { city, uf });
        f.set('city', c.city);
        f.set('city_state', c.uf);
        if (district) {
          const d = await request('district_verify', undefined, {
            city: c.city,
            uf: c.uf,
            district,
          });
          f.set('district', d.district);
        }
      }
      await request('save', f, {}, true);
      setDirty(false);
      onSaved();
      onClose();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={r.contact_key ? 'Editar contato' : 'Novo contato'}
      description="As alterações valem para a central de contatos. Os vínculos de origem são preservados."
      open
      onClose={close}
      busy={busy}
    >
      <form onChange={() => setDirty(true)} onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <input type="hidden" name="contact_key" value={r.contact_key || ''} />
        <input type="hidden" name="revision" value={r.revision || 0} />
        <Field label="Nome completo" name="name" maxLength={255} defaultValue={r.name || ''} />
        <PhoneField
          international
          label="WhatsApp"
          name="whatsapp"
          required={false}
          value={r.whatsapp}
        />
        <Field
          label="E-mail"
          name="email"
          type="email"
          required={false}
          defaultValue={r.email || ''}
        />
        {!r.contact_key && <Field label="Categoria" name="category" defaultValue="Contato geral" />}
        <Suggest
          label="Cidade · opcional"
          name="city"
          value={city}
          required={false}
          set={(v: any) => {
            setCity(v);
            setUf('');
          }}
          onPick={(v) => setUf(v.uf)}
        />
        <Suggest
          label="Bairro · opcional"
          name="district"
          value={district}
          required={false}
          set={setDistrict}
          city={city}
          uf={uf}
        />
        <div className="col-span-full">
          <Field
            label="Etiquetas, separadas por vírgula"
            name="tags"
            required={false}
            defaultValue={detail?.tags?.join(', ') || r.tags || ''}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="preference">Preferência de contato</Label>
          <PanelSelect id="preference" name="preference" defaultValue={r.preference || 'unknown'}>
            <option value="unknown">Não informada</option>
            <option value="allowed">Autorizado</option>
            <option value="blocked">Não contatar</option>
          </PanelSelect>
        </div>
        <div className="flex items-center gap-3 pt-6">
          <Checkbox
            id="archived"
            checked={archived}
            onCheckedChange={(v) => setArchive(v === true)}
          />
          <Label htmlFor="archived">Arquivar contato</Label>
        </div>
        <div className="col-span-full space-y-2">
          <Label htmlFor="notes">Observações</Label>
          <Textarea id="notes" name="notes" maxLength={5000} defaultValue={r.notes || ''} />
        </div>
        <p className="col-span-full text-xs text-muted-foreground">
          O cadastro de um contato não equivale à autorização de comunicação.
        </p>
        {error && (
          <div className="col-span-full">
            <ErrorBox message={error} />
          </div>
        )}
        <div className="col-span-full flex justify-end gap-2 border-t pt-4">
          <Button variant="outline" type="button" disabled={busy} onClick={close}>
            Cancelar
          </Button>
          <SaveButton busy={busy} />
        </div>
      </form>
    </Modal>
  );
}
const initialFilters = {
  q: '',
  category: '',
  origin: '',
  year: '',
  tag: '',
  city: '',
  district: '',
  has_phone: '',
  has_email: '',
  preference: '',
  archived: 'active',
  sort: 'created_at',
  direction: 'desc',
  per_page: '50',
};
export function Contacts({ notify }: any) {
  const [filters, setFilters] = usePanelState('contacts:filters', initialFilters),
    [page, setPage] = usePanelState('contacts:page', 1),
    [version, refresh] = useState(0),
    [detail, setDetail] = useState<any>(null),
    [editor, setEditor] = useState<any>(null),
    [deleting, setDelete] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [tool, setTool] = useState('');
  const query = useDebounce(filters.q),
    params = { ...filters, q: query, page },
    state = useQuery('list', params, true, version);
  const data = state.data;
  const activeFilters = Object.keys(initialFilters).filter(
    (k) => !['sort', 'direction', 'per_page'].includes(k) && filters[k] !== initialFilters[k],
  ).length;
  const changed = () => refresh((v) => v + 1),
    saved = () => {
      changed();
      notify('Contato salvo.');
    };
  function filter(k: string, v: string) {
    setFilters((f) => ({ ...f, [k]: v }));
    setPage(1);
  }
  async function open(key: string) {
    setBusy(true);
    setError('');
    try {
      setDetail(await request('detail', undefined, { contact_key: key }, true));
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
      const f = new FormData(e.currentTarget);
      f.set('contact_key', detail.contact.contact_key);
      f.set('revision', detail.contact.revision);
      await request('delete', f, {}, true);
      setDelete(false);
      setDetail(null);
      changed();
      notify('Contato excluído da central.');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function order(k: string) {
    setFilters((f) => ({
      ...f,
      sort: k,
      direction: f.sort === k && f.direction === 'asc' ? 'desc' : 'asc',
    }));
    setPage(1);
  }
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3" aria-label="Resumo de contatos">
        {[
          ['Total de contatos', data?.grand_total],
          ['Resultado filtrado', data?.filtered],
        ].map(([label, value]) => (
          <Card key={String(label)}>
            <CardContent className="p-4 sm:p-4">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-2 text-2xl font-semibold tabular-nums">
                {value === undefined ? '—' : Number(value).toLocaleString('pt-BR')}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {label === 'Total de contatos'
                  ? 'Todos os contatos da central'
                  : `${activeFilters} filtro(s) aplicado(s)`}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardContent className="space-y-3">
          <QueryActivity state={state} />
          <ListTools
            name="contacts"
            filters={filters}
            onApply={(v: any) => {
              setFilters({ ...initialFilters, ...v });
              setPage(1);
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-52 flex-1">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                aria-label="Buscar contato"
                maxLength={200}
                value={filters.q}
                onChange={(e) => filter('q', e.target.value)}
                placeholder="Nome, telefone, e-mail ou escola…"
                className="pl-9"
              />
            </div>
            {['origin', 'year'].map((key) => (
              <div key={key} className="w-full sm:w-40">
                <PanelSelect
                  aria-label={(key === 'origin' ? 'Origem' : 'Ano') + ' dos contatos'}
                  value={filters[key]}
                  onChange={(e) => filter(key, e.target.value)}
                >
                  <option value="">{key === 'origin' ? 'Origem · todos' : 'Ano · todos'}</option>
                  {data?.[key === 'origin' ? 'origins' : 'years']?.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </PanelSelect>
              </div>
            ))}
            {activeFilters > 0 && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setFilters(initialFilters);
                  setPage(1);
                }}
              >
                Limpar filtros
              </Button>
            )}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={changed}>
                Atualizar
              </Button>
              <Button size="sm" variant="outline" onClick={() => setTool('export')}>
                Exportar CSV
              </Button>
              <Button size="sm" disabled={!data?.crm_ready} onClick={() => setEditor({})}>
                Novo contato
              </Button>
            </div>
          </div>
          <details className="rounded-lg border px-3 py-2">
            <summary className="cursor-pointer py-1 text-xs font-medium text-muted-foreground">
              Mais filtros e ordenação
              {activeFilters ? ` · ${activeFilters} filtro(s) aplicado(s)` : ''}
            </summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                ['category', 'Categoria', 'categories'],
                ['tag', 'Etiqueta', 'tags'],
                ['city', 'Cidade', 'cities'],
                ['district', 'Bairro', 'districts'],
              ].map(([key, label, list]) => (
                <PanelSelect
                  key={key}
                  aria-label={label + ' dos contatos'}
                  value={filters[key]}
                  onChange={(e) => filter(key, e.target.value)}
                >
                  <option value="">{label} · todos</option>
                  {data?.[list]?.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </PanelSelect>
              ))}
              <PanelSelect
                aria-label="Telefone dos contatos"
                value={filters.has_phone}
                onChange={(e) => filter('has_phone', e.target.value)}
              >
                <option value="">Telefone · todos</option>
                <option value="yes">Com telefone</option>
                <option value="no">Sem telefone</option>
              </PanelSelect>
              <PanelSelect
                aria-label="E-mail dos contatos"
                value={filters.has_email}
                onChange={(e) => filter('has_email', e.target.value)}
              >
                <option value="">E-mail · todos</option>
                <option value="yes">Com e-mail</option>
                <option value="no">Sem e-mail</option>
              </PanelSelect>
              <PanelSelect
                aria-label="Preferência dos contatos"
                value={filters.preference}
                onChange={(e) => filter('preference', e.target.value)}
              >
                <option value="">Todas as preferências</option>
                <option value="unknown">Não informada</option>
                <option value="allowed">Autorizado</option>
                <option value="blocked">Não contatar</option>
              </PanelSelect>
              <PanelSelect
                aria-label="Situação dos contatos"
                value={filters.archived}
                onChange={(e) => filter('archived', e.target.value)}
              >
                <option value="active">Ativos</option>
                <option value="archived">Arquivados</option>
                <option value="all">Todos</option>
              </PanelSelect>
              <PanelSelect
                aria-label="Contatos por página"
                value={filters.per_page}
                onChange={(e) => filter('per_page', e.target.value)}
              >
                {[25, 50, 100].map((v) => (
                  <option key={v} value={v}>
                    {v} por página
                  </option>
                ))}
              </PanelSelect>
              <PanelSelect
                aria-label="Ordenar contatos por"
                value={filters.sort}
                onChange={(e) => filter('sort', e.target.value)}
              >
                {[
                  ['name', 'Nome'],
                  ['category', 'Categoria'],
                  ['season', 'Ano'],
                  ['created_at', 'Criação original'],
                  ['updated_at', 'Última alteração'],
                ].map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </PanelSelect>
              <PanelSelect
                aria-label="Direção da ordenação dos contatos"
                value={filters.direction}
                onChange={(e) => filter('direction', e.target.value)}
              >
                <option value="asc">Crescente</option>
                <option value="desc">Decrescente</option>
              </PanelSelect>
              <Button
                variant="outline"
                onClick={() => {
                  setFilters(initialFilters);
                  setPage(1);
                }}
              >
                Limpar filtros
              </Button>
            </div>
          </details>

          <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
            <span>Contatos gerais · todas as origens e temporadas</span>
            <span>{Number(data?.imported || 0).toLocaleString('pt-BR')} históricos importados</span>
          </div>
          {data?.warnings?.map((w) => (
            <p key={w} role="status" className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
              {w}
            </p>
          ))}
          {state.error ? (
            <ErrorBox message={state.error} retry={changed} />
          ) : state.loading ? (
            <Busy />
          ) : (
            <>
              <div className="overflow-x-auto rounded-xl border">
                <Table preferencesKey="contacts">
                  <TableHeader>
                    <TableRow>
                      {[
                        ['name', 'Contato'],
                        ['category', 'Categoria / origem'],
                        ['created_at', 'Criação original'],
                        ['updated_at', 'Última alteração'],
                      ].map(([k, label]) => (
                        <TableHead
                          key={k}
                          aria-sort={
                            filters.sort === k
                              ? filters.direction === 'asc'
                                ? 'ascending'
                                : 'descending'
                              : 'none'
                          }
                        >
                          <button onClick={() => order(k)}>
                            {label}{' '}
                            <SortIndicator
                              active={filters.sort === k}
                              direction={filters.direction}
                            />
                          </button>
                        </TableHead>
                      ))}
                      <TableHead>WhatsApp / e-mail</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {state.data.rows.map((r) => (
                      <TableRow
                        key={r.contact_key}
                        onOpen={() => {
                          if (!busy) open(r.contact_key);
                        }}
                        aria-label={'Abrir detalhes de ' + r.name}
                      >
                        <TableCell className="min-w-48">
                          <button
                            className="text-left font-medium text-sky-700 hover:underline"
                            onClick={() => open(r.contact_key)}
                            disabled={busy}
                          >
                            {r.name}
                          </button>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {[r.city, r.district].filter(Boolean).join(' · ')}
                          </p>
                          {Number(r.archived) === 1 && <Badge variant="secondary">Arquivado</Badge>}
                          {r.tags && <p className="mt-1 text-xs text-sky-700">{r.tags}</p>}
                        </TableCell>
                        <TableCell className="min-w-40">
                          <Badge variant="secondary">{r.category}</Badge>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {r.origin} · {r.season || 'Sem ano'}
                          </p>
                        </TableCell>
                        <TableCell className="min-w-36 text-xs text-muted-foreground">
                          {date(r.created_at)}
                        </TableCell>
                        <TableCell className="min-w-36 text-xs text-muted-foreground">
                          {date(r.updated_at)}
                          <p>{r.updated_by}</p>
                        </TableCell>
                        <TableCell className="min-w-48">
                          <Phone value={r.whatsapp} blocked={r.preference === 'blocked'} />
                          {r.email &&
                            (r.preference === 'blocked' ? (
                              <p className="mt-1 text-xs">{r.email}</p>
                            ) : (
                              <p className="mt-1 text-xs">
                                <a className="text-sky-700" href={'mailto:' + r.email}>
                                  {r.email}
                                </a>
                              </p>
                            ))}
                          {r.preference === 'blocked' && (
                            <Badge variant="destructive">Não contatar</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {!state.data.rows.length && (
                  <p className="p-10 text-center text-sm text-muted-foreground">
                    Nenhum contato encontrado.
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
      {detail && !editor && !deleting && (
        <Modal
          title={detail.contact.name}
          open
          onClose={() => setDetail(null)}
          description="A central preserva os dados e vínculos de origem."
        >
          <div className="space-y-5 text-sm">
            <div className="grid gap-4 rounded-xl border bg-slate-50 p-4 sm:grid-cols-2">
              {[
                ['Categoria', detail.contact.category],
                ['Origem', detail.contact.origin],
                ['Criação original', date(detail.contact.created_at)],
                [
                  'Última alteração',
                  date(detail.contact.updated_at) + ' · ' + (detail.contact.updated_by || ''),
                ],
                ['Ano', detail.contact.season || 'Sem ano'],
                [
                  'Escola / turma',
                  [detail.contact.school, detail.contact.class_name].filter(Boolean).join(' · '),
                ],
                [
                  'Cidade / bairro',
                  [detail.contact.city, detail.contact.district].filter(Boolean).join(' · '),
                ],
                [
                  'Preferência',
                  { unknown: 'Não informada', allowed: 'Autorizado', blocked: 'Não contatar' }[
                    detail.contact.preference
                  ],
                ],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p>{value || 'Não informado'}</p>
                </div>
              ))}
            </div>
            <Phone
              value={detail.contact.whatsapp}
              blocked={detail.contact.preference === 'blocked'}
            />
            <p>{detail.contact.email}</p>
            {detail.address && (
              <p>
                {[
                  detail.address.street,
                  detail.address.number,
                  detail.address.district,
                  detail.address.city,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {detail.tags?.map((t) => (
                <Badge key={t} variant="secondary">
                  {t}
                </Badge>
              ))}
            </div>
            <p className="whitespace-pre-wrap">{detail.contact.notes || 'Nenhuma observação.'}</p>
            <details className="rounded-lg border p-3">
              <summary className="cursor-pointer font-medium">
                Dados e referências de origem
              </summary>
              <div className="mt-3 space-y-2 text-xs text-muted-foreground">
                <p>{detail.original?.name}</p>
                <p>
                  {detail.original?.whatsapp} · {detail.original?.email}
                </p>
                {detail.source_refs?.map((r: any) => (
                  <p key={r.id} className="break-words">
                    {r.source_table} · ID {r.source_id} · {date(r.original_created_at)}
                    {r.season ? ' · ' + r.season : ''}
                  </p>
                ))}
                <p className="break-words">{detail.original?.source_refs}</p>
              </div>
            </details>
            <div className="flex justify-end gap-2 border-t pt-4">
              <Button
                variant="destructive"
                onClick={() => {
                  setError('');
                  setDelete(true);
                }}
              >
                Excluir da central
              </Button>
              <Button disabled={!data?.crm_ready} onClick={() => setEditor(detail)}>
                Editar ficha
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {editor && (
        <EditContact
          detail={editor}
          onClose={() => {
            setEditor(null);
            setDetail(null);
          }}
          onSaved={saved}
        />
      )}
      {deleting && detail && (
        <Modal
          title="Excluir da central"
          open
          onClose={() => setDelete(false)}
          busy={busy}
          description="Os registros operacionais de origem serão preservados."
        >
          <form className="space-y-4" onSubmit={remove}>
            <p className="text-sm">
              Digite exatamente: <strong>{detail.contact.name}</strong>
            </p>
            <Field name="confirmation" label="Nome do contato para confirmar" autoComplete="off" />
            {error && <ErrorBox message={error} />}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setDelete(false)}
              >
                Cancelar
              </Button>
              <Button variant="destructive" type="submit" disabled={busy}>
                Confirmar exclusão
              </Button>
            </div>
          </form>
        </Modal>
      )}
      {tool === 'places' && <Places onClose={() => setTool('')} onChanged={changed} />}{' '}
      {tool === 'review' && <PendingDistricts onClose={() => setTool('')} onChanged={changed} />}{' '}
      {tool === 'import' && <ImportContacts onClose={() => setTool('')} onChanged={changed} />}{' '}
      {tool === 'export' && <ExportContacts params={params} onClose={() => setTool('')} />}
    </>
  );
}
