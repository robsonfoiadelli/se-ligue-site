import { PanelSelect } from '@/components/ui/panel-select';
import React, { useEffect, useState } from 'react';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from './ui/table';
import {
  Modal,
  Field,
  SelectField,
  Phone,
  Busy,
  ErrorBox,
  SaveButton,
  Pager,
  useQuery,
  useDebounce,
} from './shared';
import { request } from '@/lib/api';
export function PhotoAttendance({ catalog, can, notify }: any) {
  const [filters, setFilters] = useState({
      school_id: '',
      class_id: '',
      audience: 'guardians',
      q: '',
      attendance: '',
      payment: '',
      template: '',
    }),
    [page, setPage] = useState(1),
    [version, refresh] = useState(0),
    [sort, setSort] = useState('student_name'),
    [direction, setDirection] = useState('asc'),
    [editor, edit] = useState<any>(null),
    [deleting, setDelete] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const q = useDebounce(filters.q),
    templates = useQuery('templates', {}, false, version),
    schools = useQuery('attendance_schools', {}, false, version),
    state = useQuery('contacts', { ...filters, q, page, sort, direction }, false, version);
  const items = templates.data?.templates || [],
    chosen = items.find((t) => t.key === filters.template);
  useEffect(() => {
    if (items.length && !items.some((t) => t.key === filters.template))
      setFilters((f) => ({ ...f, template: items[0].key }));
  }, [templates.data]);
  const filter = (k: string, v: string) => {
    setFilters((f) => ({ ...f, [k]: v, ...(k === 'school_id' ? { class_id: '' } : {}) }));
    setPage(1);
  };
  const saved = () => {
    refresh((v) => v + 1);
    notify('Atendimento atualizado.');
  };
  return (
    <div className="space-y-5">
      {schools.error && <ErrorBox message={schools.error} />}
      <div className="flex gap-3 overflow-x-auto pb-2">
        {schools.data?.map((s) => (
          <button
            key={s.id}
            className={
              'min-w-[220px] rounded-xl border p-4 text-left text-sm ' +
              (filters.school_id === String(s.id)
                ? 'border-sky-300 bg-sky-50'
                : 'bg-white hover:bg-slate-50')
            }
            onClick={() => filter('school_id', String(s.id))}
          >
            <strong className="block">{s.name}</strong>
            <span className="mt-2 block text-xs text-muted-foreground">
              {s.contracts} contratos · {s.not_started} não iniciados · {s.in_progress} em
              atendimento · {s.completed} concluídos
            </span>
          </button>
        ))}
      </div>
      <Card>
        <CardContent className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <PanelSelect
              aria-label="Escola do atendimento"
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
              aria-label="Turma do atendimento"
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
              aria-label="Público do atendimento"
              value={filters.audience}
              onChange={(e) => filter('audience', e.target.value)}
            >
              <option value="guardians">Responsáveis</option>
              <option value="students">Alunos</option>
              <option value="guests">Convidados</option>
            </PanelSelect>
            <Input
              aria-label="Buscar aluno para atendimento"
              value={filters.q}
              onChange={(e) => filter('q', e.target.value)}
              placeholder="Buscar aluno…"
            />
            <PanelSelect
              aria-label="Situação do atendimento"
              value={filters.attendance}
              onChange={(e) => filter('attendance', e.target.value)}
            >
              <option value="">Todos os atendimentos</option>
              {['Não iniciado', 'Em atendimento', 'Concluído'].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </PanelSelect>
            <PanelSelect
              aria-label="Pagamento no atendimento"
              value={filters.payment}
              onChange={(e) => filter('payment', e.target.value)}
            >
              <option value="">Todos os pagamentos</option>
              <option value="pending">Com saldo pendente</option>
            </PanelSelect>
          </div>
          <div className="space-y-3 rounded-xl border bg-slate-50 p-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <SelectField
                label="Mensagem pronta"
                name="attendance-template"
                value={filters.template}
                onChange={(e: any) => filter('template', e.target.value)}
              >
                <option value="">Selecione</option>
                {items.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.title}
                  </option>
                ))}
              </SelectField>
              {can('attendance', true) && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setError('');
                      edit({ type: 'template', row: {} });
                    }}
                  >
                    Criar mensagem
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!chosen}
                    onClick={() => {
                      setError('');
                      edit({ type: 'template', row: chosen });
                    }}
                  >
                    Editar mensagem
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={!chosen}
                    onClick={() => {
                      setError('');
                      setDelete(true);
                    }}
                  >
                    Excluir mensagem
                  </Button>
                </div>
              )}
            </div>
            {templates.error ? (
              <ErrorBox message={templates.error} />
            ) : (
              <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                {chosen?.message || 'Selecione uma mensagem para conferir o texto.'}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Variáveis: {'{RESPONSAVEL}, {ALUNO}, {TURMA}, {ESCOLA}, {ANO}, {SALDO}'}. O botão abre
              a mensagem no WhatsApp; o envio é feito por você.
            </p>
          </div>
          <div className="flex flex-wrap justify-between gap-3">
            <PanelSelect
              aria-label="Ordenar atendimentos por"
              className="w-48"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
            >
              {[
                ['name', 'Contato'],
                ['student_name', 'Aluno'],
                ['school_name', 'Escola'],
                ['class_name', 'Turma'],
                ['whatsapp', 'WhatsApp'],
                ['email', 'E-mail'],
                ['attendance', 'Situação'],
              ].map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </PanelSelect>
            <PanelSelect
              aria-label="Ordem dos atendimentos"
              className="w-40"
              value={direction}
              onChange={(e) => {
                setDirection(e.target.value);
                setPage(1);
              }}
            >
              <option value="asc">Crescente</option>
              <option value="desc">Decrescente</option>
            </PanelSelect>
            <Button variant="outline" size="sm" onClick={() => refresh((v) => v + 1)}>
              Atualizar
            </Button>
          </div>
          {state.loading ? (
            <Busy />
          ) : state.error ? (
            <ErrorBox message={state.error} retry={() => refresh((v) => v + 1)} />
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                {state.data.total} contatos vinculados a contratos de fotos
              </p>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Contato / aluno</TableHead>
                    <TableHead>Escola / turma</TableHead>
                    <TableHead>WhatsApp / e-mail</TableHead>
                    <TableHead>Situação</TableHead>
                    <TableHead>Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {state.data.rows.map((r) => (
                    <TableRow key={r.contact_id + '-' + r.student_id}>
                      <TableCell className="min-w-44">
                        <p className="font-medium">{r.name}</p>
                        <p className="text-xs text-muted-foreground">Aluno: {r.student_name}</p>
                      </TableCell>
                      <TableCell className="min-w-36">
                        {r.school_name}
                        <p className="text-xs text-muted-foreground">{r.class_name}</p>
                      </TableCell>
                      <TableCell className="min-w-44">
                        <Phone value={r.whatsapp} />
                        <p className="text-xs text-muted-foreground">{r.email}</p>
                      </TableCell>
                      <TableCell>{r.attendance}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" variant="outline" asChild>
                            <a href={r.url} target="_blank" rel="noopener noreferrer">
                              Abrir mensagem no WhatsApp
                            </a>
                          </Button>
                          {can('attendance', true) && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setError('');
                                edit({ type: 'log', row: r });
                              }}
                            >
                              Registrar atendimento
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {!state.data.rows.length && (
                <p className="p-6 text-center text-sm text-muted-foreground">
                  Nenhum contato encontrado.
                </p>
              )}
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
      {editor && (
        <Modal
          title={
            editor.type === 'template'
              ? editor.row.key
                ? 'Editar mensagem'
                : 'Criar mensagem'
              : 'Registrar atendimento'
          }
          open
          onClose={() => edit(null)}
          busy={busy}
        >
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              setBusy(true);
              setError('');
              try {
                await request(
                  editor.type === 'template' ? 'template_save' : 'contact_log',
                  new FormData(e.currentTarget),
                );
                edit(null);
                saved();
              } catch (e: any) {
                setError(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {editor.type === 'template' ? (
              <>
                <input type="hidden" name="key" value={editor.row.key || ''} />
                <Field
                  name="title"
                  label="Nome da mensagem"
                  defaultValue={editor.row.title || ''}
                />
                <label className="block space-y-2">
                  Mensagem
                  <Textarea
                    name="message"
                    required
                    maxLength={5000}
                    rows={7}
                    defaultValue={editor.row.message || ''}
                  />
                </label>
              </>
            ) : (
              <>
                <input type="hidden" name="student_id" value={editor.row.student_id} />
                <p className="text-sm">{editor.row.student_name}</p>
                <SelectField
                  label="Situação"
                  name="attendance"
                  defaultValue={editor.row.attendance || 'Em atendimento'}
                >
                  {['Não iniciado', 'Em atendimento', 'Concluído'].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </SelectField>
                <label className="block space-y-2">
                  Observações
                  <Textarea name="notes" rows={4} maxLength={5000} />
                </label>
              </>
            )}
            {error && <ErrorBox message={error} />}
            <SaveButton busy={busy} />
          </form>
        </Modal>
      )}
      {deleting && chosen && (
        <Modal title="Excluir mensagem pronta" open onClose={() => setDelete(false)} busy={busy}>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError('');
              try {
                await request('template_delete', { key: chosen.key });
                setDelete(false);
                saved();
              } catch (e: any) {
                setError(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <p className="text-sm">
              Confirme a exclusão de <strong>{chosen.title}</strong>. Ao menos uma mensagem será
              mantida.
            </p>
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
              <Button type="submit" variant="destructive" disabled={busy}>
                Excluir mensagem
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
