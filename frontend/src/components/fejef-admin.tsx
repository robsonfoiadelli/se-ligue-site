import { ExternalLink } from 'lucide-react';
import { SortIndicator } from './ui/sort-indicator';
import { Table } from './ui/table';
import { usePanelState } from '@/lib/panel-state';
import { ListTools, QueryActivity } from './list-tools';
import { TableRow } from './ui/table';
import { PublicLayoutFields, emptyLayout } from './public-layout-editor';
import { useUnsaved } from './unsaved';
import { FejefConfirmation, fejefPopupDefaults } from '../fejef-confirmation';
import React, { useEffect, useState } from 'react';
import { request } from '../lib/api';
import { Button } from './ui/button';
import {
  Field,
  SelectField,
  Phone,
  Busy,
  ErrorBox,
  Modal,
  Pager,
  useQuery,
  useDebounce,
} from './shared';
import { Textarea } from './ui/textarea';
const states = { received: 'Recebido', confirmed: 'Confirmado', cancelled: 'Cancelado' };
export function FejefAdmin({ mode = 'fejef', notify }: any) {
  const [v, refresh] = useState(0),
    admin = useQuery('fejef_admin', {}, false, v),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function activate() {
    setBusy(true);
    setError('');
    try {
      notify((await request('fejef_activate', {})).message);
      refresh((n) => n + 1);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (admin.loading) return <Busy />;
  if (admin.error) return <ErrorBox message={admin.error} />;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="outline">
          <a href="fejef.php" target="_blank" rel="noopener">
            Ver página da FEJEF <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
          </a>
        </Button>
        <Button asChild variant="outline">
          <a href="fejef-voluntario.php" target="_blank" rel="noopener">
            Formulário de voluntário <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
          </a>
        </Button>
        <Button asChild variant="outline">
          <a href="fejef-visitante.php" target="_blank" rel="noopener">
            Formulário de visitante <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
          </a>
        </Button>
      </div>
      {error && <ErrorBox message={error} />}
      <p className="rounded-xl border bg-sky-50 p-4 text-sm">
        A edição da FEJEF é independente da temporada das formaturas. Cadastros e permissões ficam
        separados.
      </p>
      {!admin.data.ready ? (
        <div className="space-y-4 rounded-xl border bg-white p-4 sm:p-5">
          <h2 className="text-xl font-semibold">Prepare a área da FEJEF</h2>
          <p className="text-sm text-muted-foreground">
            A ativação cria uma tabela própria sem alterar alunos, convidados ou contatos
            existentes. Depois configure a edição e os dados de privacidade para abrir os
            formulários.
          </p>
          <Button disabled={busy} onClick={activate}>
            {busy ? 'Ativando…' : 'Ativar FEJEF'}
          </Button>
        </div>
      ) : mode === 'fejef' ? (
        <>
          <FejefNumbers edition={admin.data.config.year} />
          <FejefSettings
            key={admin.data.revision}
            data={admin.data}
            notify={notify}
            onSaved={() => refresh((n) => n + 1)}
          />
        </>
      ) : (
        <FejefTable
          key={mode}
          kind={mode === 'fejef-volunteers' ? 'volunteer' : 'visitor'}
          config={admin.data.config}
          editions={admin.data.editions}
          notify={notify}
        />
      )}
    </div>
  );
}
function FejefNumbers({ edition }: any) {
  const state = useQuery('fejef_list', { edition });
  if (!state.data) return null;
  const counts = Object.fromEntries(state.data.counts.map((n: any) => [n.kind, n.n]));
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {[
        ['Edição da feira', edition],
        ['Voluntários', counts.volunteer || 0],
        ['Visitantes', counts.visitor || 0],
      ].map(([label, n]) => (
        <div key={label} className="rounded-xl border bg-white p-5">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="mt-3 sl-metric-value text-[28px] font-semibold">
            {label === 'Edição da feira' ? String(n) : Number(n).toLocaleString('pt-BR')}
          </p>
        </div>
      ))}
    </div>
  );
}
function FejefSettings({ data, notify, onSaved }: any) {
  const [c, set] = useState<any>({
      ...data.config,
      schools: data.config.schools || [],
      popups: data.config.popups || fejefPopupDefaults,
      volunteer_group_url: data.config.volunteer_group_url || '',
    }),
    [previewKind, setPreviewKind] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [dirty, setDirty] = useState(false),
    [layouts, setLayouts] = useState<any>(data.layouts || {});
  useUnsaved(dirty);
  const update = (k: string, v: any) => {
    setDirty(true);
    set((old: any) => ({ ...old, [k]: v }));
  };
  return (
    <form
      className="space-y-6 rounded-xl border bg-white p-4 sm:p-5"
      onInvalidCapture={(e) => {
        let parent = (e.target as HTMLElement).parentElement;
        while (parent) {
          if (parent.tagName === 'DETAILS') (parent as HTMLDetailsElement).open = true;
          parent = parent.parentElement;
        }
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setError('');
        try {
          const clean = { ...c, year: Number(c.year) };
          for (const k of ['areas', 'sizes', 'partners', 'schools'])
            clean[k] = (Array.isArray(c[k]) ? c[k].join('\n') : c[k])
              .split('\n')
              .map((v: string) => v.trim())
              .filter(Boolean);
          notify(
            (
              await request('fejef_save', {
                data: JSON.stringify(clean),
                revision: data.revision,
                ...(data.layouts ? { layouts: JSON.stringify(layouts) } : {}),
              })
            ).message,
          );
          setDirty(false);
          onSaved();
        } catch (e: any) {
          setError(e.message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <fieldset disabled={busy} className="min-w-0 space-y-6">
        <div>
          <h2 className="text-xl font-semibold">Página, inscrições e privacidade</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Na página pública, data/local e os caminhos Visitante e Voluntário aparecem primeiro. A
            descrição longa fica em uma área expansível. Edite a aparência dos dois caminhos em
            Seções e boxes; grupos e pop-ups continuam separados por formulário. As alterações são
            publicadas ao salvar. A mudança de ano cria uma nova edição para novos cadastros; o
            histórico anterior continua disponível.
          </p>
        </div>
        <details open className="sl-settings-section rounded-xl border p-4 sm:p-5">
          <summary className="cursor-pointer font-semibold">1. Apresentação da feira</summary>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Field
              label="Ano da edição"
              name="edition"
              type="number"
              min={2020}
              max={2100}
              value={c.year}
              onChange={(e: any) => update('year', e.target.value)}
            />
            <Field
              label="Título da página"
              name="title"
              maxLength={160}
              value={c.title}
              onChange={(e: any) => update('title', e.target.value)}
            />
            <Field
              label="Datas / informação de calendário"
              name="date_label"
              required={false}
              maxLength={300}
              value={c.date_label}
              onChange={(e: any) => update('date_label', e.target.value)}
            />
            <Field
              label="Local"
              name="location"
              required={false}
              maxLength={300}
              value={c.location}
              onChange={(e: any) => update('location', e.target.value)}
            />
          </div>
          {[
            ['intro', 'Resumo do topo (prefira uma ou duas frases)'],
            ['about', 'Sobre a feira (texto expansível)'],
          ].map(([k, l]) => (
            <label key={k} className="block space-y-2 text-sm font-medium">
              {l}
              <Textarea
                required
                rows={3}
                maxLength={k === 'intro' ? 1500 : 4000}
                value={c[k]}
                onChange={(e) => update(k, e.target.value)}
              />
            </label>
          ))}
        </details>
        <details className="sl-settings-section rounded-xl border p-4 sm:p-5">
          <summary className="cursor-pointer font-semibold">2. Inscrições e voluntariado</summary>
          <fieldset className="mt-5 space-y-4 rounded-xl border p-5">
            <legend className="px-2 font-semibold">Voluntariado e abertura</legend>
            <label className="block space-y-2 text-sm">
              Escolas / instituições · uma por linha
              <Textarea
                rows={7}
                maxLength={90000}
                value={Array.isArray(c.schools) ? c.schools.join('\n') : c.schools}
                onChange={(e) => update('schools', e.target.value)}
              />
            </label>
            <p className="text-sm text-muted-foreground">
              A lista aparece nas duas inscrições da FEJEF. A opção “Outra” é adicionada
              automaticamente e abre um campo para digitar o nome. As escolas de formatura não são
              alteradas.
            </p>
            <div className="grid gap-5 sm:grid-cols-2">
              {[
                ['areas', 'Áreas de atuação · uma por linha'],
                ['sizes', 'Tamanhos de camiseta · um por linha'],
              ].map(([k, l]) => (
                <label className="space-y-2 text-sm" key={k}>
                  {l}
                  <Textarea
                    rows={6}
                    value={Array.isArray(c[k]) ? c[k].join('\n') : c[k]}
                    onChange={(e) => update(k, e.target.value)}
                  />
                </label>
              ))}
            </div>
            <label className="flex gap-3 text-sm">
              <input
                type="checkbox"
                checked={c.volunteers_open}
                onChange={(e) => update('volunteers_open', e.target.checked)}
              />
              Receber candidaturas de voluntários
            </label>
            <label className="flex gap-3 text-sm">
              <input
                type="checkbox"
                checked={c.visitors_open}
                onChange={(e) => update('visitors_open', e.target.checked)}
              />
              Receber inscrições de visitantes
            </label>
          </fieldset>
        </details>
        <details className="sl-settings-section rounded-xl border p-4 sm:p-5">
          <summary className="cursor-pointer font-semibold">
            3. Confirmações e grupo de WhatsApp
          </summary>
          <fieldset className="mt-5 space-y-5 rounded-xl border p-5">
            <legend className="px-2 font-semibold">Confirmações e grupo dos voluntários</legend>
            <p className="text-sm text-muted-foreground">
              Edite o que aparece após cada inscrição. O grupo de WhatsApp é exclusivo dos
              voluntários. Salve para publicar; a prévia mostra as alterações atuais e não abre
              links.
            </p>
            <Field
              label="Convite do grupo de WhatsApp dos voluntários"
              name="volunteer_group_url"
              type="url"
              required={false}
              maxLength={300}
              placeholder="https://chat.whatsapp.com/..."
              value={c.volunteer_group_url}
              onChange={(e: any) => update('volunteer_group_url', e.target.value)}
            />
            {(['visitor', 'volunteer'] as const).map((kind) => (
              <section key={kind} className="space-y-4 rounded-xl border p-4">
                <h3 className="font-semibold">
                  {kind === 'visitor' ? 'Confirmação do visitante' : 'Confirmação do voluntário'}
                </h3>
                {[
                  ['title', 'Título'],
                  ['message', 'Mensagem principal'],
                  ['next_title', 'Título das orientações'],
                  ['next_body', 'Orientações após o envio'],
                  ['button', 'Texto do botão de concluir'],
                ].map(([k, l]) => (
                  <label className="block space-y-2 text-sm" key={k}>
                    {l}
                    {['message', 'next_body'].includes(k) ? (
                      <Textarea
                        rows={3}
                        maxLength={3000}
                        required={k === 'message'}
                        value={c.popups[kind][k]}
                        onChange={(e) =>
                          update('popups', {
                            ...c.popups,
                            [kind]: { ...c.popups[kind], [k]: e.target.value },
                          })
                        }
                      />
                    ) : (
                      <input
                        className="h-10 w-full rounded-md border px-3"
                        maxLength={k === 'title' ? 160 : k === 'button' ? 80 : 180}
                        required={['title', 'button'].includes(k)}
                        value={c.popups[kind][k]}
                        onChange={(e) =>
                          update('popups', {
                            ...c.popups,
                            [kind]: { ...c.popups[kind], [k]: e.target.value },
                          })
                        }
                      />
                    )}
                  </label>
                ))}
                {kind === 'volunteer' && (
                  <>
                    <label className="flex gap-3 text-sm">
                      <input
                        type="checkbox"
                        checked={c.popups.volunteer.show_group}
                        onChange={(e) =>
                          update('popups', {
                            ...c.popups,
                            volunteer: { ...c.popups.volunteer, show_group: e.target.checked },
                          })
                        }
                      />
                      Mostrar botão para entrar no grupo após a candidatura.
                    </label>
                    <Field
                      label="Texto do botão do grupo"
                      name="volunteer_group_button"
                      required={false}
                      maxLength={100}
                      value={c.popups.volunteer.group_button}
                      onChange={(e: any) =>
                        update('popups', {
                          ...c.popups,
                          volunteer: { ...c.popups.volunteer, group_button: e.target.value },
                        })
                      }
                    />
                  </>
                )}
                <Button type="button" variant="outline" onClick={() => setPreviewKind(kind)}>
                  Visualizar confirmação {kind === 'visitor' ? 'do visitante' : 'do voluntário'}
                </Button>
              </section>
            ))}
          </fieldset>
        </details>
        {previewKind && (
          <FejefConfirmation
            preview
            kind={previewKind}
            result={{
              confirmation: c.popups[previewKind],
              group:
                previewKind === 'volunteer' && c.volunteer_group_url
                  ? { url: c.volunteer_group_url, label: c.popups.volunteer.group_button }
                  : null,
            }}
            onClose={() => setPreviewKind('')}
          />
        )}
        <details className="sl-settings-section rounded-xl border p-4 sm:p-5">
          <summary className="cursor-pointer font-semibold">4. Privacidade e parceiros</summary>
          <fieldset className="mt-5 space-y-5 rounded-xl border p-5">
            <legend className="px-2 font-semibold">Privacidade da FEJEF</legend>
            <p className="text-sm text-muted-foreground">
              Preencha os dados reais antes de abrir os formulários. Identifique os parceiros pelo
              nome e documento, com um canal de contato. Cada inscrição guarda a versão aceita;
              adicionar um parceiro não autoriza compartilhar cadastros antigos com ele.
            </p>
            <Field
              label="Responsável pelo tratamento · nome / razão social e documento"
              name="controller"
              required={c.volunteers_open || c.visitors_open}
              maxLength={300}
              value={c.controller}
              onChange={(e: any) => update('controller', e.target.value)}
            />
            <Field
              label="E-mail para solicitações de privacidade"
              name="privacy_email"
              type="email"
              required={c.volunteers_open || c.visitors_open}
              value={c.privacy_email}
              onChange={(e: any) => update('privacy_email', e.target.value)}
            />
            {[
              ['retention', 'Prazo de retenção e critérios de exclusão'],
              ['partners', 'Instituições que poderão receber contatos · uma por linha'],
              ['privacy_extra', 'Informações adicionais da política'],
            ].map(([k, l]) => (
              <label key={k} className="block space-y-2 text-sm">
                {l}
                <Textarea
                  rows={4}
                  required={k === 'retention' && (c.volunteers_open || c.visitors_open)}
                  maxLength={k === 'retention' ? 1500 : k === 'partners' ? 12000 : 6000}
                  value={Array.isArray(c[k]) ? c[k].join('\n') : c[k]}
                  onChange={(e) => update(k, e.target.value)}
                />
              </label>
            ))}
            <a
              className="text-sm text-sky-700 underline"
              href="privacidade-fejef.php"
              target="_blank"
              rel="noopener"
            >
              Ver política atualmente publicada{' '}
              <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
            </a>
            <p className="text-xs text-muted-foreground">
              O compartilhamento é opcional para visitantes. Cadastros de menores ficam bloqueados
              para parceiros até a conferência da autorização. Esta configuração não faz envios
              automáticos.
            </p>
          </fieldset>
        </details>
        <details className="sl-settings-section rounded-xl border p-4 sm:p-5">
          <summary className="cursor-pointer font-semibold">5. Seções e boxes das páginas</summary>
          <div className="mt-5 space-y-4">
            {[
              ['fejef', 'Página da feira'],
              ['fejef-visitante', 'Inscrição de visitante'],
              ['fejef-voluntario', 'Candidatura de voluntário'],
            ].map(([k, label]) => (
              <details key={k} className="rounded-xl border p-4">
                <summary className="cursor-pointer font-medium">{label}</summary>
                <div className="mt-5">
                  <PublicLayoutFields
                    pageKey={k}
                    value={layouts[k]?.layout || emptyLayout()}
                    onChange={(layout) => {
                      setDirty(true);
                      setLayouts({ ...layouts, [k]: { ...layouts[k], layout } });
                    }}
                  />
                </div>
              </details>
            ))}
          </div>
        </details>
        {error && <ErrorBox message={error} />}
        <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-lg">
          <p role="status" className="text-sm">
            {dirty ? 'Há alterações não salvas.' : 'Nenhuma alteração pendente.'}
          </p>
          <Button disabled={busy || !dirty} type="submit">
            {busy ? 'Salvando…' : 'Salvar página e inscrições'}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
function FejefTable({ kind, config, editions, notify }: any) {
  const [filters, setFilters] = usePanelState<any>(
      'fejef:' + kind + ':filters:' + config.year + ':' + location.search,
      {
        edition: new URLSearchParams(location.search).get('fejef_edition') || String(config.year),
        kind,
        q: '',
        school: '',
        city: '',
        district: '',
        area: '',
        shirt: '',
        status: '',
        share: '',
        from: '',
        to: '',
        sort: 'created_at',
        direction: 'desc',
        page: 1,
        page_size: 30,
      },
      false,
      new URLSearchParams(location.search).has('fejef_edition'),
    ),
    [version, refresh] = useState(0),
    q = useDebounce(filters.q),
    state = useQuery('fejef_list', { ...filters, q }, false, version),
    [detail, setDetail] = useState<any>(null),
    [exporting, setExporting] = useState(false),
    [partner, setPartner] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const filter = (k: string, v: any) => setFilters((f: any) => ({ ...f, [k]: v, page: 1 }));
  const facets = state.data?.facets || {};
  async function download(mode: string) {
    setBusy(true);
    setError('');
    try {
      const r = await request('fejef_export', { mode, partner }, { ...filters, q });
      const url = URL.createObjectURL(new Blob([r.csv], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = r.filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify(
        `${r.count} cadastros exportados${mode === 'partner' ? ' com autorização válida para a instituição selecionada' : ''}.`,
      );
      setExporting(false);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-6">
      <div className="rounded-xl border bg-white p-5">
        <p className="text-sm text-muted-foreground">
          {kind === 'volunteer' ? 'Voluntários' : 'Visitantes'} encontrados com os filtros
        </p>
        <p className="mt-3 sl-metric-value text-[28px] font-semibold" aria-live="polite">
          {state.loading ? '…' : Number(state.data?.filtered || 0).toLocaleString('pt-BR')}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          {Number(state.data?.counts?.find((r: any) => r.kind === kind)?.n || 0).toLocaleString(
            'pt-BR',
          )}{' '}
          {kind === 'volunteer' ? 'voluntários' : 'visitantes'} no total desta edição.
        </p>
      </div>
      <QueryActivity state={state} />
      <section className="space-y-5 rounded-xl border bg-white p-5">
        <ListTools
          name={'fejef:' + kind}
          filters={filters}
          onApply={(v: any) => setFilters({ ...filters, ...v, kind, page: 1 })}
          pageSize={filters.page_size || 30}
          onPageSize={(v: number) => filter('page_size', v)}
        />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Field
            label="Buscar nome, telefone, e-mail ou Instagram"
            name="fejef-search"
            required={false}
            type="search"
            value={filters.q}
            onChange={(e: any) => filter('q', e.target.value)}
          />
          <SelectField
            label="Edição da FEJEF"
            name="fejef-edition"
            value={filters.edition}
            onChange={(e: any) => filter('edition', e.target.value)}
          >
            {[...new Set([String(config.year), ...editions.map(String)])].map((n: string) => (
              <option key={n}>{n}</option>
            ))}
          </SelectField>
          {[
            ['school', 'Escola'],
            ['city', 'Cidade'],
            ['district', 'Bairro'],
            ...(kind === 'volunteer'
              ? [
                  ['area', 'Área de atuação'],
                  ['shirt', 'Camiseta'],
                ]
              : []),
          ].map(([k, l]) => (
            <SelectField
              key={k}
              label={l}
              name={'fejef-' + k}
              value={filters[k]}
              onChange={(e: any) => filter(k, e.target.value)}
            >
              <option value="">Todas</option>
              {(facets[k] || []).map((n: string) => (
                <option key={n}>{n}</option>
              ))}
            </SelectField>
          ))}
          <SelectField
            label="Status"
            name="fejef-status"
            value={filters.status}
            onChange={(e: any) => filter('status', e.target.value)}
          >
            <option value="">Todos</option>
            {Object.entries(states).map(([v, l]) => (
              <option value={v} key={v}>
                {l}
              </option>
            ))}
          </SelectField>
          {kind === 'visitor' && (
            <SelectField
              label="Contato de parceiros"
              name="fejef-share"
              value={filters.share}
              onChange={(e: any) => filter('share', e.target.value)}
            >
              <option value="">Todos</option>
              <option value="1">Autorizado no formulário</option>
              <option value="0">Não autorizado / revogado</option>
            </SelectField>
          )}
          <Field
            label="Cadastro a partir de"
            name="from"
            type="date"
            required={false}
            value={filters.from}
            onChange={(e: any) => filter('from', e.target.value)}
          />
          <Field
            label="Cadastro até"
            name="to"
            type="date"
            required={false}
            value={filters.to}
            onChange={(e: any) => filter('to', e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="outline"
            onClick={() => {
              setFilters((f: any) => ({
                ...f,
                q: '',
                school: '',
                city: '',
                district: '',
                area: '',
                shirt: '',
                status: '',
                share: '',
                from: '',
                to: '',
                page: 1,
              }));
            }}
          >
            Limpar filtros
          </Button>
          <Button variant="outline" onClick={() => refresh((n) => n + 1)}>
            Atualizar lista
          </Button>
          <Button
            variant="outline"
            disabled={
              busy || state.loading || state.refreshing || !!state.refreshError || q !== filters.q
            }
            onClick={() => download('internal')}
          >
            Exportar filtro · uso interno
          </Button>
          {kind === 'visitor' && (
            <Button
              disabled={
                busy || state.loading || state.refreshing || !!state.refreshError || q !== filters.q
              }
              onClick={() => setExporting(true)}
            >
              Exportar para parceiro
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          A exportação interna inclui o endereço. Para instituições, use a exportação de parceiro:
          ela exclui não autorizados, voluntários, menores pendentes e dados além dos contatos
          necessários.
        </p>
      </section>
      {error && <ErrorBox message={error} />}
      <section className="rounded-xl border bg-white p-5">
        {state.loading ? (
          <Busy />
        ) : state.error ? (
          <ErrorBox message={state.error} retry={() => refresh((n) => n + 1)} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table preferencesKey={'fejef:' + kind} className="w-full text-left text-sm">
                <caption className="sr-only">Cadastros da FEJEF filtrados</caption>
                <thead>
                  <tr className="border-b">
                    {[
                      ['name', 'Nome'],
                      ['school', 'Escola'],
                      ['city', 'Cidade'],
                      ...(kind === 'volunteer'
                        ? [
                            ['shirt', 'Camiseta'],
                            ['area', 'Área'],
                          ]
                        : []),
                      ['status', 'Status'],
                      ['created_at', 'Data'],
                    ].map(([k, l]) => (
                      <th
                        key={k}
                        className="px-3 py-4 font-medium"
                        aria-sort={
                          filters.sort === k
                            ? filters.direction === 'asc'
                              ? 'ascending'
                              : 'descending'
                            : 'none'
                        }
                      >
                        <button
                          onClick={() =>
                            setFilters((f: any) => ({
                              ...f,
                              sort: k,
                              direction: f.sort === k && f.direction === 'asc' ? 'desc' : 'asc',
                              page: 1,
                            }))
                          }
                        >
                          {l}{' '}
                          <SortIndicator
                            active={filters.sort === k}
                            direction={filters.direction}
                          />
                        </button>
                      </th>
                    ))}
                    <th className="px-3 py-4">Contato</th>
                    {kind === 'visitor' && <th className="px-3 py-4">Parceiros</th>}
                  </tr>
                </thead>
                <tbody>
                  {state.data.rows.map((r: any) => (
                    <TableRow
                      key={r.id}
                      onOpen={() => setDetail(r)}
                      aria-label={'Abrir detalhes de ' + r.name}
                      className="border-b last:border-0"
                    >
                      <td className="px-3 py-4 font-medium">{r.name}</td>
                      <td className="px-3 py-4">{r.school}</td>
                      <td className="px-3 py-4">{r.city}</td>
                      {kind === 'volunteer' && (
                        <>
                          <td className="px-3 py-4">{r.shirt}</td>
                          <td className="px-3 py-4">{r.area}</td>
                        </>
                      )}
                      <td className="px-3 py-4">{states[r.status]}</td>
                      <td className="whitespace-nowrap px-3 py-4">
                        {r.created_at.replace(/^(\d{4})-(\d{2})-(\d{2})/, '$3/$2/$1')}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4">
                        <Phone value={r.phone} />
                      </td>
                      {kind === 'visitor' && (
                        <td className="px-3 py-4">
                          {!Number(r.share_consent)
                            ? 'Não autorizado'
                            : r.age_group !== 'adult' && !Number(r.guardian_verified)
                              ? 'Conferência pendente'
                              : 'Autorizado'}
                        </td>
                      )}
                    </TableRow>
                  ))}
                </tbody>
              </Table>
              {!state.data.rows.length && (
                <p className="py-12 text-center text-sm text-muted-foreground">
                  Nenhum cadastro com estes filtros.
                </p>
              )}
            </div>
            <div className="mt-5">
              <Pager
                page={state.data.page}
                pages={state.data.pages}
                total={state.data.filtered}
                onPage={(page: number) => setFilters((f: any) => ({ ...f, page }))}
              />
            </div>
          </>
        )}
      </section>
      {detail && (
        <FejefDetail
          row={detail}
          onClose={() => setDetail(null)}
          onSaved={(message: string) => {
            notify(message);
            setDetail(null);
            refresh((n) => n + 1);
          }}
        />
      )}
      {exporting && (
        <Modal
          open
          title="Exportar visitantes para uma instituição"
          description="O arquivo contém apenas contatos elegíveis que autorizaram esta instituição na versão aceita. A geração fica registrada; o sistema não envia o arquivo automaticamente."
          onClose={() => !busy && setExporting(false)}
          busy={busy}
        >
          <SelectField
            label="Instituição destinatária"
            name="partner"
            required
            value={partner}
            onChange={(e: any) => setPartner(e.target.value)}
          >
            <option value="">Selecione</option>
            {config.partners.map((n: string) => (
              <option key={n}>{n}</option>
            ))}
          </SelectField>
          {!config.partners.length && (
            <p className="text-sm">
              Cadastre os parceiros em Página e inscrições. Autorizações antigas não incluem
              instituições adicionadas depois.
            </p>
          )}
          {error && <ErrorBox message={error} />}
          <Button disabled={busy || !partner} onClick={() => download('partner')}>
            {busy ? 'Gerando…' : 'Gerar arquivo autorizado'}
          </Button>
        </Modal>
      )}
    </div>
  );
}
function FejefDetail({ row: r, onClose, onSaved }: any) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [deleting, setDeleting] = useState(false);
  return (
    <Modal
      open
      title={r.name}
      description={`FEJEF ${r.edition} · ${r.kind === 'volunteer' ? 'Voluntário' : 'Visitante'} · Cadastro #${r.id}`}
      onClose={onClose}
      busy={busy}
    >
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        {[
          ['Escola', r.school],
          ['Telefone', r.phone],
          ['Instagram', r.instagram],
          ['E-mail', r.email || 'Não informado'],
          ['Endereço', `${r.street}, ${r.number} · ${r.district} · ${r.city}`],
          ['Camiseta / área', r.kind === 'volunteer' ? `${r.shirt} · ${r.area}` : 'Não se aplica'],
          [
            'Responsável',
            r.age_group === 'minor'
              ? `${r.guardian_name} · ${r.guardian_phone}`
              : r.age_group === 'adult'
                ? 'Maior de 18 anos (cadastro anterior)'
                : 'Idade não informada no formulário',
          ],
          ['Criado em', r.created_at],
          ['Versão de privacidade', r.policy?.version],
          ['Consentimento registrado em', r.consented_at],
        ].map(([l, v]) => (
          <div key={l} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{l}</dt>
            <dd className="mt-1 break-words">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">
        Parceiros identificados na inscrição: {r.policy?.partners?.join('; ') || 'Nenhum'}. Contato
        de parceiros: {Number(r.share_consent) ? 'autorizado' : 'não autorizado / revogado'}.
      </p>
      <form
        className="space-y-4 border-t pt-5"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError('');
          try {
            const f = new FormData(e.currentTarget);
            f.set('id', r.id);
            f.set('revision', r.revision);
            onSaved((await request(deleting ? 'fejef_delete' : 'fejef_update', f)).message);
          } catch (e: any) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {deleting ? (
          <>
            <p className="text-sm text-rose-700">
              A exclusão remove os dados pessoais da base ativa. Downloads e backups anteriores
              precisam ser tratados separadamente.
            </p>
            <Field label="Digite EXCLUIR para confirmar" name="confirmation" pattern="EXCLUIR" />
          </>
        ) : (
          <>
            <SelectField label="Status da participação" name="status" defaultValue={r.status}>
              {Object.entries(states).map(([v, l]) => (
                <option value={v} key={v}>
                  {l}
                </option>
              ))}
            </SelectField>
            {Number(r.share_consent) === 1 && (
              <label className="flex gap-3 text-sm">
                <input type="checkbox" name="revoke_share" value="1" />
                Revogar autorização de contato de parceiros a pedido do participante / responsável.
              </label>
            )}
            {r.age_group !== 'adult' && !Number(r.guardian_verified) && (
              <div className="space-y-3 rounded-xl border bg-amber-50 p-4">
                <p className="text-sm">
                  Confira a maioridade ou a autorização do responsável antes de liberar o contato
                  para parceiros. O participante está bloqueado na exportação para parceiros.
                </p>
                <label className="flex gap-3 text-sm">
                  <input type="checkbox" name="verify_guardian" value="1" />
                  {r.age_group === 'minor'
                    ? 'Registrar conferência da autorização do responsável.'
                    : 'Registrar conferência da maioridade ou da autorização do responsável.'}
                </label>
                <label className="flex gap-3 text-sm">
                  <input type="checkbox" name="guardian_evidence" value="1" />
                  {r.age_group === 'minor'
                    ? 'Conferi a identidade e a autorização do responsável fora deste formulário.'
                    : 'Conferi a maioridade ou a autorização do responsável fora deste formulário.'}
                </label>
              </div>
            )}
          </>
        )}
        {error && <ErrorBox message={error} />}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={busy} variant={deleting ? 'destructive' : 'default'}>
            {busy ? 'Salvando…' : deleting ? 'Excluir cadastro' : 'Salvar alterações'}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => {
              setDeleting(!deleting);
              setError('');
            }}
          >
            {deleting ? 'Cancelar exclusão' : 'Excluir cadastro'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
