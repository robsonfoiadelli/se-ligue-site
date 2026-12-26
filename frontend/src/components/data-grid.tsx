const gridCollator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });
import { SortIndicator } from './ui/sort-indicator';
import React, { useState } from 'react';
import { Table, TableHead, TableHeader, TableBody, TableRow, TableCell } from './ui/table';
export function Grid({
  rows = [],
  columns,
  actions,
  onSort,
  sort: externalSort,
  selectable,
  selected = [],
  onSelect,
  onOpen,
  defaultHiddenLabels,
}: any) {
  const [local, setLocal] = useState<any>({ key: '', direction: 'asc' }),
    sort = externalSort || local;
  const ordered =
    onSort || !sort.key
      ? rows
      : [...rows].sort((a, b) => {
          const x = a[sort.key],
            y = b[sort.key];
          const n =
            typeof x === 'number' && typeof y === 'number'
              ? x - y
              : gridCollator.compare(String(x ?? ''), String(y ?? ''));
          return sort.direction === 'asc' ? n : -n;
        });
  return (
    <div className="overflow-x-auto rounded-xl border">
      <Table
        defaultHiddenLabels={defaultHiddenLabels}
        preferencesKey={'grid:' + columns.map((c: any) => c[0]).join('-')}
      >
        <TableHeader>
          <TableRow>
            {selectable && (
              <TableHead>
                <input
                  aria-label="Selecionar esta página"
                  type="checkbox"
                  checked={!!rows.length && rows.every((r) => selected.includes(Number(r.id)))}
                  onChange={(e) => onSelect(e.target.checked ? rows.map((r) => Number(r.id)) : [])}
                />
              </TableHead>
            )}
            {columns.map(([k, l, , sortable = true]) => (
              <TableHead
                key={k}
                aria-sort={
                  sort.key === k
                    ? sort.direction === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : undefined
                }
              >
                {sortable ? (
                  <button
                    type="button"
                    className="whitespace-nowrap py-2 text-left"
                    onClick={() => {
                      const next = {
                        key: k,
                        direction: sort.key === k && sort.direction === 'asc' ? 'desc' : 'asc',
                      };
                      onSort ? onSort(next) : setLocal(next);
                    }}
                  >
                    {l}
                    <SortIndicator active={sort.key === k} direction={sort.direction} />
                  </button>
                ) : (
                  l
                )}
              </TableHead>
            ))}
            {actions && <TableHead>Ações</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {ordered.map((r, i) => (
            <TableRow
              key={r.id ?? i}
              onOpen={onOpen ? () => onOpen(r) : undefined}
              aria-label={
                onOpen ? 'Abrir detalhes de ' + (r.student_name || r.name || r.id) : undefined
              }
            >
              {selectable && (
                <TableCell>
                  <input
                    aria-label={'Selecionar ' + (r.student_name || r.name || r.id)}
                    type="checkbox"
                    checked={selected.includes(Number(r.id))}
                    onChange={(e) =>
                      onSelect(
                        e.target.checked
                          ? [...selected, Number(r.id)]
                          : selected.filter((id) => id !== Number(r.id)),
                      )
                    }
                  />
                </TableCell>
              )}
              {columns.map(([k, , format]) => (
                <TableCell className="min-w-28 text-sm" key={k}>
                  {format
                    ? format(r[k], r)
                    : r[k] === null || r[k] === undefined
                      ? '—'
                      : typeof r[k] === 'object'
                        ? JSON.stringify(r[k])
                        : String(r[k])}
                </TableCell>
              ))}
              {actions && (
                <TableCell>
                  <div className="flex flex-wrap gap-2">{actions(r)}</div>
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {!rows.length && (
        <p className="p-6 text-center text-sm text-muted-foreground">Nenhum registro encontrado.</p>
      )}
    </div>
  );
}
