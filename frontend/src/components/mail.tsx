import React, { useState } from 'react';
import { Button } from './ui/button';
import { Block, QueryView, ActionForm, F } from './admin-kit';
import { useQuery } from './shared';
export function MailTransport({ notify }: any) {
  const [version, refresh] = useState(0),
    [editor, edit] = useState<any>(null),
    smtp = useQuery('smtp_admin', {}, false, version);
  return (
    <Block title="Serviço de envio de e-mails">
      <p className="text-sm text-muted-foreground">
        Conexão técnica do sistema para os serviços que ainda utilizam e-mail, como recuperação de acesso.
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
