import React, { useState } from 'react';
import { Modal, ErrorBox, SaveButton } from './shared';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { request } from '@/lib/api';
import { useUnsaved } from './unsaved';
import { confirmAction } from './confirmation';
export function SchoolClassBatch({ school, onClose, onSaved, notify }: any) {
  const [names, setNames] = useState(''),
    [suggest, setSuggest] = useState(false),
    [plan, setPlan] = useState<any>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  useUnsaved(!!names.trim());
  const close = async () => {
    if (busy) return;
    if (
      !names.trim() ||
      (await confirmAction('Descartar a lista de turmas que ainda não foi criada?'))
    )
      onClose();
  };
  async function submit(e: any) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const payload = { school_id: school.id, names, suggest: suggest ? '1' : '0' };
      if (!plan) setPlan(await request('school_classes_preview', payload));
      else {
        const saved = await request('school_classes_save', { ...payload, digest: plan.digest });
        setNames('');
        notify(saved.message);
        onSaved();
        onClose();
      }
    } catch (e: any) {
      setError(e.message);
      setPlan(null);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title="Adicionar várias turmas"
      description={school.name + ' · Nenhuma turma existente será renomeada.'}
      open
      busy={busy}
      onClose={close}
    >
      <form className="space-y-4" onSubmit={submit}>
        {!plan ? (
          <>
            <label className="block space-y-2 text-sm font-medium">
              Turmas · uma por linha
              <Textarea
                name="names"
                required
                maxLength={12000}
                rows={7}
                placeholder={'3º ANO A\n3º ANO B\n9º ANO A'}
                value={names}
                onChange={(e) => setNames(e.target.value)}
              />
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={suggest}
                onChange={(e) => setSuggest(e.target.checked)}
              />
              Usar sugestões de padronização nos nomes novos (maiúsculas e espaços).
            </label>
            <p className="text-xs text-muted-foreground">
              Até 50 turmas por envio. A prévia identifica nomes semelhantes já cadastrados e
              repetições dentro da lista. Confira as sugestões antes de criar.
            </p>
          </>
        ) : (
          <>
            <div role="status" className="rounded-xl bg-sky-50 p-4 text-sm">
              <strong>{plan.counts.new} nova(s)</strong> · {plan.counts.existing} já cadastrada(s) ·{' '}
              {plan.counts.duplicate} repetida(s)
              {plan.counts.invalid ? ` · ${plan.counts.invalid} inválida(s)` : ''}
            </div>
            <div className="max-h-80 overflow-auto rounded-xl border">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="p-3">Informado</th>
                    <th className="p-3">Nome proposto</th>
                    <th className="p-3">Conferência</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.rows.map((r: any, i: number) => (
                    <tr key={i} className="border-t">
                      <td className="break-words p-3">{r.input}</td>
                      <td className="break-words p-3 font-medium">{r.name}</td>
                      <td
                        className={
                          'p-3 ' +
                          (r.state === 'new'
                            ? 'text-emerald-800'
                            : r.state === 'invalid'
                              ? 'text-rose-800'
                              : 'text-slate-600')
                        }
                      >
                        {r.reason}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground">
              Apenas os nomes marcados como “Será criada” serão adicionados. As outras turmas
              continuam como estão.
            </p>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setPlan(null)}>
              Voltar à edição
            </Button>
          </>
        )}
        {error && <ErrorBox message={error} />}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" disabled={busy} onClick={close}>
            Cancelar
          </Button>
          <SaveButton busy={busy} disabled={!!plan && (!plan.counts.new || !!plan.counts.invalid)}>
            {plan ? `Criar ${plan.counts.new} turma(s)` : 'Conferir turmas'}
          </SaveButton>
        </div>
      </form>
    </Modal>
  );
}
