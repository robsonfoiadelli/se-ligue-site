import { WordPressPackage } from './wordpress-package';
import { PanelSelect } from './ui/panel-select';
import { WordPressArchive } from './wordpress-archive';
import React, { useRef, useState } from 'react';
import { Upload, FileJson, History, ShieldCheck, AlertTriangle, Download } from 'lucide-react';
import { request } from '@/lib/api';
import { useQuery, ErrorBox } from './shared';
import { Button } from './ui/button';
import { confirmAction } from './confirmation';
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from './ui/table';
function WordPressJsonImport({ notify, contactsOnly = false, onImported }: any) {
  const file = useRef<HTMLInputElement>(null),
    [mode, setMode] = useState(contactsOnly ? 'contacts_only' : 'all'),
    [mapping, setMapping] = useState<Record<string, any>>({}),
    [columns, setColumns] = useState<any[]>([]),
    [preview, setPreview] = useState<any>(null),
    [report, setReport] = useState<any>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [version, refresh] = useState(0),
    [archive, setArchive] = useState(false),
    history = useQuery('wp_import_history', {}, false, version);
  async function upload() {
    const selected = file.current?.files?.[0];
    if (!selected) return;
    if (selected.size > 50 * 1024 * 1024) {
      setError('Divida o arquivo em lotes de até 50 MB.');
      return;
    }
    setBusy(true);
    setError('');
    setPreview(null);
    setReport(null);
    try {
      const f = new FormData();
      f.set('file', selected);
      f.set('mode', mode);
      if (Object.keys(mapping).length) f.set('contact_mapping', JSON.stringify(mapping));
      const result = await request('wp_import_preview', f);
      setPreview(result);
      setColumns(result.contact_mappings || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function apply() {
    if (
      !preview ||
      !(await confirmAction(
        'Importar os registros novos deste arquivo? Cadastros existentes não serão sobrescritos; conflitos e tabelas adicionais ficarão preservados para revisão.',
        { title: 'Conferir e importar', confirmLabel: 'Importar dados' },
      ))
    )
      return;
    setBusy(true);
    setError('');
    try {
      const result = await request('wp_import_apply', {
        preview_id: preview.preview_id,
        digest: preview.digest,
      });
      setReport(result);
      setPreview(null);
      refresh((v) => v + 1);
      notify('Importação concluída. Confira o relatório e Contatos Gerais.');
      onImported?.();
    } catch (e: any) {
      setError(e.message);
      setPreview(null);
    } finally {
      setBusy(false);
    }
  }
  const d = report || preview;
  return (
    <section
      className="space-y-5 rounded-xl border bg-white p-4 sm:p-5"
      aria-label="Importar instalação WordPress"
    >
      <div className="flex items-start gap-3">
        <Upload className="mt-1 h-5 w-5 text-primary" />
        <div>
          <h2 className="text-lg font-semibold">Importar dados do WordPress</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Traga as temporadas de formatura e as tabelas da instalação antiga. Use o arquivo JSON
            gerado pelo exportador Se Ligue ou pelo exportador geral, no formato versão 1. Os dados
            de pessoas também vão para Contatos Gerais.
          </p>
        </div>
      </div>
      <div className="rounded-lg bg-sky-50 p-4 text-sm leading-relaxed">
        <p className="flex items-center gap-2 font-medium">
          <ShieldCheck className="h-4 w-4" />A importação preserva a origem
        </p>
        <p className="mt-2">
          Os anos não são alterados para a temporada selecionada. Reimportações reconhecem os IDs de
          origem; conflitos não substituem dados atuais. Tabelas sem conversão ficam guardadas no
          arquivo de origem interno para consulta. Contatos são identificados pelo nome e telefone
          ou e-mail; nomes diferentes com o mesmo número ficam separados.
        </p>
        <p className="mt-2">
          O arquivo não deve conter senhas, contas, sessões ou opções internas do WordPress. SQL e
          ZIP não são executados.
        </p>
      </div>
      <label className="block space-y-2 text-sm font-medium">
        Destino dos dados
        <PanelSelect
          aria-label="Destino dos dados"
          value={mode}
          disabled={busy}
          onChange={(e) => {
            setMode(e.target.value);
            setPreview(null);
            setReport(null);
          }}
        >
          <option value="all">Módulos do site + Contatos Gerais</option>
          <option value="contacts_only">Somente Contatos Gerais e arquivo de origem</option>
        </PanelSelect>
      </label>
      <div className="flex flex-wrap gap-3">
        <a
          href="api.php?action=wp_contacts_exporter"
          download
          className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
        >
          <Download className="h-4 w-4" /> Exportador geral para WordPress
        </a>
        <a
          href="api.php?action=wp_import_example"
          download
          className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
        >
          <FileJson className="h-4 w-4" />
          Modelo do exportador
        </a>
        <a
          href="api.php?action=wp_import_schema"
          download
          className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
        >
          <Download className="h-4 w-4" />
          Contrato de dados
        </a>
      </div>
      <label className="block space-y-2 text-sm font-medium">
        Arquivo da instalação antiga
        <input
          ref={file}
          aria-label="Arquivo JSON do WordPress"
          type="file"
          accept=".json,application/json"
          disabled={busy}
          onChange={() => {
            setPreview(null);
            setReport(null);
            setColumns([]);
            setMapping({});
          }}
          className="block w-full rounded-lg border p-3 font-normal"
        />
      </label>
      {!!columns.length && (
        <details className="rounded-lg border p-4">
          <summary className="cursor-pointer text-sm font-medium">
            Conferir colunas de Contatos Gerais
          </summary>
          <p className="my-3 text-sm text-muted-foreground">
            Ajuste quais tabelas contêm pessoas e as colunas correspondentes. Após qualquer
            alteração, confira o arquivo novamente. Nenhum dado será sobrescrito.
          </p>
          <div className="space-y-3">
            {columns.map((t) => {
              const config = mapping[t.name] || { ...t.mapping, enabled: t.enabled };
              const update = (key: string, value: any) => {
                setMapping((old) => ({ ...old, [t.name]: { ...config, [key]: value } }));
                setPreview(null);
                setReport(null);
              };
              return (
                <details key={t.name} className="rounded-lg border p-3">
                  <summary className="cursor-pointer text-sm font-medium">
                    {t.name} ·{' '}
                    {config.enabled ? 'Contatos habilitados' : 'Apenas arquivo de origem'}
                  </summary>
                  <label className="my-3 flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={config.enabled}
                      disabled={busy}
                      onChange={(e) => update('enabled', e.target.checked)}
                    />
                    Importar pessoas desta tabela em Contatos Gerais
                  </label>
                  {config.enabled && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {Object.entries({
                        name: 'Nome',
                        surname: 'Sobrenome (se separado)',
                        whatsapp: 'WhatsApp / telefone',
                        email: 'E-mail',
                        city: 'Cidade',
                        district: 'Bairro',
                        street: 'Rua',
                        number: 'Número',
                        instagram: 'Instagram',
                        created_at: 'Data de criação original',
                      }).map(([key, label]) => (
                        <label key={key} className="space-y-1 text-xs font-medium">
                          {label}
                          <PanelSelect
                            aria-label={t.name + ' · ' + label}
                            value={config[key] || ''}
                            disabled={busy}
                            onChange={(e) => update(key, e.target.value)}
                          >
                            <option value="">Não importar este campo</option>
                            {t.columns.map((c: string) => (
                              <option key={c} value={c}>
                                {c}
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
      <Button disabled={busy} onClick={upload}>
        {busy ? 'Processando…' : 'Conferir arquivo'}
      </Button>
      {error && <ErrorBox message={error} />}
      {d && (
        <div className="space-y-4 border-t pt-5">
          <h3 className="font-semibold">
            {report ? 'Resultado da importação' : 'Prévia — nenhum dado foi importado ainda'}
          </h3>
          <p className="text-sm text-muted-foreground">
            Origem: {d.source?.site_url || d.source?.installation_id} · Exportação {d.export_id}
          </p>
          {d.mode !== 'contacts_only' && (
            <p className="text-sm text-muted-foreground">
              Os totais abaixo referem-se aos módulos e ao arquivo de origem. O resumo de Contatos
              Gerais mostra separadamente as fichas criadas e vinculadas.
            </p>
          )}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ['Novos registros', d.totals.imported],
              ['Já recebidos', d.totals.skipped],
              ['Conflitos preservados', d.totals.conflicts],
              ['Para revisão', d.totals.review],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">{label}</p>
                <strong className="mt-2 block text-2xl">
                  {Number(value).toLocaleString('pt-BR')}
                </strong>
              </div>
            ))}
          </div>
          {!!d.authorization_totals?.records && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm">
              <h4 className="font-semibold">Conferência das autorizações históricas</h4>
              <p className="mt-2">
                {d.authorization_totals.records} registros preservados ·{' '}
                {d.authorization_totals.confirmed} com vínculo confirmado ·{' '}
                {d.authorization_totals.review} para conferir · {d.authorization_totals.declined}{' '}
                recusas.
              </p>
              <p className="mt-1">
                {d.authorization_totals.students} alunos distintos autorizados. Confira os vínculos
                pendentes em Formaturas → Autorizações. Preservar um registro não autoriza
                automaticamente um aluno.
              </p>
            </div>
          )}
          {d.contact_totals && (
            <div className="rounded-lg border bg-slate-50 p-4 text-sm" role="status">
              <h4 className="font-semibold">Contatos Gerais</h4>
              <p className="mt-2">
                {d.contact_totals.created} novas fichas · {d.contact_totals.linked} origens
                vinculadas a fichas existentes · {d.contact_totals.skipped} já recebidos ·{' '}
                {d.contact_totals.review} para revisão.
              </p>
              <p className="mt-1 text-muted-foreground">
                {d.contact_totals.without_contact} registros sem nome na coluna selecionada. Tabelas
                desabilitadas para contatos continuam preservadas no arquivo de origem.
              </p>
            </div>
          )}
          {!!d.contact_issues?.length && (
            <details className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm">
              <summary className="cursor-pointer font-medium">
                Pendências de Contatos Gerais
              </summary>
              <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto">
                {d.contact_issues.map((v: any, i: number) => (
                  <li key={i}>
                    {v.table} · ID {v.id}: {v.reason}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tabela de origem</TableHead>
                  <TableHead>Destino</TableHead>
                  <TableHead>Registros</TableHead>
                  <TableHead>Novos</TableHead>
                  <TableHead>Revisão / conflitos</TableHead>
                  <TableHead>Contatos novos / vínculos</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.tables.map((t: any) => (
                  <TableRow key={t.name}>
                    <TableCell>{t.name}</TableCell>
                    <TableCell>
                      {t.entity === 'legacy' ? 'Arquivo de origem + contatos' : t.entity}
                    </TableCell>
                    <TableCell>{t.total}</TableCell>
                    <TableCell>{t.imported}</TableCell>
                    <TableCell>
                      {t.entity === 'legacy' && d.mode !== 'contacts_only'
                        ? 'Sem módulo específico'
                        : t.review + t.conflicts}
                    </TableCell>
                    <TableCell>
                      {t.contacts ? `${t.contacts.created} / ${t.contacts.linked}` : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {!!d.issues?.length && (
            <details className="rounded-lg border border-amber-200 bg-amber-50 p-4">
              <summary className="cursor-pointer text-sm font-medium">
                Conferir pendências ({d.issues.length}, até 200 nesta tela)
              </summary>
              <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto text-sm">
                {d.issues.map((r: any, i: number) => (
                  <li key={i}>
                    {r.table} · ID {r.id}: {r.reason}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {preview && (
            <>
              <p className="text-sm text-muted-foreground">
                A prévia expira em uma hora. Se o banco mudar, será necessário conferir novamente.
                Pacotes importados começam inativos.
              </p>
              <Button disabled={busy} onClick={apply}>
                Importar {d.totals.total.toLocaleString('pt-BR')} registros conferidos
              </Button>
            </>
          )}
          {report && (
            <a
              className="text-sm text-primary underline"
              href={'api.php?action=wp_import_report&id=' + encodeURIComponent(report.export_id)}
              download
            >
              Baixar relatório desta importação
            </a>
          )}
        </div>
      )}
      <div className="space-y-3 border-t pt-5">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <History className="h-4 w-4" />
          Importações anteriores
        </h3>
        {history.error ? (
          <ErrorBox message={history.error} />
        ) : history.loading ? (
          <p className="text-sm text-muted-foreground">Carregando…</p>
        ) : !history.data?.rows?.length ? (
          <p className="text-sm text-muted-foreground">Nenhuma importação concluída.</p>
        ) : (
          history.data.rows.map((r: any) => (
            <div
              key={r.id}
              className="flex flex-wrap justify-between gap-3 rounded-lg border p-3 text-sm"
            >
              <span>
                {new Date(r.created_at).toLocaleString('pt-BR')} · {r.totals.total} registros
              </span>
              <a
                className="text-primary underline"
                href={'api.php?action=wp_import_report&id=' + encodeURIComponent(r.id)}
                download
              >
                Ver relatório
              </a>
            </div>
          ))
        )}
      </div>
      <Button variant="outline" onClick={() => setArchive((v) => !v)}>
        {archive ? 'Fechar consulta dos dados antigos' : 'Consultar dados preservados'}
      </Button>
      {archive && <WordPressArchive key={version} />}
    </section>
  );
}

export function WordPressImport(props: any) {
  const [kind, setKind] = useState('json');
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Formato de importação">
        <Button
          variant={kind === 'json' ? 'default' : 'outline'}
          aria-pressed={kind === 'json'}
          onClick={() => setKind('json')}
        >
          JSON individual
        </Button>
        <Button
          variant={kind === 'zip' ? 'default' : 'outline'}
          aria-pressed={kind === 'zip'}
          onClick={() => setKind('zip')}
        >
          Exportação completa ZIP
        </Button>
      </div>
      {kind === 'zip' ? <WordPressPackage {...props} /> : <WordPressJsonImport {...props} />}
    </div>
  );
}
