import { PanelSelect } from '@/components/ui/panel-select';
import { PublicLayoutFields } from './public-layout-editor';
import { FejefAdmin } from './fejef-admin';
import React, { useEffect, useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Block, QueryView } from './admin-kit';
import { ErrorBox, useQuery } from './shared';
import { ContentFields, ContentEditor } from './content-editors';
import { useUnsaved } from './unsaved';
import { PublicConfirmation } from '../public-forms';
import { request, season } from '@/lib/api';
export function PageEditor(props: any) {
  const key = new URLSearchParams(location.search).get('conteudo');
  return key === 'index' || key === 'inicio' ? (
    <ContentEditor mode="home-editor" {...props} />
  ) : key?.startsWith('fejef') ? (
    <FejefAdmin {...props} />
  ) : (
    <PageContentEditor {...props} />
  );
}
function PageContentEditor({ notify }: any) {
  const key = new URLSearchParams(location.search).get('conteudo') || 'inscricao',
    state = useQuery('page_editor_get', { key }),
    [draft, setDraft] = useState<any>(null),
    [revision, setRevision] = useState(''),
    [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [tab, setTab] = useState(
      new URLSearchParams(location.search).has('layout') ? 'layout' : 'page',
    ),
    [preview, setPreview] = useState(false),
    [grade, setGrade] = useState('9');
  useEffect(() => {
    if (state.data) {
      setDraft(state.data);
      setRevision(state.data.revision);
      setDirty(false);
    }
  }, [state.data]);
  useUnsaved(dirty);
  const update = (patch: any) => {
    setDraft((d: any) => ({ ...d, ...patch }));
    setDirty(true);
  };
  async function save() {
    setBusy(true);
    setError('');
    try {
      const r = await request('page_editor_save', { key, revision, data: JSON.stringify(draft) });
      setRevision(r.revision);
      setDirty(false);
      notify(r.message);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const tabs = [
    ['page', '1. Informações gerais'],
    ['content', '2. Textos e imagens'],
    ['layout', '3. Seções e boxes'],
    ...(draft?.terms !== null || key === 'convidados-publico' ? [['conditions', 'Condições']] : []),
    ...(draft?.popup ? [['popup', 'Pop-up de confirmação']] : []),
  ];
  return (
    <QueryView state={state}>
      {() =>
        draft && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4">
              <div>
                <h2 className="font-semibold">{draft.title}</h2>
                <p role="status" className="mt-1 text-xs text-muted-foreground">
                  {dirty ? 'Há alterações não salvas.' : 'Todas as alterações estão salvas.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline">
                  <a href={'paginas.php?season=' + season}>Voltar às páginas</a>
                </Button>
                <Button asChild variant="outline">
                  <a href={key + '?season=' + season} target="_blank" rel="noopener">
                    Abrir página salva
                  </a>
                </Button>
              </div>
            </div>
            {error && <ErrorBox message={error} />}
            <p className="rounded-xl bg-sky-50 p-4 text-sm leading-relaxed">
              {key === 'formatura'
                ? 'Esta página começa pelas opções de aluno e responsável, seguidas pelos acessos de convidados e fotos. As informações da formatura ficam sempre visíveis.'
                : ['inscricao', 'autorizacao', 'contratacao'].includes(key)
                  ? 'As informações aparecem abertas antes do formulário. Condições obrigatórias e consentimentos continuam no preenchimento.'
                  : 'Mantenha a apresentação breve; condições obrigatórias e consentimentos continuam no preenchimento.'}{' '}
              Escolha um assunto abaixo, faça os ajustes e use{' '}
              <strong>Salvar página completa</strong>. Trocar de assunto mantém suas alterações.
            </p>
            <nav className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3" aria-label="Partes do editor">
              {tabs.map(([id, label]) => (
                <Button
                  type="button"
                  key={id}
                  variant={tab === id ? 'default' : 'outline'}
                  className="h-auto min-h-12 justify-start whitespace-normal px-4 py-3 text-left"
                  aria-pressed={tab === id}
                  aria-controls="page-editor-fields"
                  onClick={() => setTab(id)}
                >
                  {label}
                </Button>
              ))}
            </nav>
            <fieldset id="page-editor-fields" disabled={busy} className="min-w-0">
              <Block title={tabs.find((t) => t[0] === tab)?.[1]}>
                {tab === 'page' ? (
                  <div className="space-y-4">
                    <label className="block space-y-2 text-sm">
                      Título
                      <Input
                        value={draft.title}
                        maxLength={180}
                        onChange={(e) => update({ title: e.target.value })}
                      />
                    </label>
                    <label className="block space-y-2 text-sm">
                      Apresentação
                      <Textarea
                        value={draft.intro}
                        onChange={(e) => update({ intro: e.target.value })}
                      />
                    </label>
                    {draft.open !== null && (
                      <label className="flex items-center gap-3 text-sm">
                        <input
                          type="checkbox"
                          checked={draft.open}
                          onChange={(e) => update({ open: e.target.checked })}
                        />
                        Interruptor manual ligado (abertura/prazo configurados também governam)
                      </label>
                    )}
                    {draft.form_window?.message && (
                      <p className="text-xs text-muted-foreground">
                        {draft.effective_open ? 'Aberto agora. ' : 'Fechado agora. '}
                        {draft.form_window.message}
                      </p>
                    )}
                  </div>
                ) : tab === 'layout' ? (
                  <PublicLayoutFields
                    pageKey={key}
                    value={draft.layout}
                    onChange={(layout) => update({ layout })}
                  />
                ) : tab === 'content' ? (
                  <GroupedPageContent
                    value={Object.fromEntries(
                      Object.entries(draft.content).filter(
                        ([k]) =>
                          (!draft.popup || !['next_title', 'next_body'].includes(k)) &&
                          (key !== 'formatura' ||
                            ![
                              'form_title',
                              'form_intro',
                              'button',
                              'next_title',
                              'next_body',
                            ].includes(k)),
                      ),
                    )}
                    onChange={(v) => update({ content: { ...draft.content, ...v } })}
                  />
                ) : tab === 'conditions' ? (
                  <div className="space-y-4">
                    {draft.terms !== null && (
                      <label className="block space-y-2 text-sm">
                        Condições e termos desta temporada
                        <Textarea
                          rows={12}
                          value={draft.terms}
                          onChange={(e) => update({ terms: e.target.value })}
                        />
                      </label>
                    )}
                    {key === 'contratacao' && (
                      <>
                        <p className="rounded-lg bg-slate-50 p-4 text-sm">
                          {draft.photo_setup?.active_packages} pacote(s) ativo(s).{' '}
                          <a href="pacotes.php" className="text-sky-700 underline">
                            Gerenciar pacotes de fotos
                          </a>
                        </p>
                        <label className="block space-y-2 text-sm">
                          Vencimento padrão do saldo
                          <Input
                            type="date"
                            value={draft.photo_balance_due || ''}
                            onChange={(e) => update({ photo_balance_due: e.target.value })}
                          />
                        </label>
                      </>
                    )}
                    {key === 'convidados-publico' && (
                      <div className="grid gap-4 sm:grid-cols-2">
                        <label className="space-y-2 text-sm">
                          Preço por convidado extra (R$)
                          <Input
                            type="number"
                            min={0}
                            step="0.01"
                            value={draft.guest_price}
                            onChange={(e) => update({ guest_price: e.target.value })}
                          />
                        </label>
                        <label className="space-y-2 text-sm">
                          Limite de convidados extras
                          <Input
                            type="number"
                            min={1}
                            max={1000}
                            value={draft.max_extra_guests}
                            onChange={(e) => update({ max_extra_guests: e.target.value })}
                          />
                        </label>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-5">
                    <p className="text-sm text-muted-foreground">
                      Janela exibida após concluir este formulário. A prévia usa os textos que você
                      está editando, antes de salvar.
                    </p>
                    <ContentFields
                      value={draft.popup}
                      onChange={(v) => update({ popup: v })}
                      names={{
                        title: 'Título do pop-up',
                        message: 'Mensagem de confirmação',
                        button: 'Texto do botão de concluir',
                        next_title: 'Título dos próximos passos',
                        next_body: 'Orientações após o envio',
                        show_group: 'Exibir botão para o grupo correspondente',
                        group_button: 'Texto do botão do grupo',
                      }}
                    />
                    <div className="flex flex-wrap items-end gap-3">
                      <label className="space-y-2 text-sm">
                        Simular série
                        <PanelSelect
                          value={grade}
                          onChange={(e) => setGrade(e.target.value)}
                          className="block h-10 rounded-md border px-3"
                        >
                          <option value="9">9º ano</option>
                          <option value="3">3º ano</option>
                        </PanelSelect>
                      </label>
                      <Button variant="outline" onClick={() => setPreview(true)}>
                        Visualizar pop-up
                      </Button>
                      <Button asChild variant="ghost">
                        <a href="emails.php">Configurar links dos grupos</a>
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Inscrição usa o grupo de alunos; autorização, fotos e convidados usam o grupo
                      de responsáveis. O botão aparece quando há um link cadastrado. Na prévia, o
                      acesso ao grupo fica desativado.
                    </p>
                  </div>
                )}
              </Block>
            </fieldset>
            <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-lg">
              <p className="text-sm text-muted-foreground">
                {dirty ? 'Alterações pendentes nesta página.' : 'Página salva.'}
              </p>
              <Button disabled={busy || !dirty} onClick={save}>
                {busy ? 'Salvando…' : 'Salvar página completa'}
              </Button>
            </div>
            {preview && (
              <PublicConfirmation
                preview
                config={draft.popup}
                context={draft.content}
                result={{
                  message: 'Envio concluído.',
                  group: {
                    url: draft.groups?.[(key === 'inscricao' ? 'alunos_' : 'pais_') + grade],
                    label: 'Acessar grupo da turma',
                  },
                }}
                onClose={() => setPreview(false)}
              />
            )}
          </div>
        )
      }
    </QueryView>
  );
}

function GroupedPageContent({ value, onChange }: any) {
  const groups = [
    ['Abertura da página', ['eyebrow', 'button', 'image', 'image_alt']],
    ['Apresentação do projeto', ['overview_title', 'overview']],
    ['Como funciona', ['steps_title', 'steps']],
    ['Título do formulário', ['form_title', 'form_intro']],
    ['Perguntas frequentes', ['faq_title', 'faq']],
    ['Contato e orientação final', ['whatsapp', 'next_title', 'next_body']],
  ] as const;
  return (
    <div className="space-y-4">
      {groups.map(([title, keys], i) => {
        const fields = Object.fromEntries(
          Object.entries(value).filter(([k]) => (keys as readonly string[]).includes(k)),
        );
        return Object.keys(fields).length > 0 ? (
          <details key={title} open={i === 0} className="rounded-xl border p-4 sm:p-5">
            <summary className="cursor-pointer font-semibold">{title}</summary>
            <div className="mt-5">
              <ContentFields value={fields} onChange={(v) => onChange({ ...value, ...v })} />
            </div>
          </details>
        ) : null;
      })}
    </div>
  );
}
