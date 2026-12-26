import React, { useRef, useState, useEffect } from 'react';
import { Upload, Pause, Play, Download, FolderArchive } from 'lucide-react';
import { request, date } from '@/lib/api';
import { useQuery, ErrorBox } from './shared';
import { Button } from './ui/button';
import { PanelSelect } from './ui/panel-select';
import { confirmAction } from './confirmation';
const labels: Record<string, string> = {
  name: 'Nome',
  surname: 'Sobrenome separado',
  whatsapp: 'WhatsApp / telefone',
  email: 'E-mail',
  city: 'Cidade',
  district: 'Bairro',
  street: 'Rua',
  number: 'Número',
  instagram: 'Instagram',
  created_at: 'Data original',
};
export function WordPressPackage({ notify, onImported }: any) {
  const file = useRef<HTMLInputElement>(null),
    stop = useRef(false),
    mounted = useRef(true);
  const [job, setJob] = useState<any>(null),
    [mapping, setMapping] = useState<Record<string, any>>({}),
    [busy, setBusy] = useState(false),
    [running, setRunning] = useState(false),
    [error, setError] = useState(''),
    [version, refresh] = useState(0);
  const history = useQuery('wp_package_list', {}, false, version);
  useEffect(() => {
    mounted.current = true;
    return () => {
      stop.current = true;
      mounted.current = false;
    };
  }, []);
  async function upload() {
    const selected = file.current?.files?.[0];
    if (!selected || busy) return;
    if (selected.size > 200 * 1024 * 1024) {
      setError('O ZIP pode ter até 200 MB. Exporte duas seleções se ultrapassar esse tamanho.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const form = new FormData();
      form.set('file', selected);
      const result = await request('wp_package_prepare', form);
      if (mounted.current) {
        setJob(result);
        setMapping({});
        refresh((v) => v + 1);
      }
    } catch (e: any) {
      if (mounted.current) setError(e.message);
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  async function select(id: string) {
    if (busy) return;
    setError('');
    try {
      setJob(await request('wp_package_status', undefined, { id }));
      setMapping({});
    } catch (e: any) {
      setError(e.message);
    }
  }
  async function run() {
    if (!job || busy || job.status === 'completed') return;
    if (
      !job.started_at &&
      !(await confirmAction(
        'Importar todos os lotes deste pacote em Contatos Gerais e preservar os registros completos para consulta? Os lotes concluídos serão mantidos e poderão ser retomados.',
        { title: 'Importar pacote completo', confirmLabel: 'Iniciar importação' },
      ))
    )
      return;
    stop.current = false;
    setBusy(true);
    setRunning(true);
    setError('');
    let current = job;
    try {
      if (!current.started_at)
        current = await request('wp_package_start', {
          id: current.id,
          mapping: JSON.stringify(mapping),
        });
      while (current.cursor < current.parts.length && !stop.current) {
        current = {
          ...current,
          ...(await request('wp_package_step', { id: current.id, cursor: current.cursor })),
        };
        if (mounted.current) setJob(current);
      }
      if (stop.current && current.status !== 'completed')
        current = await request('wp_package_pause', { id: current.id });
      if (mounted.current) {
        setJob(current);
        refresh((v) => v + 1);
        if (current.status === 'completed') {
          notify?.('Pacote importado. Confira Contatos Gerais e os relatórios de pendências.');
          onImported?.();
        }
      }
    } catch (e: any) {
      if (mounted.current) {
        setError(
          e.message +
            ' Os lotes concluídos foram mantidos. Use Retomar para conferir a posição no servidor.',
        );
        try {
          setJob(await request('wp_package_status', undefined, { id: current.id }));
        } catch {}
      }
    } finally {
      if (mounted.current) {
        setBusy(false);
        setRunning(false);
        refresh((v) => v + 1);
      }
    }
  }
  const complete = job?.status === 'completed';
  return (
    <section
      className="space-y-5 rounded-xl border bg-white p-4 sm:p-5"
      aria-label="Importar pacote completo do WordPress"
    >
      <div className="flex items-start gap-3">
        <FolderArchive className="mt-1 h-5 w-5 text-primary" />
        <div>
          <h2 className="text-lg font-semibold">Importar exportação completa</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Envie o ZIP do exportador geral. Os dados de pessoas vão para Contatos Gerais; as demais
            linhas ficam preservadas para consulta. O pacote não altera os módulos de formatura.
          </p>
        </div>
      </div>
      <a
        className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
        href="api.php?action=wp_contacts_exporter"
        download
      >
        <Download className="h-4 w-4" />
        Baixar exportador WordPress atualizado
      </a>
      <p className="rounded-lg bg-sky-50 p-3 text-sm">
        Um ZIP de até 200 MB, com até 500 lotes e 1 GB descompactado. Cada lote é confirmado
        separadamente. Você pode pausar ou fechar esta página e retomar os lotes restantes em até
        sete dias.
      </p>
      <label className="block space-y-2 text-sm font-medium">
        Pacote ZIP da instalação antiga
        <input
          ref={file}
          aria-label="Pacote ZIP do WordPress"
          type="file"
          accept=".zip,application/zip"
          disabled={busy}
          onChange={() => {
            setJob(null);
            setMapping({});
            setError('');
          }}
          className="block w-full rounded-lg border p-3 font-normal"
        />
      </label>
      <Button disabled={busy} onClick={upload}>
        <Upload className="mr-2 h-4 w-4" />
        {busy ? 'Processando…' : 'Conferir pacote ZIP'}
      </Button>
      {error && <ErrorBox message={error} />}
      {job && (
        <div className="space-y-4 border-t pt-4">
          <div>
            <h3 className="font-semibold">
              {complete
                ? 'Importação concluída'
                : job.started_at
                  ? 'Importação em andamento ou pausada'
                  : 'Pacote conferido — nada foi importado ainda'}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {job.source.site_url || job.source.installation_id} ·{' '}
              {job.total_rows.toLocaleString('pt-BR')} registros · {job.parts.length} lotes ·{' '}
              {job.tables.length} tabelas
            </p>
          </div>
          <progress
            aria-label="Progresso da importação completa"
            className="h-3 w-full accent-primary"
            max={job.parts.length || 1}
            value={job.cursor}
          />
          <p role="status" className="text-sm">
            {job.cursor} de {job.parts.length} lotes concluídos ·{' '}
            {job.processed_rows.toLocaleString('pt-BR')} registros processados
          </p>
          {job.started_at && (
            <p className="rounded-lg bg-slate-50 p-3 text-sm">
              {job.contact_totals.created} novas fichas · {job.contact_totals.linked} origens
              vinculadas · {job.contact_totals.skipped} já recebidos · {job.contact_totals.review}{' '}
              para revisão · {job.contact_totals.without_contact} linhas sem nome de pessoa.
            </p>
          )}
          {!job.started_at && (
            <details className="rounded-lg border p-3">
              <summary className="cursor-pointer text-sm font-medium">
                Conferir tabelas e colunas de contatos
              </summary>
              <div className="mt-3 space-y-3">
                {job.contact_mappings.map((t: any) => {
                  const config = mapping[t.name] || { ...t.mapping, enabled: t.enabled };
                  const change = (key: string, value: any) =>
                    setMapping((old) => ({ ...old, [t.name]: { ...config, [key]: value } }));
                  return (
                    <details key={t.name} className="rounded-lg border p-3">
                      <summary className="cursor-pointer text-sm font-medium">{t.name}</summary>
                      <label className="my-3 flex gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={config.enabled}
                          disabled={busy}
                          onChange={(e) => change('enabled', e.target.checked)}
                        />
                        Criar contatos das pessoas desta tabela
                      </label>
                      {config.enabled && (
                        <div className="grid gap-3 sm:grid-cols-2">
                          {Object.entries(labels).map(([key, label]) => (
                            <label key={key} className="space-y-1 text-xs font-medium">
                              {label}
                              <PanelSelect
                                aria-label={t.name + ' · ' + label}
                                disabled={busy}
                                value={config[key] || ''}
                                onChange={(e) => change(key, e.target.value)}
                              >
                                <option value="">Não importar este campo</option>
                                {t.columns.map((col: string) => (
                                  <option key={col} value={col}>
                                    {col}
                                  </option>
                                ))}
                              </PanelSelect>
                            </label>
                          ))}
                        </div>
                      )}
                    </details>
                  );
                })}
              </div>
            </details>
          )}
          {job.expired && (
            <p className="text-sm text-amber-800">
              Pacote expirado. Envie o mesmo ZIP novamente para recuperar os arquivos temporários e
              retomar.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {!complete && (
              <Button disabled={busy || job.expired} onClick={run}>
                <Play className="mr-2 h-4 w-4" />
                {job.started_at ? 'Retomar importação' : 'Importar pacote completo'}
              </Button>
            )}
            {running && (
              <Button
                variant="outline"
                onClick={() => {
                  stop.current = true;
                }}
              >
                <Pause className="mr-2 h-4 w-4" />
                Pausar após o lote atual
              </Button>
            )}
            {job.started_at && (
              <a
                href={'api.php?action=wp_package_report&id=' + job.id}
                download
                className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
              >
                <Download className="h-4 w-4" />
                Baixar relatório do pacote
              </a>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Arquivos disponíveis para retomada até {date(new Date(job.expires).toISOString())}. As
            preferências de contato não são concedidas pela importação. Os motivos das pendências
            aparecem nos relatórios dos lotes.
          </p>
          {!!job.reports?.length && (
            <details className="rounded-lg border p-3">
              <summary className="cursor-pointer text-sm font-medium">Relatórios dos lotes</summary>
              <ul className="mt-3 max-h-48 space-y-2 overflow-auto text-sm">
                {job.reports.map((r: any) => (
                  <li key={r.part}>
                    <a
                      className="text-primary underline"
                      download
                      href={'api.php?action=wp_import_report&id=' + encodeURIComponent(r.export_id)}
                    >
                      {r.part} · {r.totals.total} registros · baixar relatório
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
      <div className="space-y-3 border-t pt-4">
        <h3 className="text-sm font-semibold">Pacotes enviados pela sua conta</h3>
        {history.error ? (
          <ErrorBox message={history.error} />
        ) : (
          history.data?.rows?.map((r: any) => (
            <button
              key={r.id}
              disabled={busy}
              onClick={() => select(r.id)}
              className="flex w-full flex-wrap justify-between gap-2 rounded-lg border p-3 text-left text-sm hover:bg-slate-50"
            >
              <span>
                {r.source.site_url || r.source.installation_id} · {r.total_rows} registros
              </span>
              <span>
                {r.cursor}/{r.part_count ?? r.parts?.length ?? 0} lotes ·{' '}
                {r.status === 'completed'
                  ? 'Concluído'
                  : r.expired
                    ? 'Reenviar ZIP'
                    : 'Conferir / retomar'}
              </span>
            </button>
          ))
        )}
      </div>
    </section>
  );
}
