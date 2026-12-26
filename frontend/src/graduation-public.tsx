import { EditablePublic } from './public-layout';
import React from 'react';
import { ArrowUpRight, GraduationCap, ShieldCheck, Camera, Users } from 'lucide-react';
import { boot } from './lib/api';
import { useQuery } from './components/shared';
import { PublicArt, Doodle } from './public-art';
export function GraduationPublic() {
  const h = boot.home,
    c = boot.content,
    catalog = useQuery('catalog'),
    cat = catalog.data || {},
    cfg = cat.public_config || {},
    helpWhatsapp = cfg.help_whatsapp || c.whatsapp || '';
  const paths = [
    {
      Icon: GraduationCap,
      title: 'Sou aluno',
      action: 'Fazer minha inscrição',
      prepare: 'Tenha seu WhatsApp, endereço, escola, turma e contato do responsável.',
      body: 'Cadastre o aluno, seu responsável, escola e turma para organizar a participação.',
      href: 'inscricao',
      open: cat.registration_open,
    },
    {
      Icon: ShieldCheck,
      title: 'Sou responsável',
      action: 'Autorizar participação',
      prepare: 'O aluno precisa estar inscrito. Tenha os dados dele e seus dados em mãos.',
      body: 'Confira as condições e registre a autorização de participação.',
      href: 'autorizacao',
      open: cat.authorization_open,
    },
    {
      Icon: Camera,
      title: 'Contratar fotos',
      action: 'Contratar fotos',
      prepare: 'Contratação separada da inscrição. Confira valores e condições.',
      body: 'Conheça as opções, os valores e as condições antes de contratar.',
      href: 'contratacao',
      open: cat.contracts_open,
    },
    {
      Icon: Users,
      title: 'Cadastrar convidados',
      action: 'Cadastrar convidados',
      prepare: 'Primeiro, identifique o aluno. Depois informe os convidados.',
      body: 'Encontre o aluno e informe seus convidados conforme as orientações da equipe.',
      href: 'convidados-publico',
      open: cat.guests_open,
    },
  ];
  const primaryPaths = paths.slice(0, 2),
    secondaryPaths = [paths[3], paths[2]];
  return (
    <EditablePublic>
      <section className="public-page-hero sl-journey-hero">
        <div className="space-y-5">
          <span className="site-eyebrow">{c.eyebrow}</span>
          <h1>{boot.title}</h1>
          <p>Escolha quem você é e vá direto ao que precisa fazer.</p>
          <div className="hero-actions">
            <a className="site-button" href="#etapas-formatura">
              O que você precisa fazer? <ArrowUpRight className="h-4 w-4" />
            </a>
            <a className="site-text-link" href="./">
              Conheça o Se Ligue
            </a>
          </div>
        </div>
        <div className="public-page-art">
          {c.image ? <img src={c.image} alt={c.image_alt} /> : <PublicArt />}
          <Doodle />
        </div>
      </section>
      <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5" aria-label="Formatura gratuita">
        <h2 className="text-xl font-semibold">A formatura é gratuita.</h2>
        <p className="mt-2 text-sm leading-relaxed">
          Fotos e convites extras são opcionais. As pulseiras do aluno, do pai e da mãe são
          liberadas depois que o responsável autoriza a participação.
        </p>
        {(cfg.registration_deadline || cfg.authorization_deadline || helpWhatsapp) && (
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {cfg.registration_deadline && <span>Inscrições até {new Date(cfg.registration_deadline).toLocaleString('pt-BR')}</span>}
            {cfg.authorization_deadline && <span>Autorizações até {new Date(cfg.authorization_deadline).toLocaleString('pt-BR')}</span>}
            {helpWhatsapp && (
              <a className="font-medium text-emerald-800 underline" target="_blank" rel="noopener" href={'https://wa.me/' + (helpWhatsapp.length <= 11 ? '55' : '') + helpWhatsapp}>
                Ajuda pelo WhatsApp
              </a>
            )}
          </div>
        )}
      </section>
      <section
        className="public-steps space-y-5"
        data-public-block="graduation-paths"
        id="etapas-formatura"
      >
        <span className="site-eyebrow">ESCOLHA O QUE PRECISA FAZER</span>
        <h2>Quem está acessando?</h2>
        <div className="graduation-paths sl-journey-paths">
          {primaryPaths.map(({ Icon, title, body, prepare, action, href, open }) => (
            <article key={href} data-public-block={href}>
              <Icon className="h-7 w-7" aria-hidden />
              <h3>{title}</h3>
              <p>{body}</p>
              <p className="sl-journey-prepare">{prepare}</p>
              {open !== undefined && open !== null && !catalog.loading && !catalog.error && (
                <span className="graduation-state">
                  {open ? 'Formulário aberto' : 'Envios fechados no momento'}
                </span>
              )}
              <a className="site-text-link" href={href}>
                {action} <ArrowUpRight className="h-4 w-4" />
              </a>
            </article>
          ))}
        </div>
        <div className="sl-journey-secondary" aria-label="Outras opções da formatura">
          {secondaryPaths.map(({ title, href }) => (
            <a className="site-button" href={href} key={href} data-public-block={href}>
              {title} <ArrowUpRight className="h-4 w-4" />
            </a>
          ))}
        </div>
      </section>
      {c.steps.length > 0 && (
        <details className="sl-journey-details">
          <summary>Como funciona, em resumo</summary>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {c.steps.map((step: any, i: number) => (
              <article className="public-step" key={i}>
                <p>{String(i + 1).padStart(2, '0')}</p>
                <h3>{step.title}</h3>
                <p className="mt-3 text-sm text-muted-foreground">{step.body}</p>
              </article>
            ))}
          </div>
        </details>
      )}
      {c.faq.length > 0 && (
        <section className="public-faq">
          <h2>{c.faq_title}</h2>
          {c.faq.map((f: any, i: number) => (
            <details key={i}>
              <summary>{f.question}</summary>
              <p>{f.answer}</p>
            </details>
          ))}
        </section>
      )}
      {helpWhatsapp && (
        <a
          className="site-button"
          href={'https://wa.me/' + (helpWhatsapp.length <= 11 ? '55' : '') + helpWhatsapp}
          target="_blank"
          rel="noopener"
        >
          Falar com a organização <ArrowUpRight className="h-4 w-4" />
        </a>
      )}
    </EditablePublic>
  );
}
