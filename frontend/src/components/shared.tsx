import React from 'react';
import { Loader2, RefreshCw, ExternalLink, CircleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { maskPhone } from '@/lib/api';
export function Busy() {
  return (
    <div className="space-y-3 py-4" role="status" aria-label="Carregando">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-20 w-full" />
    </div>
  );
}
export function ErrorBox({ message, retry }: any) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
    >
      <p className="flex items-start gap-2.5">
        <CircleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{message}</span>
      </p>
      <div className="mt-3 flex gap-3">
        {retry && (
          <Button variant="outline" size="sm" onClick={retry}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Tentar novamente
          </Button>
        )}
        {/Ative|Prepare|atualização/.test(message) && (
          <a className="underline" href="ajuda.php">
            Conferir atualizações
          </a>
        )}
        {message.includes('sessão') && (
          <a href="login.php" className="underline">
            Entrar novamente
          </a>
        )}
      </div>
    </div>
  );
}
export function SaveButton({ busy, disabled = false, children = 'Salvar' }: any) {
  return (
    <Button type="submit" disabled={busy || disabled}>
      {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
      {busy ? 'Salvando…' : children}
    </Button>
  );
}
export function Pager({ page, pages, total, onPage }: any) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-xs text-muted-foreground">
      <span>
        {Number(total || 0).toLocaleString('pt-BR')} registros · Página {page} de {pages || 1}
      </span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Anterior
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= (pages || 1)}
          onClick={() => onPage(page + 1)}
        >
          Próxima
        </Button>
      </div>
    </div>
  );
}
export function Phone({ value, blocked = false }: any) {
  const d = String(value || '').replace(/\D/g, '');
  return d.length >= 10 && !blocked ? (
    <a
      className="text-sky-700 hover:underline"
      target="_blank"
      rel="noopener noreferrer"
      href={'https://wa.me/' + (d.length <= 11 ? '55' : '') + d}
    >
      {d.length > 11 ? '+' + d : maskPhone(d)}{' '}
      <ExternalLink aria-hidden="true" className="inline h-3 w-3 align-text-bottom" />
    </a>
  ) : (
    <span>{value || '—'}</span>
  );
}
export function ClassicLink({ href, children = 'Abrir gestão completa' }: any) {
  return (
    <Button asChild variant="outline" size="sm">
      <a href={href}>
        {children}
        <ExternalLink className="ml-2 h-3 w-3" />
      </a>
    </Button>
  );
}
export { useQuery, useDebounce } from '@/lib/query-hooks';
export { Field, PhoneField, SelectField } from './form-fields';
export { Modal } from './panel-modal';
