import { TableActions } from './table-actions';
import * as React from 'react';

import { usePanelState } from '@/lib/panel-state';
import { cn } from '@/lib/utils';

function textOf(node: React.ReactNode): string {
  return React.Children.toArray(node)
    .map((n: any) =>
      typeof n === 'string' || typeof n === 'number'
        ? String(n)
        : n?.props?.children
          ? textOf(n.props.children)
          : '',
    )
    .join(' ')
    .replace(/[↑↓↕▲▼]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
function headers(node: React.ReactNode): string[] {
  let result: string[] = [];
  React.Children.forEach(node, (n: any) => {
    if (!React.isValidElement(n)) return;
    const p: any = n.props;
    if (n.type === TableHead || n.type === 'th') result.push(textOf(p.children));
    else if (p.children) result.push(...headers(p.children));
  });
  return result;
}
function configure(
  node: React.ReactNode,
  hidden: number[],
  compact: boolean,
  actions: number[] = [],
): React.ReactNode {
  return React.Children.map(node, (n: any) => {
    if (!React.isValidElement(n)) return n;
    const p: any = n.props;
    if (n.type === TableRow || n.type === 'tr') {
      let i = 0;
      const cells = (children: React.ReactNode): React.ReactNode =>
        React.Children.map(children, (c: any) => {
          if (!React.isValidElement(c)) return c;
          const cp: any = c.props;
          if (c.type === React.Fragment)
            return React.cloneElement(c as any, {}, cells(cp.children));
          if (c.type === TableHead || c.type === TableCell || c.type === 'th' || c.type === 'td') {
            const index = i++;
            const isAction = actions.includes(index) && (c.type === TableCell || c.type === 'td');
            return React.cloneElement(c as any, {
              hidden: !cp.colSpan && hidden.includes(index),
              className: cn(
                cp.className,
                compact ? '!py-1.5' : '',
                isAction ? 'w-px whitespace-nowrap' : '',
              ),
              ...(isAction ? { children: <TableActions>{cp.children}</TableActions> } : {}),
            });
          }
          return c;
        });
      return React.cloneElement(n as any, {}, cells(p.children));
    }
    return p.children
      ? React.cloneElement(n as any, {}, configure(p.children, hidden, compact, actions))
      : n;
  });
}
const Table = React.forwardRef<
  HTMLTableElement,
  React.HTMLAttributes<HTMLTableElement> & {
    preferencesKey?: string;
    defaultHiddenLabels?: string[];
  }
>(({ className, children, preferencesKey, defaultHiddenLabels = [], ...props }, ref) => {
  const labels = headers(children),
    schema = labels.join('|');
  const [prefs, setPrefs] = usePanelState<{ hidden: number[]; compact: boolean }>(
    'table:' +
      (preferencesKey || schema) +
      ':' +
      schema +
      (defaultHiddenLabels.length ? ':defaults:' + defaultHiddenLabels.join(',') : ''),
    {
      hidden: labels
        .map((label, index) => (defaultHiddenLabels.includes(label) ? index : -1))
        .filter((index) => index >= 0),
      compact: false,
    },
    true,
  );
  const options = labels
    .map((label, index) => ({ label, index }))
    .filter(
      (v) =>
        v.index > 0 &&
        v.index !== labels.findIndex(Boolean) &&
        v.label &&
        !/ações|opções/i.test(v.label),
    );
  return (
    <div className={preferencesKey ? 'flex min-w-0 flex-col gap-2' : undefined}>
      {preferencesKey && (
        <details className="mx-3 mt-2 rounded-lg border bg-slate-50 px-3 py-1 text-xs sm:mx-4">
          <summary className="cursor-pointer py-1 text-muted-foreground">
            Colunas e densidade
          </summary>
          <div className="mb-3 flex flex-wrap gap-x-5 gap-y-3 rounded-lg border bg-slate-50 p-3">
            {options.map((v) => (
              <label key={v.index} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={!prefs.hidden.includes(v.index)}
                  onChange={(e) =>
                    setPrefs({
                      ...prefs,
                      hidden: e.target.checked
                        ? prefs.hidden.filter((i) => i !== v.index)
                        : [...prefs.hidden, v.index],
                    })
                  }
                />
                {v.label}
              </label>
            ))}
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={prefs.compact}
                onChange={(e) => setPrefs({ ...prefs, compact: e.target.checked })}
              />
              Linhas compactas
            </label>
            <button
              type="button"
              className="underline"
              onClick={() =>
                setPrefs({
                  hidden: labels
                    .map((label, index) => (defaultHiddenLabels.includes(label) ? index : -1))
                    .filter((index) => index >= 0),
                  compact: false,
                })
              }
            >
              Restaurar colunas
            </button>
            <p className="w-full text-muted-foreground">
              Preferências visuais deste navegador. As exportações mantêm todas as colunas.
            </p>
          </div>
        </details>
      )}
      <div data-ui="table-scroll" className="relative w-full overflow-auto">
        <table ref={ref} className={cn('w-full caption-bottom text-sm', className)} {...props}>
          {configure(
            children,
            preferencesKey ? prefs.hidden : [],
            preferencesKey ? prefs.compact : false,
            labels.flatMap((label, i) => (/^(ações|opções)$/i.test(label.trim()) ? [i] : [])),
          )}
        </table>
      </div>
    </div>
  );
});
Table.displayName = 'Table';

const TableHeader = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <thead ref={ref} className={cn('[&_tr]:border-b', className)} {...props} />
));
TableHeader.displayName = 'TableHeader';

