import { WordPressImport } from './wordpress-import';
import React, { useState } from 'react';
import { Block, ActionForm, F, Fields, QueryView } from './admin-kit';
import { Button } from './ui/button';
import { useQuery } from './shared';
import { MailTransport } from './mail';
export function Preferences({ mode, notify }: any) {
  const [version, refresh] = useState(0),
    [editing, setEditing] = useState(false),
    state = useQuery('settings', {}, false, version);
  const general = mode === 'site-settings';
  return (
    <div className="space-y-5">
      <QueryView state={state}>
        {(d) => {
          const values = Object.fromEntries(d.settings.map((r) => [r.name, r.value]));
          return (
            <>
              <Block title={general ? 'Endereço do sistema' : 'Organização da temporada'}>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {general
                    ? 'O endereço HTTPS é utilizado nos links privados, nos e-mails e na recuperação de acesso.'
                    : 'Defina quais cadastros estão abertos e as condições desta temporada. Grupos, mensagens e e-mails ficam em Comunicações da formatura.'}
                </p>
                {general ? (
                  <p className="break-all text-sm">
                    {values.public_url || 'Endereço ainda não informado.'}
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                      ['registration_open', 'Inscrições'],
                      ['authorization_open', 'Autorizações'],
                      ['contracts_open', 'Fotos'],
                      ['guests_open', 'Convidados'],
                    ].map(([k, l]) => (
                      <div key={k} className="rounded-lg border p-4">
                        <p className="text-sm font-medium">{l}</p>
                        <p
                          className={
                            'mt-2 text-xs ' +
                            (values[k] === '1' ? 'text-emerald-700' : 'text-slate-500')
                          }
                        >
                          {values[k] === '1' ? 'Aberto' : 'Fechado'}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
                {!general && d.photo_setup && (
                  <div className="space-y-2 rounded-xl border bg-slate-50 p-4 text-sm">
                    <p>
                      <strong>Contratação de fotos · temporada {d.photo_setup.season}</strong>
                    </p>
                    <p>{d.photo_setup.active_packages} pacote(s) ativo(s) nesta temporada.</p>
                    <p>
                      {d.photo_setup.terms_ready
                        ? 'Condições da contratação revisadas.'
                        : 'Condições da contratação pendentes: use Editar preferências para revisar o texto.'}
                    </p>
                    <a className="text-sky-700 underline" href="#packages">
                      Conferir pacotes de fotos
                    </a>
                  </div>
                )}
                <Button onClick={() => setEditing(true)}>
                  {general ? 'Editar endereço do sistema' : 'Editar preferências'}
                </Button>
                {!general && (
                  <>
                    <Button asChild variant="outline">
                      <a href="#emails">Abrir comunicações</a>
                    </Button>
                    <Button asChild variant="outline">
                      <a href="#graduation-ops">Prazos, pulseiras e funil</a>
                    </Button>
                  </>
                )}
              </Block>
              {editing && (
                <ActionForm
                  title={general ? 'Endereço do sistema' : 'Preferências da formatura'}
                  action={general ? 'save_site_settings' : 'save_event_settings'}
                  fields={
                    general ? [F('public_url', 'Endereço HTTPS do sistema', 'url', false)] : []
                  }
                  values={values}
                  onClose={() => setEditing(false)}
                  onSaved={(r) => {
                    refresh((v) => v + 1);
                    notify(r.message);
                  }}
                >
                  {!general && (
                    <div className="space-y-5">
                      <fieldset className="space-y-3 rounded-xl border p-4">
                        <legend className="px-1 text-sm font-semibold">
                          Identificação e liberação
                        </legend>
                        <Fields
                          values={values}
                          fields={[
                            F('site_name', 'Nome da formatura'),
                            ...[
                              'registration_open',
                              'authorization_open',
                              'contracts_open',
                              'guests_open',
                            ].map((k, i) =>
                              F(
                                k,
                                [
                                  'Inscrições abertas',
                                  'Autorizações abertas',
                                  'Contratações de fotos abertas',
                                  'Convidados abertos',
                                ][i],
                                'checkbox',
                                false,
                              ),
                            ),
                          ]}
                        />
                      </fieldset>
                      <fieldset className="space-y-3 rounded-xl border p-4">
                        <legend className="px-1 text-sm font-semibold">Convidados e fotos</legend>
                        <Fields
                          values={values}
                          fields={[
                            F('guest_price', 'Valor por convidado extra (R$)', 'number', true, {
                              min: 0,
                              step: '0.01',
                            }),
                            F('max_extra_guests', 'Limite de extras por aluno', 'number', true, {
                              min: 1,
                              max: 1000,
                            }),
                            F(
                              'photo_balance_due',
                              'Vencimento padrão do saldo de fotos',
                              'date',
                              false,
                            ),
                          ]}
                        />
                      </fieldset>
                      <fieldset className="space-y-3 rounded-xl border p-4">
                        <legend className="px-1 text-sm font-semibold">
                          Condições da temporada
                        </legend>
                        <p className="text-xs text-muted-foreground">
                          Contratos e aceites anteriores mantêm as condições registradas.
                        </p>
                        <Fields
                          values={values}
                          fields={[
                            F(
                              'authorization_terms',
                              'Autorização para participar',
                              'textarea',
                              true,
                              { maxLength: 15000 },
                            ),
                            F('contract_terms', 'Contratação de fotos', 'textarea', true, {
                              maxLength: 15000,
                            }),
                          ]}
                        />
                      </fieldset>
                    </div>
                  )}
                </ActionForm>
              )}
            </>
          );
        }}
      </QueryView>
      {general && <WordPressImport notify={notify} />}
      {general && <MailTransport notify={notify} />}
    </div>
  );
}
