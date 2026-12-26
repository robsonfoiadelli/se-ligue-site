import React, { useRef, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { Button } from './ui/button';
export interface ConfirmationOptions {
  title?: string;
  confirmLabel?: string;
  destructive?: boolean;
}
interface PendingConfirmation {
  message: string;
  options: ConfirmationOptions;
  resolve: (value: boolean) => void;
  returnFocus: HTMLElement | null;
}
let pending: PendingConfirmation | null = null;
let mounted = false;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const snapshot = () => pending;
function finish(value: boolean) {
  const current = pending;
  if (!current) return;
  pending = null;
  listeners.forEach((fn) => fn());
  current.resolve(value);
  requestAnimationFrame(() => {
    if (current.returnFocus?.isConnected) current.returnFocus.focus();
  });
}
/** One active question: repeated clicks cannot queue multiple destructive operations. */
export function confirmAction(
  message: string,
  options: ConfirmationOptions = {},
): Promise<boolean> {
  if (pending) return Promise.resolve(false);
  if (!mounted) {
    const host = document.createElement('div');
    host.dataset.panelConfirmation = '';
    document.body.appendChild(host);
    createRoot(host).render(<ConfirmationHost />);
    mounted = true;
  }
  return new Promise((resolve) => {
    pending = {
      message,
      options,
      resolve,
      returnFocus: document.activeElement instanceof HTMLElement ? document.activeElement : null,
    };
    listeners.forEach((fn) => fn());
  });
}
function ConfirmationHost() {
  const item = useSyncExternalStore(subscribe, snapshot, snapshot),
    cancel = useRef<HTMLButtonElement>(null);
  const danger =
    item?.options.destructive ??
    /excluir|remover|invalidar|desativar|descartar|sem salvar|substituir|limpar|arquivar/i.test(
      item?.message || '',
    );
  return (
    <Dialog
      open={!!item}
      onOpenChange={(open) => {
        if (!open) finish(false);
      }}
    >
      <DialogContent
        role="alertdialog"
        data-native-ui=""
        className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          cancel.current?.focus();
        }}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{item?.options.title || 'Confirmar ação'}</DialogTitle>
          <DialogDescription className="whitespace-pre-wrap leading-relaxed">
            {item?.message}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap justify-end gap-3 border-t pt-4">
          <Button ref={cancel} type="button" variant="outline" onClick={() => finish(false)}>
            Cancelar
          </Button>
          <Button
            type="button"
            variant={danger ? 'destructive' : 'default'}
            onClick={() => finish(true)}
          >
            {item?.options.confirmLabel || 'Confirmar'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
