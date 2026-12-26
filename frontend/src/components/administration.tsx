import { confirmAction } from '@/components/confirmation';
import React, { useState } from 'react';
import { Button } from './ui/button';
import { Block, Grid, QueryView, F, ActionForm } from './admin-kit';
import { useQuery, Pager, ErrorBox } from './shared';
import { request, boot, date, season } from '@/lib/api';
const roles = [
  ['admin', 'Administrador'],
  ['operator', 'Equipe geral'],
  ['atendimento', 'Atendimento'],
  ['fotos', 'Fotografia'],
  ['financeiro', 'Financeiro'],
  ['recepcao', 'Recepção'],
  ['leitura', 'Somente leitura'],
];
export function Administration({ mode, notify }: any) {
  const [version, refresh] = useState(0),
    [editor, edit] = useState<any>(null),
    [review, setReview] = useState<any>(null),
    [error, setError] = useState('');
  const action =
      mode === 'team'
        ? 'settings'
        : mode === 'profile'
          ? 'profile'
          : mode === 'seasons'
            ? 'catalog'
            : 'backup_list',
    state = useQuery(action, {}, false, version),
    sessions = useQuery('sessions', {}, false, version, mode === 'profile');
  const changed = (r?: any) => {
    refresh((v) => v + 1);
    notify(r?.message || 'Atualizado.');
  };
  const run = async (action: string, data: any) => {
    try {
      changed(await request(action, data));
    } catch (e: any) {
      notify(e.message, true);
    }
  };
  return (
    <div className="space-y-5">
      <QueryView state={state} retry={() => refresh((v) => v + 1)}>
        {(d) =>
          mode === 'team' ? (
            <Block title="Equipe e permissões">
              <Button
                onClick={() =>
                  edit({
                    action: 'save_user',
                    fields: [
                      F('name', 'Nome'),
                      F('email', 'E-mail', 'email'),
                      F('password', 'Senha', 'password', true, { minLength: 12, maxLength: 72 }),
                      F('role', 'Perfil', 'select', true, { options: roles, value: 'leitura' }),
                    ],
                  })
                }
              >
                Novo acesso
              </Button>
              <Grid
                rows={d.users}
                columns={[
                  ['name', 'Nome'],
                  ['email', 'E-mail'],
                  ['role', 'Perfil', (v) => roles.find((r) => r[0] === v)?.[1] || v],
                  ['active', 'Acesso', (v) => (Number(v) ? 'Ativo' : 'Desativado')],
                ]}
                actions={(u) => (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={Number(u.id) === Number(boot.user.id)}
                      onClick={() =>
                        edit({
                          action: 'update_user',
                          values: u,
                          extra: { id: u.id },
                          fields: [
                            F('name', 'Nome'),
                            F('email', 'E-mail', 'email'),
                            F('password', 'Nova senha', 'password', false, {
                              minLength: 12,
                              maxLength: 72,
                            }),
                            F('role', 'Perfil', 'select', true, { options: roles }),
                            F('active', 'Acesso ativo', 'checkbox', false),
                          ],
                        })
                      }
                    >
                      Editar acesso
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={Number(u.id) === Number(boot.user.id) || !Number(u.active)}
                      onClick={async () => {
                        if (await confirmAction('Desativar este acesso e encerrar suas sessões?'))
                          run('delete_user', { id: u.id });
                      }}
                    >
                      Desativar
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={Number(u.id) === Number(boot.user.id)}
                      onClick={async () => {
                        if (await confirmAction('Encerrar as sessões deste acesso?'))
                          run('session_admin_revoke', { id: u.id });
                      }}
                    >
                      Encerrar sessões
                    </Button>
                  </>
                )}
              />
            </Block>
          ) : mode === 'profile' ? (
            <>
              <Block title="Meu perfil">
                <p>
                  {d.name} · {d.email}
                </p>
                <Button
                  onClick={() =>
                    edit({
                      action: 'profile_save',
                      values: d,
                      fields: [F('name', 'Nome'), F('email', 'E-mail', 'email')],
                    })
                  }
                >
                  Editar perfil
                </Button>
                <Button
                  variant="outline"
                  onClick={() =>
                    edit({
                      action: 'password_change',
                      fields: [
                        F('current_password', 'Senha atual', 'password'),
                        F('new_password', 'Nova senha', 'password', true, {
                          minLength: 12,
                          maxLength: 72,
                        }),
                      ],
                    })
                  }
                >
                  Alterar senha
                </Button>
              </Block>
              <Block title="Sessões">
                <QueryView state={sessions}>
                  {(v) => (
                    <Grid
                      rows={v}
                      columns={[
                        ['current', 'Sessão', (v) => (v ? 'Atual' : 'Outra')],
                        ['agent', 'Dispositivo'],
                        [
                          'last_seen',
                          'Última atividade',
                          (v) => new Date(Number(v) * 1000).toLocaleString('pt-BR'),
                        ],
                      ]}
                    />
                  )}
                </QueryView>
                <Button
                  variant="outline"
                  onClick={async () => {
                    if (await confirmAction('Encerrar as outras sessões?'))
                      run('revoke_sessions', {});
                  }}
                >
                  Encerrar outras sessões
                </Button>
              </Block>
            </>
          ) : mode === 'seasons' ? (
            <Block title="Temporadas">
              <Button
                onClick={() =>
                  edit({
                    action: 'season_create',
                    fields: [
                      F('year', 'Ano', 'number', true, {
                        min: 2000,
                        max: 2100,
                        value: Number(season) + 1,
                      }),
                    ],
                  })
                }
              >
                Criar temporada
              </Button>
              <Grid
                rows={d.seasons}
                columns={[['year', 'Ano']]}
                actions={(s) => (
                  <Button
                    size="sm"
                    onClick={async () => {
                      await request('season_select', { year: s.year });
                      location.assign('temporadas.php?season=' + s.year);
                    }}
                  >
                    Abrir temporada
                  </Button>
                )}
              />
            </Block>
          ) : (
            <>
              <Block title="Backups protegidos">
                <p className="text-sm text-muted-foreground">
                  Inclui dados das temporadas e conteúdo da home; contas da equipe, conexão e código
                  ficam separados. Guarde a senha e uma cópia fora da hospedagem.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    onClick={() =>
                      edit({
                        action: 'backup_create',
                        fields: [
                          F('backup_password', 'Senha deste backup', 'password', true, {
                            minLength: 12,
                            maxLength: 200,
                          }),
                          F('include_media', 'Incluir imagens da home', 'checkbox', false, {
                            value: 1,
                          }),
                        ],
                      })
                    }
                  >
                    Criar backup
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      edit({
                        action: 'backup_upload',
                        fields: [
                          F('backup', 'Arquivo de backup', 'file', true, {
                            accept: '.fmbak,application/octet-stream',
                          }),
                          F('backup_password', 'Senha do backup', 'password', true, {
                            minLength: 12,
                            maxLength: 200,
                          }),
                        ],
                      })
                    }
                  >
                    Importar backup
                  </Button>
                  <Button variant="outline" onClick={() => refresh((v) => v + 1)}>
                    Atualizar
                  </Button>
                </div>
                <p className="text-xs">
                  Limite de envio: {(d.upload_limit / 1048576).toFixed(1)} MB
                </p>
                <Grid
                  rows={d.backups}
                  columns={[
                    ['created_at', 'Criado em', date],
                    ['reason', 'Tipo'],
                    ['bytes', 'Tamanho', (v) => (v / 1048576).toFixed(2) + ' MB'],
                    ['media_count', 'Imagens'],
                  ]}
                  actions={(b) => (
                    <>
                      <Button asChild size="sm" variant="outline">
                        <a
                          href={
                            'api.php?' +
                            new URLSearchParams({ action: 'backup_download', id: b.id })
                          }
                        >
                          Baixar
                        </a>
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          edit({
                            action: 'backup_inspect',
                            extra: { id: b.id },
                            fields: [
                              F('backup_password', 'Senha deste backup', 'password', true, {
                                minLength: 12,
                                maxLength: 200,
                              }),
                            ],
                            customSaved: (r, f) =>
                              setReview({ ...r, id: b.id, password: f.get('backup_password') }),
                          })
                        }
                      >
                        Conferir / restaurar
                      </Button>
                    </>
                  )}
                />
              </Block>
              {review && (
                <Block title="Conferir restauração">
                  <p className="text-sm">{review.message}</p>
                  <Grid
                    rows={Object.entries(review.backup.rows).map(([name, n]) => ({
                      name,
                      now: review.current[name],
                      backup: n,
                    }))}
                    columns={[
                      ['name', 'Dados'],
                      ['now', 'Agora'],
                      ['backup', 'No backup'],
                    ]}
                  />
                  <p className="text-xs text-muted-foreground">
                    Uma cópia dos dados atuais será criada antes da restauração, protegida pela
                    mesma senha. Imagens atuais não são apagadas.
                  </p>
                  <Button
                    variant="destructive"
                    onClick={() =>
                      edit({
                        action: 'backup_restore',
                        extra: {
                          id: review.id,
                          backup_password: review.password,
                          digest: review.digest,
                        },
                        fields: [
                          F('confirmation', 'Digite RESTAURAR'),
                          F('current_password', 'Sua senha atual de administrador', 'password'),
                        ],
                        transform: (f) => {
                          if (f.get('confirmation') !== 'RESTAURAR')
                            throw Error('Digite RESTAURAR.');
                        },
                        customSaved: () => {
                          setReview(null);
                          location.assign('backups.php?restored=1');
                        },
                      })
                    }
                  >
                    Restaurar este backup
                  </Button>
                  <Button variant="outline" onClick={() => setReview(null)}>
                    Cancelar
                  </Button>
                </Block>
              )}
            </>
          )
        }
      </QueryView>
      {editor && <CommandEditor editor={editor} onClose={() => edit(null)} onSaved={changed} />}
    </div>
  );
}
function CommandEditor({ editor: e, onClose, onSaved }: any) {
  let data: FormData;
  return (
    <ActionForm
      title={
        e.title ||
        {
          save_user: 'Novo acesso',
          update_user: 'Editar acesso',
          password_change: 'Alterar senha',
          backup_inspect: 'Conferir backup',
          backup_restore: 'Restaurar backup',
          backup_create: 'Criar backup',
          backup_upload: 'Importar backup',
          save_settings: 'Editar preferências',
          season_create: 'Criar temporada',
          profile_save: 'Editar perfil',
        }[e.action] ||
        'Atualizar'
      }
      {...e}
      onClose={onClose}
      transform={async (f) => {
        data = f;
        await e.transform?.(f);
      }}
      onSaved={async (r) => {
        await e.customSaved?.(r, data);
        onSaved(r);
      }}
    />
  );
}
