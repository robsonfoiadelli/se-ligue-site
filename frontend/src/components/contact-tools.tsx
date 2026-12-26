import { WordPressImport } from './wordpress-import';
import React, { useEffect, useRef, useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Modal, Field, Busy, ErrorBox, SelectField, useQuery, useDebounce } from './shared';
import { request } from '@/lib/api';
export function Places({ onClose, onChanged, initial }: any) {
  const [kind, setKind] = useState(initial ? 'district' : 'city'),
    [city, setCity] = useState(initial?.city || ''),
    [target, setTarget] = useState(initial?.district || ''),
    [sources, setSources] = useState<string[]>(initial ? [initial.district] : []),
    [q, setQ] = useState(''),
    [preview, setPreview] = useState<any>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [version, refresh] = useState(0);
  const catalog = useQuery('locations_catalog', {}, false, version),
    values = useQuery(
      'locations_variants',
      { kind, city },
      true,
      version,
      kind === 'city' || !!city,
    );
  const payload = { kind, city, target, sources: JSON.stringify(sources) },
    signature = JSON.stringify(payload),
    latest = useRef(signature);
  latest.current = signature;
  useEffect(() => {
    setPreview(null);
  }, [signature]);
  async function run(action: string) {
    if (busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    const captured = signature;
    try {
      const d = await request(
        action,
        { ...payload, ...(action === 'locations_apply' ? { digest: preview.digest } : {}) },
        {},
        true,
      );
      if (captured !== latest.current) {
        setPreview(null);
        setMessage('As escolhas mudaram. Confira a prévia novamente.');
        return;
      }
      if (action === 'locations_preview') setPreview({ ...d, signature: captured });
      else {
        setPreview(null);
        setSources([]);
        setMessage(d.message || 'Atualizado.');
        refresh((v) => v + 1);
        onChanged();
      }
    } catch (e: any) {
      setError(e.message);
      setPreview(null);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title="Padronizar cidades e bairros"
      open
      onClose={onClose}
      busy={busy}
      description="Selecione as variações, informe o nome correto e confira os registros afetados antes de aplicar."
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="O que padronizar"
            name="kind"
            value={kind}
            disabled={busy}
            onChange={(e: any) => {
              setKind(e.target.value);
              setSources([]);
              setTarget('');
            }}
          >
            <option value="city">Cidades</option>
            <option value="district">Bairros de uma cidade</option>
          </SelectField>
          <SelectField
            label="Cidade dos bairros"
            name="places-city"
            value={city}
            disabled={kind === 'city' || busy}
            onChange={(e: any) => {
              setCity(e.target.value);
              setSources([]);
              setTarget('');
            }}
          >
            <option value="">Selecione</option>
            {catalog.data?.cities?.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </SelectField>
        </div>
        <Field
          label="Nome correto"
          name="target"
          value={target}
          onChange={(e: any) => setTarget(e.target.value)}
          maxLength={120}
          disabled={busy}
        />
        <Input
          aria-label="Buscar variações"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filtrar variações…"
        />
        {values.loading ? (
          <Busy />
        ) : values.error ? (
          <ErrorBox message={values.error} />
        ) : kind === 'district' && !city ? (
          <p className="text-sm text-muted-foreground">Escolha a cidade.</p>
        ) : (
          <div className="max-h-56 space-y-2 overflow-auto rounded-lg border p-3">
            {values.data
              ?.filter((v) =>
                v.value.toLocaleLowerCase('pt-BR').includes(q.toLocaleLowerCase('pt-BR')),
              )
              .map((v) => (
                <label key={v.value} className="flex items-start gap-3 text-sm">
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={sources.includes(v.value)}
                    onChange={(e) =>
                      setSources(
                        e.target.checked
                          ? [...sources, v.value]
                          : sources.filter((x) => x !== v.value),
                      )
                    }
                  />
                  <span>
                    {v.value}
                    <small className="block text-muted-foreground">
                      {v.count} na central · {v.addresses || 0} endereços
                    </small>
                  </span>
                </label>
              ))}
          </div>
        )}
        {preview && (
          <p role="status" className="rounded-lg border border-sky-200 bg-sky-50 p-4 text-sm">
            A prévia encontrou {preview.contacts} contatos e {preview.addresses} endereços. Nome
            correto: <strong>{target}</strong>. Os grupos podem incluir os mesmos contatos.
          </p>
        )}
        {message && (
          <p role="status" className="text-sm text-emerald-700">
            {message}
          </p>
        )}
        {error && <ErrorBox message={error} />}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="outline"
            disabled={busy || !target.trim() || (kind === 'district' && !city)}
            onClick={() => run('locations_add')}
          >
            Adicionar nome correto
          </Button>
          <Button
            variant="outline"
            disabled={busy || !sources.length || !target.trim() || (kind === 'district' && !city)}
            onClick={() => run('locations_preview')}
          >
            Conferir unificação
          </Button>
          <Button
            disabled={busy || !preview || preview.signature !== signature}
            onClick={() => run('locations_apply')}
          >
            {busy ? 'Aguarde…' : 'Aplicar unificação'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
export function PendingDistricts({ onClose, onChanged }: any) {
  const [version, refresh] = useState(0),
    [selected, setSelected] = useState<any>(null),
    state = useQuery('districts_pending', {}, true, version);
  if (selected)
    return (
      <Places
        initial={selected}
        onClose={() => {
          setSelected(null);
          refresh((v) => v + 1);
        }}
        onChanged={() => {
          refresh((v) => v + 1);
          onChanged();
        }}
      />
    );
  return (
    <Modal
      title="Bairros aguardando conferência"
      open
      onClose={onClose}
      description="Os nomes enviados ainda não entram nas sugestões até a aprovação da equipe."
    >
      <div className="space-y-4">
        <Button variant="outline" onClick={() => refresh((v) => v + 1)}>
          Atualizar
        </Button>
        {state.loading ? (
          <Busy />
        ) : state.error ? (
          <ErrorBox message={state.error} />
        ) : state.data?.length ? (
          <ul className="max-h-96 space-y-3 overflow-auto">
            {state.data.map((v) => (
              <li
                key={v.city + '|' + v.district}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"
              >
                <p>
                  {v.city} · {v.district}
                </p>
                <Button size="sm" variant="outline" onClick={() => setSelected(v)}>
                  Conferir nome
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Nenhum bairro pendente de conferência.</p>
        )}
      </div>
    </Modal>
  );
}
export function ImportContacts({ onClose, onChanged }: any) {
  const [message, setMessage] = useState('');
  return (
    <Modal
      title="Importar dados para Contatos Gerais"
      open
      onClose={onClose}
      description="Selecione o JSON do WordPress, confira as colunas e confirme a importação."
    >
      {message && (
        <p className="mb-4 text-sm" role="status">
          {message}
        </p>
      )}
      <WordPressImport contactsOnly notify={setMessage} onImported={onChanged} />
    </Modal>
  );
}
const columns: Record<string, string> = {
  name: 'Nome',
  whatsapp: 'WhatsApp',
  email: 'E-mail',
  category: 'Categoria',
  tags: 'Etiquetas',
  origin: 'Origem',
  created_at: 'Criação original',
  city: 'Cidade',
  district: 'Bairro',
};
export function ExportContacts({ params, onClose }: any) {
  const [selected, setSelected] = useState([
      'name',
      'whatsapp',
      'email',
      'category',
      'tags',
      'origin',
      'created_at',
    ]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function download() {
    setBusy(true);
    setError('');
    try {
      const controller = new AbortController(),
        timer = setTimeout(() => controller.abort(), 60000);
      let r;
      try {
        r = await fetch(
          'directory-api.php?' +
            new URLSearchParams({
              action: 'export',
              ...params,
              columns: selected.join(','),
            } as any),
          { credentials: 'same-origin', cache: 'no-store', signal: controller.signal },
        );
      } finally {
        clearTimeout(timer);
      }
      if (!r.ok) {
        const d = await r.json();
        throw Error(d.error || 'Não foi possível exportar.');
      }
      if (!r.headers.get('content-type')?.includes('text/csv'))
        throw Error('Resposta inesperada. Atualize sua sessão.');
      const url = URL.createObjectURL(await r.blob()),
        a = document.createElement('a');
      a.href = url;
      a.download = 'contatos-' + new Date().toISOString().slice(0, 10) + '.csv';
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onClose();
    } catch (e: any) {
      setError(
        e.name === 'AbortError'
          ? 'A exportação demorou demais. Use filtros mais específicos.'
          : e.message,
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title="Exportar contatos"
      open
      onClose={onClose}
      busy={busy}
      description="A exportação utiliza todos os registros dos filtros atuais, sem limitar à página exibida."
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {Object.entries(columns).map(([k, label]) => (
            <label key={k} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={selected.includes(k)}
                onChange={(e) =>
                  setSelected(e.target.checked ? [...selected, k] : selected.filter((v) => v !== k))
                }
              />
              {label}
            </label>
          ))}
        </div>
        {error && <ErrorBox message={error} />}
        <Button disabled={busy || !selected.length} onClick={download}>
          {busy ? 'Preparando…' : 'Baixar CSV'}
        </Button>
      </div>
    </Modal>
  );
}
