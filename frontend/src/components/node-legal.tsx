import React, { useEffect, useState } from 'react';
import { request } from '@/lib/api';
import { useQuery, ErrorBox, Busy } from './shared';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { useUnsaved } from './unsaved';
import { confirmAction } from './confirmation';
export function NodeLegal({ notify }: any) {
  const [version, refresh] = useState(0),
    state = useQuery('legal_admin', {}, false, version),
    [draft, setDraft] = useState<any>(null),
    [revision, setRevision] = useState(''),
    [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  useUnsaved(dirty);
  useEffect(() => {
    if (state.data) {
      setDraft(state.data.draft);
      setRevision(state.data.revision);
    }
  }, [state.data]);
  async function save(publish = false) {
    setBusy(true);
    setError('');
    try {
      const r = await request('legal_save', { revision, content: JSON.stringify(draft) });
      setRevision(r.revision);
      setDirty(false);
      if (publish) {
        if (
          !(await confirmAction(
            'Publicar estes documentos para os visitantes? Confirme que os textos e dados da operação foram revisados.',
            { confirmLabel: 'Publicar documentos' },
          ))
        )
          return;
        await request('legal_publish', { revision: r.revision, reviewed: '1' });
      }
      notify(publish ? 'Documentos publicados.' : 'Rascunho salvo.');
      refresh((v) => v + 1);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (state.loading) return <Busy />;
  if (state.error) return <ErrorBox message={state.error} />;
  if (!draft) return null;
  return (
    <div className="space-y-5">
      <section className="space-y-4 rounded-xl border bg-white p-5">
        <h2 className="text-lg font-semibold">Privacidade e documentos públicos</h2>
        <p className="text-sm text-muted-foreground">
          Edite o rascunho, confira os dados da operação e publique após revisar. O texto publicado
          permanece disponível até uma nova publicação.
        </p>
        {error && <ErrorBox message={error} />}
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            ['controller', 'Controlador dos dados'],
            ['privacy_email', 'Contato de privacidade'],
            ['retention', 'Prazo de retenção'],
          ].map(([key, label]) => (
            <label key={key} className="space-y-2 text-sm">
              {label}
              <Input
                value={draft.profile?.[key] || ''}
                onChange={(e) => {
                  setDraft({ ...draft, profile: { ...draft.profile, [key]: e.target.value } });
                  setDirty(true);
                }}
              />
            </label>
          ))}
        </div>
        {Object.entries(draft.documents || {}).map(([key, value]) => (
          <details key={key} className="rounded-lg border p-4">
            <summary className="cursor-pointer font-medium">{key.replaceAll('-', ' ')}</summary>
            <Textarea
              aria-label={key}
              className="mt-4 min-h-64"
              value={String(value)}
              onChange={(e) => {
                setDraft({ ...draft, documents: { ...draft.documents, [key]: e.target.value } });
                setDirty(true);
              }}
            />
            <a
              className="mt-2 inline-block text-sm text-primary underline"
              href={key + '.php'}
              target="_blank"
              rel="noopener"
            >
              Conferir página publicada
            </a>
          </details>
        ))}
        <div className="flex flex-wrap gap-3">
          <Button disabled={busy} variant="outline" onClick={() => save(false)}>
            Salvar rascunho
          </Button>
          <Button disabled={busy} onClick={() => save(true)}>
            Revisar e publicar
          </Button>
        </div>
      </section>
    </div>
  );
}
