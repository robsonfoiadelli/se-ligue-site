import { EditablePublic } from './public-layout';
import React from 'react';
import { ArrowDown, ArrowUpRight, Check } from 'lucide-react';
import { boot } from './lib/api';
import { useQuery } from './components/shared';
import { PhotoGallery as Gallery } from './components/photo-gallery';
import { PublicForms } from './public-forms';

const fmtDate = (v: string) =>
  new Date(v).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });

export function GraduationPublic() {
  const h = boot.home,
    c = boot.content,
    catalog = useQuery('catalog'),
    cat = catalog.data || {},
    cfg = cat.public_config || {},
    helpWhatsapp = cfg.help_whatsapp || c.whatsapp || '',
    waHref = helpWhatsapp
      ? 'https://wa.me/' + (helpWhatsapp.length <= 11 ? '55' : '') + helpWhatsapp
      : '';
  const paths = [
    {
      num: '01',
      title: 'Sou responsável',
      body: 'Seu filho se inscreveu? Autorize a participação e libere as pulseiras da família.',
      action: 'Autorizar participação',
      href: 'autorizacao',
      windowKind: 'authorization',
      open: cat.authorization_open,
      alt: false,
    },
    {
      num: '02',
      title: 'Quero as fotos',
      body: 'Pacotes de fotos da formatura, com valores e condições claros antes de fechar.',
      action: 'Ver pacotes de fotos',
      href: 'contratacao',
      windowKind: 'contracts',
      open: cat.contracts_open,
      alt: true,
    },
  ];
  const marquee = 'Formatura gratuita · Pulseiras para a família · Fotos na escola · ';
  return (
    <EditablePublic>
      <section className="nd-hero">
        <div className="nd-hero-photo" aria-hidden>
          <img src={c.image || 'assets/home/turma.jpg'} alt="" />
        </div>
        <div className="nd-hero-inner">
          <span className="nd-kicker">{c.eyebrow || 'Formatura Se Ligue'}</span>
          <h1>
            A formatura
            <br />
            do seu filho,
            <br />
            <em>sem</em> <span className="nd-solid">custo.</span>
          </h1>
          <p className="nd-hero-sub">
            Inscrição gratuita, foto feita na escola e pulseiras para aluno, pai e mãe. Você faz
            tudo por aqui, em poucos minutos, direto do celular.
          </p>
          <div className="nd-hero-cta">
            <a className="site-button" href="#inscricao">
              Fazer a inscrição <ArrowDown className="h-5 w-5" aria-hidden />
            </a>
            <a className="site-text-link" href="#como-funciona">
              Como funciona
            </a>
          </div>
          <div className="nd-free" aria-label="Informações importantes">
            <span>
              <b>Grátis</b> para escolas participantes
            </span>
            {cfg.registration_deadline && (
              <span>
                Inscrições até <b>{fmtDate(cfg.registration_deadline)}</b>
              </span>
            )}
            {cfg.authorization_deadline && (
              <span>
                Autorizações até <b>{fmtDate(cfg.authorization_deadline)}</b>
              </span>
            )}
            <span>Fotos e convites extras são opcionais</span>
          </div>
        </div>
        <div className="nd-marquee" aria-hidden>
          <span className="nd-marquee-track">
            {marquee.repeat(6)}
            {marquee.repeat(6)}
          </span>
        </div>
      </section>

      <section className="nd-enroll" id="inscricao">
        <div className="nd-enroll-inner">
          <span className="site-eyebrow">Passo 1 · Aluno</span>
          <h2>Inscreva o aluno agora.</h2>
          <p className="nd-lead">
            Tenha em mãos o WhatsApp do aluno, a escola, a turma e o contato do responsável.
            Depois, a gente avisa o responsável para autorizar — você não precisa encaminhar nada.
          </p>
          <div className="nd-form-shell">
            <PublicForms forcePage="inscricao" />
          </div>
        </div>
      </section>

      <section className="nd-paths" aria-label="Outros caminhos da formatura">
        <div className="nd-paths-inner">
          <span className="site-eyebrow">E depois?</span>
          <h2>Quem mais está acessando?</h2>
          <div className="nd-path-grid">
            {paths.map((p) => (
              <a
                className={'nd-path' + (p.alt ? ' alt' : '')}
                href={p.href}
                key={p.href}
                data-public-block={p.href}
              >
                <span className="nd-num" aria-hidden>
                  {p.num}
                </span>
                <h3>{p.title}</h3>
                <p>{p.body}</p>
                {!catalog.loading && !catalog.error && p.open !== undefined && p.open !== null && (
                  <span className="nd-state">
                    {p.open
                      ? cat.form_windows?.[p.windowKind]?.message || 'Formulário aberto'
                      : cat.form_windows?.[p.windowKind]?.message || 'Envios fechados no momento'}
                  </span>
                )}
                <span className="nd-go">
                  {p.action} <ArrowUpRight className="h-5 w-5" aria-hidden />
                </span>
              </a>
            ))}
          </div>
          <div className="nd-mini">
            <a href="convidados-publico" data-public-block="convidados-publico">
              Cadastrar convidados
            </a>
            <a href="familia">Acompanhar a inscrição</a>
            {waHref && (
              <a href={waHref} target="_blank" rel="noopener">
                Ajuda pelo WhatsApp
              </a>
            )}
          </div>
        </div>
      </section>

      <section className="nd-section" id="como-funciona">
        <div className="nd-section-inner">
          <span className="site-eyebrow">Sem complicação</span>
          <h2>Como funciona</h2>
          <p className="nd-lead" style={{ color: 'var(--nd-muted)', marginTop: '1rem', maxWidth: '42rem', lineHeight: 1.65 }}>
            {boot.intro}
          </p>
          {c.steps?.length > 0 && (
            <div className="nd-steps">
              {c.steps.map((s: any, i: number) => (
                <article className="nd-step" key={i}>
                  <b>{String(i + 1).padStart(2, '0')}</b>
                  <div>
                    <h3>{s.title}</h3>
                    <p>{s.body}</p>
                  </div>
                </article>
              ))}
            </div>
          )}
          <div className="nd-free" style={{ marginTop: '2rem' }}>
            {[
              'Pulseiras do aluno, do pai e da mãe após a autorização',
              'Foto oficial feita na escola',
              'Cerimônia organizada pela equipe Se Ligue',
            ].map((t) => (
              <span key={t} style={{ color: 'var(--nd-ink)', borderColor: 'var(--nd-ink)', background: '#fff' }}>
                <Check className="inline h-4 w-4" aria-hidden /> {t}
              </span>
            ))}
          </div>
          {(c.overview_title || c.overview) && (
            <div style={{ marginTop: '2.5rem', maxWidth: '44rem' }}>
              <h2 style={{ fontSize: '1.6rem' }}>{c.overview_title}</h2>
              <p style={{ color: 'var(--nd-muted)', lineHeight: 1.7, marginTop: '.6rem', whiteSpace: 'pre-wrap' }}>
                {c.overview}
              </p>
            </div>
          )}
        </div>
      </section>

      {h.sections.gallery && h.gallery.length > 0 && (
        <section className="nd-section dark nd-gallery">
          <div className="nd-section-inner">
            <span className="site-eyebrow">{h.gallery_eyebrow || 'Momentos'}</span>
            <h2>{h.gallery_title}</h2>
            <p style={{ color: '#cfe0c8', marginTop: '.8rem', maxWidth: '38rem', lineHeight: 1.65 }}>
              {h.gallery_intro}
            </p>
            <div style={{ marginTop: '2rem' }}>
              <Gallery items={h.gallery.filter((p: any) => !p.src.startsWith('assets/fejef/'))} />
            </div>
          </div>
        </section>
      )}

      {c.faq?.length > 0 && (
        <section className="nd-section nd-faq">
          <div className="nd-section-inner" style={{ maxWidth: '52rem' }}>
            <span className="site-eyebrow">Dúvidas</span>
            <h2>{c.faq_title || 'Perguntas frequentes'}</h2>
            <div style={{ marginTop: '1.5rem' }}>
              {c.faq.map((f: any, i: number) => (
                <details key={i}>
                  <summary>{f.question}</summary>
                  <p>{f.answer}</p>
                </details>
              ))}
            </div>
            {waHref ? (
              <p style={{ marginTop: '2rem' }}>
                <a className="site-button" href={waHref} target="_blank" rel="noopener">
                  Falar com a organização <ArrowUpRight className="h-5 w-5" aria-hidden />
                </a>
              </p>
            ) : (
              <p style={{ marginTop: '2rem', color: 'var(--nd-muted)' }}>
                WhatsApp de ajuda ainda não informado aqui; em caso de dúvida, procure a equipe da
                formatura na escola.
              </p>
            )}
          </div>
        </section>
      )}

      <div className="nd-sticky-cta">
        <a href="#inscricao">
          Fazer a inscrição <ArrowDown className="h-5 w-5" aria-hidden />
        </a>
      </div>
    </EditablePublic>
  );
}
