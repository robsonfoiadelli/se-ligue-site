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

// Chrome público idêntico ao Se-Ligue-Preview-v5.html enviado pelo Robson:
// header/nav/CTA, progresso de scroll, reveal, breadcrumb, hero de cena e
// rodapé usam as mesmas classes e medidas do arquivo.
import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowUpRight, Instagram, Menu, X } from 'lucide-react';

export function PublicLogo() {
  const h = boot.home || {};
  return (
    <a className="logo" href="./" aria-label="Grupo Se Ligue, início">
      <img src={h.logo || boot.logo || 'assets/home/logo-2027.png'} alt="Grupo Se Ligue" />
    </a>
  );
}
export function PublicHeader() {
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [boot.page]);
  useEffect(() => {
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    addEventListener('keydown', escape);
    return () => removeEventListener('keydown', escape);
  }, []);
  const current = (page: string) => (boot.page === page ? ('page' as const) : undefined);
  return (
    <header className="header">
      <div className="shell nav-row">
        <PublicLogo />
        <button
          className="menu-toggle"
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls="navigation"
          aria-label={open ? 'Fechar menu' : 'Abrir menu'}
        >
          {open ? <X /> : <Menu />}
        </button>
        <nav id="navigation" className={open ? 'nav open' : 'nav'} aria-label="Menu principal">
          <a href="./" aria-current={boot.page === 'index' ? 'page' : undefined}>Início</a>
          <a href="formatura" aria-current={current('formatura')}>Formaturas</a>
          <a href="fejef" aria-current={current('fejef')}>FEJEF</a>
          <a href="universitarios" aria-current={current('universitarios')}>AprovaQuest</a>
          <a href="./#sobre">Sobre nós</a>
        </nav>
        <a className="action blue nav-cta" href="formatura">
          Participar <ArrowUpRight aria-hidden="true" />
        </a>
      </div>
    </header>
  );
}
export function PublicFooter() {
  const h = boot.home || {};
  return (
    <footer className="footer">
      <div className="shell footer-main">
        <div>
          <PublicLogo />
          <p>{h.tagline || 'Trabalhando por uma Ferraz melhor'}</p>
          <p className="small">{h.location || 'Ferraz de Vasconcelos • SP'}</p>
        </div>
        <div>
          <h3>Explore</h3>
          <a href="formatura">Formaturas</a>
          <a href="fejef">FEJEF</a>
          <a href="universitarios">AprovaQuest</a>
        </div>
        <div>
          <h3>Informações</h3>
          <a href="privacidade">Privacidade</a>
          <a href="lgpd">Central LGPD</a>
          <a href="termos-de-uso">Termos de uso</a>
        </div>
        <div>
          <h3>Fique por perto</h3>
          <a href={h.institutional_instagram || h.instagram || 'https://www.instagram.com/_seligue/'} target="_blank" rel="noreferrer">
            <Instagram size={17} aria-hidden="true" /> Instagram
          </a>
          <a href="login">{h.team_label || 'Acesso da equipe'}</a>
        </div>
      </div>
      <div className="shell footer-bottom">
        <span>© {new Date().getFullYear()} Grupo Se Ligue. Todos os direitos reservados.</span>
        <span>Ferraz de Vasconcelos • SP</span>
      </div>
    </footer>
  );
}
export function PublicScrollProgress() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const update = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      ref.current?.style.setProperty('--progress', String(max > 0 ? Math.min(1, scrollY / max) : 0));
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    update();
    const targets = [
      ...document.querySelectorAll(
        'main .section-head, main .v2-project, main .story-img, main .story-grid>div+div, main .gallery-photo, main .contact, main .role-card, main .graduation-info>div, main .graduation-info>img, main .steps-grid article, main .event-info',
      ),
    ] as HTMLElement[];
    let observer: IntersectionObserver | undefined;
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        (entries) =>
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('reveal-in');
              observer?.unobserve(entry.target);
            }
          }),
        { threshold: 0.12, rootMargin: '0px 0px -12px 0px' },
      );
      targets.forEach((el, i) => {
        if (el.getBoundingClientRect().top > innerHeight) {
          el.classList.add('reveal-ready');
          el.style.setProperty('--reveal-delay', (i % 3) * 45 + 'ms');
          observer?.observe(el);
        }
      });
    }
    return () => {
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
      observer?.disconnect();
      targets.forEach((el) => el.classList.remove('reveal-ready', 'reveal-in'));
    };
  }, [boot.page]);
  return <div className="scroll-progress" ref={ref} aria-hidden="true" />;
}
export function PublicBreadcrumb({ back, backLabel, current }: any) {
  return (
    <div className="shell breadcrumb">
      <a href={back}>
        <ArrowLeft size={17} aria-hidden="true" /> {backLabel}
      </a>
      <span>{current}</span>
    </div>
  );
}
export function SceneHero({ title, description, image, imageAlt = '', label, variant = 'project', children }: any) {
  return (
    <section className={'scene-hero scene-' + variant + (image ? ' has-image' : '')}>
      <div className="scene-media" aria-hidden={!imageAlt}>
        {image && <img src={image} alt={imageAlt} fetchPriority="high" />}
      </div>
      <div className="scene-shade" aria-hidden="true" />
      <div className="scene-body">
        {label && <div className="scene-label">{label}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
        {children && <div className="hero-actions scene-actions">{children}</div>}
      </div>
      {variant === 'home' && (
        <a className="scene-scroll" href="#projetos" aria-label="Ir para os projetos">
          <ArrowDown size={21} aria-hidden="true" />
        </a>
      )}
    </section>
  );
}
export function ActionLink({ href, kind = 'blue', className = '', children }: any) {
  return (
    <a className={'action ' + kind + ' ' + className} href={href}>
      {children}
      <ArrowUpRight aria-hidden="true" />
    </a>
  );
}
export function TextLink({ href, children }: any) {
  return (
    <a className="text-link" href={href}>
      {children}
      <ArrowUpRight size={19} aria-hidden="true" />
    </a>
  );
}
