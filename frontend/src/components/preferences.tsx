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
                    ? 'O endereço HTTPS é utilizado nos links privados, nos e-mails, na recuperação de acesso e — se o endereço das mensagens estiver vazio — nos links das mensagens de WhatsApp. É um endereço só: não precisa repetir o domínio em outro lugar.'
                    : 'Defina quais cadastros estão abertos e as condições desta temporada. Abertura e prazo configurados em Prazos e retirada também governam: antes da abertura e depois do prazo o formulário fecha, mesmo com o interruptor ligado. As mensagens automáticas ficam em Comunicações da formatura.'}
                </p>
                {general ? (
                  <p className="break-all text-sm">
                    {values.public_url || 'Endereço ainda não informado.'}
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                      ['registration_open', 'registration', 'Inscrições'],
                      ['authorization_open', 'authorization', 'Autorizações'],
                      ['contracts_open', 'contracts', 'Fotos'],
                      ['guests_open', 'guests', 'Convidados'],
                    ].map(([k, kind, l]) => {
                      const window = d.form_windows?.[kind],
                        open = window ? window.open : values[k] === '1';
                      return (
                        <div key={k} className="rounded-lg border p-4">
                          <p className="text-sm font-medium">{l}</p>
                          <p
                            className={
                              'mt-2 text-xs ' +
                              (open ? 'text-emerald-700' : 'text-slate-500')
                            }
                          >
                            {open ? 'Aberto' : 'Fechado'}
                            {window && window.manual_open !== open
                              ? window.state === 'not_yet_open'
                                ? ' · aguardando a abertura configurada'
                                : window.state === 'deadline_passed'
                                  ? ' · prazo encerrado'
                                  : ''
                              : values[k] !== '1'
                                ? ' · interruptor desligado'
                                : ''}
                          </p>
                          {window?.message && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {window.message}
                            </p>
                          )}
                        </div>
                      );
                    })}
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
                                  'Inscrições: interruptor manual ligado',
                                  'Autorizações: interruptor manual ligado',
                                  'Fotos: interruptor manual ligado',
                                  'Convidados: interruptor manual ligado',
                                ][i],
                                'checkbox',
                                false,
                              ),
                            ),
                          ]}
                        />
                      </fieldset>
                      <p className="text-xs text-muted-foreground">
                        O interruptor desligado fecha o formulário sempre. Ligado, quem manda é a
                        abertura/prazo de Prazos e retirada: sem data, fica aberto; com data, abre
                        e fecha nela. Para abrir sozinho na data, deixe o interruptor ligado.
                      </p>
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
