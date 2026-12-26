import { PanelSelect } from '@/components/ui/panel-select';
import { confirmAction } from '@/components/confirmation';
import { useUnsaved } from './unsaved';
import React, { useState } from 'react';
import { Button } from './ui/button';
import { Block, Grid, QueryView, ActionForm, F } from './admin-kit';
import { useQuery, Pager, Modal, ErrorBox } from './shared';
import { ContentFields } from './content-editors';
import { request, date } from '@/lib/api';
export function MailCenter({ notify }: any) {
  const [version, refresh] = useState(0),
    [page, setPage] = useState(1),
    [editor, edit] = useState<any>(null),
    [preview, setPreview] = useState<any>(null),
    [detail, setDetail] = useState<any>(null),
    [event, setEvent] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [tab, setTab] = useState('groups');
  const mail = useQuery('mail_center_admin', {}, false, version),
    queue = useQuery('mail_queue_list', { page }, false, version, tab === 'queue'),
    comm = useQuery('communication_admin', {}, false, version);
  const changed = (r?: any) => {
    refresh((v) => v + 1);
    notify(r?.message || 'Atualizado.', r?.ok === false);
  };
  const run = async (action: string, data: any) => {
    setBusy(true);
    setError('');
    try {
      const r = await request(action, data);
      changed(r);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-5">
      {error && <ErrorBox message={error} />}
      <div
        role="tablist"
        aria-label="Comunicações da formatura"
        className="flex gap-2 overflow-x-auto rounded-xl border bg-white p-2"
      >
        {[
          ['groups', 'Grupos de WhatsApp'],
          ['emails', 'E-mails automáticos'],
          ['queue', 'Fila de envios'],
        ].map(([key, label]) => (
          <Button
            key={key}
            role="tab"
            aria-selected={tab === key}
            aria-controls={'communication-' + key}
            id={'tab-communication-' + key}
            tabIndex={tab === key ? 0 : -1}
            variant={tab === key ? 'default' : 'ghost'}
            onClick={() => setTab(key)}
            onKeyDown={(e) => {
              const keys = ['groups', 'emails', 'queue'];
              if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
                e.preventDefault();
                const n =
                  e.key === 'Home'
                    ? 0
                    : e.key === 'End'
                      ? 2
                      : (keys.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : 2)) % 3;
                setTab(keys[n]);
                document.getElementById('tab-communication-' + keys[n])?.focus();
              }
            }}
          >
            {label}
          </Button>
        ))}
      </div>
      {tab === 'groups' && (
        <section
          role="tabpanel"
          id="communication-groups"
          aria-labelledby="tab-communication-groups"
        >
          <Block title="Grupos de WhatsApp">
            <p className="text-sm text-muted-foreground">
              Cadastre os links por série e público. Os pop-ups de confirmação agora são editados
              junto de cada página pública.
            </p>
            <QueryView state={comm}>
              {(d) => (
                <Button onClick={() => edit({ type: 'comm', data: d })}>
                  Editar links dos grupos
                </Button>
              )}
            </QueryView>
            <Block title="Mensagens do atendimento">
              <p className="text-sm text-muted-foreground">
                Os modelos de abordagem e o histórico dos contatos de fotos ficam reunidos com o
                atendimento.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline">
                  <a href="#attendance">Abrir atendimento de fotos</a>
                </Button>
                <Button asChild variant="outline">
                  <a href="#graduation-ops">Fila de WhatsApp das pulseiras</a>
                </Button>
              </div>
            </Block>
          </Block>
        </section>
      )}
      {tab === 'emails' && (
        <section
          role="tabpanel"
          id="communication-emails"
          aria-labelledby="tab-communication-emails"
        >
          <Block title="E-mails automáticos da formatura">
            <p className="text-sm text-muted-foreground">
              Edite o remetente e os textos enviados em cada etapa. Cadastros sem e-mail continuam
              válidos; os envios exigem um endereço válido.
            </p>
            <QueryView state={mail}>
              {(d) =>
                !d.ready ? (
                  <a className="text-sky-700 underline" href="atualizar-emails.php">
                    Ativar central de e-mails
                  </a>
                ) : (
                  <>
                    <p className="text-xs text-muted-foreground">
                      Variáveis disponíveis: {d.variables?.map((k) => '{' + k + '}').join(' · ')}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button onClick={() => edit({ type: 'mail', data: d })}>
                        Remetente e modelos de e-mail
                      </Button>
                    </div>
                  </>
                )
              }
            </QueryView>
          </Block>
        </section>
      )}
      {tab === 'queue' && (
        <section role="tabpanel" id="communication-queue" aria-labelledby="tab-communication-queue">
          <Block title="Fila e histórico">
            <p className="text-sm text-muted-foreground">
              Preparar mensagens não inicia o envio. Confira os destinatários antes de enviar.
              Aceite pelo servidor não confirma entrega.
            </p>
            <QueryView state={queue}>
              {(d) => (
                <>
                  <p>{d.pending} mensagens pendentes</p>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => refresh((v) => v + 1)}>
                      Atualizar fila
                    </Button>
                    <Button
                      disabled={busy || !d.pending}
                      onClick={async () => {
                        if (
                          await confirmAction(
                            'Enviar a próxima mensagem pendente ao destinatário exibido na fila?',
                          )
                        )
                          run('mail_queue_process', {});
                      }}
                    >
                      Enviar próxima mensagem
                    </Button>
                  </div>
                  <Grid
                    rows={d.rows}
                    columns={[
                      ['recipient', 'Destinatário'],
                      ['subject', 'Assunto'],
                      ['status', 'Situação'],
                      ['attempts', 'Tentativas'],
                      ['last_error', 'Detalhes'],
                      ['created_at', 'Criado em', date],
                    ]}
                    actions={(q) => (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            try {
                              setDetail(
                                await request('mail_queue_detail', undefined, { id: q.id }),
                              );
                            } catch (e: any) {
                              setError(e.message);
                            }
                          }}
                        >
                          Ver mensagem
                        </Button>
                        {q.status === 'failed' && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => run('mail_queue_retry', { id: q.id })}
                          >
                            Reenfileirar
                          </Button>
                        )}
                        {['pending', 'failed'].includes(q.status) && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            onClick={() => run('mail_queue_cancel', { id: q.id })}
                          >
                            Cancelar
                          </Button>
                        )}
                      </>
                    )}
                  />
                  <Pager page={d.page} pages={d.pages} total={d.total} onPage={setPage} />
                </>
              )}
            </QueryView>
          </Block>
        </section>
      )}
      {editor?.type === 'mail' && (
        <MailEditor
          data={editor.data}
          onClose={() => edit(null)}
          onSaved={(r) => {
            setPreview(null);
            changed(r);
          }}
        />
      )}
      {editor?.type === 'comm' && (
        <CommunicationEditor
          data={editor.data}
          onClose={() => edit(null)}
          onSaved={(r) => {
            setPreview(null);
            changed(r);
          }}
        />
      )}
      {detail && (
        <Modal title={detail.subject} open onClose={() => setDetail(null)}>
          <p className="text-sm">
            {detail.recipient} · {detail.status}
          </p>
          <p className="whitespace-pre-wrap text-sm">{detail.body}</p>
        </Modal>
      )}
    </div>
  );
}
export function MailTransport({ notify }: any) {
  const [version, refresh] = useState(0),
    [editor, edit] = useState<any>(null),
    smtp = useQuery('smtp_admin', {}, false, version);
  return (
    <Block title="Serviço de envio de e-mails">
      <p className="text-sm text-muted-foreground">
        Conexão técnica utilizada pelo sistema. Os remetentes, modelos e filas das formaturas ficam
        em Comunicações da formatura.
      </p>
      <QueryView state={smtp}>
        {(d) => (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() =>
                edit({
                  action: 'smtp_save',
                  extra: { revision: d.revision },
                  values: d,
                  fields: [
                    F('mode', 'Modo de envio', 'select', true, {
                      options: [
                        ['mail', 'Hospedagem (mail)'],
                        ['smtp', 'SMTP autenticado'],
                      ],
                    }),
                    F('host', 'Servidor SMTP', 'text', false),
                    F('security', 'Criptografia', 'select', true, {
                      options: [
                        ['ssl', 'SSL · 465'],
                        ['tls', 'STARTTLS · 587'],
                      ],
                    }),
                    F('username', 'Usuário SMTP', 'email', false),
                    F(
                      'password',
                      d.has_password ? 'Nova senha (vazio mantém a atual)' : 'Senha SMTP',
                      'password',
                      false,
                    ),
                    F('clear_password', 'Remover senha salva', 'checkbox', false),
                  ],
                })
              }
            >
              Configurar SMTP
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                edit({
                  action: 'smtp_test',
                  fields: [F('recipient', 'E-mail de destino do teste', 'email')],
                })
              }
            >
              Enviar teste individual
            </Button>
          </div>
        )}
      </QueryView>
      {editor && (
        <ActionForm
          {...editor}
          title="Serviço de envio de e-mails"
          transform={(f) => {
            if (editor.action === 'smtp_save')
              f.set('port', f.get('security') === 'ssl' ? '465' : '587');
          }}
          onClose={() => edit(null)}
          onSaved={(r) => {
            refresh((v) => v + 1);
            notify(r.message, r.ok === false);
          }}
        />
      )}
    </Block>
  );
}
function MailEditor({ data: d, onClose, onSaved }: any) {
  const [templates, setTemplates] = useState(d.templates),
    [stage, setStage] = useState(Object.keys(d.templates)[0]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [preview, setPreview] = useState<any>(null),
    [previewing, setPreviewing] = useState(false),
    [dirty, setDirty] = useState(false);
  useUnsaved(dirty);
  const change = (v: any) => {
    setTemplates({ ...templates, [stage]: v });
    setDirty(true);
    setPreview(null);
  };
  return (
    <Modal
      title="Remetente e modelos de e-mail"
      description="Escolha uma etapa, edite e confira a aparência com dados fictícios."
      open
      onClose={async () => {
        if (!dirty || (await confirmAction('Sair sem salvar os modelos?'))) onClose();
      }}
      busy={busy || previewing}
    >
      <form
        onChange={(e) => {
          if (e.target instanceof HTMLInputElement && e.target.name) setDirty(true);
        }}
        className="space-y-5"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError('');
          try {
            const f = new FormData(e.currentTarget);
            f.set('revision', d.revision);
            f.set('templates', JSON.stringify(templates));
            f.set('url', d.config.url || '');
            onSaved(await request('mail_center_save', f));
            onClose();
          } catch (e: any) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={busy || previewing} className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ['from', 'Remetente', d.config.from, 'email'],
              ['sender_name', 'Nome do remetente', d.config.name, 'text'],
              ['reply_to', 'Responder para', d.config.reply_to, 'email'],
            ].map(([k, l, v, t]) => (
              <label key={k} className="space-y-2 text-sm">
                {l}
                <input
                  className="h-10 w-full rounded-md border px-3"
                  type={t}
                  name={k}
                  defaultValue={v || ''}
                />
              </label>
            ))}
          </div>
          <label className="block space-y-2 text-sm">
            Etapa do envio
            <PanelSelect
              className="h-10 w-full rounded-md border px-3"
              value={stage}
              onChange={(e) => {
                setStage(e.target.value);
                setPreview(null);
              }}
            >
              {Object.keys(templates).map((k) => (
                <option key={k} value={k}>
                  {d.stages[k]?.label || k}
                </option>
              ))}
            </PanelSelect>
          </label>
          <ContentFields
            value={templates[stage]}
            names={{
              enabled: 'Ativar este envio automático',
              subject: 'Assunto',
              body: 'Mensagem',
            }}
            onChange={change}
          />
          <p className="text-xs text-muted-foreground">
            Variáveis: {d.variables?.map((k) => '{' + k + '}').join(' · ')}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              setPreviewing(true);
              setError('');
              try {
                setPreview(
                  await request('mail_preview', {
                    subject: templates[stage].subject,
                    body: templates[stage].body,
                  }),
                );
              } catch (e: any) {
                setError(e.message);
              } finally {
                setPreviewing(false);
              }
            }}
          >
            {previewing ? 'Gerando prévia…' : 'Visualizar e-mail'}
          </Button>
        </fieldset>
        {preview && (
          <section
            className="space-y-3 rounded-xl border bg-slate-50 p-4"
            aria-label="Prévia do e-mail"
          >
            <p className="text-xs text-muted-foreground">
              Dados fictícios · nenhum e-mail foi enviado. A aparência pode variar conforme o
              aplicativo do destinatário.
            </p>
            <p className="break-words text-sm">
              <strong>Assunto:</strong> {preview.subject}
            </p>
            <iframe
              title="Aparência do e-mail"
              srcDoc={preview.html}
              sandbox=""
              className="h-96 w-full rounded-lg border bg-white"
            />
          </section>
        )}
        {error && <ErrorBox message={error} />}
        <Button disabled={busy || previewing}>Salvar remetente e modelos</Button>
      </form>
    </Modal>
  );
}
function CommunicationEditor({ data: d, onClose, onSaved }: any) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [dirty, setDirty] = useState(false);
  useUnsaved(dirty);
  return (
    <Modal
      title="Links dos grupos"
      open
      onClose={async () => {
        if (!dirty || (await confirmAction('Sair sem salvar as confirmações?'))) onClose();
      }}
      busy={busy}
    >
      <form
        onChange={() => setDirty(true)}
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            const f = new FormData(e.currentTarget);
            f.set('revision', d.revision);
            onSaved(await request('communication_groups_save', f));
            onClose();
          } catch (e: any) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {Object.entries(d.groups).map(([k, v]: any) => (
          <label key={k} className="block space-y-2 text-sm">
            {{
              alunos_9: 'Alunos · 9º ano',
              alunos_3: 'Alunos · 3º ano',
              pais_9: 'Responsáveis · 9º ano',
              pais_3: 'Responsáveis · 3º ano',
            }[k] || k}
            <input
              name={'group_' + k}
              type="url"
              defaultValue={v}
              className="h-10 w-full rounded-md border px-3"
            />
          </label>
        ))}
        <p className="rounded-lg bg-sky-50 p-4 text-sm">
          Inscrição: botão para o grupo dos alunos. Autorização, fotos e convidados: grupo dos
          responsáveis. A série (9º ou 3º ano) é identificada pela turma. O botão aparece somente se
          o link correspondente estiver preenchido.
        </p>
        <p className="text-sm">
          <a href="paginas.php" className="text-sky-700 underline">
            Editar os pop-ups junto de suas páginas públicas
          </a>
        </p>
        {error && <ErrorBox message={error} />}
        <Button disabled={busy}>Salvar links dos grupos</Button>
      </form>
    </Modal>
  );
}
