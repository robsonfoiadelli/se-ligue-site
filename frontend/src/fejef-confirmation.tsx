import React from 'react';
import { PublicConfirmation } from './public-forms';
export const fejefPopupDefaults = {
  visitor: {
    title: 'Sua inscrição na FEJEF foi recebida!',
    message:
      'Que bom ter você com a gente. Acompanhe as informações da feira e prepare-se para conhecer novas possibilidades.',
    next_title: 'E agora?',
    next_body: 'Confira a programação e as orientações da organização antes da visita.',
    button: 'Concluir',
    show_group: false,
    group_button: '',
  },
  volunteer: {
    title: 'Recebemos sua candidatura!',
    message:
      'Obrigado por querer fazer parte da FEJEF. A equipe vai orientar os próximos passos do voluntariado.',
    next_title: 'Fique por perto',
    next_body:
      'A candidatura depende de confirmação da organização. Se o grupo estiver disponível abaixo, entre para acompanhar as orientações.',
    button: 'Concluir',
    show_group: true,
    group_button: 'Entrar no grupo dos voluntários',
  },
};
export function FejefConfirmation({ result, kind = 'visitor', onClose, preview = false }: any) {
  const config = {
    ...fejefPopupDefaults[kind],
    ...result.confirmation,
    show_group: kind === 'volunteer' && (result.confirmation?.show_group ?? true),
  };
  return (
    <PublicConfirmation
      result={{ ...result, group: kind === 'volunteer' ? result.group : null }}
      config={config}
      context={{}}
      onClose={onClose}
      preview={preview}
    />
  );
}
