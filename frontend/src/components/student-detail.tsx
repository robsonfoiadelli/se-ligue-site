import { DetailTabs, DetailPanel } from './detail-tabs';
import { confirmAction } from '@/components/confirmation';
import { StudentForm } from './student-wizard';
import { StudentIdentity } from './student-identity';
import { StudentProgress, studentSummarySteps } from './student-progress';
import React, { useState } from 'react';
import { Button } from './ui/button';
import { Modal, Phone, Field, SelectField, Busy, ErrorBox, SaveButton, useQuery } from './shared';
import { request, date, money, boot, season } from '@/lib/api';
function Changes({ value }: any) {
  let d;
  try {
    d = typeof value === 'string' ? JSON.parse(value) : value;
  } catch {
    return <p>Atualização registrada.</p>;
  }
  if (!d || typeof d !== 'object') return null;
  return (
    <dl className="mt-2 space-y-2 text-xs text-muted-foreground">
      {Object.entries(d)
        .filter(([k]) => !['password', 'session_version', 'session_token'].includes(k))
        .map(([k, v]: any) => (
          <div key={k}>
            <dt className="font-medium">{k.replaceAll('_', ' ')}</dt>
            <dd className="break-words">
              {v && typeof v === 'object'
                ? 'depois' in v
                  ? `${v.antes ?? '—'} → ${v.depois ?? '—'}`
                  : JSON.stringify(v)
                : String(v ?? '—')}
            </dd>
          </div>
        ))}
    </dl>
  );
}
export function StudentDetail({ id, can, onClose, onChanged, notify }: any) {
  const [tab, setTab] = useState('data');
  const [version, refresh] = useState(0),
    [editor, setEditor] = useState<any>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const state = useQuery('student_detail', { id }, false, version),
    progress = useQuery('student_progress', { id }, false, version),
    family = useQuery(
      boot.user.role === 'admin' ? 'family_staff' : 'catalog',
      boot.user.role === 'admin' ? { student_id: id } : {},
      false,
      version,
    );
  const catalog = useQuery('catalog', {}, false, 0, !!editor);
  const d = state.data,
    s = d?.student;
  async function action(name: string, data: any) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const r = await request(name, data);
      notify(r.message || 'Atualizado.');
      refresh((v) => v + 1);
      onChanged();
      return true;
    } catch (e: any) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  if (editor) {
    if (catalog.loading || (!catalog.data && !catalog.error))
      return (
        <Modal title="Editar aluno" open onClose={() => setEditor(null)}>
          <Busy />
        </Modal>
      );
    if (catalog.error)
      return (
        <Modal title="Editar aluno" open onClose={() => setEditor(null)}>
          <ErrorBox message={catalog.error} />
        </Modal>
      );
    return (
      <StudentForm
        row={editor}
        catalog={catalog.data}
        onClose={() => setEditor(null)}
        onSaved={() => {
          refresh((v) => v + 1);
          onChanged();
          notify('Cadastro atualizado.');
        }}
      />
    );
  }
  return (
    <Modal
      title={s?.name || 'Detalhes do aluno'}
      open
      onClose={onClose}
      busy={busy}
      description={
        s ? (
          <span className="text-base font-semibold text-slate-700">
            {s.school_name} · {s.class_name}
          </span>
        ) : (
          'Carregando cadastro…'
        )
      }
    >
      {state.loading ? (
        <Busy />
      ) : state.error ? (
        <ErrorBox message={state.error} />
      ) : (
        <div className="space-y-5 text-sm">
          {can('students', true) && (
            <div className="flex justify-end">
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError('');
                  try {
                    const address = await request('staff_address', undefined, {
                      table: 'fm_students',
                      id,
                    });
                    setEditor({ ...s, ...address });
                  } catch (e: any) {
                    setError(e.message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Editar cadastro do aluno
              </Button>
            </div>
          )}
          <DetailTabs
            value={tab}
            onChange={setTab}
            tabs={[
              ['data', 'Dados'],
              ['photos', 'Fotos'],
              ['invites', 'Convites e acessos'],
              ['history', 'Histórico'],
            ]}
          />
          <DetailPanel value="data" active={tab}>
            {progress.error && <ErrorBox message={progress.error} />}
            <StudentProgress steps={studentSummarySteps(progress.data?.steps)} />
            <StudentIdentity
              showName={false}
              student={s}
              authorization={d.authorization}
              canReadAuthorization={can('authorizations')}
            />
          </DetailPanel>
          <DetailPanel value="invites" active={tab}>
            {(d.free_tickets?.state || d.free_tickets?.message) && (
              <section className="space-y-3 rounded-xl border p-4">
                <h3 className="font-semibold">Pulseiras gratuitas · aluno, pai e mãe</h3>
                <p>{d.free_tickets?.message}</p>
                {d.free_tickets?.wristbands?.holders && (
                  <div className="grid gap-2 sm:grid-cols-3">
                    {d.free_tickets.wristbands.holders.map((h: any) => (
                      <div key={h.holder} className="rounded-lg bg-slate-50 p-3">
                        <strong>{h.holder}</strong>
                        <p className="break-all text-xs">{h.code}</p>
                        <p className="text-xs">{h.picked_up_at ? 'Retirada' : h.payment_due ? 'Prazo vencido: pagamento devido' : 'Liberada para retirada'}</p>
                      </div>
                    ))}
                  </div>
                )}
                {d.free_tickets?.state === 'ready' && can('guests', true) && (
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" disabled={busy} onClick={() => action('wristband_whatsapp_resend', { student_id: id })}>
                      Recolocar aviso na fila do WhatsApp
                    </Button>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => action('student_free_prepare', { student_id: id })}>
                      Liberar pulseiras (se ainda não liberadas)
                    </Button>
                    {d.free_tickets.link && (
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => action('student_free_resend', { student_id: id })}>
                        Reenviar link por e-mail
                      </Button>
                    )}
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  WhatsApp do responsável: {d.free_tickets?.whatsapp || 'não cadastrado'} · E-mail: {d.free_tickets?.email || 'não cadastrado'}
                </p>
              </section>
            )}
            <details className="space-y-2 rounded-xl border p-4">
              <summary className="cursor-pointer font-semibold">
                Convidados extras ({d.guests?.length || 0})
              </summary>
              {d.guests?.length ? (
                d.guests.map((g) => (
                  <div key={g.id} className="border-b pb-2">
                    <p>
                      {g.name} · {g.quantity || 1} convite(s)
                    </p>
                    <Phone value={g.whatsapp} />
                    <p>{g.email}</p>
                  </div>
                ))
              ) : (
                <p>Nenhum registro disponível.</p>
              )}
            </details>
            {boot.user.role === 'admin' && (
              <details className="space-y-3 rounded-xl border p-4">
                <summary className="cursor-pointer font-semibold">Acesso da família</summary>
                {family.error ? (
                  <ErrorBox message={family.error} />
                ) : family.data?.link ? (
                  <>
                    <Field
                      label="Link privado da família"
                      name="family_link"
                      readOnly
                      value={new URL(family.data.link, location.href).href}
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={() => action('family_email', { student_id: id })}
                      >
                        Enviar por e-mail
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={async () => {
                          if (
                            await confirmAction(
                              'Invalidar o link anterior da família e gerar outro?',
                            )
                          )
                            action('family_rotate', { student_id: id });
                        }}
                      >
                        Invalidar e gerar novo link
                      </Button>
                    </div>
                  </>
                ) : (
                  <Busy />
                )}
              </details>
            )}
          </DetailPanel>
          <DetailPanel value="photos" active={tab}>
            <section className="space-y-2 rounded-xl border p-4">
              <h3 className="font-semibold">Contrato de fotos</h3>
              {d.contract ? (
                <p>
                  {d.contract.package_name} · {money(d.contract.total)} · Recebido:{' '}
                  {money(d.contract.paid)}
                </p>
              ) : (
                <p>Nenhum contrato disponível.</p>
              )}
              {progress.data?.contract_pdf && (
                <Button asChild size="sm" variant="outline">
                  <a href={progress.data.contract_pdf}>Baixar contrato PDF</a>
                </Button>
              )}
            </section>
          </DetailPanel>
          <DetailPanel value="history" active={tab}>
            <details className="rounded-xl border p-4">
              <summary className="cursor-pointer font-semibold">Histórico</summary>
              <div className="mt-3 space-y-4">
                {d.history?.length ? (
                  d.history.map((h, i) => (
                    <article key={i} className="border-b pb-3">
                      <p className="font-medium">
                        {h.action.replaceAll('_', ' ')} · {h.user_name}
                      </p>
                      <time className="text-xs text-muted-foreground">{date(h.created_at)}</time>
                      <Changes value={h.details} />
                    </article>
                  ))
                ) : (
                  <p>Nenhuma atividade registrada.</p>
                )}
              </div>
            </details>
            {progress.data?.can_communications && (
              <details className="rounded-xl border p-4">
                <summary className="cursor-pointer font-semibold">
                  Comunicações e atendimentos
                </summary>
                <p className="my-3 text-xs text-muted-foreground">
                  Aceite pelo serviço de e-mail não confirma entrega.
                </p>
                {progress.data.communications?.map((m, i) => (
                  <article key={i} className="mb-3 border-b pb-3">
                    <p>{m.subject}</p>
                    <p className="text-xs text-muted-foreground">
                      {m.recipient} · {m.status} · {date(m.created_at)}
                    </p>
                  </article>
                ))}
                {progress.data.attendance?.map((a, i) => (
                  <article key={i} className="mb-3 border-b pb-3">
                    <p>
                      {a.user_name} · {date(a.created_at)}
                    </p>
                    <Changes value={a.details} />
                  </article>
                ))}
              </details>
            )}
          </DetailPanel>
          {error && <ErrorBox message={error} />}
        </div>
      )}
    </Modal>
  );
}
