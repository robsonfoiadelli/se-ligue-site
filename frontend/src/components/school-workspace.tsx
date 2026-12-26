import { SchoolActivitySummary } from './school-activity-summary';
import { SchoolNotes } from './school-notes';
import React, { useState } from 'react';
import { ArrowLeft, GraduationCap, Plus, Pencil, Trash2 } from 'lucide-react';
import { useQuery, Busy, ErrorBox, Pager } from './shared';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from './ui/table';
import { schoolTabs, schoolHref, schoolStudentLink } from '@/lib/school-workspace';
import { season } from '@/lib/api';
import { usePanelState } from '@/lib/panel-state';
import { QueryActivity } from './list-tools';
import { StudentForm } from './student-wizard';
import { SchoolClassBatch } from './school-class-batch';
import { SchoolContacts } from './school-contacts';
import { GraduationCalendar } from './graduation-calendar';
export function SchoolWorkspace({
  id,
  tab,
  agendaDate,
  agendaActivity,
  agendaStatus,
  catalog,
  version,
  onChange,
  can,
  notify,
  onEdit,
  onDelete,
  onVisibility,
  onNewClass,
  busy,
  error,
}: any) {
  const [local, refresh] = useState(0),
    [batch, setBatch] = useState(false),
    [enrollment, enroll] = useState<any>(null),
    [query, setQuery] = usePanelState('school:' + id + ':classes:q', ''),
    [page, setPage] = usePanelState('school:' + id + ':classes:page', 1);
  const state = useQuery('school_detail', { school_id: id }, false, version + local);
  const changed = () => {
    refresh((v) => v + 1);
    onChange();
  };
  if (state.loading) return <Busy />;
  if (state.error)
    return (
      <div className="space-y-4">
        <Button asChild variant="outline">
          <a href="#schools">Voltar às escolas</a>
        </Button>
        <ErrorBox message={state.error} retry={() => refresh((v) => v + 1)} />
      </div>
    );
  const data = state.data;
  if (!data?.school)
    return (
      <ErrorBox message="Não foi possível consultar a ficha da escola. Atualize os arquivos do painel e tente novamente." />
    );
  const school = data.school,
    classes = data.classes || [],
    students = can('students') && data.students_visible,
    auth = students && can('authorizations') && data.authorization_visible,
    writable = can('schools', true),
    writeStudents = can('students', true);
  const fold = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  const visible = [...classes]
    .filter((c: any) => fold(c.name).includes(fold(query)))
    .sort((a: any, b: any) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true }));
  const pages = Math.max(1, Math.ceil(visible.length / 15)),
    current = Math.min(page, pages),
    rows = visible.slice((current - 1) * 15, current * 15);
  const effectiveCatalog = {
    ...catalog,
    classes: [
      ...catalog.classes.filter((c: any) => Number(c.school_id) !== Number(id)),
      ...classes,
    ],
  };
  function metric(label: string, value: number, href?: string) {
    const content = (
      <>
        <span className="text-xs text-muted-foreground">{label}</span>
        <strong className="block text-2xl font-semibold tabular-nums">
          {Number(value).toLocaleString('pt-BR')}
        </strong>
        {href && <span className="text-xs text-sky-700">Ver alunos →</span>}
      </>
    );
    return href ? (
      <a
        key={label}
        href={href}
        className="space-y-2 rounded-xl border bg-white p-5 transition-colors hover:border-sky-300 hover:bg-sky-50 focus-visible:ring-2 focus-visible:ring-sky-500"
      >
        {content}
      </a>
    ) : (
      <div key={label} className="space-y-2 rounded-xl border bg-white p-5">
        {content}
      </div>
    );
  }
  return (
    <div className="space-y-5" aria-label="Ficha da escola">
      <nav
        aria-label="Caminho da escola"
        className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
      >
        <a className="text-sky-700 hover:underline" href="#schools">
          Escolas
        </a>
        <span aria-hidden="true">/</span>
        <span>{school.name}</span>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{schoolTabs.find((t) => t[0] === tab)?.[1]}</span>
      </nav>
      <header className="space-y-4 rounded-xl border bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <div className="shrink-0 rounded-xl bg-sky-50 p-3 text-sky-700">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-sky-700">
                Formaturas · temporada {season}
              </p>
              <h2 className="break-words text-2xl font-semibold">{school.name}</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge variant="outline">
                  {classes.length} {classes.length === 1 ? 'turma' : 'turmas'}
                </Badge>
                <Badge
                  variant="outline"
                  className={
                    Number(school.hidden)
                      ? 'bg-slate-50 text-slate-600'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  }
                >
                  {Number(school.hidden) ? 'Oculta nos formulários' : 'Disponível nos formulários'}
                </Badge>
              </div>
            </div>
          </div>
          <Button asChild size="sm" variant="outline">
            <a href="#schools">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Voltar às escolas
            </a>
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <p className="text-xs text-muted-foreground">
            Os números de alunos e autorizações consideram a temporada selecionada. As turmas
            pertencem à escola.
          </p>
          {writeStudents && (
            <Button
              size="sm"
              disabled={state.refreshing || !classes.length}
              onClick={() => enroll({ school_id: id })}
            >
              <Plus className="mr-2 h-4 w-4" />
              Inscrever aluno nesta escola
            </Button>
          )}
        </div>
      </header>
      <nav
        aria-label="Seções da escola"
        className="flex flex-wrap gap-1 rounded-xl border bg-white p-2"
      >
        {schoolTabs.map(([key, label]) => (
          <a
            key={key}
            href={schoolHref(id, key)}
            aria-current={tab === key ? 'page' : undefined}
            className={
              'rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ' +
              (tab === key ? 'bg-sky-50 text-sky-800' : 'text-slate-600 hover:bg-slate-50')
            }
          >
            {label}
          </a>
        ))}
      </nav>
      <QueryActivity state={state} />
      {error && <ErrorBox message={error} />}
      {tab === 'summary' && (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {students
              ? metric('Alunos inscritos', data.totals.students, schoolStudentLink(id))
              : metric('Turmas cadastradas', classes.length)}
            {auth &&
              metric(
                'Autorizados',
                data.totals.authorized,
                schoolStudentLink(id, undefined, false) + '&authorization=received',
              )}
            {auth &&
              metric(
                'Aguardando autorização',
                data.totals.pending,
                schoolStudentLink(id, undefined, true),
              )}
          </div>
          <SchoolActivitySummary school={school} />
          <section className="space-y-4 rounded-xl border bg-white p-5">
            <h3 className="text-lg font-semibold">Trabalhar com esta escola</h3>
            <div className="flex flex-wrap gap-3">
              <Button asChild variant="outline">
                <a href={schoolHref(id, 'classes')}>Consultar turmas e alunos</a>
              </Button>
              <Button asChild variant="outline">
                <a href={schoolHref(id, 'agenda')}>Abrir agenda da escola</a>
              </Button>
              <Button asChild variant="outline">
                <a href={schoolHref(id, 'contacts')}>Consultar contatos institucionais</a>
              </Button>
            </div>
          </section>
          {(writable || onDelete) && (
            <details className="rounded-xl border bg-white p-5">
              <summary className="cursor-pointer text-sm font-semibold">
                Configurações da escola
              </summary>
              <div className="mt-4 flex flex-wrap gap-2">
                {writable && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => onEdit(school)}
                    >
                      Editar escola
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => onVisibility(school)}
                    >
                      {Number(school.hidden)
                        ? 'Mostrar nos formulários'
                        : 'Ocultar dos formulários'}
                    </Button>
                  </>
                )}
                {onDelete && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-rose-700"
                    disabled={busy}
                    onClick={() => onDelete('schools', school)}
                  >
                    Excluir escola
                  </Button>
                )}
              </div>
            </details>
          )}
        </div>
      )}
      {tab === 'classes' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold">Turmas e alunos</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Clique nos números para consultar os alunos da turma.
              </p>
            </div>
            {writable && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => onNewClass(school.id)}>
                  Nova turma
                </Button>
                <Button size="sm" onClick={() => setBatch(true)}>
                  Adicionar várias turmas
                </Button>
              </div>
            )}
          </div>
          <Input
            aria-label="Buscar turma nesta escola"
            placeholder="Buscar turma…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
          <p className="text-xs text-muted-foreground">
            {visible.length} de {classes.length} turmas nesta escola
          </p>
          <div className="rounded-xl border bg-white">
            <Table preferencesKey={'school-classes'} aria-label="Turmas da escola">
              <TableHeader>
                <TableRow>
                  <TableHead>Turma</TableHead>
                  {students && <TableHead>Inscritos</TableHead>}
                  {auth && (
                    <>
                      <TableHead>Autorizados</TableHead>
                      <TableHead>Pendentes</TableHead>
                    </>
                  )}
                  <TableHead>Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((c: any) => (
                  <TableRow key={c.id}>
                    <TableCell className="min-w-36 font-medium">
                      {students ? (
                        <a
                          className="text-sky-800 hover:underline"
                          href={schoolStudentLink(id, c.id)}
                        >
                          {c.name}
                        </a>
                      ) : (
                        c.name
                      )}
                    </TableCell>
                    {students && (
                      <TableCell>
                        <a
                          className="rounded-md px-2 py-1 text-sky-700 underline"
                          aria-label={'Ver ' + c.students + ' alunos da turma ' + c.name}
                          href={schoolStudentLink(id, c.id)}
                        >
                          {c.students}
                        </a>
                      </TableCell>
                    )}
                    {auth && (
                      <>
                        <TableCell>
                          <a
                            className="rounded-md bg-emerald-50 px-2 py-1 font-medium text-emerald-800"
                            aria-label={'Ver autorizados da turma ' + c.name}
                            href={schoolStudentLink(id, c.id) + '&authorization=received'}
                          >
                            {c.authorized}
                          </a>
                        </TableCell>
                        <TableCell>
                          <a
                            className={
                              'rounded-md px-2 py-1 font-medium ' +
                              (Number(c.students) - Number(c.authorized) > 0
                                ? 'bg-rose-50 text-rose-800'
                                : 'text-slate-500')
                            }
                            aria-label={'Ver pendentes da turma ' + c.name}
                            href={schoolStudentLink(id, c.id, true)}
                          >
                            {Math.max(0, Number(c.students) - Number(c.authorized))}
                          </a>
                        </TableCell>
                      </>
                    )}
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        {writeStudents && (
                          <Button
                            size="sm"
                            variant="outline"
                            aria-label={'Inscrever na turma ' + c.name}
                            disabled={state.refreshing}
                            onClick={() => enroll({ school_id: id, class_id: c.id })}
                          >
                            Inscrever nesta turma
                          </Button>
                        )}
                        {writable && (
                          <Button
                            size="icon"
                            variant="ghost"
                            title={'Editar turma ' + c.name}
                            aria-label={'Editar turma ' + c.name}
                            onClick={() => onEdit(c, true)}
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        )}
                        {onDelete && (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="text-destructive"
                            title={'Excluir turma ' + c.name}
                            aria-label={'Excluir turma ' + c.name}
                            onClick={() => onDelete('classes', c)}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {!visible.length && (
              <p className="p-8 text-center text-sm text-muted-foreground">
                {classes.length
                  ? 'Nenhuma turma corresponde à busca.'
                  : 'Esta escola ainda não tem turmas.'}
              </p>
            )}
          </div>
          {visible.length > 15 && (
            <Pager page={current} pages={pages} total={visible.length} onPage={setPage} />
          )}
        </section>
      )}
      {tab === 'agenda' && (
        <GraduationCalendar
          key={
            id +
            ':' +
            (agendaDate || '') +
            ':' +
            (agendaActivity || '') +
            ':' +
            (agendaStatus || '')
          }
          catalog={catalog}
          can={can}
          notify={notify}
          fixedSchool={id}
          initialDate={agendaDate}
          highlightedActivity={agendaActivity}
          initialStatus={agendaStatus}
        />
      )}
      {tab === 'notes' && <SchoolNotes key={id} school={school} can={can} notify={notify} />}
      {tab === 'contacts' && <SchoolContacts key={id} school={school} can={can} notify={notify} />}
      {batch && (
        <SchoolClassBatch
          school={school}
          onClose={() => setBatch(false)}
          onSaved={changed}
          notify={notify}
        />
      )}
      {enrollment && (
        <StudentForm
          row={enrollment}
          catalog={effectiveCatalog}
          onsite
          onClose={() => enroll(null)}
          onSaved={() => {
            changed();
            notify('Aluno salvo com sucesso.');
          }}
        />
      )}
    </div>
  );
}
