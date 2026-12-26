import * as React from 'react';
import {
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Download,
  Send,
  Copy,
  Plus,
  CheckCircle2,
  CircleOff,
  RotateCcw,
  Archive,
  Wallet,
  Camera,
  PackageCheck,
  Power,
  PowerOff,
  ClipboardCheck,
  Ellipsis,
  GraduationCap,
} from 'lucide-react';
import { Button } from './button';
import { cn } from '@/lib/utils';
function text(node: React.ReactNode): string {
  return React.Children.toArray(node)
    .map((v: any) =>
      typeof v === 'string' || typeof v === 'number'
        ? String(v)
        : v?.props?.children
          ? text(v.props.children)
          : '',
    )
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}
function actionIcon(label: string) {
  const x = label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (/gerenciar|turmas/.test(x)) return GraduationCap;
  if (/exclu|remover|apagar/.test(x)) return Trash2;
  if (/desmarcar|ausente/.test(x)) return CircleOff;
  if (/presenca|confirmar|aprovar|liberar/.test(x)) return CheckCircle2;
  if (/editar|renomear/.test(x)) return Pencil;
  if (/baixar|download|exportar|pdf/.test(x)) return Download;
  if (/reenviar|enviar/.test(x)) return Send;
  if (/copiar/.test(x)) return Copy;
  if (/restaurar|retomar/.test(x)) return RotateCcw;
  if (/arquivar/.test(x)) return Archive;
  if (/desativar/.test(x)) return PowerOff;
  if (/ativar/.test(x)) return Power;
  if (/ocultar/.test(x)) return EyeOff;
  if (/financeiro|pagamento|recebimento/.test(x)) return Wallet;
  if (/producao|fotograf/.test(x)) return Camera;
  if (/entrega/.test(x)) return PackageCheck;
  if (/revisar|conferir/.test(x)) return ClipboardCheck;
  if (/nova|novo|adicionar|inscrever/.test(x)) return Plus;
  if (/ver|abrir|detalh|visualizar/.test(x)) return Eye;
  return Ellipsis;
}
/** Converts only table action controls. Existing events, permissions, form
 * semantics and confirmations remain attached to the original elements. */
export function iconifyActions(node: React.ReactNode): React.ReactNode {
  return React.Children.map(node, (element: any) => {
    if (!React.isValidElement(element)) return element;
    const p: any = element.props;
    if (element.type === Button || element.type === 'button' || element.type === 'a') {
      if (p['data-icon-action'] !== undefined || p['size'] === 'icon') return element;
      const visibleLabel = text(p.children),
        label = p['aria-label'] || p.title || visibleLabel;
      if (!label) return element;
      const Icon = actionIcon(visibleLabel || label),
        content = (
          <>
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="sr-only">{visibleLabel || label}</span>
          </>
        );
      const children =
        p.asChild && React.isValidElement(p.children)
          ? React.cloneElement(p.children as any, {}, content)
          : content;
      return React.cloneElement(
        element as any,
        {
          title: p.title || label,
          'aria-label': label,
          'data-icon-action': '',
          className: cn(
            p.className,
            '!h-9 !w-9 !min-w-9 !gap-0 !p-0 inline-flex shrink-0 items-center justify-center rounded-md',
          ),
          ...(element.type === Button ? { size: 'icon' } : {}),
        },
        children,
      );
    }
    if (typeof element.type !== 'string' && element.type !== React.Fragment) return element;
    return p.children
      ? React.cloneElement(element as any, {}, iconifyActions(p.children))
      : element;
  });
}
export function TableActions({ children }: { children: React.ReactNode }) {
  return (
    <div className="sl-table-actions flex items-center gap-1.5">{iconifyActions(children)}</div>
  );
}
