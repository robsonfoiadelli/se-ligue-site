import React from 'react';
import { blockNames } from '../public-layout';
import { ContentFields } from './content-editors';
import { Button } from './ui/button';
export const emptyLayout = () => ({ blocks: {}, extra: [] });
export function PublicLayoutFields({ pageKey, value, onChange }: any) {
  const ids =
    pageKey === 'index'
      ? [
          'institutional-opening',
          'institutional-history',
          'institutional-projects',
          'home-project-graduation',
          'home-project-fejef',
          'institutional-study',
          'home-gallery',
          'home-contact',
        ]
      : pageKey === 'formatura'
        ? [
            'public-page-hero',
            'public-overview',
            'public-steps',
            'graduation-paths',
            'graduation-more',
            'public-faq',
            'graduation-film',
            'graduation-impact',
            'home-values',
            'home-gallery',
            'inscricao',
            'autorizacao',
            'contratacao',
            'convidados-publico',
          ]
        : pageKey === 'fejef'
          ? [
              'public-page-hero',
              'public-overview',
              'public-steps',
              'fejef-info',
              'fejef-photo',
              'fejef-choices',
              ...Array.from({ length: 4 }, (_, i) => 'fejef-opportunity-' + i),
              'fejef-choice-0',
              'fejef-choice-1',
            ]
          : pageKey.startsWith('fejef-')
            ? ['public-page-hero']
            : ['public-page-hero', 'public-overview', 'public-steps', 'public-faq'];
  const v = value || emptyLayout();
  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-sky-50 p-4 text-sm leading-relaxed">
        <strong>Escolha o que aparece na página.</strong>
        <p className="mt-1">
          Desmarque uma seção para ocultá-la. Os formulários e os avisos legais continuam
          disponíveis. A lista segue os blocos da página pública. Em Formaturas, priorize aluno,
          responsável e convidados; fotos são uma contratação separada. Os boxes adicionais aparecem
          ao final da página.
        </p>
      </div>
      <div className="space-y-3">
        {ids.map((id) => {
          const rule = v.blocks?.[id] || { visible: true, title: '', body: '' };
          return (
            <section key={id} className="rounded-xl border bg-white p-4 sm:p-5">
              <label className="flex cursor-pointer items-center justify-between gap-4 text-sm font-medium">
                <span>{blockNames[id]}</span>
                <span className="flex shrink-0 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={rule.visible !== false}
                    onChange={(e) =>
                      onChange({
                        ...v,
                        blocks: { ...v.blocks, [id]: { ...rule, visible: e.target.checked } },
                      })
                    }
                  />
                  {rule.visible === false ? 'Oculta' : 'Visível'}
                </span>
              </label>
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer text-sky-700">
                  Personalizar texto desta seção
                </summary>
                <div className="mt-4 space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Normalmente você edita os textos em “Textos e imagens”. Use estes campos apenas
                    para personalizar a primeira chamada desta seção. Vazio mantém o texto original.
                  </p>
                  <ContentFields
                    value={{ title: rule.title || '', body: rule.body || '' }}
                    names={{
                      title: 'Título personalizado · opcional',
                      body: 'Texto personalizado · opcional',
                    }}
                    onChange={(fields) =>
                      onChange({ ...v, blocks: { ...v.blocks, [id]: { ...rule, ...fields } } })
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      const b = { ...v.blocks };
                      delete b[id];
                      onChange({ ...v, blocks: b });
                    }}
                  >
                    Restaurar seção original
                  </Button>
                </div>
              </details>
            </section>
          );
        })}
      </div>
      <section className="space-y-4 rounded-xl border bg-white p-5">
        <div>
          <h3 className="font-semibold">Boxes adicionais</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Adicione uma orientação, uma imagem ou um convite com botão. Use as setas para escolher
            a ordem.
          </p>
        </div>
        <ContentFields
          value={v.extra || []}
          path="extra"
          names={{
            extra: 'Box',
            title: 'Título',
            body: 'Texto',
            image: 'Endereço da imagem · opcional',
            alt: 'Descrição da imagem',
            button: 'Texto do botão · opcional',
            href: 'Destino do botão · opcional',
          }}
          onChange={(extra) => onChange({ ...v, extra })}
        />
        <Button
          type="button"
          variant="outline"
          disabled={v.extra?.length >= 12}
          onClick={() =>
            onChange({
              ...v,
              extra: [
                ...(v.extra || []),
                { title: 'Novo box', body: '', image: '', alt: '', button: '', href: '' },
              ],
            })
          }
        >
          Adicionar box
        </Button>
      </section>
    </div>
  );
}
