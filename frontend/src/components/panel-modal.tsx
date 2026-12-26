import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
export function Modal({
  title,
  description = 'Preencha os dados e confira antes de salvar.',
  open,
  onClose,
  children,
  busy = false,
  wide = false,
}: any) {
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v && !busy) onClose();
      }}
    >
      <DialogContent
        data-native-ui=""
        className={
          'max-h-[90dvh] overflow-y-auto ' + (wide ? 'sm:max-w-[1200px]' : 'sm:max-w-[760px]')
        }
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
