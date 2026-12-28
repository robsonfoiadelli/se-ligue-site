import { confirmAction } from '@/components/confirmation';
import { PublicLayoutFields } from './public-layout-editor';
import { useUnsaved } from './unsaved';
import React, { useEffect, useState } from 'react';
import labels from '../editor-labels.json';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Block, Grid, QueryView, ActionForm, F } from './admin-kit';
import { useQuery, ErrorBox } from './shared';
import { request, date, season, boot } from '@/lib/api';
const itemTemplates: any = {
  nav: { label: 'Novo item', href: 'inscricao.php' },
  values: { number: '', title: 'Novo destaque', text: '' },
  gallery: { src: '', alt: '', caption: '' },
  steps: { title: 'Nova etapa', body: '' },
  faq: { question: 'Nova pergunta', answer: '' },
};
export function ContentFields({
  value,
  onChange,
  names = {},
  path = '',
  media = false,
  onUploading = () => {},
}: any) {
  const label = (key: string) => names[key] || (labels as any)[key] || key.replaceAll('_', ' ');
  if (Array.isArray(value)) {
    const kind = path.split('.').at(-1)!;
    return (
      <div className="space-y-4">
        {value.map((v, i) => (
          <fieldset key={i} className="space-y-3 rounded-xl border p-4">
            <legend className="px-1 text-sm">
              {label(kind)} {i + 1}
            </legend>
            <div className="flex flex-wrap gap-2">
              {[-1, 1].map((delta) => (
                <Button
                  key={delta}
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={i + delta < 0 || i + delta >= value.length}
                  onClick={() => {
                    const n = [...value];
                    [n[i], n[i + delta]] = [n[i + delta], n[i]];
                    onChange(n);
                  }}
                >
                  {delta < 0 ? '↑ Subir' : '↓ Descer'}
                </Button>
              ))}
              {kind !== 'section_order' && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => onChange(value.filter((_, n) => n !== i))}
                >
                  Remover
                </Button>
              )}
            </div>
            {kind === 'section_order' ? (
              <p>
                {{
                  video: 'Vídeo',
                  impact: 'Apresentação',
                  values: 'Destaques',
                  gallery: 'Galeria',
                  cta: 'Formaturas',
                }[v] || v}
              </p>
            ) : (
              <ContentFields
                value={v}
                onChange={(x) => onChange(value.map((v, n) => (n === i ? x : v)))}
                names={names}
                path={path + '.' + i}
                media={media}
                onUploading={onUploading}
              />
            )}
          </fieldset>
        ))}
        {itemTemplates[kind] && (
          <Button
            type="button"
            variant="outline"
            disabled={value.length >= ({ nav: 6, values: 6, gallery: 24 }[kind] || 8)}
            onClick={() => onChange([...value, { ...itemTemplates[kind] }])}
          >
            Adicionar {label(kind)}
          </Button>
        )}
      </div>
    );
  }
  if (value && typeof value === 'object')
    return (
      <div className="space-y-4">
        {Object.entries(value)
          .filter(([k]) => !['label', 'gallery_fejef_version'].includes(k))
          .map(([k, v]) => (
            <div key={k} className="space-y-2">
              {v && typeof v === 'object' ? (
                <details
                  className="rounded-lg border p-4"
                  open={path === '' && Object.keys(value).length < 5}
                >
                  <summary className="cursor-pointer font-semibold">{label(k)}</summary>
                  <div className="mt-4">
                    <ContentFields
                      value={v}
                      onChange={(x) => onChange({ ...value, [k]: x })}
                      names={names}
                      path={path ? path + '.' + k : k}
                      media={media}
                      onUploading={onUploading}
                    />
                  </div>
                </details>
              ) : typeof v === 'boolean' ||
                (typeof v === 'number' && [0, 1].includes(v) && path === 'sections') ? (
                <label className="flex items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={!!v}
                    onChange={(e) => onChange({ ...value, [k]: e.target.checked })}
                  />
                  {label(k)}
                </label>
              ) : (
                <>
                  <label className="block space-y-2 text-sm">
                    <span>{label(k)}</span>
                    {typeof v === 'string' &&
                    (v.length > 180 ||
                      /body|text|intro|overview|description|answer|terms|message/.test(k)) ? (
                      <Textarea
                        rows={4}
                        value={v}
                        onChange={(e) => onChange({ ...value, [k]: e.target.value })}
                      />
                    ) : (
                      <Input
                        type={
                          typeof v === 'number'
                            ? 'number'
                            : /^#[a-f0-9]{6}$/i.test(String(v))
                              ? 'color'
                              : 'text'
                        }
                        value={typeof v === 'number' ? v : String(v ?? '')}
                        onChange={(e) =>
                          onChange({
                            ...value,
                            [k]: typeof v === 'number' ? Number(e.target.value) : e.target.value,
                          })
                        }
                      />
                    )}
                  </label>
                  {media &&
                    /^(logo|favicon|share_image|video_poster|impact_image|image|src)$/.test(k) && (
                      <div className="space-y-2">
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const input = e.currentTarget;
                            input.disabled = true;
                            onUploading(1);
                            try {
                              const form = new FormData();
                              form.set('image', f);
                              const r = await request('home_upload', form);
                              onChange({ ...value, [k]: r.url });
                            } catch (err: any) {
                              alert(err.message);
                            } finally {
                              input.disabled = false;
                              input.value = '';
                              onUploading(-1);
                            }
                          }}
                        />
                        {!!v && (
                          <img
                            src={String(v)}
                            alt="Prévia"
                            className="max-h-40 max-w-full rounded-lg object-contain"
                          />
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => onChange({ ...value, [k]: '' })}
                        >
                          Remover imagem deste campo
                        </Button>
                      </div>
                    )}
                </>
              )}
            </div>
          ))}
      </div>
    );
  return <Input value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
}
export function ContentEditor({ mode, notify }: any) {
  const [version, refresh] = useState(0),
    [data, setData] = useState<any>(null),
    [revision, setRevision] = useState(''),
    [published, setPublished] = useState(''),
    [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    [reviewed, setReviewed] = useState(false),
    [error, setError] = useState(''),
    [uploads, setUploads] = useState(0);
  const key = new URLSearchParams(location.search).get('conteudo') || 'inscricao',
    action =
      mode === 'home-editor'
        ? 'home_get'
        : mode === 'legal-editor'
          ? 'legal_admin'
          : 'public_content_get',
    state = useQuery(action, mode === 'page-editor' ? { key } : {}, false, version),
    history = useQuery(
      mode === 'home-editor' ? 'home_versions' : 'legal_history',
      {},
      false,
      version,
      mode !== 'page-editor',
    );
  useEffect(() => {
    if (!state.data) return;
    const d = state.data;
    setData(
      mode === 'home-editor'
        ? d.content
        : mode === 'legal-editor'
          ? d.draft
          : { title: d.title, intro: d.intro, ...d.content },
    );
    setRevision(d.revision);
    setPublished(d.published_revision || d.published?.version || '');
    setDirty(false);
    setReviewed(false);
  }, [state.data]);
  useUnsaved(dirty || !!uploads);
  async function save(publish = false) {
    if (busy || uploads) return;
    if (publish && mode === 'legal-editor' && !reviewed) {
      setError('Confira os documentos e marque a revisão.');
      return;
    }
    if (
      publish &&
      !(await confirmAction('Publicar este conteúdo para os visitantes e novos formulários?'))
    )
      return;
    setBusy(true);
    setError('');
    try {
      let rev = revision,
        pub = published;
      if (dirty || !publish) {
        const body: any = {
          revision: rev,
          content: JSON.stringify(
            mode === 'page-editor'
              ? Object.fromEntries(
                  Object.entries(data).filter(([k]) => !['title', 'intro'].includes(k)),
                )
              : data,
          ),
        };
        if (mode === 'page-editor')
          Object.assign(body, { key, title: data.title, intro: data.intro });
        const r = await request(
          mode === 'home-editor'
            ? 'home_draft_save'
            : mode === 'legal-editor'
              ? 'legal_save'
              : 'public_content_save',
          body,
        );
        rev = r.revision;
        pub = r.published_revision || r.published_version || pub;
        setRevision(rev);
        setPublished(pub);
        setDirty(false);
        notify(r.message);
      }
      if (publish) {
        const r = await request(mode === 'home-editor' ? 'home_publish' : 'legal_publish', {
          revision: rev,
          ...(mode === 'home-editor'
            ? { published_revision: pub }
            : { published_version: pub, reviewed: '1' }),
        });
        setRevision(r.revision);
        setPublished(r.published_revision || r.published_version);
        setReviewed(false);
        notify(r.message);
      }
      refresh((v) => v + 1);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      <Block
        title={
          mode === 'home-editor'
            ? 'Conteúdo da home'
            : mode === 'legal-editor'
              ? 'Privacidade e termos'
              : 'Conteúdo da página pública'
        }
      >
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy || !!uploads || !data} onClick={() => save(false)}>
            {mode === 'page-editor' ? 'Salvar e publicar conteúdo' : 'Salvar rascunho'}
          </Button>
          {mode !== 'page-editor' && (
            <Button
              variant="outline"
              disabled={busy || !!uploads || !data}
              onClick={() => save(true)}
            >
              Publicar
            </Button>
          )}
          <Button asChild variant="outline">
            <a
              target="_blank"
              rel="noopener"
              href={
                mode === 'home-editor'
                  ? 'home-preview.php'
                  : mode === 'legal-editor'
                    ? 'privacidade.php?preview=1'
                    : key + '.php?season=' + season
              }
            >
              Abrir prévia salva
            </a>
          </Button>
        </div>
        <p role="status" className="text-xs text-muted-foreground">
          {uploads
            ? 'Enviando imagem…'
            : busy
              ? 'Processando…'
              : dirty
                ? 'Há alterações não salvas.'
                : 'Conteúdo carregado.'}
        </p>
        {mode === 'legal-editor' && (
          <label className="flex gap-2 text-sm">
            <input
              type="checkbox"
              checked={reviewed}
              onChange={(e) => setReviewed(e.target.checked)}
            />
            Conferi a identificação, os contatos e os textos antes de publicar.
          </label>
        )}
        {error && <ErrorBox message={error} />}
        <QueryView state={state}>
          {() =>
            data && (
              <fieldset disabled={busy || !!uploads}>
                {mode === 'home-editor' ? (
                  <HomeEditorGroups
                    data={data}
                    names={state.data?.fields || {}}
                    onChange={(v) => {
                      setData(v);
                      setDirty(true);
                    }}
                    onUploading={(n) => setUploads((v) => v + n)}
                  />
                ) : (
                  <ContentFields
                    value={data}
                    onChange={(v) => {
                      setData(v);
                      setDirty(true);
                      setReviewed(false);
                    }}
                    names={state.data?.fields || {}}
                    onUploading={(n) => setUploads((v) => v + n)}
                  />
                )}
              </fieldset>
            )
          }
        </QueryView>
      </Block>
      {mode !== 'page-editor' && (
        <Block title="Histórico de versões">
          <QueryView state={history}>
            {(d) => (
              <Grid
                rows={d.versions}
                columns={[
                  [mode === 'home-editor' ? 'created_at' : 'published_at', 'Data', date],
                  ['user_name', 'Usuário'],
                  [mode === 'home-editor' ? 'kind' : 'version', 'Versão'],
                ]}
                actions={(v) => (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy || !!uploads}
                    onClick={async () => {
                      if (
                        dirty &&
                        !(await confirmAction(
                          'Substituir as alterações não salvas por esta versão?',
                        ))
                      )
                        return;
                      setBusy(true);
                      try {
                        await request(mode === 'home-editor' ? 'home_restore' : 'legal_restore', {
                          revision,
                          ...(mode === 'home-editor'
                            ? { version_id: v.id }
                            : { version: v.version }),
                        });
                        refresh((n) => n + 1);
                        notify('Versão recuperada como rascunho. Confira antes de publicar.');
                      } catch (e: any) {
                        setError(e.message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Recuperar como rascunho
                  </Button>
                )}
              />
            )}
          </QueryView>
        </Block>
      )}
    </div>
  );
}
export function PublicPages({ notify }: any) {
  const state = useQuery('page_admin'),
    [name, setName] = useState(boot.siteName || ''),
    [busy, setBusy] = useState(false);
  return (
    <div className="space-y-5">
      <Block title="Identificação da temporada">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              notify((await request('season_name_save', { site_name: name })).message);
            } catch (e: any) {
              notify(e.message, true);
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="flex-1 space-y-2 text-sm">
            Nome da temporada
            <Input
              required
              maxLength={180}
              placeholder="Digite para alterar o nome"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <Button disabled={busy || !name.trim()}>Salvar nome</Button>
        </form>
      </Block>
      <Block title="Páginas e formulários">
        <p className="text-sm text-muted-foreground">
          Edite título, conteúdo, abertura, condições e confirmação no mesmo lugar.
        </p>
        <QueryView state={state}>
          {(d) => (
            <div className="grid gap-4 md:grid-cols-2">
              {d.pages.map((p) => (
                <article key={p.key} className="flex flex-col gap-4 rounded-xl border p-5">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-semibold">{p.title}</h3>
                    {p.open !== null && (
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs">
                        {(p.effective_open ?? p.open) ? 'Aberto' : 'Fechado'}
                        {p.form_window && p.open !== p.effective_open
                          ? p.form_window.state === 'not_yet_open'
                            ? ' · aguardando abertura'
                            : p.form_window.state === 'deadline_passed'
                              ? ' · prazo encerrado'
                              : ''
                          : ''}
                      </span>
                    )}
                  </div>
                  <p className="flex-1 text-sm text-muted-foreground">{p.intro}</p>
                  {p.key === 'contratacao' && d.photo_setup && (
                    <p className="text-xs text-muted-foreground">
                      {d.photo_setup.active_packages} pacote(s) ativo(s) ·{' '}
                      {d.photo_setup.terms_ready
                        ? 'Condições revisadas'
                        : 'Revise as condições no editor'}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button asChild>
                      <a
                        href={
                          p.key === 'inicio'
                            ? 'home.php'
                            : 'paginas.php?conteudo=' + p.key + '&season=' + season
                        }
                      >
                        Editar página
                      </a>
                    </Button>
                    <Button asChild variant="outline">
                      <a href={p.url + '?season=' + season} target="_blank" rel="noopener">
                        Abrir página
                      </a>
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() =>
                        navigator.clipboard
                          .writeText(new URL(p.url + '?season=' + season, location.href).href)
                          .then(() => notify('Link copiado.'))
                          .catch(() => notify('Copie o endereço da página.', true))
                      }
                    >
                      Copiar link
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </QueryView>
      </Block>
    </div>
  );
}

function HomeEditorGroups({ data, names, onChange, onUploading }: any) {
  const groups: [string, (k: string) => boolean][] = [
    ['1. Apresentação e projetos', (k) => k.startsWith('institutional_')],
    ['2. Fotos do topo e galeria justificada', (k) => k.startsWith('gallery')],
    [
      '3. Conteúdo extra da página de Formaturas',
      (k) => /^(video|impact|values|cta|section_order)/.test(k),
    ],
    [
      '4. Identidade, rodapé e contatos',
      (k) =>
        !/^(institutional_|gallery|video|impact|values|cta|section_order|sections|public_layout|nav)/.test(
          k,
        ),
    ],
  ];
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Edite um grupo por vez. Salve o rascunho para conferir e use Publicar quando estiver pronto.
        A home tem topo com colagem, projetos, história expansível, galeria e contato. As fotos do
        topo vêm da galeria (FEJEF em destaque). O AprovaQuest aparece uma única vez, nos projetos.
        A seção 3 alimenta somente a página de Formaturas. Os textos guardados continuam
        preservados.
      </p>
      {groups.map(([title, match], i) => (
        <details key={title} open={i === 0} className="rounded-xl border p-5">
          <summary className="cursor-pointer font-semibold">{title}</summary>
          <div className="mt-5">
            <HomeFieldGroups
              title={title}
              value={Object.fromEntries(Object.entries(data).filter(([k]) => match(k)))}
              onChange={(v) => onChange({ ...data, ...v })}
              names={names}
              onUploading={onUploading}
            />
          </div>
        </details>
      ))}
      <details className="rounded-xl border p-5">
        <summary className="cursor-pointer font-semibold">5. Seções e boxes</summary>
        <div className="mt-5">
          <PublicLayoutFields
            pageKey="index"
            value={data.public_layout}
            onChange={(public_layout) => onChange({ ...data, public_layout })}
          />
        </div>
      </details>
    </div>
  );
}

function HomeFieldGroups({ title, value, onChange, names, onUploading }: any) {
  const groups = title.startsWith('1.')
    ? [
        [
          'Topo do site',
          [
            'institutional_eyebrow',
            'institutional_title',
            'institutional_intro',
            'institutional_button',
          ],
        ],
        ['Nossa história', ['institutional_history_title', 'institutional_history']],
        [
          'Projetos',
          [
            'institutional_projects_title',
            'institutional_fejef_text',
            'institutional_graduation_text',
          ],
        ],
        ['Projeto AprovaQuest (descrição do card)', ['institutional_study_text']],
        ['Contato institucional', ['institutional_contact_text', 'institutional_instagram']],
      ]
    : null;
  return groups ? (
    <div className="space-y-3">
      {groups.map(([label, keys]: any, i: number) => (
        <details key={label} open={i === 0} className="rounded-lg border p-4">
          <summary className="cursor-pointer font-medium">{label}</summary>
          <div className="mt-4">
            <ContentFields
              value={Object.fromEntries(Object.entries(value).filter(([k]) => keys.includes(k)))}
              onChange={(v) => onChange({ ...value, ...v })}
              names={names}
              media
              onUploading={onUploading}
            />
          </div>
        </details>
      ))}
    </div>
  ) : (
    <ContentFields
      value={value}
      onChange={onChange}
      names={names}
      media
      onUploading={onUploading}
    />
  );
}
