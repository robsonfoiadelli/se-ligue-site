import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from './ui/card';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { Badge } from './ui/badge';
import { Modal, Field, Busy, ErrorBox, SaveButton, useQuery } from './shared';
import { MoneyField } from './money-field';
import { request, money, season } from '@/lib/api';
export function PhotoPackages({ notify }: any) {
  const [version, refresh] = useState(0),
    [editor, edit] = useState<any>(null),
    [deletion, setDeletion] = useState<any>(null),
    [deleting, setDeleting] = useState(false),
    [deleteError, setDeleteError] = useState(''),
    state = useQuery('settings', {}, false, version);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Pacotes da temporada {season}. Alterações valem para novas contratações; contratos
          anteriores mantêm os valores registrados.
        </p>
        <Button onClick={() => edit({})}>Novo pacote</Button>
      </div>
      {state.loading ? (
        <Busy />
      ) : state.error ? (
        <ErrorBox message={state.error} retry={() => refresh((v) => v + 1)} />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {state.data.packages.map((p) => (
            <Card key={p.id}>
              <CardHeader>
                <CardTitle className="text-lg">{p.name}</CardTitle>
                <Badge variant={Number(p.active) ? 'secondary' : 'outline'}>
                  {Number(p.active) ? 'Disponível' : 'Indisponível'}
                </Badge>
              </CardHeader>
              <CardContent spacing="below-header" className="space-y-4">
                <p className="whitespace-pre-wrap text-sm text-muted-foreground">{p.description}</p>
                <p className="text-2xl font-bold">{money(p.price)}</p>
                <p className="text-xs text-muted-foreground">
                  Entrada: {money(p.entry_amount)} · Saldo:{' '}
                  {money(Number(p.price) - Number(p.entry_amount))}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => edit(p)}>
                    Editar pacote
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setDeleteError('');
                      setDeletion(p);
                    }}
                  >
                    Excluir pacote
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          {!state.data.packages.length && (
            <p className="text-sm text-muted-foreground">Nenhum pacote nesta temporada.</p>
          )}
        </div>
      )}
      {deletion && (
        <Modal
          title="Excluir pacote"
          open
          busy={deleting}
          onClose={() => setDeletion(null)}
          description="Pacotes vinculados a contratos são preservados. Para deixar de oferecê-los, desative a disponibilidade."
        >
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (deleting) return;
              setDeleting(true);
              setDeleteError('');
              try {
                await request('delete_package', {
                  id: deletion.id,
                  confirmation: new FormData(e.currentTarget).get('confirmation'),
                });
                setDeletion(null);
                refresh((v) => v + 1);
                notify('Pacote excluído.');
              } catch (e: any) {
                setDeleteError(e.message);
              } finally {
                setDeleting(false);
              }
            }}
          >
            <p className="font-semibold">{deletion.name}</p>
            <Field label="Digite EXCLUIR" name="confirmation" pattern="EXCLUIR" />
            {deleteError && <ErrorBox message={deleteError} />}
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={deleting}
                onClick={() => {
                  edit(deletion);
                  setDeletion(null);
                }}
              >
                Editar / desativar
              </Button>
              <Button variant="destructive" disabled={deleting}>
                Excluir pacote
              </Button>
            </div>
          </form>
        </Modal>
      )}
      {editor && (
        <PackageForm
          row={editor}
          onClose={() => edit(null)}
          onSaved={() => {
            refresh((v) => v + 1);
            notify('Pacote salvo.');
          }}
        />
      )}
    </div>
  );
}
function PackageForm({ row: r, onClose, onSaved }: any) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [price, setPrice] = useState(Number(r.price || 0));
  return (
    <Modal title={r.id ? 'Editar pacote' : 'Novo pacote'} open onClose={onClose} busy={busy}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          setError('');
          try {
            await request('save_package', new FormData(e.currentTarget));
            onSaved();
            onClose();
          } catch (e: any) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <input type="hidden" name="id" value={r.id || ''} />
        <Field label="Nome do pacote" name="name" defaultValue={r.name || ''} />
        <div className="grid gap-4 sm:grid-cols-2">
          <MoneyField label="Preço total" name="price" value={r.price} onValue={setPrice} />
          <MoneyField label="Entrada" name="entry_amount" value={r.entry_amount} max={price} />
        </div>
        <label className="block space-y-2">
          Descrição
          <Textarea name="description" maxLength={5000} defaultValue={r.description || ''} />
        </label>
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            name="active"
            value="1"
            defaultChecked={r.id ? !!Number(r.active) : true}
          />
          Disponível para novas contratações
        </label>
        {error && <ErrorBox message={error} />}
        <div className="flex justify-end gap-2 border-t pt-4">
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
            Cancelar
          </Button>
          <SaveButton busy={busy} />
        </div>
      </form>
    </Modal>
  );
}
