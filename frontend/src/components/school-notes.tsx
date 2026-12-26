import { PanelSelect } from '@/components/ui/panel-select';
import React, { useState } from 'react';
import { useQuery, useDebounce, Busy, ErrorBox, Modal, SaveButton, Pager } from './shared';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { request, date } from '@/lib/api';
import { usePanelState } from '@/lib/panel-state';
import { QueryActivity } from './list-tools';
import { confirmAction } from './confirmation';
import { useUnsaved } from './unsaved';
function NoteEditor({ row, school, onClose, onSaved }: any) {
  const [body, setBody] = useState(row.body || ''),
    [id] = useState(row.id || crypto.randomUUID().replaceAll('-', '')),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const dirty = body !== (row.body || '');
  useUnsaved(dirty);
  const close = async () => {
    if (busy) return;
    if (
      !dirty ||
      (await confirmAction('Descartar as alterações desta anotação que ainda não foram salvas?'))
    )
      onClose();
  };
  return (
    <Modal
      open
      title={row.id ? 'Editar anotação interna' : 'Adicionar anotação interna'}
      description={
        school.name + ' · temporada selecionada · visível à equipe com acesso a escolas.'
      }
      busy={busy}
      onClose={close}
    >
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || !body.trim()) return;
          setBusy(true);
          setError('');
          try {
            const r = await request('school_note_save', {
              school_id: school.id,
              id,
              revision: row.revision || 0,
              body,
            });
            setBody(row.body || '');
            onSaved(r, !row.id);
          } catch (e: any) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="block space-y-2 text-sm font-medium">
          Anotação
          <Textarea
            name="school-note-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
            maxLength={4000}
            rows={7}
            placeholder="Registre combinados, orientações e informações importantes para a equipe."
          />
        </label>
        <p className="text-xs text-muted-foreground">
          {body.length}/4.000 caracteres · autor e data são registrados automaticamente.
        </p>
        {error && <ErrorBox message={error} />}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={busy} onClick={close}>
            Cancelar
          </Button>
          <SaveButton busy={busy} disabled={!body.trim()} />
        </div>
      </form>
    </Modal>
  );
}
function NoteHistory({ school, note, onClose }: any) {
  const [page, setPage] = useState(1),
    [version, refresh] = useState(0),
    state = useQuery(
      'school_note_history',
      { school_id: school.id, id: note.id, page },
      false,
      version,
    );
  const labels: any = {
    created: 'Criou a anotação',
    edited: 'Editou a anotação',
    removed: 'Removeu a anotação',
    restored: 'Restaurou a anotação',
  };
  return (
    <Modal
      open
      title="Histórico da anotação"
      description={
        school.name + ' · registros de autor e data; o texto exibido na lista é a versão atual.'
      }
      onClose={onClose}
    >
      <QueryActivity state={state} />
      {state.loading ? (
        <Busy />
      ) : state.error ? (
        <ErrorBox message={state.error} retry={() => refresh((v) => v + 1)} />
      ) : (
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">Horários de Brasília.</p>
          <ol className="space-y-3">
            {state.data.rows.map((h: any) => (
              <li key={h.revision} className="rounded-xl border p-4">
                <p className="text-sm font-medium">
                  {labels[h.action] || 'Atualizou a anotação'} · {h.actor?.name || 'Equipe'}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {date(h.at)} · versão {h.revision}
                </p>
              </li>
            ))}
          </ol>
          {!state.data.rows.length && (
            <p className="text-sm text-muted-foreground">Nenhuma alteração registrada.</p>
          )}
          <Pager
            page={state.data.page}
            pages={state.data.pages}
            total={state.data.total}
            onPage={setPage}
          />
        </div>
      )}
    </Modal>
  );
}
function NoteCard({ note, canWrite, busy, onEdit, onRemove, onRestore, onHistory }: any) {
  const [expanded, setExpanded] = useState(false),
    long = note.body.length > 320;
  return (
    <article className="space-y-4 rounded-xl border bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">{note.created_by?.name || 'Equipe'}</p>
          <p className="mt-1 text-xs text-muted-foreground">Criada em {date(note.created_at)}</p>
        </div>
        {note.removed_at && (
          <span className="rounded-full border bg-slate-50 px-3 py-1 text-xs text-slate-600">
            Removida
          </span>
        )}
      </div>
      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
        {long && !expanded ? note.body.slice(0, 320) + '…' : note.body}
      </p>
      {long && (
        <Button type="button" size="sm" variant="ghost" onClick={() => setExpanded((v) => !v)}>
          {expanded ? 'Recolher texto' : 'Ler anotação completa'}
        </Button>
      )}
      {note.revision > 1 && (
        <p className="text-xs text-muted-foreground">
          Última alteração por {note.updated_by?.name || 'Equipe'}, em {date(note.updated_at)}.
        </p>
      )}
      <div className="flex flex-wrap gap-2 border-t pt-3">
        <Button size="sm" variant="outline" onClick={onHistory}>
          Histórico de alterações
        </Button>
        {canWrite &&
          (note.removed_at ? (
            <Button size="sm" variant="outline" disabled={busy} onClick={onRestore}>
              Restaurar anotação
            </Button>
          ) : (
            <details>
              <summary className="cursor-pointer rounded-lg px-3 py-2 text-xs text-muted-foreground">
                Opções da anotação
              </summary>
              <div className="mt-2 flex gap-2">
                <Button size="sm" variant="outline" disabled={busy} onClick={onEdit}>
                  Editar anotação
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-rose-700"
                  disabled={busy}
                  onClick={onRemove}
                >
                  Remover anotação
                </Button>
              </div>
            </details>
          ))}
      </div>
    </article>
  );
}
export function SchoolNotes({ school, can, notify }: any) {
  const [version, refresh] = useState(0),
    [q, setQ] = usePanelState('school:' + school.id + ':notes:q', ''),
    [filter, setFilter] = usePanelState('school:' + school.id + ':notes:state', 'active'),
    [page, setPage] = usePanelState('school:' + school.id + ':notes:page', 1),
    query = useDebounce(q),
    state = useQuery(
      'school_notes_list',
      { school_id: school.id, q: query, state: filter, page },
      false,
      version,
    ),
    [editor, edit] = useState<any>(null),
    [history, setHistory] = useState<any>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const writable = can('schools', true);
  async function status(note: any, restore = false) {
    if (busy) return;
    if (
      !restore &&
      !(await confirmAction(
        'Remover esta anotação da lista ativa? Ela ficará em Removidas e poderá ser restaurada.',
      ))
    )
      return;
    setBusy(true);
    setError('');
    try {
      const r = await request(restore ? 'school_note_restore' : 'school_note_remove', {
        school_id: school.id,
        id: note.id,
        revision: note.revision,
      });
      if (restore) {
        setFilter('active');
        setQ('');
        setPage(1);
      }
      refresh((v) => v + 1);
      notify(r.message);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-label="Anotações internas da escola" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">Anotações da temporada</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Combinados e orientações da equipe para esta escola. Horários de Brasília.
          </p>
        </div>
        {writable && (
          <Button
            onClick={() => {
              setError('');
              edit({});
            }}
          >
            Adicionar anotação
          </Button>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          aria-label="Buscar nas anotações"
          placeholder="Buscar nas anotações…"
          maxLength={150}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        <PanelSelect
          aria-label="Situação das anotações"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="active">Ativas{state.data ? ' (' + state.data.active + ')' : ''}</option>
          <option value="removed">
            Removidas{state.data ? ' (' + state.data.removed + ')' : ''}
          </option>
        </PanelSelect>
      </div>
      <QueryActivity state={state} />
      {error && <ErrorBox message={error} retry={() => refresh((v) => v + 1)} />}
      <Button
        size="sm"
        variant="ghost"
        disabled={state.loading || state.refreshing}
        onClick={() => refresh((v) => v + 1)}
      >
        Atualizar anotações
      </Button>
      {state.loading ? (
        <Busy />
      ) : state.error ? (
        <ErrorBox message={state.error} retry={() => refresh((v) => v + 1)} />
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            {state.data.total} anotação(ões) no filtro.
          </p>
          <div className="space-y-4">
            {state.data.rows.map((note: any) => (
              <NoteCard
                key={note.id + ':' + note.revision}
                note={note}
                canWrite={writable}
                busy={busy || state.refreshing}
                onEdit={() => {
                  setError('');
                  edit(note);
                }}
                onRemove={() => status(note)}
                onRestore={() => status(note, true)}
                onHistory={() => setHistory(note)}
              />
            ))}
          </div>
          {!state.data.rows.length && (
            <div className="rounded-xl border border-dashed bg-white p-8 text-center text-sm text-muted-foreground">
              {q
                ? 'Nenhuma anotação corresponde à busca.'
                : filter === 'removed'
                  ? 'Nenhuma anotação removida nesta temporada.'
                  : 'Nenhuma anotação cadastrada para esta escola nesta temporada.'}
            </div>
          )}
          <Pager
            page={state.data.page}
            pages={state.data.pages}
            total={state.data.total}
            onPage={setPage}
          />
        </>
      )}
      {editor && (
        <NoteEditor
          key={editor.id || 'new'}
          row={editor}
          school={school}
          onClose={() => edit(null)}
          onSaved={(r: any, created: boolean) => {
            edit(null);
            if (created) {
              setFilter('active');
              setQ('');
              setPage(1);
            }
            refresh((v) => v + 1);
            notify(r.message);
          }}
        />
      )}
      {history && <NoteHistory school={school} note={history} onClose={() => setHistory(null)} />}
    </section>
  );
}
