import { SchoolComparison } from './school-comparison';
import { SeasonWorkspace } from './season-workspace';
import { SchoolWorkspace } from './school-workspace';
import { schoolRoute, schoolHref } from '@/lib/school-workspace';
import { usePanelState } from '@/lib/panel-state';
import { SchoolOverview } from './school-overview';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from './ui/table';
import { useQuery } from './shared';
import { Search, GraduationCap, ChevronRight } from 'lucide-react';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import React, { useEffect, useState } from 'react';
import { Button } from './ui/button';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from './ui/card';
import { Field, SelectField, Modal, SaveButton, ErrorBox } from './shared';
import { request, boot } from '@/lib/api';
export function Schools({ catalog, onChange, can, notify }: any) {
  const [workspaceTab, setWorkspaceTab] = usePanelState('schools:workspace-tab', 'list'),
    [view, setView] = usePanelState('schools:view', 'table', true),
    [graphs, setGraphs] = usePanelState('schools:graphs', false, true),
    [version, refresh] = useState(0),
    [route, setRoute] = useState(() => schoolRoute()),
    [query, setQuery] = usePanelState('schools:query', ''),
    [editor, edit] = useState<any>(null),
    [deletion, setDelete] = useState<any>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  useEffect(() => {
    const changed = () => setRoute(schoolRoute());
    window.addEventListener('hashchange', changed);
    return () => window.removeEventListener('hashchange', changed);
  }, []);
  const schoolId = route.id;
  function openSchool(id: number) {
    setError('');
    location.hash = schoolHref(id, 'classes');
    setRoute(schoolRoute());
  }
  async function mutate(action: string, data: any) {
    if (busy) return false;
    setBusy(true);
    setError('');
    try {
      await request(action, data);
      notify('Cadastro atualizado.');
      onChange();
      refresh((v) => v + 1);
      return true;
    } catch (e: any) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  function open(v: any) {
    setError('');
    edit(v);
  }
  const overview = useQuery('school_overview', {}, false, version, !schoolId && !route.invalid);
  const fold = (v: any) =>
    String(v || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  const visibleSchools = catalog.schools.filter((s) => fold(s.name).includes(fold(query)));
  const writable = can('schools', true),
    admin = boot.user.role === 'admin';
  return (
    <>
      {!schoolId && !route.invalid && (
        <>
          <div
            className="mb-5 flex flex-wrap gap-2"
            role="group"
            aria-label="Organização das escolas"
          >
            {[
              ['list', 'Escolas e turmas'],
              ['comparison', 'Comparar escolas'],
              ['seasons', 'Temporadas'],
            ].map(([value, label]) => (
              <Button
                key={value}
                size="sm"
                variant={workspaceTab === value ? 'default' : 'outline'}
                aria-pressed={workspaceTab === value}
                onClick={() => setWorkspaceTab(value)}
              >
                {label}
              </Button>
            ))}
          </div>
          {workspaceTab === 'comparison' ? (
            <SchoolComparison catalog={catalog} />
          ) : workspaceTab === 'seasons' ? (
            <SeasonWorkspace
              admin={boot.user.role === 'admin'}
              onChange={onChange}
              notify={notify}
            />
          ) : (
            <>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="relative w-full sm:max-w-sm">
                  <Search
                    aria-hidden="true"
                    className="absolute left-3 top-3 h-4 w-4 text-muted-foreground"
                  />
                  <Input
                    className="pl-9"
                    aria-label="Buscar escola"
                    placeholder="Buscar escola…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                {writable && (
                  <Button onClick={() => open({ action: 'save_school' })}>Adicionar escola</Button>
                )}
              </div>
              <p className="mb-4 text-sm text-muted-foreground">
                {visibleSchools.length} de {catalog.schools.length} escolas · Selecione uma escola
                para consultar ou organizar suas turmas.
              </p>
              {error && !editor && !deletion && (
                <div className="mb-4">
                  <ErrorBox message={error} />
                </div>
              )}
              <div className="mb-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex gap-2" role="group" aria-label="Visualização das escolas">
                    <Button
                      size="sm"
                      variant={view === 'table' ? 'default' : 'outline'}
                      aria-pressed={view === 'table'}
                      onClick={() => setView('table')}
                    >
                      Tabela
                    </Button>
                    <Button
                      size="sm"
                      variant={view === 'cards' ? 'default' : 'outline'}
                      aria-pressed={view === 'cards'}
                      onClick={() => setView('cards')}
                    >
                      Cards
                    </Button>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={overview.loading}
                    onClick={() => refresh((v) => v + 1)}
                  >
                    Atualizar indicadores
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-expanded={graphs}
                    onClick={() => setGraphs((v) => !v)}
                  >
                    {graphs ? 'Ocultar gráficos' : 'Mostrar gráficos'}
                  </Button>
                </div>
                {graphs && (
                  <SchoolOverview
                    schools={visibleSchools}
                    classes={catalog.classes}
                    data={overview.data}
                    loading={overview.loading}
                    error={overview.error}
                    onRetry={() => refresh((v) => v + 1)}
                    onSchool={setQuery}
                  />
                )}
              </div>
              {view === 'cards' ? (
                <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {visibleSchools.map((s) => {
                    const count = catalog.classes.filter(
                      (c) => Number(c.school_id) === Number(s.id),
                    ).length;
                    return (
                      <Card key={s.id}>
                        <CardHeader className="gap-2">
                          <CardTitle className="text-base leading-relaxed">{s.name}</CardTitle>
                          <div className="flex flex-wrap gap-2">
                            <Badge variant="outline">
                              {count} {count === 1 ? 'turma' : 'turmas'}
                            </Badge>
                            <Badge
                              variant="outline"
                              className={
                                Number(s.hidden)
                                  ? 'bg-slate-50 text-slate-600'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              }
                            >
                              {Number(s.hidden)
                                ? 'Oculta nos formulários'
                                : 'Disponível nos formulários'}
                            </Badge>
                          </div>
                        </CardHeader>
                        <CardContent spacing="below-header">
                          <Button
                            className="w-full justify-between"
                            variant="outline"
                            aria-label={
                              (writable ? 'Gerenciar turmas de ' : 'Ver turmas de ') + s.name
                            }
                            onClick={() => {
                              setError('');
                              openSchool(Number(s.id));
                            }}
                          >
                            <span className="flex items-center gap-2">
                              <GraduationCap aria-hidden="true" className="h-4 w-4" />
                              {writable ? 'Gerenciar escola e turmas' : 'Ver turmas'}
                            </span>
                            <ChevronRight aria-hidden="true" className="h-4 w-4" />
                          </Button>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border">
                  <Table preferencesKey="schools">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Escola</TableHead>
                        <TableHead>Turmas</TableHead>
                        {overview.data?.students_visible && <TableHead>Alunos</TableHead>}
                        {overview.data?.authorization_visible && (
                          <TableHead>Autorizações</TableHead>
                        )}
                        <TableHead>Formulários</TableHead>
                        <TableHead>Opções</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {visibleSchools.map((s) => {
                        const stat = overview.data?.rows?.find(
                          (r) => Number(r.school_id) === Number(s.id),
                        );
                        return (
                          <TableRow
                            key={s.id}
                            onOpen={() => {
                              setError('');
                              openSchool(Number(s.id));
                            }}
                            aria-label={'Gerenciar escola ' + s.name}
                          >
                            <TableCell className="min-w-48 font-medium">{s.name}</TableCell>
                            <TableCell>
                              {
                                catalog.classes.filter((c) => Number(c.school_id) === Number(s.id))
                                  .length
                              }{' '}
                              turmas
                            </TableCell>
                            {overview.data?.students_visible && (
                              <TableCell>{Number(stat?.students || 0)}</TableCell>
                            )}
                            {overview.data?.authorization_visible && (
                              <TableCell>
                                {Number(stat?.authorized || 0)} / {Number(stat?.students || 0)}
                              </TableCell>
                            )}
                            <TableCell>
                              <Badge
                                variant="outline"
                                className={
                                  Number(s.hidden)
                                    ? 'bg-slate-50 text-slate-600'
                                    : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                }
                              >
                                {Number(s.hidden) ? 'Oculta' : 'Disponível'}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Button
                                variant="outline"
                                size="sm"
                                aria-label={
                                  (writable ? 'Gerenciar turmas de ' : 'Ver turmas de ') + s.name
                                }
                                onClick={() => {
                                  setError('');
                                  openSchool(Number(s.id));
                                }}
                              >
                                {writable ? 'Gerenciar' : 'Ver turmas'}
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
              {!visibleSchools.length && (
                <Card>
                  <CardContent className="space-y-3 p-8 sm:p-8 text-center text-muted-foreground">
                    <p>
                      {catalog.schools.length
                        ? 'Nenhuma escola encontrada.'
                        : 'Nenhuma escola cadastrada.'}
                    </p>
                    {query && (
                      <Button variant="outline" onClick={() => setQuery('')}>
                        Limpar busca
                      </Button>
                    )}
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </>
      )}
      {route.invalid && (
        <div className="space-y-4">
          <ErrorBox message="O endereço desta ficha é inválido." />
          <Button asChild variant="outline">
            <a href="#schools">Voltar às escolas</a>
          </Button>
        </div>
      )}
      {schoolId > 0 && (
        <SchoolWorkspace
          key={schoolId}
          id={schoolId}
          tab={route.tab}
          agendaDate={route.date}
          agendaActivity={route.activity}
          agendaStatus={route.status}
          catalog={catalog}
          version={version}
          onChange={() => {
            refresh((v) => v + 1);
            onChange();
          }}
          can={can}
          notify={notify}
          busy={busy}
          error={!editor && !deletion ? error : ''}
          onEdit={(row: any, turma = false) =>
            open({ action: turma ? 'rename_class' : 'save_school', row })
          }
          onNewClass={(school: number) => open({ action: 'save_class', school })}
          onVisibility={(school: any) =>
            mutate('school_visibility', { id: school.id, hidden: Number(school.hidden) ? 0 : 1 })
          }
          onDelete={
            admin
              ? (kind: string, row: any) => {
                  setError('');
                  setDelete({ kind, row });
                }
              : undefined
          }
        />
      )}

      {editor && (
        <Modal
          title={
            editor.action === 'rename_class'
              ? 'Editar turma'
              : editor.action === 'save_class'
                ? 'Adicionar turma'
                : editor.row
                  ? 'Editar escola'
                  : 'Adicionar escola'
          }
          open
          onClose={() => edit(null)}
          busy={busy}
        >
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await mutate(editor.action, new FormData(e.currentTarget))) edit(null);
            }}
          >
            <input name="id" type="hidden" value={editor.row?.id || ''} />
            {editor.action === 'save_class' && (
              <SelectField
                label="Escola"
                name="school_id"
                required
                defaultValue={editor.school || ''}
              >
                <option value="">Selecione</option>
                {catalog.schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </SelectField>
            )}
            <Field
              label="Nome"
              name="name"
              maxLength={editor.action === 'save_school' ? 180 : 100}
              defaultValue={editor.row?.name || ''}
            />
            {error && <ErrorBox message={error} />}
            <SaveButton busy={busy} />
          </form>
        </Modal>
      )}
      {deletion && (
        <Modal
          title="Excluir cadastro"
          open
          onClose={() => setDelete(null)}
          busy={busy}
          description="Cadastros com vínculos não podem ser excluídos."
        >
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await mutate('delete', { kind: deletion.kind, id: deletion.row.id })) {
                if (deletion.kind === 'schools') {
                  location.hash = '#schools';
                  setRoute(schoolRoute());
                }
                setDelete(null);
              }
            }}
          >
            <p className="text-sm">
              Confirme a exclusão de <strong>{deletion.row.name}</strong>.
            </p>
            <Field
              label="Digite EXCLUIR"
              name="confirmation"
              pattern="EXCLUIR"
              autoComplete="off"
            />
            {error && <ErrorBox message={error} />}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setDelete(null)}
              >
                Cancelar
              </Button>
              <Button type="submit" variant="destructive" disabled={busy}>
                Excluir
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
