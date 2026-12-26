import { PanelSelect } from '@/components/ui/panel-select';
import { confirmAction } from '@/components/confirmation';
import { StudyBank } from './study-bank';
import React, { useEffect, useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Block, QueryView } from './admin-kit';
import { ErrorBox, useQuery } from './shared';
import { useUnsaved } from './unsaved';
import { request } from '@/lib/api';
import { StudyContent, Question } from '@/lib/study';
import seed from '../study-seed.json';
function uid(prefix: string) {
  return prefix + '-' + crypto.randomUUID().slice(0, 8);
}
function question(): Question {
  return {
    id: uid('questao'),
    prompt: 'Nova questão',
    options: ['Alternativa A', 'Alternativa B', 'Alternativa C', 'Alternativa D'],
    answer: 0,
    explanation: 'Explique por que a resposta está correta.',
  };
}
function EditText({ label, value, onChange, large = false, ...props }: any) {
  return (
    <label className="block space-y-2 text-sm">
      {label}
      {large ? (
        <Textarea rows={4} value={value} onChange={(e) => onChange(e.target.value)} {...props} />
      ) : (
        <Input value={value} onChange={(e) => onChange(e.target.value)} {...props} />
      )}
    </label>
  );
}
function Questions({ rows, onChange, quick = false }: any) {
  return (
    <div className="space-y-4">
      {rows.map((q, i) => (
        <details key={q.id} className="rounded-xl border bg-card p-4">
          <summary className="cursor-pointer text-sm font-semibold">
            {i + 1}. {q.prompt}
          </summary>
          <div className="mt-5 space-y-4">
            <EditText
              label="Enunciado"
              large
              maxLength={3000}
              value={q.prompt}
              onChange={(v) => onChange(rows.map((r, j) => (j === i ? { ...q, prompt: v } : r)))}
            />
            {q.options.map((option, n) => (
              <EditText
                key={n}
                label={'Alternativa ' + String.fromCharCode(65 + n)}
                value={option}
                maxLength={800}
                onChange={(v) =>
                  onChange(
                    rows.map((r, j) =>
                      j === i ? { ...q, options: q.options.map((o, k) => (k === n ? v : o)) } : r,
                    ),
                  )
                }
              />
            ))}
            <label className="block space-y-2 text-sm">
              Resposta correta
              <PanelSelect
                value={q.answer}
                onChange={(e) =>
                  onChange(
                    rows.map((r, j) => (j === i ? { ...q, answer: Number(e.target.value) } : r)),
                  )
                }
              >
                {q.options.map((o, n) => (
                  <option key={n} value={n}>
                    {String.fromCharCode(65 + n)} · {o}
                  </option>
                ))}
              </PanelSelect>
            </label>
            {!quick && (
              <EditText
                label="Explicação da resposta"
                large
                maxLength={3000}
                value={q.explanation || ''}
                onChange={(v) =>
                  onChange(rows.map((r, j) => (j === i ? { ...q, explanation: v } : r)))
                }
              />
            )}
            <div className="flex flex-wrap gap-2">
              {[-1, 1].map((delta) => (
                <Button
                  key={delta}
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={i + delta < 0 || i + delta >= rows.length}
                  onClick={() => {
                    const n = [...rows];
                    [n[i], n[i + delta]] = [n[i + delta], n[i]];
                    onChange(n);
                  }}
                >
                  {delta < 0 ? 'Subir' : 'Descer'}
                </Button>
              ))}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={rows.length <= 1}
                onClick={async () => {
                  if (await confirmAction('Remover esta questão do conteúdo público?'))
                    onChange(rows.filter((_, j) => j !== i));
                }}
              >
                Remover questão
              </Button>
            </div>
          </div>
        </details>
      ))}
      <Button
        type="button"
        variant="outline"
        disabled={rows.length >= 50}
        onClick={() => {
          const q = question();
          if (quick) delete q.explanation;
          onChange([...rows, q]);
        }}
      >
        Adicionar questão
      </Button>
    </div>
  );
}
export function UniversityAdmin({ notify }: any) {
  const state = useQuery('university_admin'),
    [draft, setDraft] = useState<any>(null),
    [revision, setRevision] = useState(''),
    [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [tab, setTab] = useState(
      new URLSearchParams(location.search).has('bank_status') ? 'bank' : 'general',
    );
  useEffect(() => {
    if (state.data) {
      setDraft({
        ...state.data.config,
        content: state.data.config.content || structuredClone(seed),
      });
      setRevision(state.data.revision);
      setDirty(false);
    }
  }, [state.data]);
  useUnsaved(dirty);
  function update(patch: any) {
    setDraft((d: any) => ({ ...d, ...patch }));
    setDirty(true);
  }
  function bank(patch: Partial<StudyContent>) {
    update({ content: { ...draft.content, ...patch } });
  }
  async function save() {
    setBusy(true);
    setError('');
    try {
      const payload = {
        ...draft,
        content: {
          ...draft.content,
          essays: draft.content.essays.map((t) => ({
            ...t,
            references: t.references.map((v) => v.trim()).filter(Boolean),
          })),
        },
      };
      const r = await request('university_save', { revision, data: JSON.stringify(payload) });
      setRevision(r.revision);
      setDirty(false);
      notify(r.message);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (tab === 'bank')
    return (
      <div className="space-y-5">
        <Button variant="outline" onClick={() => setTab('general')}>
          ← Voltar à apresentação e trilhas
        </Button>
        <StudyBank notify={notify} />
      </div>
    );
  return (
    <QueryView state={state}>
      {() =>
        draft && (
          <div className="space-y-5">
            <Block title="Ferramenta de estudos">
              <p className="text-sm text-muted-foreground">
                Conteúdo independente das temporadas de formatura. O progresso de cada estudante
                fica no navegador dele; este painel não coleta respostas, textos ou uma lista de
                estudantes.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button variant="outline" onClick={() => setTab('bank')}>
                  Central de Conteúdo · importar e revisar
                </Button>
                <Button disabled={busy || !dirty} onClick={save}>
                  {busy ? 'Salvando…' : 'Salvar e publicar ferramenta'}
                </Button>
                <Button asChild variant="outline">
                  <a href="universitarios.php" target="_blank" rel="noopener">
                    Abrir ferramenta salva
                  </a>
                </Button>
                <Button
                  variant="outline"
                  onClick={() =>
                    navigator.clipboard
                      .writeText(new URL('universitarios.php', location.href).href)
                      .then(() => notify('Link da ferramenta copiado.'))
                      .catch(() => notify('Abra a ferramenta e copie o endereço.', true))
                  }
                >
                  Copiar link público
                </Button>
              </div>
              <p role="status" className="text-xs text-muted-foreground">
                {dirty ? 'Há alterações não salvas.' : 'Conteúdo carregado e salvo.'}
              </p>
              {error && <ErrorBox message={error} />}
            </Block>
            <div className="flex flex-wrap gap-2" aria-label="Editor da área universitária">
              {[
                ['general', 'Apresentação'],
                ['trail', 'Trilhas e questões'],
                ['quick', 'Desafio relâmpago'],
                ['essays', 'Temas de escrita'],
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
            <fieldset disabled={busy} className="min-w-0">
              <Block
                title={
                  tab === 'general'
                    ? 'Apresentação e acesso'
                    : tab === 'trail'
                      ? 'Trilhas de estudo'
                      : tab === 'quick'
                        ? 'Questões do desafio de 60 segundos'
                        : 'Temas de escrita'
                }
              >
                {tab === 'general' ? (
                  <div className="space-y-5">
                    <label className="flex items-center gap-3 text-sm">
                      <input
                        type="checkbox"
                        checked={draft.enabled}
                        onChange={(e) => update({ enabled: e.target.checked })}
                      />
                      Ferramenta aberta ao público e com acesso na home
                    </label>
                    <EditText
                      label="Nome da ferramenta"
                      maxLength={100}
                      value={draft.title}
                      onChange={(v) => update({ title: v })}
                    />
                    <EditText
                      label="Apresentação"
                      large
                      maxLength={1500}
                      value={draft.intro}
                      onChange={(v) => update({ intro: v })}
                    />
                    <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                      A base enviada é voltada a ENEM e vestibulares. Você pode adaptá-la para
                      disciplinas universitárias neste editor. São exercícios de prática; evite
                      atribuir questões a uma banca sem conferir a fonte. A redação é um espaço de
                      escrita pessoal, sem correção automática.
                    </p>
                  </div>
                ) : tab === 'trail' ? (
                  <div className="space-y-4">
                    <p className="text-sm text-muted-foreground">
                      A ordem das etapas define o desbloqueio. Mantenha os conteúdos das etapas
                      existentes quando quiser preservar a coerência do progresso dos estudantes.
                    </p>
                    {draft.content.stages.map((stage, i) => (
                      <details key={stage.id} className="rounded-xl border p-4">
                        <summary className="cursor-pointer font-semibold">
                          {i + 1}. {stage.title} · {stage.questions.length} questões
                        </summary>
                        <div className="mt-5 space-y-5">
                          <EditText
                            label="Nome da etapa"
                            maxLength={180}
                            value={stage.title}
                            onChange={(v) =>
                              bank({
                                stages: draft.content.stages.map((s, j) =>
                                  j === i ? { ...s, title: v } : s,
                                ),
                              })
                            }
                          />
                          <EditText
                            label="Área de conhecimento"
                            maxLength={80}
                            value={stage.area}
                            onChange={(v) =>
                              bank({
                                stages: draft.content.stages.map((s, j) =>
                                  j === i ? { ...s, area: v } : s,
                                ),
                              })
                            }
                          />
                          <div className="grid gap-3 sm:grid-cols-2">
                            {[
                              ['xp', 'XP na primeira conclusão'],
                              ['coins', 'Moedas na primeira conclusão'],
                            ].map(([k, label]) => (
                              <EditText
                                key={k}
                                label={label}
                                type="number"
                                min={0}
                                max={1000}
                                value={stage[k]}
                                onChange={(v) =>
                                  bank({
                                    stages: draft.content.stages.map((s, j) =>
                                      j === i ? { ...s, [k]: Number(v) } : s,
                                    ),
                                  })
                                }
                              />
                            ))}
                          </div>
                          <Questions
                            rows={stage.questions}
                            onChange={(questions) =>
                              bank({
                                stages: draft.content.stages.map((s, j) =>
                                  j === i ? { ...s, questions } : s,
                                ),
                              })
                            }
                          />
                          <div className="flex flex-wrap gap-2">
                            {[-1, 1].map((delta) => (
                              <Button
                                key={delta}
                                variant="outline"
                                disabled={i + delta < 0 || i + delta >= draft.content.stages.length}
                                onClick={() => {
                                  const n = [...draft.content.stages];
                                  [n[i], n[i + delta]] = [n[i + delta], n[i]];
                                  bank({ stages: n });
                                }}
                              >
                                {delta < 0 ? 'Subir etapa' : 'Descer etapa'}
                              </Button>
                            ))}
                            <Button
                              variant="ghost"
                              disabled={draft.content.stages.length <= 1}
                              onClick={async () => {
                                if (
                                  await confirmAction(
                                    'Remover esta etapa e suas questões do conteúdo público?',
                                  )
                                )
                                  bank({ stages: draft.content.stages.filter((_, j) => j !== i) });
                              }}
                            >
                              Remover etapa
                            </Button>
                          </div>
                        </div>
                      </details>
                    ))}
                    <Button
                      variant="outline"
                      disabled={draft.content.stages.length >= 20}
                      onClick={() =>
                        bank({
                          stages: [
                            ...draft.content.stages,
                            {
                              id: uid('etapa'),
                              title: 'Nova etapa',
                              area: 'Conhecimentos gerais',
                              xp: 60,
                              coins: 25,
                              questions: [question()],
                            },
                          ],
                        })
                      }
                    >
                      Adicionar etapa
                    </Button>
                  </div>
                ) : tab === 'quick' ? (
                  <Questions
                    quick
                    rows={draft.content.quick}
                    onChange={(quick) => bank({ quick })}
                  />
                ) : (
                  <div className="space-y-5">
                    {draft.content.essays.map((t, i) => (
                      <details key={t.id} className="rounded-xl border p-4">
                        <summary className="cursor-pointer font-semibold">{t.title}</summary>
                        <div className="mt-5 space-y-4">
                          <EditText
                            label="Tema de escrita"
                            maxLength={180}
                            value={t.title}
                            onChange={(v) =>
                              bank({
                                essays: draft.content.essays.map((t, j) =>
                                  j === i ? { ...t, title: v } : t,
                                ),
                              })
                            }
                          />
                          <EditText
                            label="Repertórios para pesquisar · um por linha, até oito"
                            large
                            value={t.references.join('\n')}
                            onChange={(v) =>
                              bank({
                                essays: draft.content.essays.map((t, j) =>
                                  j === i ? { ...t, references: v.split('\n') } : t,
                                ),
                              })
                            }
                          />
                          <Button
                            variant="ghost"
                            disabled={draft.content.essays.length <= 1}
                            onClick={async () => {
                              if (await confirmAction('Remover este tema do conteúdo público?'))
                                bank({ essays: draft.content.essays.filter((_, j) => j !== i) });
                            }}
                          >
                            Remover tema
                          </Button>
                        </div>
                      </details>
                    ))}
                    <Button
                      variant="outline"
                      disabled={draft.content.essays.length >= 20}
                      onClick={() =>
                        bank({
                          essays: [
                            ...draft.content.essays,
                            { id: uid('tema'), title: 'Novo tema de escrita', references: [] },
                          ],
                        })
                      }
                    >
                      Adicionar tema
                    </Button>
                  </div>
                )}
              </Block>
            </fieldset>
            <div className="flex justify-end">
              <Button disabled={busy || !dirty} onClick={save}>
                {busy ? 'Salvando…' : 'Salvar e publicar ferramenta'}
              </Button>
            </div>
          </div>
        )
      }
    </QueryView>
  );
}
