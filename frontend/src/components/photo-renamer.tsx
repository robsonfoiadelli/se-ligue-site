import { PanelSelect } from '@/components/ui/panel-select';
import { confirmAction } from '@/components/confirmation';
import React, { useEffect, useRef, useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Block } from './admin-kit';
import { ErrorBox } from './shared';
import { useUnsaved } from './unsaved';
import {
  Pair,
  photoFiles,
  initialPairs,
  csvImport,
  csvEncode,
  createPhotoZip,
  exportPlan,
} from '@/lib/photo-renamer';
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
function Photo({ file, label }: any) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!file) {
      setUrl('');
      return;
    }
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <figure className="min-w-0 space-y-2">
      <figcaption className="text-sm font-medium">{label}</figcaption>
      {url ? (
        <img
          src={url}
          className="h-64 w-full rounded-lg border bg-slate-100 object-contain"
          alt={label}
        />
      ) : (
        <div className="flex h-64 items-center justify-center rounded-lg border bg-slate-50 text-sm">
          Selecione uma foto
        </div>
      )}
      <p className="break-all text-xs text-muted-foreground">{file?.name}</p>
    </figure>
  );
}
export function PhotoRenamer() {
  const [files, setFiles] = useState<File[]>([]),
    [pairs, setPairs] = useState<Pair[]>([]),
    [selected, setSelected] = useState(''),
    [query, setQuery] = useState(''),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false),
    [progress, setProgress] = useState(0),
    [dirty, setDirty] = useState(false);
  const ctrl = useRef<AbortController | null>(null),
    csvInput = useRef<HTMLInputElement>(null);
  useUnsaved(dirty);
  useEffect(() => () => ctrl.current?.abort(), []);
  const current = pairs.find((p) => p.id === selected),
    reviewed = pairs.filter((p) => p.reviewed).length,
    used = new Set(pairs.flatMap((p) => [p.paper, p.official]).filter(Boolean)),
    visible = pairs.filter((p) =>
      (p.name + ' ' + p.paper + ' ' + p.official).toLowerCase().includes(query.toLowerCase()),
    ),
    lookup = new Map(files.map((f) => [f.name, f]));
  function update(patch: Partial<Pair>) {
    setPairs((ps) => ps.map((p) => (p.id === selected ? { ...p, ...patch, reviewed: false } : p)));
    setDirty(true);
    setNotice('');
  }
  function confirmPair(value: boolean) {
    if (!current) return;
    try {
      if (value) exportPlan([{ ...current, reviewed: true }], files);
      setPairs((ps) => ps.map((p) => (p.id === selected ? { ...p, reviewed: value } : p)));
      setDirty(true);
      setError('');
    } catch (e: any) {
      setError(e.message);
    }
  }
  return (
    <div className="space-y-5">
      <Block title="1. Selecionar fotos">
        <p className="text-sm text-muted-foreground">
          As fotos ficam neste navegador. Os originais são preservados e não são enviados à
          hospedagem. Use JPG, PNG ou WebP, até 500 arquivos e 250 MB por lote.
        </p>
        <p className="text-sm text-muted-foreground">
          Para identificar os nomes, envie as fotos de papel ao ChatGPT e peça o CSV com as colunas
          foto_papel, foto_oficial, nome, revisao. Importe o CSV abaixo e confira cada pessoa. Este
          recurso não faz leitura automática dos nomes.
        </p>
        <label className="block space-y-2 text-sm">
          Selecionar fotos do lote
          <input
            className="block w-full rounded-lg border p-3"
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp"
            disabled={busy}
            onChange={async (e) => {
              try {
                if (
                  dirty &&
                  !(await confirmAction(
                    'Substituir o lote atual? Baixe o CSV antes para preservar sua revisão.',
                  ))
                )
                  return;
                const f = photoFiles(Array.from(e.target.files || [])),
                  p = initialPairs(f);
                setFiles(f);
                setPairs(p);
                setSelected(p[0]?.id || '');
                setDirty(true);
                setError('');
                setNotice(
                  'Pares sugeridos pela ordem numérica dos arquivos. Confira antes de exportar.',
                );
                setQuery('');
              } catch (err: any) {
                setError(err.message);
              } finally {
                e.target.value = '';
              }
            }}
          />
        </label>
        {files.length > 0 && (
          <p className="text-sm">
            {files.length} fotos ·{' '}
            {(files.reduce((n, f) => n + f.size, 0) / 1024 / 1024).toFixed(1)} MB ·{' '}
            {files.length - used.size} foto(s) sem par
          </p>
        )}
      </Block>
      {error && <ErrorBox message={error} />}
      <p role="status" className="text-sm text-sky-800">
        {notice}
      </p>
      {files.length > 0 && (
        <>
          <Block title="2. Revisar nomes e pares">
            <div className="flex flex-wrap items-center gap-3">
              <p className="mr-auto text-sm">
                {reviewed} revisados · {pairs.length - reviewed} pendentes · {pairs.length} pessoas
              </p>
              <input
                hidden
                ref={csvInput}
                type="file"
                accept=".csv,text/csv"
                disabled={busy}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  try {
                    if (file.size > 2000000) throw Error('Use um CSV de até 2 MB.');
                    if (
                      dirty &&
                      !(await confirmAction('Substituir os pares e nomes atuais pelo CSV?'))
                    )
                      return;
                    const p = csvImport(await file.text(), files);
                    setPairs(p);
                    setSelected(p[0].id);
                    setDirty(true);
                    setError('');
                    setNotice(
                      'CSV importado. Confira cada par e marque a revisão, mesmo quando o arquivo indica OK.',
                    );
                  } catch (err: any) {
                    setError(err.message);
                  }
                }}
              />
              <Button disabled={busy} variant="outline" onClick={() => csvInput.current?.click()}>
                Importar CSV de nomes
              </Button>
              <Button
                disabled={busy}
                variant="outline"
                onClick={() => {
                  download(
                    new Blob([csvEncode(pairs)], { type: 'text/csv;charset=utf-8' }),
                    'mapeamento_formatura.csv',
                  );
                  setDirty(false);
                  setNotice(
                    'CSV baixado. Para retomar, selecione novamente as fotos e importe este arquivo.',
                  );
                }}
              >
                Baixar CSV da revisão
              </Button>
              <Button
                disabled={busy}
                variant="outline"
                onClick={() => {
                  const p = {
                    id: crypto.randomUUID(),
                    paper: '',
                    official: '',
                    name: '',
                    reviewed: false,
                  };
                  setPairs((ps) => [...ps, p]);
                  setSelected(p.id);
                  setDirty(true);
                }}
              >
                Adicionar pessoa
              </Button>
            </div>
            <div className="grid items-start gap-5 xl:grid-cols-[260px_1fr]">
              <div className="space-y-3">
                <Input
                  aria-label="Buscar nome ou arquivo"
                  placeholder="Buscar nome ou arquivo"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <div className="max-h-[540px] overflow-y-auto rounded-lg border">
                  {visible.map((p) => (
                    <button
                      disabled={busy}
                      key={p.id}
                      type="button"
                      aria-pressed={selected === p.id}
                      className={
                        'block w-full border-b p-3 text-left text-sm ' +
                        (selected === p.id ? 'bg-sky-50' : 'hover:bg-slate-50')
                      }
                      onClick={() => setSelected(p.id)}
                    >
                      <span className="block break-words font-medium">
                        {p.name || 'Pessoa ' + (pairs.indexOf(p) + 1)}
                      </span>
                      <span className="mt-1 block break-all text-xs text-muted-foreground">
                        {p.reviewed ? '✓ Revisado' : 'Revisar'} · {p.paper || 'Sem foto de papel'}
                      </span>
                    </button>
                  ))}
                  {!visible.length && <p className="p-4 text-sm">Nenhum resultado.</p>}
                </div>
              </div>
              {current ? (
                <fieldset disabled={busy} className="min-w-0 space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Photo file={lookup.get(current.paper)} label="Foto com o nome no papel" />
                    <Photo file={lookup.get(current.official)} label="Foto oficial" />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {(['paper', 'official'] as const).map((field, i) => (
                      <label key={field} className="min-w-0 space-y-2 text-sm">
                        {i ? 'Arquivo da foto oficial' : 'Arquivo da foto de papel'}
                        <PanelSelect
                          className="h-10 w-full min-w-0 rounded-md border px-2"
                          value={current[field]}
                          onChange={(e) => update({ [field]: e.target.value })}
                        >
                          <option value="">Selecionar foto</option>
                          {files.map((f) => (
                            <option
                              key={f.name}
                              value={f.name}
                              disabled={pairs.some(
                                (p) =>
                                  (p.id !== current.id &&
                                    (p.paper === f.name || p.official === f.name)) ||
                                  (p.id === current.id &&
                                    p[field === 'paper' ? 'official' : 'paper'] === f.name),
                              )}
                            >
                              {f.name}
                            </option>
                          ))}
                        </PanelSelect>
                      </label>
                    ))}
                  </div>
                  <label className="block space-y-2 text-sm">
                    Nome completo
                    <Input
                      maxLength={180}
                      value={current.name}
                      onChange={(e) => update({ name: e.target.value })}
                    />
                  </label>
                  <label className="flex items-center gap-3 rounded-lg border bg-slate-50 p-4 text-sm">
                    <input
                      type="checkbox"
                      checked={current.reviewed}
                      onChange={(e) => confirmPair(e.target.checked)}
                    />
                    Conferi o nome e as duas fotos desta pessoa
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      onClick={() => update({ paper: current.official, official: current.paper })}
                    >
                      Trocar as duas fotos
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        const next =
                          pairs.find((p, i) => !p.reviewed && i > pairs.indexOf(current)) ||
                          pairs.find((p) => !p.reviewed && p.id !== current.id);
                        if (next) {
                          setSelected(next.id);
                          setQuery('');
                        } else setNotice('Não há outro par pendente.');
                      }}
                    >
                      Próximo pendente
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={async () => {
                        if (
                          !(await confirmAction(
                            'Remover este par? As fotos originais serão mantidas.',
                          ))
                        )
                          return;
                        const next = pairs.filter((p) => p.id !== selected);
                        setPairs(next);
                        setSelected(next[0]?.id || '');
                        setDirty(true);
                      }}
                    >
                      Remover par
                    </Button>
                  </div>
                </fieldset>
              ) : (
                <p className="text-sm">Selecione uma pessoa ou adicione um par.</p>
              )}
            </div>
          </Block>
          <Block title="3. Baixar fotos organizadas">
            <p className="text-sm text-muted-foreground">
              O ZIP inclui somente os pares revisados, em uma pasta por pessoa, com 01_PAPEL e
              02_OFICIAL. Nomes de pastas repetidos recebem um número. As imagens mantêm seus bytes
              originais.
            </p>
            {pairs.length > reviewed && (
              <p className="text-sm text-amber-800">
                {pairs.length - reviewed} par(es) pendente(s) ficarão fora deste ZIP. Baixe também o
                CSV para preservar o trabalho.
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <Button
                disabled={busy || !reviewed}
                onClick={async () => {
                  const controller = new AbortController();
                  ctrl.current = controller;
                  setBusy(true);
                  setProgress(0);
                  setError('');
                  try {
                    const blob = await createPhotoZip(pairs, files, setProgress, controller.signal);
                    download(blob, 'fotos-organizadas.zip');
                    setNotice(
                      'ZIP gerado com ' +
                        reviewed +
                        ' pares revisados. Confira o download antes de sair.',
                    );
                  } catch (e: any) {
                    if (e.name === 'AbortError')
                      setNotice('Exportação cancelada. Sua revisão foi mantida.');
                    else setError(e.message);
                  } finally {
                    setBusy(false);
                    ctrl.current = null;
                  }
                }}
              >
                {busy ? 'Organizando…' : 'Baixar ' + reviewed + ' pares revisados'}
              </Button>
              {busy && (
                <Button variant="outline" onClick={() => ctrl.current?.abort()}>
                  Cancelar exportação
                </Button>
              )}
            </div>
            {busy && (
              <div role="status">
                <progress className="h-2 w-full" max={1} value={progress} />
                <p className="mt-2 text-xs">
                  {Math.round(progress * 100)}% · mantenha esta página aberta
                </p>
              </div>
            )}
          </Block>
        </>
      )}
    </div>
  );
}
