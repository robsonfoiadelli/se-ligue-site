import { PanelSelect } from '@/components/ui/panel-select';
import React, { useState } from 'react';
import { useQuery, useDebounce, ErrorBox, Modal, Pager, Busy } from './shared';
import { request } from '@/lib/api';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from './ui/table';
export function WordPressArchive() {
  const [q, setQ] = useState(''),
    [table, setTable] = useState(''),
    [year, setYear] = useState(''),
    [page, setPage] = useState(1),
    [detail, setDetail] = useState<any>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    query = useDebounce(q),
    state = useQuery('wp_import_records', { q: query, table, year, page });
  async function open(id: string) {
    setBusy(true);
    setError('');
    try {
      setDetail(await request('wp_import_record', undefined, { id }));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-4 rounded-lg border p-4">
      <h3 className="font-semibold">Dados preservados da instalação antiga</h3>
      <p className="text-sm text-muted-foreground">
        Consulte os valores originais, inclusive das tabelas adicionais e dos registros que precisam
        de revisão. Esta consulta não altera os cadastros nem o WordPress.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Input
          aria-label="Buscar nos dados antigos"
          placeholder="Buscar nome, ID ou informação…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        <PanelSelect
          aria-label="Tabela de origem"
          value={table}
          onChange={(e) => {
            setTable(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Todas as tabelas</option>
          {state.data?.tables.map((v: string) => (
            <option key={v}>{v}</option>
          ))}
        </PanelSelect>
        <PanelSelect
          aria-label="Ano de origem"
          value={year}
          onChange={(e) => {
            setYear(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Todos os anos</option>
          {state.data?.years.map((v: number) => (
            <option key={v}>{v}</option>
          ))}
        </PanelSelect>
      </div>
      {error && <ErrorBox message={error} />}{' '}
      {state.loading ? (
        <Busy />
      ) : state.error ? (
        <ErrorBox message={state.error} />
      ) : (
        <>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tabela</TableHead>
                  <TableHead>ID original</TableHead>
                  <TableHead>Ano</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead>Dados</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {state.data?.rows.map((r: any) => (
                  <TableRow key={r.id}>
                    <TableCell>{r.source_table}</TableCell>
                    <TableCell>{r.source_id}</TableCell>
                    <TableCell>{r.season || 'Não informado'}</TableCell>
                    <TableCell>
                      {(
                        {
                          imported: 'Importado',
                          review: 'Revisar',
                          conflicts: 'Conflito preservado',
                        } as any
                      )[r.state] || r.state}
                    </TableCell>
                    <TableCell>
                      <Button
                        disabled={busy}
                        size="sm"
                        variant="outline"
                        onClick={() => open(r.id)}
                      >
                        Consultar original
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {!state.data?.rows.length && (
            <p className="p-3 text-sm text-muted-foreground">Nenhum dado corresponde à busca.</p>
          )}
          <Pager {...state.data} onPage={setPage} />
        </>
      )}
      {detail && (
        <Modal
          open
          title={detail.source_table + ' · ID ' + detail.source_id}
          onClose={() => setDetail(null)}
          description={
            detail.reason || 'Registro original preservado, com acesso exclusivo ao administrador.'
          }
        >
          <pre className="max-h-[50vh] overflow-auto whitespace-pre-wrap break-all rounded-lg bg-slate-50 p-4 text-sm">
            {JSON.stringify(detail.raw, null, 2)}
          </pre>
          <a
            className="text-primary underline"
            href={'api.php?action=wp_import_record&id=' + encodeURIComponent(detail.id)}
            download
          >
            Baixar registro em JSON
          </a>
        </Modal>
      )}
    </section>
  );
}
