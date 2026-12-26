import { usePanelState } from '@/lib/panel-state';
import React, { useState } from 'react';
import { Plus, ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import { request, season } from '@/lib/api';
import {
  activityTypes,
  activityStates,
  parseDay,
  calendarRange,
  activitiesOn,
  shiftCalendar,
} from '@/lib/graduation-calendar';
import { Button } from './ui/button';
import { Field, SelectField, ErrorBox, Modal, useQuery, Busy } from './shared';
import { Textarea } from './ui/textarea';
import { useUnsaved } from './unsaved';
const colors: any = {
  visit: 'border-sky-200 bg-sky-50 text-sky-900',
  parents: 'border-amber-200 bg-amber-50 text-amber-900',
  photos: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  delivery: 'border-blue-200 bg-blue-50 text-blue-900',
  other: 'border-slate-200 bg-slate-50 text-slate-800',
};
const today = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
const fmt = (s: string) =>
  parseDay(s).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
export function GraduationCalendar({
  catalog,
  can,
  notify,
  fixedSchool,
  initialDate,
  initialStatus,
  highlightedActivity,
}: any) {
  const [rememberedAnchor, rememberAnchor] = usePanelState(
      'calendar:' + (fixedSchool || 'all') + ':anchor',
      today(),
    ),
    [rememberedView, rememberView] = usePanelState(
      'calendar:' + (fixedSchool || 'all') + ':view',
      'month',
    ),
    [rememberedFilters, rememberFilters] = usePanelState(
      'calendar:' + (fixedSchool || 'all') + ':filters',
      {
        school_id: '',
        type: '',
        status: '',
      },
    ),
    [version, refresh] = useState(0),
    [editing, setEditing] = useState<any>(null);
  const [linkedAnchor, setLinkedAnchor] = useState(initialDate || ''),
    [linkedView, setLinkedView] = useState('day'),
    [linkedFilters, setLinkedFilters] = useState({
      school_id: String(fixedSchool || ''),
      type: '',
      status: initialStatus || '',
    });
  const anchor = initialDate ? linkedAnchor : rememberedAnchor,
    view = initialDate ? linkedView : rememberedView,
    filters = initialDate ? linkedFilters : rememberedFilters;
  const setAnchor = (v: string) => {
      setLinkedAnchor(v);
      rememberAnchor(v);
    },
    setView = (v: string) => {
      setLinkedView(v);
      rememberView(v);
    },
    setFilters = (v: any) => {
      setLinkedFilters(v);
      rememberFilters(v);
    };
  const range = calendarRange(anchor, view),
    state = useQuery(
      'graduation_calendar_list',
      {
        from: range.from,
        to: range.to,
        ...filters,
        ...(fixedSchool ? { school_id: String(fixedSchool) } : {}),
      },
      false,
      version,
    ),
    events = state.data?.events || [],
    write = can('schools', true);
  const openNew = (day = anchor) => {
    if (write)
      setEditing({
        title: '',
        start: day,
        end: day,
        time: '',
        school_id: fixedSchool ? String(fixedSchool) : filters.school_id,
        type: filters.type || 'visit',
        status: 'planned',
        location: '',
        contact: '',
        notes: '',
      });
  };
  return (
    <div className="space-y-5">
      <section className="space-y-5 rounded-xl border bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold">
              {fixedSchool ? 'Agenda da escola' : 'Calendário das escolas'} · {season}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Registre o que está previsto e o que já aconteceu em cada escola.
            </p>
          </div>
          {write && (
            <Button onClick={() => openNew()}>
              <Plus className="h-4 w-4" />
              Adicionar atividade
            </Button>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField
            label="Escola"
            name="calendar-school"
            disabled={!!fixedSchool}
            required={false}
            value={fixedSchool ? String(fixedSchool) : filters.school_id}
            onChange={(e: any) => setFilters({ ...filters, school_id: e.target.value })}
          >
            <option value="">Todas as escolas</option>
            {catalog.schools.map((s: any) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </SelectField>
          <SelectField
            label="Tipo de atividade"
            name="calendar-type"
            required={false}
            value={filters.type}
            onChange={(e: any) => setFilters({ ...filters, type: e.target.value })}
          >
            <option value="">Todos os tipos</option>
            {Object.entries(activityTypes).map(([k, l]: any) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </SelectField>
          <SelectField
            label="Situação"
            name="calendar-status"
            required={false}
            value={filters.status}
            onChange={(e: any) => setFilters({ ...filters, status: e.target.value })}
          >
            <option value="">Todas</option>
            {Object.entries(activityStates).map(([k, l]: any) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </SelectField>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              aria-label="Período anterior"
              onClick={() => setAnchor(shiftCalendar(anchor, view, -1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" onClick={() => setAnchor(today())}>
              Hoje
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Próximo período"
              onClick={() => setAnchor(shiftCalendar(anchor, view, 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <h3 className="font-semibold">
            {view === 'day'
              ? parseDay(anchor).toLocaleDateString('pt-BR')
              : view === 'week'
                ? `${fmt(range.from)} a ${fmt(range.to)}`
                : parseDay(anchor).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
          </h3>
          <div className="flex flex-wrap gap-1" aria-label="Visualização do calendário">
            {[
              ['month', 'Mês'],
              ['week', 'Semana'],
              ['day', 'Dia'],
              ['list', 'Lista'],
            ].map(([k, l]) => (
              <Button
                size="sm"
                key={k}
                variant={view === k ? 'default' : 'outline'}
                aria-pressed={view === k}
                onClick={() => setView(k)}
              >
                {l}
              </Button>
            ))}
          </div>
        </div>
        <p role="status" className="text-sm text-muted-foreground">
          {state.loading
            ? 'Carregando atividades…'
            : `${events.length} atividade(s) no período exibido, considerando os filtros.`}
        </p>
        {state.error && <ErrorBox message={state.error} />}
        <div className="flex flex-wrap gap-3 text-xs">
          {Object.entries(activityTypes).map(([k, l]: any) => (
            <span key={k} className={'rounded-full border px-3 py-1 ' + colors[k]}>
              {l}
            </span>
          ))}
        </div>
      </section>
      {highlightedActivity && !state.loading && !state.error && (
        <p className="rounded-xl border bg-sky-50 p-4 text-sm" role="status">
          {events.some((e: any) => e.id === highlightedActivity)
            ? 'Atividade selecionada: ' +
              events.find((e: any) => e.id === highlightedActivity).title
            : 'A atividade selecionada não aparece neste período ou filtro. Ela pode ter sido alterada ou removida.'}
        </p>
      )}
      {state.loading ? (
        <Busy />
      ) : (
        !state.error && (
          <>
            {view === 'month' ? (
              <section
                aria-label="Calendário mensal"
                className="overflow-hidden rounded-xl border bg-white"
              >
                <div className="grid grid-cols-7 border-b bg-slate-50 text-center text-xs font-semibold">
                  {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((d) => (
                    <div className="py-3" key={d}>
                      {d}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7">
                  {range.days.map((day) => {
                    const items = activitiesOn(events, day);
                    return (
                      <div
                        key={day}
                        className={
                          'min-h-28 min-w-0 border-b border-r p-1 sm:min-h-36 sm:p-2 ' +
                          (day.slice(0, 7) !== anchor.slice(0, 7)
                            ? 'bg-slate-50 text-slate-400'
                            : '')
                        }
                      >
                        <button
                          type="button"
                          className={
                            'mb-1 min-h-8 min-w-8 rounded-full text-sm ' +
                            (day === today()
                              ? 'bg-sky-700 font-bold text-white'
                              : 'hover:bg-sky-50')
                          }
                          aria-label={
                            (write ? 'Adicionar atividade em ' : 'Ver dia ') +
                            parseDay(day).toLocaleDateString('pt-BR')
                          }
                          onClick={() => (write ? openNew(day) : (setAnchor(day), setView('day')))}
                        >
                          {Number(day.slice(8))}
                        </button>
                        <div className="space-y-1">
                          {items.slice(0, 3).map((e) => (
                            <button
                              key={e.id}
                              type="button"
                              onClick={() => setEditing(e)}
                              aria-label={`${e.title}, ${activityTypes[e.type]}, ${activityStates[e.status]}, ${e.school_name || 'Geral'}`}
                              className={
                                'block w-full truncate rounded border p-1 text-left text-[11px] sm:text-xs ' +
                                colors[e.type] +
                                (e.id === highlightedActivity
                                  ? ' ring-2 ring-sky-500 ring-offset-1 '
                                  : '') +
                                (e.status === 'cancelled' ? ' opacity-60 line-through' : '')
                              }
                            >
                              {e.time && <span className="hidden sm:inline">{e.time} </span>}
                              {e.title}
                            </button>
                          ))}
                          {items.length > 3 && (
                            <button
                              className="text-xs text-sky-700 underline"
                              onClick={() => {
                                setAnchor(day);
                                setView('day');
                              }}
                            >
                              +{items.length - 3} mais
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ) : (
              <section aria-label="Atividades do período" className="space-y-4">
                {view === 'list' ? (
                  <div className="space-y-3">
                    {events.map((e) => (
                      <Activity
                        highlighted={e.id === highlightedActivity}
                        key={e.id}
                        event={e}
                        onOpen={() => setEditing(e)}
                      />
                    ))}
                    {events.length === 0 && (
                      <p className="rounded-xl border bg-white p-8 text-center text-muted-foreground">
                        Nenhuma atividade neste período e filtros.
                      </p>
                    )}
                  </div>
                ) : (
                  range.days.map((day) => (
                    <div key={day} className="rounded-xl border bg-white p-5">
                      <div className="mb-4 flex items-center justify-between gap-3">
                        <h3 className="font-semibold">
                          {parseDay(day).toLocaleDateString('pt-BR', {
                            weekday: 'long',
                            day: '2-digit',
                            month: '2-digit',
                          })}
                        </h3>
                        {write && (
                          <Button
                            variant="outline"
                            size="sm"
                            aria-label={'Adicionar atividade em ' + day}
                            onClick={() => openNew(day)}
                          >
                            <Plus className="h-4 w-4" />
                            Adicionar
                          </Button>
                        )}
                      </div>
                      <div className="space-y-3">
                        {activitiesOn(events, day).map((e) => (
                          <Activity
                            highlighted={e.id === highlightedActivity}
                            key={e.id}
                            event={e}
                            onOpen={() => setEditing(e)}
                          />
                        ))}
                        {!activitiesOn(events, day).length && (
                          <p className="text-sm text-muted-foreground">Sem atividades.</p>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </section>
            )}
          </>
        )
      )}
      {editing && (
        <ActivityEditor
          key={editing.id || editing.start}
          initial={editing}
          fixedSchool={fixedSchool}
          schools={catalog.schools}
          write={write}
          onClose={() => setEditing(null)}
          onSaved={(message: string) => {
            setEditing(null);
            refresh((v) => v + 1);
            notify(message);
          }}
        />
      )}
    </div>
  );
}
function Activity({ event: e, onOpen, highlighted }: any) {
  return (
    <button
      className={
        'flex w-full flex-col gap-2 rounded-xl border p-4 text-left transition hover:shadow-sm sm:flex-row sm:items-center sm:justify-between ' +
        colors[e.type] +
        (highlighted ? ' ring-2 ring-sky-500 ring-offset-1' : '')
      }
      onClick={onOpen}
    >
      <div className="min-w-0">
        <p className="break-words font-semibold">{e.title}</p>
        <p className="mt-2 text-sm">
          {e.school_name || 'Atividade geral'} · {activityTypes[e.type]} ·{' '}
          {activityStates[e.status]}
        </p>
      </div>
      <p className="shrink-0 text-sm">
        {fmt(e.start)}
        {e.end !== e.start ? ' a ' + fmt(e.end) : ''}
        {e.time ? ' · ' + e.time : ''}
      </p>
    </button>
  );
}
function ActivityEditor({ initial, schools, write, onClose, onSaved, fixedSchool }: any) {
  const [draft, setDraft] = useState(initial),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [confirm, setConfirm] = useState(''),
    [dirty, setDirty] = useState(false);
  useUnsaved(dirty);
  const change = (k: string, v: any) => {
    setDraft((d: any) => ({ ...d, [k]: v, ...(k === 'start' && d.end < v ? { end: v } : {}) }));
    setDirty(true);
  };
  const close = () => (dirty ? setConfirm('leave') : onClose());
  async function remove() {
    setBusy(true);
    setError('');
    try {
      const r = await request('graduation_calendar_delete', {
        id: draft.id,
        revision: draft.revision,
      });
      setDirty(false);
      onSaved(r.message);
    } catch (e: any) {
      setError(e.message);
      setConfirm('');
      setBusy(false);
    }
  }
  return (
    <Modal
      open
      title={write ? (draft.id ? 'Editar atividade' : 'Nova atividade') : 'Detalhes da atividade'}
      onClose={busy ? () => {} : close}
    >
      {confirm ? (
        <div className="space-y-5">
          <p>
            {confirm === 'delete'
              ? 'Excluir esta atividade do calendário?'
              : 'Sair sem salvar as alterações desta atividade?'}
          </p>
          {error && <ErrorBox message={error} />}
          <div className="flex flex-wrap gap-3">
            <Button disabled={busy} variant="outline" onClick={() => setConfirm('')}>
              Voltar
            </Button>
            <Button
              disabled={busy}
              onClick={() => (confirm === 'delete' ? remove() : (setDirty(false), onClose()))}
            >
              {busy ? 'Excluindo…' : confirm === 'delete' ? 'Excluir atividade' : 'Sair sem salvar'}
            </Button>
          </div>
        </div>
      ) : (
        <form
          className="space-y-5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy || !write) return;
            setBusy(true);
            setError('');
            try {
              const r = await request('graduation_calendar_save', {
                id: draft.id || '',
                revision: draft.revision || 0,
                data: JSON.stringify(draft),
              });
              setDirty(false);
              onSaved(r.message);
            } catch (e: any) {
              setError(e.message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <fieldset disabled={busy || !write} className="space-y-5">
            <Field
              label="Título da atividade"
              name="activity-title"
              value={draft.title}
              maxLength={180}
              onChange={(e: any) => change('title', e.target.value)}
            />
            <SelectField
              label="Escola"
              name="activity-school"
              disabled={!!fixedSchool}
              required={false}
              value={draft.school_id || ''}
              onChange={(e: any) => change('school_id', e.target.value)}
            >
              <option value="">Atividade geral · sem escola específica</option>
              {schools.map((s: any) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </SelectField>
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                label="Tipo"
                name="activity-type"
                value={draft.type}
                onChange={(e: any) => change('type', e.target.value)}
              >
                {Object.entries(activityTypes).map(([k, l]: any) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </SelectField>
              <SelectField
                label="Situação"
                name="activity-state"
                value={draft.status}
                onChange={(e: any) => change('status', e.target.value)}
              >
                {Object.entries(activityStates).map(([k, l]: any) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </SelectField>
              <Field
                label="Data inicial"
                name="activity-start"
                type="date"
                value={draft.start}
                onChange={(e: any) => change('start', e.target.value)}
              />
              <Field
                label="Data final"
                name="activity-end"
                type="date"
                min={draft.start}
                value={draft.end}
                onChange={(e: any) => change('end', e.target.value)}
              />
              <Field
                label="Horário"
                name="activity-time"
                type="time"
                required={false}
                value={draft.time}
                onChange={(e: any) => change('time', e.target.value)}
              />
              <Field
                label="Responsável pela atividade"
                name="activity-contact"
                required={false}
                value={draft.contact}
                maxLength={180}
                onChange={(e: any) => change('contact', e.target.value)}
              />
            </div>
            <Field
              label="Local"
              name="activity-location"
              required={false}
              value={draft.location}
              maxLength={250}
              onChange={(e: any) => change('location', e.target.value)}
            />
            <label htmlFor="activity-notes" className="block space-y-2 text-sm">
              <span>Observações e registro do que aconteceu</span>
              <Textarea
                id="activity-notes"
                rows={5}
                maxLength={4000}
                value={draft.notes}
                onChange={(e) => change('notes', e.target.value)}
              />
            </label>
          </fieldset>
          {draft.created_at && (
            <p className="text-xs text-muted-foreground">
              Criado em {draft.created_at} · Última alteração por {draft.updated_by}, em{' '}
              {draft.updated_at}
            </p>
          )}
          {error && <ErrorBox message={error} />}
          <div className="flex flex-wrap justify-between gap-3">
            {write && draft.id && (
              <Button
                disabled={busy}
                type="button"
                variant="ghost"
                onClick={() => setConfirm('delete')}
              >
                Excluir atividade
              </Button>
            )}
            <div className="ml-auto flex gap-3">
              <Button disabled={busy} type="button" variant="outline" onClick={close}>
                Fechar
              </Button>
              {write && (
                <Button disabled={busy} type="submit">
                  {busy ? 'Salvando…' : 'Salvar atividade'}
                </Button>
              )}
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
