import React, { useState } from 'react';
import { useQuery, Busy, ErrorBox, Modal, Field, PhoneField, Phone, SaveButton } from './shared';
import { Button } from './ui/button';
import { request } from '@/lib/api';
import { QueryActivity } from './list-tools';
import { confirmAction } from './confirmation';
export function SchoolContacts({ school, can, notify }: any) {
  const [version, refresh] = useState(0),
    state = useQuery('school_contacts', { school_id: school.id }, false, version),
    [editor, edit] = useState<any>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const writable = can('schools', true);
  async function persist(contacts: any[]) {
    if (busy) return false;
    setBusy(true);
    setError('');
    try {
      const r = await request('school_contacts_save', {
        school_id: school.id,
        revision: state.data.revision,
        contacts: JSON.stringify(contacts),
      });
      refresh((v) => v + 1);
      notify(r.message);
      return true;
    } catch (e: any) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  if (state.loading) return <Busy />;
  if (state.error) return <ErrorBox message={state.error} retry={() => refresh((v) => v + 1)} />;
  const contacts = state.data.contacts || [];
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">Contatos institucionais</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Pessoas da equipe da escola. Estes contatos são compartilhados entre temporadas e ficam
            separados dos responsáveis pelos alunos.
          </p>
        </div>
        {writable && (
          <Button
            disabled={contacts.length >= 20 || state.refreshing}
            onClick={() => {
              setError('');
              edit({});
            }}
          >
            Adicionar contato
          </Button>
        )}
      </div>
      <QueryActivity state={state} />
      {error && !editor && <ErrorBox message={error} retry={() => refresh((v) => v + 1)} />}
      {contacts.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {contacts.map((c: any) => (
            <article key={c.id} className="space-y-3 rounded-xl border bg-white p-5">
              <div>
                <h4 className="font-semibold">{c.name}</h4>
                {c.role && <p className="text-sm text-muted-foreground">{c.role}</p>}
              </div>
              <div className="space-y-1 text-sm">
                {c.phone && <Phone value={c.phone} />}
                {c.email && (
                  <a className="block break-all text-sky-700 underline" href={'mailto:' + c.email}>
                    {c.email}
                  </a>
                )}
              </div>
              {writable && (
                <details>
                  <summary className="cursor-pointer text-xs text-muted-foreground">
                    Opções do contato
                  </summary>
                  <div className="mt-3 flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy || state.refreshing}
                      onClick={() => {
                        setError('');
                        edit({ ...c });
                      }}
                    >
                      Editar contato
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-rose-700"
                      disabled={busy || state.refreshing}
                      onClick={async () => {
                        if (
                          await confirmAction('Remover ' + c.name + ' dos contatos desta escola?')
                        )
                          persist(contacts.filter((v: any) => v.id !== c.id));
                      }}
                    >
                      Remover contato
                    </Button>
                  </div>
                </details>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed bg-white p-8 text-center text-sm text-muted-foreground">
          Nenhum contato institucional cadastrado para esta escola.
        </div>
      )}
      {editor && (
        <Modal
          open
          title={editor.id ? 'Editar contato institucional' : 'Adicionar contato institucional'}
          description={school.name}
          busy={busy}
          onClose={() => edit(null)}
        >
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = Object.fromEntries(new FormData(e.currentTarget));
              const row = { ...editor, ...f };
              if (
                await persist(
                  editor.id
                    ? contacts.map((v: any) => (v.id === editor.id ? row : v))
                    : [...contacts, row],
                )
              )
                edit(null);
            }}
          >
            <Field name="name" label="Nome completo" defaultValue={editor.name || ''} />
            <Field
              name="role"
              label="Cargo / função"
              required={false}
              maxLength={80}
              defaultValue={editor.role || ''}
            />
            <PhoneField
              name="phone"
              label="Telefone / WhatsApp"
              required={false}
              value={editor.phone || ''}
            />
            <Field
              name="email"
              label="E-mail"
              type="email"
              required={false}
              defaultValue={editor.email || ''}
            />
            {error && <ErrorBox message={error} />}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={busy} onClick={() => edit(null)}>
                Cancelar
              </Button>
              <SaveButton busy={busy} />
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
