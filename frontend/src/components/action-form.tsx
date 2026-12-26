import React, { useState } from 'react';
import { Button } from './ui/button';
import { Fields } from './schema-fields';
import { Modal, ErrorBox, SaveButton } from './shared';
import { confirmAction } from './confirmation';
import { request } from '@/lib/api';
export function ActionForm({
  title,
  description,
  action,
  fields = [],
  values = {},
  extra,
  children,
  onClose,
  onSaved,
  transform,
  confirmText,
  submitLabel = 'Salvar',
}: any) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  return (
    <Modal title={title} description={description} open onClose={onClose} busy={busy}>
      <form
        className="space-y-5"
        onSubmit={async (e) => {
          const confirmationTarget = e.currentTarget;
          e.preventDefault();
          if (busy) return;
          if (confirmText && !(await confirmAction(confirmText))) return;
          setBusy(true);
          setError('');
          try {
            const data = new FormData(confirmationTarget);
            for (const [k, v] of Object.entries(extra || {})) data.set(k, String(v ?? ''));
            if (transform) await transform(data);
            const r = await request(action, data);
            await onSaved?.(r);
            onClose?.();
          } catch (e: any) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Fields fields={fields} values={values} />
        {children}
        {error && <ErrorBox message={error} />}
        <div className="flex justify-end gap-2 border-t pt-4">
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
            Cancelar
          </Button>
          <SaveButton busy={busy}>{submitLabel}</SaveButton>
        </div>
      </form>
    </Modal>
  );
}