const TableBody = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tbody ref={ref} className={cn('[&_tr:last-child]:border-0', className)} {...props} />
));
TableBody.displayName = 'TableBody';

const TableFooter = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tfoot
    ref={ref}
    className={cn('border-t bg-muted/50 font-medium [&>tr]:last:border-b-0', className)}
    {...props}
  />
));
TableFooter.displayName = 'TableFooter';

const TableRow = React.forwardRef<
  HTMLTableRowElement,
  React.HTMLAttributes<HTMLTableRowElement> & { onOpen?: () => void }
>(({ className, onOpen, ...props }, ref) => (
  <tr
    ref={ref}
    className={cn(
      'border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted',
      onOpen &&
        'cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500 focus-visible:-outline-offset-2',
      className,
    )}
    {...(onOpen
      ? {
          tabIndex: 0,
          'data-row-open': '',
          onClick: (e: React.MouseEvent) => {
            if (
              !(e.target as HTMLElement).closest(
                'a,button,input,select,textarea,label,[role="button"]',
              ) &&
              !window.getSelection()?.toString()
            )
              onOpen();
          },
          onKeyDown: (e: React.KeyboardEvent) => {
            if (e.target === e.currentTarget && ['Enter', ' '].includes(e.key)) {
              e.preventDefault();
              onOpen();
            }
          },
        }
      : {})}
    {...props}
  />
));
TableRow.displayName = 'TableRow';

const TableHead = React.forwardRef<
  HTMLTableCellElement,
  React.ThHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <th
    scope="col"
    ref={ref}
    className={cn(
      'h-10 px-2 text-left align-middle font-medium text-muted-foreground [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]',
      className,
    )}
    {...props}
  />
));
TableHead.displayName = 'TableHead';

const TableCell = React.forwardRef<
  HTMLTableCellElement,
  React.TdHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <td
    ref={ref}
    className={cn(
      'p-2 align-middle [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]',
      className,
    )}
    {...props}
  />
));
TableCell.displayName = 'TableCell';

const TableCaption = React.forwardRef<
  HTMLTableCaptionElement,
  React.HTMLAttributes<HTMLTableCaptionElement>
>(({ className, ...props }, ref) => (
  <caption ref={ref} className={cn('mt-4 text-sm text-muted-foreground', className)} {...props} />
));
TableCaption.displayName = 'TableCaption';

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption };
