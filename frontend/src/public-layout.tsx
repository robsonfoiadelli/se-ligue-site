import React from 'react';
import { boot } from './lib/api';
function withChildren(el: any, children: any, props: any = {}) {
  // Filhos como array único (não espalhados): preserva as chaves geradas
  // pelo Children.map e evita quebra de reconciliação quando um trecho
  // condicional surge após uma carga assíncrona (ex.: catálogo da formatura).
  return React.cloneElement(el, props, children);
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
  // Percorre a árvore preservando posição e chave de cada filho, inclusive
  // trechos condicionais (false/null viram fragmento vazio com chave).
  // Sem isso, quando um dado assíncrono faz um trecho surgir (ex.: prazos
  // e estado dos formulários na página da formatura), as chaves dos irmãos
  // seguintes mudam e o React quebra a reconciliação (removeChild).
  function walk(nodes: any, path = ''): any {
    if (Array.isArray(nodes)) return nodes.map((node, i) => walkNode(node, path + '/' + i));
    return walkNode(nodes, path);
  }
  function walkNode(node: any, path: string): any {
    if (node === null || node === undefined || node === false || node === true)
      return <React.Fragment key={path} />;
    if (Array.isArray(node))
      return <React.Fragment key={path}>{walk(node, path)}</React.Fragment>;
    if (!React.isValidElement(node)) return node;
    // Componentes (galeria, ícones) não são clonados: só elementos do DOM
    // participam dos blocos editáveis, e clonar componentes quebrava a
    // reconciliação quando o conteúdo mudava após carga assíncrona.
    if (typeof node.type !== 'string')
      return React.cloneElement(node, { key: path + ':' + (node.key ?? '') });
    const p: any = node.props;
    const id =
      p['data-public-block'] ||
      String(p.className || '')
        .split(' ')
        .find((k) => blockNames[k]);
    const rule = id ? cfg.blocks?.[id] : null;
    const key = path + ':' + (node.key ?? '');
    if (rule?.visible === false) return <React.Fragment key={key} />;
    let content = p.children;
    if (rule && (rule.title || rule.body)) {
      let heading = false,
        paragraph = false;
      const replace = (xs: any, xp2 = ''): any => {
        if (Array.isArray(xs)) return xs.map((x, i) => replace(x, xp2 + '/' + i));
        if (!React.isValidElement(xs)) return xs;
        const xp: any = xs.props;
        if (!heading && /^h[123]$/.test(String(xs.type)) && rule.title) {
          heading = true;
          return React.cloneElement(xs, { key: xp2 }, rule.title);
        }
        if (
          !paragraph &&
          xs.type === 'p' &&
          !/eyebrow|uppercase/.test(String(xp.className || '')) &&
          rule.body
        ) {
          paragraph = true;
          return React.cloneElement(
            xs as React.ReactElement<any>,
            { key: xp2, className: (xp.className || '') + ' whitespace-pre-wrap' },
            rule.body,
          );
        }
        return xp.children
          ? React.cloneElement(xs, { key: xp2 }, replace(xp.children, xp2))
          : React.cloneElement(xs, { key: xp2 });
      };
      content = replace(content, path);
    }
    // Ao encontrar um bloco editável, não clona os descendentes: a árvore
    // interna fica como o React a criou e reconcilia normalmente quando
    // dados assíncronos mudam o conteúdo (prazos, estado dos formulários).
    if (id && !(rule && (rule.title || rule.body)))
      return React.cloneElement(node, { key });
    return content !== undefined && content !== null
      ? React.cloneElement(node, { key }, walk(content, path))
      : React.cloneElement(node, { key });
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
