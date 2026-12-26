import { TableActions } from './ui/table-actions';
import { PanelSelect } from '@/components/ui/panel-select';
import { usePanelState } from '@/lib/panel-state';
import { confirmAction } from '@/components/confirmation';
import React, { useEffect, useRef, useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Block, QueryView } from './admin-kit';
import { ErrorBox, Modal, Pager, useQuery, useDebounce } from './shared';
import { useUnsaved } from './unsaved';
import { request, date } from '@/lib/api';
import { importQuestions, pdfCandidates, templateCsv } from '@/lib/study-import';
const labels: any = {
  draft: 'Rascunho',
  reviewed: 'Revisada',
  published: 'Publicada',
  archived: 'Arquivada',
};
function download(text: string, name: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type })),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
function Edit({ label, value, onChange, large = false, ...props }: any) {
  return (
    <label className="block min-w-0 space-y-2 text-sm">
      {label}
      {large ? (
        <Textarea
          rows={4}
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          {...props}
        />
      ) : (
        <Input value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...props} />
      )}
    </label>
  );
}
export function StudyBank({ notify }: any) {
  const [version, refresh] = useState(0),
    status = useQuery('study_bank_status', {}, false, version),
    ready = !!status.data?.ready,
    [tab, setTab] = useState('bank'),
    [page, setPage] = usePanelState(
      'study:page:' + location.search,
      1,
      false,
      new URLSearchParams(location.search).has('bank_status'),
    ),
    [filter, setFilter] = usePanelState(
      'study:status:' + location.search,
      new URLSearchParams(location.search).get('bank_status') || '',
      false,
      new URLSearchParams(location.search).has('bank_status'),
    ),
    [q, setQ] = usePanelState(
      'study:q:' + location.search,
      '',
      false,
      new URLSearchParams(location.search).has('bank_status'),
    ),
    search = useDebounce(q),
    list = useQuery(
      'study_bank_list',
      { page, status: filter, q: search },
      false,
      version,
      ready && tab === 'bank',
    ),
    sources = useQuery('study_bank_sources', {}, false, version, ready),
    [editor, setEditor] = useState<any>(null),
    [source, setSource] = useState<any>(null),
    [selected, setSelected] = useState<number[]>([]),
    [publish, setPublish] = useState<any>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [pdfFile, setPdfFile] = useState<File | null>(null);
  useEffect(() => setSelected([]), [page, filter, search, version]);
  const changed = (r: any) => {
    refresh((v) => v + 1);
    notify(r.message);
  };
  async function run(action: string, data: any) {
    setBusy(true);
    setError('');
    try {
      const r = await request(action, data);
      changed(r);
      return r;
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      <Block title="Central de Conteúdo">
        <p className="text-sm text-muted-foreground">
          Importe em lote, confira a prova e publique somente questões revisadas. A central é
          independente das temporadas de formatura.
        </p>
        {!ready ? (
          <QueryView state={status}>
            {() => (
              <Button disabled={busy} onClick={() => run('study_bank_activate', {})}>
                Ativar Central de Conteúdo
              </Button>
            )}
          </QueryView>
        ) : (
          <div className="flex flex-wrap gap-2">
            {[
              ['bank', 'Banco de questões'],
              ['import', 'Importar lote'],
              ['sources', 'Fontes e monitoramento'],
            ].map(([id, label]) => (
              <Button
                key={id}
                aria-pressed={tab === id}
                variant={tab === id ? 'default' : 'outline'}
                onClick={() => setTab(id)}
              >
                {label}
              </Button>
            ))}
          </div>
        )}
        {error && <ErrorBox message={error} />}
      </Block>
      {ready && tab === 'bank' && (
        <Block title="Banco de questões">
          <div className="flex flex-wrap gap-3">
            <Input
              aria-label="Buscar questões"
              placeholder="Buscar enunciado, disciplina, instituição…"
              className="max-w-sm"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
            />
            <PanelSelect
              aria-label="Situação das questões"
              className="w-44"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Todas as situações</option>
              {Object.entries(labels).map(([id, label]: any) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </PanelSelect>
            <Button variant="outline" onClick={() => refresh((v) => v + 1)}>
              Atualizar
            </Button>
            <Button
              disabled={busy || !selected.length}
              onClick={async () => {
                setBusy(true);
                try {
                  const r = await request('study_bank_publish_preview', {
                    ids: JSON.stringify(selected),
                  });
                  setPublish({
                    ...r,
                    title: 'Nova missão de estudo',
                    track: r.items[0]?.data.track || 'admission',
                  });
                } catch (e: any) {
                  setError(e.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Conferir publicação ({selected.length})
            </Button>
          </div>
          <QueryView state={list}>
            {(d) => (
              <>
                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                  {d.counts.map((c) => (
                    <span key={c.status}>
                      {labels[c.status]}: {c.total}
                    </span>
                  ))}
                  <span>Resultado dos filtros: {d.total}</span>
                </div>
                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b bg-slate-50">
                        <th className="p-3">
                          <input
                            type="checkbox"
                            aria-label="Selecionar revisadas desta página"
                            checked={
                              d.rows.some((r) => r.status === 'reviewed') &&
                              d.rows
                                .filter((r) => r.status === 'reviewed')
                                .every((r) => selected.includes(r.id))
                            }
                            onChange={(e) =>
                              setSelected(
                                e.target.checked
                                  ? d.rows.filter((r) => r.status === 'reviewed').map((r) => r.id)
                                  : [],
                              )
                            }
                          />
                        </th>
                        <th className="p-3">Questão e origem</th>
                        <th className="p-3">Classificação</th>
                        <th className="p-3">Situação</th>
                        <th className="p-3">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.rows.map((r) => (
                        <tr className="border-b align-top" key={r.id}>
                          <td className="p-3">
                            <input
                              aria-label={'Selecionar questão ' + r.id}
                              type="checkbox"
                              disabled={r.status !== 'reviewed'}
                              checked={selected.includes(r.id)}
                              onChange={(e) =>
                                setSelected((v) =>
                                  e.target.checked ? [...v, r.id] : v.filter((id) => id !== r.id),
                                )
                              }
                            />
                          </td>
                          <td className="max-w-md p-3">
                            <p className="line-clamp-3 font-medium">
                              #{r.id} · {r.data.prompt}
                            </p>
                            <p className="mt-2 text-xs text-muted-foreground">
                              {r.data.institution || 'Autoral'} · {r.data.year || 'Sem ano'} ·{' '}
                              {r.data.booklet || 'Sem caderno'} · questão {r.data.number || '—'}
                            </p>
                          </td>
                          <td className="p-3 text-xs">
                            {r.data.track === 'graduation' ? 'Graduação' : 'Vestibulares'}
                            <br />
                            {r.data.discipline || 'Disciplina pendente'}
                            <br />
                            {r.data.subject}
                          </td>
                          <td className="p-3">
                            <span className="rounded-full bg-slate-100 px-2 py-1 text-xs">
                              {labels[r.status]}
                            </span>
                          </td>
                          <td className="p-3">
                            <TableActions>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={async () => {
                                  try {
                                    setEditor(
                                      await request('study_bank_detail', undefined, { id: r.id }),
                                    );
                                  } catch (e: any) {
                                    setError(e.message);
                                  }
                                }}
                              >
                                Revisar questão
                              </Button>
                              {r.status !== 'archived' && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  disabled={busy}
                                  onClick={async () => {
                                    if (
                                      await confirmAction(
                                        'Arquivar esta questão e retirá-la da trilha pública? O histórico será preservado.',
                                      )
                                    )
                                      run('study_bank_archive', { id: r.id, revision: r.revision });
                                  }}
                                >
                                  Arquivar
                                </Button>
                              )}
                            </TableActions>
                          </td>
                        </tr>
                      ))}
                      {!d.rows.length && (
                        <tr>
                          <td colSpan={5} className="p-6 text-center text-muted-foreground">
                            Nenhuma questão. Importe um lote para começar.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <Pager page={d.page} pages={d.pages} total={d.total} onPage={setPage} />
              </>
            )}
          </QueryView>
        </Block>
      )}
      {ready && tab === 'import' && (
        <ImportStudy
          sources={sources.data?.sources || []}
          onSaved={(r) => {
            changed(r);
            setTab('bank');
          }}
          setPdfFile={setPdfFile}
        />
      )}
      {ready && tab === 'sources' && (
        <div className="space-y-5">
          <Block title="Fontes cadastradas">
            <p className="text-sm text-muted-foreground">
              O monitor sinaliza alterações e links de PDFs na página cadastrada. Prefira a página
              de uma edição quando quiser localizar PDFs diretamente. Não extrai nem publica
              questões sozinho. Registre a condição de uso antes de reproduzir material.
            </p>
            <Button
              onClick={() =>
                setSource({
                  data: {
                    name: '',
                    institution: '',
                    url: '',
                    usage: 'link_only',
                    license_note: '',
                    active: true,
                  },
                })
              }
            >
              Cadastrar fonte
            </Button>
            <QueryView state={sources}>
              {(d) => (
                <div className="grid gap-4 lg:grid-cols-2">
                  {d.sources.map((s) => (
                    <article key={s.id} className="space-y-3 rounded-xl border p-5">
                      <h3 className="font-semibold">{s.data.name}</h3>
                      <a
                        className="break-all text-xs text-sky-700 underline"
                        href={s.data.url}
                        target="_blank"
                        rel="noopener"
                      >
                        {s.data.url}
                      </a>
                      <p className="text-xs text-muted-foreground">
                        {s.data.usage === 'link_only'
                          ? 'Somente referência/link'
                          : 'Permissão de reprodução registrada'}{' '}
                        · {s.data.active ? 'Monitor ativo' : 'Monitor pausado'}
                      </p>
                      <p className="text-sm">{s.data.check_message || 'Ainda não verificada.'}</p>
                      <p className="text-xs text-muted-foreground">
                        Última verificação: {date(s.data.checked_at)}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button variant="outline" size="sm" onClick={() => setSource(s)}>
                          Editar fonte
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => run('study_bank_check', { id: s.id })}
                        >
                          {busy ? 'Verificando…' : 'Verificar agora'}
                        </Button>
                      </div>
                      {s.data.files?.length > 0 && (
                        <details className="rounded-lg border p-3">
                          <summary className="cursor-pointer text-sm">
                            PDFs encontrados ({s.data.files.length})
                          </summary>
                          <ul className="mt-3 space-y-2 text-xs">
                            {s.data.files.map((url) => (
                              <li key={url}>
                                <a
                                  className="break-all text-sky-700 underline"
                                  href={url}
                                  target="_blank"
                                  rel="noopener"
                                >
                                  {s.data.new_files?.includes(url) ? 'Novo · ' : ''}
                                  {url}
                                </a>
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </QueryView>
          </Block>
          <Block title="Verificação automática na Hostinger">
            <p className="text-sm text-muted-foreground">
              Agende o arquivo cron-estudos.php pelo PHP do servidor, de hora em hora. Ele verifica
              até três fontes por execução, respeitando o intervalo de 24 horas por fonte. O comando
              precisa do caminho real da instalação; consulte o guia que acompanha a atualização.
            </p>
            <p className="text-xs text-muted-foreground">
              Requer cURL com HTTPS no PHP. Mudanças no site da instituição podem exigir conferência
              manual. Não há envio de e-mails ou publicação automática.
            </p>
          </Block>
        </div>
      )}
      {editor && (
        <ReviewStudy
          item={editor}
          sources={sources.data?.sources || []}
          pdfFile={pdfFile}
          setPdfFile={setPdfFile}
          onClose={() => setEditor(null)}
          onSaved={changed}
        />
      )}{' '}
      {source && <SourceStudy row={source} onClose={() => setSource(null)} onSaved={changed} />}{' '}
      {publish && (
        <Modal title="Publicar missão na trilha" open busy={busy} onClose={() => setPublish(null)}>
          <p className="text-sm">
            {publish.items.length} questões revisadas. A publicação as disponibiliza para os
            estudantes. Questões republicadas mantêm sua missão anterior.
          </p>
          <Edit
            label="Nome da nova missão"
            value={publish.title}
            onChange={(title) => setPublish((p) => ({ ...p, title }))}
          />
          <label className="block space-y-2 text-sm">
            Caminho
            <PanelSelect
              value={publish.track}
              onChange={(e) => setPublish((p) => ({ ...p, track: e.target.value }))}
            >
              <option value="admission">Vestibulares</option>
              <option value="graduation">Graduação</option>
            </PanelSelect>
          </label>
          <ul className="max-h-48 space-y-2 overflow-auto text-sm">
            {publish.items.map((r) => (
              <li key={r.id}>
                #{r.id} · {r.data.prompt}
              </li>
            ))}
          </ul>
          <Button
            disabled={busy || !publish.title.trim()}
            onClick={async () => {
              const r = await run('study_bank_publish', {
                ids: JSON.stringify(publish.items.map((r) => r.id)),
                digest: publish.digest,
                title: publish.title,
                track: publish.track,
              });
              if (r) setPublish(null);
            }}
          >
            Publicar questões revisadas
          </Button>
        </Modal>
      )}
    </div>
  );
}
function SourceStudy({ row, onClose, onSaved }: any) {
  const [draft, setDraft] = useState(row.data),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [dirty, setDirty] = useState(false);
  useUnsaved(dirty);
  function update(k, v) {
    setDraft((d) => ({ ...d, [k]: v }));
    setDirty(true);
  }
  return (
    <Modal
      title="Fonte de conteúdo"
      open
      busy={busy}
      onClose={async () => {
        if (!dirty || (await confirmAction('Fechar sem salvar a fonte?'))) onClose();
      }}
    >
      <fieldset disabled={busy} className="space-y-4">
        {[
          ['name', 'Nome da fonte'],
          ['institution', 'Instituição'],
          ['url', 'Página oficial de provas ou materiais'],
        ].map(([k, label]) => (
          <Edit key={k} label={label} value={draft[k]} onChange={(v) => update(k, v)} />
        ))}
        <label className="block space-y-2 text-sm">
          Condição de uso
          <PanelSelect value={draft.usage} onChange={(e) => update('usage', e.target.value)}>
            <option value="link_only">Somente referência/link · sem republicação</option>
            <option value="reuse_allowed">Licença permite reprodução</option>
            <option value="permission">Autorização específica registrada</option>
          </PanelSelect>
        </label>
        <Edit
          label="Licença, condições e endereço da autorização"
          large
          value={draft.license_note}
          onChange={(v) => update('license_note', v)}
        />
        <label className="flex gap-3 text-sm">
          <input
            type="checkbox"
            checked={draft.active}
            onChange={(e) => update('active', e.target.checked)}
          />
          Monitorar esta fonte
        </label>
        <p className="text-xs text-muted-foreground">
          Alterar endereço ou condições de uso recolhe as questões vinculadas para nova revisão.
          Exemplos de páginas: acervo da Fuvest e páginas de provas e gabaritos ENEM/Enade do Inep.
          Conteúdo acessível não é automaticamente livre para reprodução.
        </p>
      </fieldset>
      {error && <ErrorBox message={error} />}
      <Button
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            onSaved(
              await request('study_bank_source_save', {
                id: row.id || '',
                revision: row.revision || '',
                data: JSON.stringify(draft),
              }),
            );
            setDirty(false);
            onClose();
          } catch (e: any) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        Salvar fonte
      </Button>
    </Modal>
  );
}
function ImportStudy({ sources, onSaved, setPdfFile }: any) {
  const [source, setSource] = useState(''),
    [defaults, setDefaults] = useState<any>({
      track: 'admission',
      kind: 'official',
      year: new Date().getFullYear(),
      institution: '',
      exam: '',
      booklet: '',
      discipline: '',
      subject: '',
      course: '',
      answer_url: '',
    }),
    [document, setDocument] = useState<any>({ pages: [] }),
    [items, setItems] = useState<any[]>([]),
    [plan, setPlan] = useState<any>(null),
    [busy, setBusy] = useState(false),
    [progress, setProgress] = useState(0),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  useUnsaved(items.length > 0);
  function update(k, v) {
    setDefaults((d) => ({ ...d, [k]: v }));
    setItems((rows) => rows.map((row) => ({ ...row, [k]: v })));
    setPlan(null);
  }
  const payload = () => ({ source_id: Number(source), document, items });
  async function preview() {
    setBusy(true);
    setError('');
    try {
      const f = new FormData();
      f.set('data', JSON.stringify(payload()));
      setPlan(await request('study_bank_import_preview', f));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Block title="Importar um lote de questões">
      <p className="text-sm text-muted-foreground">
        1. Identifique a prova. 2. Selecione PDF, CSV ou JSON. 3. Confira a prévia e importe como
        rascunho. Nada entra automaticamente na trilha pública.
      </p>
      <fieldset disabled={busy} className="space-y-5">
        <label className="block space-y-2 text-sm">
          Fonte cadastrada
          <PanelSelect
            value={source}
            onChange={(e) => {
              setSource(e.target.value);
              const s = sources.find((s) => String(s.id) === e.target.value);
              if (s?.data.institution) update('institution', s.data.institution);
              setPlan(null);
            }}
          >
            <option value="">Sem fonte · exercícios autorais</option>
            {sources.map((s) => (
              <option key={s.id} value={s.id}>
                {s.data.name}
              </option>
            ))}
          </PanelSelect>
        </label>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ['institution', 'Instituição'],
            ['exam', 'Nome da prova'],
            ['booklet', 'Caderno/versão'],
            ['year', 'Ano'],
            ['discipline', 'Disciplina'],
            ['subject', 'Assunto'],
            ['course', 'Curso · se graduação'],
          ].map(([k, label]) => (
            <Edit
              key={k}
              label={label}
              value={defaults[k]}
              type={k === 'year' ? 'number' : 'text'}
              onChange={(v) => update(k, k === 'year' ? Number(v) : v)}
            />
          ))}
          <label className="space-y-2 text-sm">
            Caminho
            <PanelSelect value={defaults.track} onChange={(e) => update('track', e.target.value)}>
              <option value="admission">Vestibulares</option>
              <option value="graduation">Graduação</option>
            </PanelSelect>
          </label>
          <label className="space-y-2 text-sm">
            Origem
            <PanelSelect value={defaults.kind} onChange={(e) => update('kind', e.target.value)}>
              <option value="official">Questão de prova oficial</option>
              <option value="authorial">Exercício autoral</option>
            </PanelSelect>
          </label>
        </div>
        <Edit
          label="Link HTTPS do gabarito da mesma prova e caderno"
          value={defaults.answer_url}
          onChange={(v) => update('answer_url', v)}
        />
        <label className="block space-y-2 text-sm">
          Arquivo do lote
          <input
            className="block w-full rounded-lg border p-3"
            type="file"
            accept=".pdf,.csv,.json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              if (items.length && !(await confirmAction('Substituir o lote ainda não importado?')))
                return;
              setBusy(true);
              setError('');
              setPlan(null);
              setItems([]);
              setNotice('');
              const ctrl = new AbortController();
              controller.current = ctrl;
              try {
                let data: any[],
                  doc: any = { filename: file.name, pages: [] };
                if (/\.pdf$/i.test(file.name)) {
                  const { extractStudyPdf } = await import('@/lib/study-pdf');
                  doc = await extractStudyPdf(file, setProgress, ctrl.signal);
                  if (ctrl.signal.aborted) return;
                  data = pdfCandidates(doc.pages, defaults);
                  setPdfFile(file);
                  if (!data.length) {
                    setDocument(doc);
                    setNotice(
                      'Nenhuma questão pôde ser separada com segurança. Confira o texto extraído abaixo e use transcrição/CSV/JSON. PDFs digitalizados precisam de OCR; este importador não executa OCR.',
                    );
                    return;
                  }
                  setNotice(
                    'Questões sugeridas a partir do texto. Confira cortes de página, fórmulas, alternativas e imagens na revisão. O gabarito não foi adivinhado.',
                  );
                } else {
                  if (file.size > 1200000) throw Error('Use CSV/JSON de até 1,2 MB.');
                  data = importQuestions(
                    await file.text(),
                    /\.csv$/i.test(file.name) ? 'csv' : 'json',
                    defaults,
                  );
                }
                setDocument(doc);
                setItems(data);
              } catch (err: any) {
                if (err.name !== 'AbortError') setError(err.message);
                else setNotice('Extração cancelada.');
              } finally {
                setBusy(false);
                controller.current = null;
              }
            }}
          />
        </label>
        <label className="block space-y-2 text-sm">
          Anexar PDF original para conferir um lote CSV/JSON · opcional
          <input
            type="file"
            accept=".pdf"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              setBusy(true);
              setError('');
              setPlan(null);
              const ctrl = new AbortController();
              controller.current = ctrl;
              try {
                const { extractStudyPdf } = await import('@/lib/study-pdf');
                const doc = await extractStudyPdf(file, setProgress, ctrl.signal);
                if (!ctrl.signal.aborted) {
                  setDocument(doc);
                  setPdfFile(file);
                  setNotice('PDF de referência anexado. As questões do lote foram mantidas.');
                }
              } catch (e: any) {
                setError(e.name === 'AbortError' ? 'Extração cancelada.' : e.message);
              } finally {
                setBusy(false);
                controller.current = null;
              }
            }}
          />
        </label>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => download(templateCsv(), 'modelo-questoes.csv')}>
            Baixar modelo CSV
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              download(
                JSON.stringify(
                  {
                    questions: [
                      {
                        prompt: 'Quanto é 2 + 2?',
                        options: ['3', '4', '5', '6'],
                        answer: 1,
                        explanation: 'Duas unidades somadas a duas resultam em quatro.',
                        discipline: 'Matemática',
                        subject: 'Operações básicas',
                        kind: 'authorial',
                        track: 'admission',
                      },
                    ],
                  },
                  null,
                  2,
                ),
                'modelo-questoes.json',
                'application/json',
              )
            }
          >
            Baixar modelo JSON
          </Button>
        </div>
      </fieldset>
      {busy && controller.current && (
        <div className="space-y-3">
          <progress max={1} value={progress} className="h-2 w-full" />
          <Button variant="outline" onClick={() => controller.current?.abort()}>
            Cancelar extração
          </Button>
        </div>
      )}
      {notice && (
        <p role="status" className="rounded-xl bg-sky-50 p-4 text-sm text-sky-900">
          {notice}
        </p>
      )}
      {error && <ErrorBox message={error} />}
      <p className="text-sm">
        {items.length} questões no lote · PDF até 12 MB/100 páginas · até 100 questões por
        importação
      </p>
      {document.pages.length > 0 && (
        <details className="rounded-xl border p-4">
          <summary className="cursor-pointer text-sm font-medium">
            Texto extraído do documento
          </summary>
          <Textarea
            className="mt-4"
            rows={10}
            readOnly
            value={document.pages.map((text, i) => 'PÁGINA ' + (i + 1) + '\n' + text).join('\n\n')}
          />
          <Button
            className="mt-3"
            variant="outline"
            onClick={() =>
              download(
                document.pages.join('\n\n'),
                'texto-extraido.txt',
                'text/plain;charset=utf-8',
              )
            }
          >
            Baixar transcrição
          </Button>
          <p className="mt-3 text-xs text-muted-foreground">
            Você pode usar esta transcrição aqui no ChatGPT para preparar o modelo JSON, mantendo
            fonte, número, página e gabarito conferido. Importe o JSON junto de um documento
            novamente quando precisar da revisão visual.
          </p>
        </details>
      )}
      {items.length > 0 && (
        <>
          <Button disabled={busy} onClick={preview}>
            Conferir prévia de importação
          </Button>
          {plan && (
            <div className="space-y-4 rounded-xl border bg-slate-50 p-5">
              <p className="font-semibold">
                {plan.new_count} novas · {plan.duplicates} duplicadas · {plan.conflicts} conflitos
                de gabarito
              </p>
              <p className="text-sm text-muted-foreground">
                Duplicadas serão ignoradas. Conflitos precisam ser corrigidos no arquivo ou na
                questão existente antes da importação. Campos de revisão começam pendentes.
              </p>
              <ul className="max-h-64 space-y-3 overflow-y-auto text-sm">
                {plan.items.map((r, i) => (
                  <li key={i}>
                    <strong>
                      {i + 1}. {r.data.prompt.slice(0, 160)}
                    </strong>
                    <p className="text-xs text-muted-foreground">
                      {r.conflict
                        ? 'GABARITO DIVERGENTE'
                        : r.duplicate_id !== null
                          ? 'Duplicada'
                          : r.warnings.join(' · ')}
                    </p>
                  </li>
                ))}
              </ul>
              <Button
                disabled={busy || plan.conflicts > 0 || !plan.new_count}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const f = new FormData();
                    f.set('data', JSON.stringify(payload()));
                    f.set('digest', plan.digest);
                    onSaved(await request('study_bank_import', f));
                    setItems([]);
                  } catch (e: any) {
                    setError(e.message);
                    setPlan(null);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Importar novas questões como rascunho
              </Button>
            </div>
          )}
        </>
      )}
    </Block>
  );
}
function PdfPage({ file, page, hash }: any) {
  const canvas = useRef<HTMLCanvasElement>(null),
    [error, setError] = useState('');
  useEffect(() => {
    let cancelled = false,
      doc: any,
      task: any;
    setError('');
    (async () => {
      try {
        const { openStudyPdf } = await import('@/lib/study-pdf'),
          opened = await openStudyPdf(file);
        doc = opened;
        if (cancelled) return;
        if (hash && opened.sha256 !== hash)
          throw Error('Este não é o PDF original do lote. Confira o arquivo.');
        const p = await doc.pdf.getPage(page || 1),
          viewport = p.getViewport({ scale: 1.1 });
        if (cancelled || !canvas.current) return;
        canvas.current.width = viewport.width;
        canvas.current.height = viewport.height;
        task = p.render({
          canvas: canvas.current,
          canvasContext: canvas.current.getContext('2d'),
          viewport,
        });
        await task.promise;
      } catch (e: any) {
        if (!cancelled) setError(e.message);
      } finally {
        if (doc && !cancelled) await doc.destroy();
      }
    })();
    return () => {
      cancelled = true;
      task?.cancel();
      doc?.destroy();
    };
  }, [file, page, hash]);
  return (
    <div className="space-y-3">
      {error && <ErrorBox message={error} />}
      <canvas
        ref={canvas}
        className="h-auto max-w-full rounded-lg border bg-white"
        aria-label={'Página ' + page + ' do PDF original'}
      />
    </div>
  );
}
function ReviewStudy({ item, sources, pdfFile, setPdfFile, onClose, onSaved }: any) {
  const [q, setQ] = useState(item.data),
    [sourceId, setSourceId] = useState(item.source_id),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [dirty, setDirty] = useState(false),
    batch = useQuery('study_bank_batch', { id: item.batch_id }),
    source = sources.find((s) => s.id === sourceId);
  useUnsaved(dirty);
  const change = (k, v) => {
    setQ((d) => ({
      ...d,
      ...(!['answer_verified', 'layout_verified', 'rights_verified'].includes(k)
        ? { answer_verified: false, layout_verified: false, rights_verified: false }
        : {}),
      [k]: v,
    }));
    setDirty(true);
  };
  return (
    <Modal
      wide
      title={'Revisar questão #' + item.id}
      description="Confira a origem e o gabarito da mesma prova e caderno. Somente questões revisadas podem ser publicadas."
      open
      busy={busy}
      onClose={async () => {
        if (!dirty || (await confirmAction('Fechar sem salvar a revisão?'))) onClose();
      }}
    >
      <div className="space-y-5">
        <p className="rounded-lg bg-sky-50 p-3 text-xs text-sky-900">
          {source?.data.name || 'Exercício autoral sem fonte cadastrada'} · {labels[item.status]}.
          Salvar uma edição recolhe a questão publicada até nova revisão e publicação.
        </p>
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <fieldset disabled={busy} className="space-y-4">
            <label className="block space-y-2 text-sm">
              Fonte desta questão
              <PanelSelect
                value={sourceId}
                onChange={(e) => {
                  setSourceId(Number(e.target.value));
                  setQ((d) => ({
                    ...d,
                    answer_verified: false,
                    layout_verified: false,
                    rights_verified: false,
                  }));
                  setDirty(true);
                }}
              >
                <option value={0}>Sem fonte · autoral</option>
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.data.name}
                  </option>
                ))}
              </PanelSelect>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-2 text-sm">
                Origem
                <PanelSelect value={q.kind} onChange={(e) => change('kind', e.target.value)}>
                  <option value="official">Prova oficial</option>
                  <option value="authorial">Exercício autoral</option>
                </PanelSelect>
              </label>
              <label className="space-y-2 text-sm">
                Caminho
                <PanelSelect value={q.track} onChange={(e) => change('track', e.target.value)}>
                  <option value="admission">Vestibulares</option>
                  <option value="graduation">Graduação</option>
                </PanelSelect>
              </label>
            </div>
            <Edit label="Enunciado" large value={q.prompt} onChange={(v) => change('prompt', v)} />
            {q.options.map((value, i) => (
              <Edit
                key={i}
                label={'Alternativa ' + String.fromCharCode(65 + i)}
                value={value}
                onChange={(v) =>
                  change(
                    'options',
                    q.options.map((o, n) => (n === i ? v : o)),
                  )
                }
              />
            ))}
            <label className="block space-y-2 text-sm">
              Gabarito conferido
              <PanelSelect
                value={q.answer === null ? '' : q.answer}
                onChange={(e) =>
                  change('answer', e.target.value === '' ? null : Number(e.target.value))
                }
              >
                <option value="">Não conferido</option>
                {q.options.map((o, i) => (
                  <option value={i} key={i}>
                    {String.fromCharCode(65 + i)} · {o}
                  </option>
                ))}
              </PanelSelect>
            </label>
            <Edit
              label="Explicação da resposta"
              large
              value={q.explanation}
              onChange={(v) => change('explanation', v)}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                ['institution', 'Instituição'],
                ['exam', 'Prova'],
                ['year', 'Ano'],
                ['booklet', 'Caderno/versão'],
                ['number', 'Número original'],
                ['page', 'Página original'],
                ['discipline', 'Disciplina'],
                ['subject', 'Assunto'],
                ['course', 'Curso'],
              ].map(([k, label]) => (
                <Edit
                  key={k}
                  label={label}
                  type={['year', 'page'].includes(k) ? 'number' : 'text'}
                  value={q[k]}
                  onChange={(v) =>
                    change(k, ['year', 'page'].includes(k) ? (v === '' ? null : Number(v)) : v)
                  }
                />
              ))}
            </div>
            <Edit
              label="Link do gabarito oficial"
              value={q.answer_url}
              onChange={(v) => change('answer_url', v)}
            />
            <label className="flex gap-3 text-sm">
              <input
                type="checkbox"
                checked={q.image_required}
                onChange={(e) => change('image_required', e.target.checked)}
              />
              A questão depende de imagem, gráfico ou fórmula em imagem
            </label>
            <Edit
              label="Imagem HTTPS ou media/ · recorte apenas o necessário da prova"
              value={q.image_url}
              onChange={(v) => change('image_url', v)}
            />
            <label className="block space-y-2 text-sm">
              Enviar recorte de imagem
              <input
                className="block"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  setBusy(true);
                  try {
                    const f = new FormData();
                    f.set('image', file);
                    const r = await request('home_upload', f);
                    change('image_url', r.url);
                  } catch (e: any) {
                    setError(e.message);
                  } finally {
                    setBusy(false);
                  }
                }}
              />
            </label>
            {q.image_url && (
              <img
                src={q.image_url}
                className="max-h-64 max-w-full rounded-lg border object-contain"
                alt={q.image_alt || 'Recorte em revisão'}
              />
            )}
            <Edit
              label="Descrição acessível da imagem"
              value={q.image_alt}
              onChange={(v) => change('image_alt', v)}
            />
            <Edit
              label="Licença ou justificativa da autorização de uso"
              large
              value={q.rights_note}
              onChange={(v) => change('rights_note', v)}
            />
            {[
              ['answer_verified', 'Conferi o gabarito e a versão do caderno'],
              ['layout_verified', 'Conferi texto, fórmulas, alternativas e imagens com a prova'],
              ['rights_verified', 'Conferi e registrei a condição de reprodução do material'],
            ].map(([k, label]) => (
              <label key={k} className="flex gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={q[k]}
                  onChange={(e) => change(k, e.target.checked)}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <aside className="space-y-4 lg:sticky lg:top-0 lg:max-h-[68dvh] lg:overflow-auto">
            {source && (
              <a
                href={source.data.url}
                target="_blank"
                rel="noopener"
                className="text-sm text-sky-700 underline"
              >
                Abrir a página oficial da fonte
              </a>
            )}
            {q.answer_url && (
              <a
                href={q.answer_url}
                target="_blank"
                rel="noopener"
                className="block text-sm text-sky-700 underline"
              >
                Conferir gabarito oficial
              </a>
            )}
            {batch.data?.data.document?.pages?.length > 0 && (
              <details className="rounded-xl border p-4" open>
                <summary className="cursor-pointer font-medium">
                  Conferir documento original
                </summary>
                <p className="my-3 text-xs text-muted-foreground">
                  {batch.data.data.document.filename}. O PDF fica no navegador; após reabrir,
                  selecione o mesmo arquivo para visualizar a página. A transcrição acompanha o lote
                  no banco.
                </p>
                <input
                  type="file"
                  accept=".pdf"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) setPdfFile(file);
                    e.target.value = '';
                  }}
                />
                {pdfFile ? (
                  <div className="mt-4">
                    <PdfPage
                      file={pdfFile}
                      page={q.page || 1}
                      hash={batch.data.data.document.sha256}
                    />
                  </div>
                ) : (
                  <p className="mt-4 whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-xs">
                    {batch.data.data.document.pages[(q.page || 1) - 1] || 'Página sem texto.'}
                  </p>
                )}
              </details>
            )}
          </aside>
        </div>
        {error && <ErrorBox message={error} />}
        <div className="flex flex-wrap gap-3">
          {[
            ['draft', 'Salvar rascunho'],
            ['reviewed', 'Marcar como revisada'],
          ].map(([status, label]) => (
            <Button
              key={status}
              variant={status === 'reviewed' ? 'default' : 'outline'}
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError('');
                try {
                  onSaved(
                    await request('study_bank_save', {
                      id: item.id,
                      revision: item.revision,
                      source_id: sourceId,
                      status,
                      data: JSON.stringify(q),
                    }),
                  );
                  setDirty(false);
                  onClose();
                } catch (e: any) {
                  setError(e.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
