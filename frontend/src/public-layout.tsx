import React from 'react';
import { boot } from './lib/api';
function withChildren(el: any, children: any, props: any = {}) {
  return React.cloneElement(el, props, ...(Array.isArray(children) ? children : [children]));
}
export const blockNames: any = {
  'institutional-opening': 'Topo da home',
  'institutional-history': 'História (texto expansível)',
  'institutional-projects': 'Projetos',
  'institutional-study': 'Projeto: AprovaQuest',
  'home-project-graduation': 'Projeto: Formaturas',
  'home-project-fejef': 'Projeto: FEJEF',
  'graduation-more': 'Mais informações da formatura',
  'fejef-info': 'Data e local da feira',
  'home-contact': 'Contato',
  'public-page-hero': 'Topo da página',
  'public-overview': 'Sobre o projeto',
  'public-steps': 'Etapas / oportunidades',
  'public-faq': 'Perguntas frequentes',
  'graduation-impact': 'Impacto / números',
  'graduation-film': 'Vídeo',
  'home-impact': 'Impacto',
  'home-values': 'Destaques',
  'home-gallery': 'Galeria',
  'fejef-photo': 'Foto e convite',
  'fejef-choices': 'Boxes de inscrição',
  'graduation-paths': 'Escolha: aluno, responsável, convidados e fotos',
  inscricao: 'Aluno: inscrição',
  autorizacao: 'Responsável: autorização',
  contratacao: 'Box: fotos',
  'convidados-publico': 'Convidados: cadastro',
  'fejef-opportunity-0': 'Box: formação e bolsas',
  'fejef-opportunity-1': 'Box: ideias',
  'fejef-opportunity-2': 'Box: profissões',
  'fejef-opportunity-3': 'Box: instituições',
  'fejef-choice-0': 'Box: visitante',
  'fejef-choice-1': 'Box: voluntário',
};
export function EditablePublic({ children, extras = true }: any) {
  const cfg = boot.publicLayout || { blocks: {}, extra: [] };
  function walk(nodes: any): any {
    return React.Children.map(nodes, (node: any) => {
      if (!React.isValidElement(node)) return node;
      const p: any = node.props;
      const id =
        p['data-public-block'] ||
        String(p.className || '')
          .split(' ')
          .find((k) => blockNames[k]);
      const rule = id ? cfg.blocks?.[id] : null;
      if (rule?.visible === false) return null;
      let content = p.children;
      if (rule && (rule.title || rule.body)) {
        let heading = false,
          paragraph = false;
        const replace = (xs: any): any =>
          React.Children.map(xs, (x: any) => {
            if (!React.isValidElement(x)) return x;
            const xp: any = x.props;
            if (!heading && /^h[123]$/.test(String(x.type)) && rule.title) {
              heading = true;
              return React.cloneElement(x, {}, rule.title);
            }
            if (
              !paragraph &&
              x.type === 'p' &&
              !/eyebrow|uppercase/.test(String(xp.className || '')) &&
              rule.body
            ) {
              paragraph = true;
              return React.cloneElement(
                x as React.ReactElement<any>,
                { className: (xp.className || '') + ' whitespace-pre-wrap' },
                rule.body,
              );
            }
            return xp.children ? withChildren(x, replace(xp.children)) : x;
          });
        content = replace(content);
      }
      return content ? withChildren(node, walk(content)) : node;
    });
  }
  return (
    <>
      {walk(children)}
      {extras && cfg.extra?.length > 0 && (
        <section className="public-extra-boxes grid gap-5 sm:grid-cols-2">
          {cfg.extra.map((b: any, i: number) => (
            <article className="public-step space-y-4" key={i}>
              {b.image && (
                <img
                  src={b.image}
                  alt={b.alt}
                  loading="lazy"
                  className="max-h-72 w-full rounded-2xl object-cover"
                />
              )}
              <h2>{b.title}</h2>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{b.body}</p>
              {b.button && b.href && (
                <a className="site-button" href={b.href}>
                  {b.button}
                </a>
              )}
            </article>
          ))}
        </section>
      )}
    </>
  );
}
