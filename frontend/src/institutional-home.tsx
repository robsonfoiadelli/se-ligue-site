import { EditablePublic } from './public-layout';
import React from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Camera,
  GraduationCap,
  MapPin,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { boot } from './lib/api';

// Visual v5 (branch paginas-publicas-visual-v5): hero cinematográfico
// azul-marinho em tela cheia, acesso rápido, projetos em cartões com foto
// e história em faixa azul-clara. Conteúdo continua vindo da configuração
// existente (boot.home); só a apresentação muda.
export function InstitutionalHome({ h }: any) {
  const photos = h.gallery || [],
    hero = h.impact_image || h.video_poster || photos[0]?.src,
    story = photos.find((p: any) => p.src !== hero) || photos[1] || photos[0],
    titleParts = String(h.institutional_title || '').split(/(?<=\.)\s+/);
  const quick = [
    {
      Icon: GraduationCap,
      title: 'Sou aluno',
      body: 'Faça sua inscrição para participar da formatura.',
      href: 'inscricao',
    },
    {
      Icon: ShieldCheck,
      title: 'Sou responsável',
      body: 'Autorize a participação do aluno na cerimônia.',
      href: 'autorizacao',
    },
    {
      Icon: Camera,
      title: 'Fotos da formatura',
      body: 'Conheça as opções para guardar essa conquista.',
      href: 'contratacao',
    },
    {
      Icon: Users,
      title: 'Portal da família',
      body: 'Acompanhe a situação e as orientações da equipe.',
      href: 'familia',
    },
  ];
  return (
    <EditablePublic extras={false}>
      <section className="institutional-opening v5-scene-hero v5-scene-home">
        {hero && (
          <div className="v5-scene-media" aria-hidden="true">
            <img src={hero} alt="" fetchPriority="high" />
          </div>
        )}
        <div className="v5-scene-shade" aria-hidden="true" />
        <div className="v5-scene-body">
          <span className="v5-scene-label">
            <MapPin aria-hidden="true" /> {h.institutional_eyebrow}
          </span>
          <h1>
            {titleParts.length > 1 ? (
              <>
                {titleParts.slice(0, -1).join(' ')}{' '}
                <span>{titleParts[titleParts.length - 1]}</span>
              </>
            ) : (
              h.institutional_title
            )}
          </h1>
          <p>{h.institutional_intro}</p>
          <div className="hero-actions v5-scene-actions">
            <a className="site-button v5-action-lime" href="#iniciativas">
              {h.institutional_button}
              <ArrowRight aria-hidden="true" />
            </a>
            <a className="site-button v5-action-glass" href="formatura">
              Minha formatura <ArrowUpRight aria-hidden="true" />
            </a>
          </div>
        </div>
        <a className="v5-scene-scroll" href="#iniciativas" aria-label="Ver os projetos">
          <ArrowDown aria-hidden="true" />
        </a>
      </section>
      <section className="v5-quick-wrap" aria-label="Acesso rápido">
        <div className="site-container">
          <div className="v5-quick-access">
            <h2>Acesso rápido</h2>
            <div className="v5-quick-grid">
              {quick.map(({ Icon, title, body, href }) => (
                <a key={href} href={href}>
                  <span className="v5-quick-icon">
                    <Icon aria-hidden="true" />
                  </span>
                  <span>
                    <b>{title}</b>
                    <small>{body}</small>
                  </span>
                  <ArrowRight aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section className="institutional-projects v5-projects" id="iniciativas">
        <div className="site-container">
          <div className="v5-section-head">
            <div>
              <span className="site-eyebrow">SE LIGUE NAS POSSIBILIDADES</span>
              <h2>{h.institutional_projects_title}</h2>
            </div>
            <p>Conheça iniciativas que aproximam estudantes, famílias e oportunidades.</p>
          </div>
          <div className="v5-project-grid">
            <article className="v5-project sl-home-path" data-public-block="home-project-graduation">
              <a className="v5-project-image" href="formatura" aria-label="Formaturas">
                <img
                  src={h.video_poster || 'assets/home/turma.jpg'}
                  alt={h.video_caption || 'Turma do Se Ligue celebrando sua formatura'}
                  loading="lazy"
                />
                <span>
                  <GraduationCap aria-hidden="true" /> Formaturas
                </span>
              </a>
              <h3>Formaturas</h3>
              <p>{h.institutional_graduation_text}</p>
              <a className="site-text-link" href="formatura">
                Aluno, responsável ou convidado? <ArrowUpRight aria-hidden="true" />
              </a>
            </article>
            <article className="v5-project sl-home-path" data-public-block="home-project-fejef">
              <a className="v5-project-image" href="fejef" aria-label="FEJEF">
                <img
                  src="assets/fejef/encontros.jpg"
                  alt="Encontros e atividades em uma edição anterior da FEJEF"
                  loading="lazy"
                />
                <span>
                  <Users aria-hidden="true" /> FEJEF
                </span>
              </a>
              <h3>FEJEF</h3>
              <p>{h.institutional_fejef_text}</p>
              <a className="site-text-link" href="fejef">
                Visitar ou ser voluntário <ArrowUpRight aria-hidden="true" />
              </a>
            </article>
            <article className="institutional-study v5-project sl-home-path">
              <div className="v5-project-image v5-study-surface" aria-hidden="true">
                <span>
                  <Sparkles aria-hidden="true" /> AprovaQuest
                </span>
                <div className="v5-study-art">
                  <BookOpen aria-hidden="true" />
                  <Sparkles aria-hidden="true" />
                </div>
              </div>
              <h3>AprovaQuest</h3>
              <p>
                {h.institutional_study_text ||
                  'Questões, desafios e estudo no seu ritmo. Bora preparar o próximo passo?'}
              </p>
              {boot.universityEnabled ? (
                <a className="site-text-link" href="universitarios">
                  Bora estudar <ArrowUpRight aria-hidden="true" />
                </a>
              ) : (
                <span className="v5-coming">Em preparação</span>
              )}
            </article>
          </div>
        </div>
      </section>
      <section className="institutional-history v5-story" id="sobre">
        <div className="site-container v5-story-grid">
          {story && (
            <figure className="v5-story-img">
              <img
                src={story.src}
                alt={story.alt || 'Comunidade em um encontro Se Ligue'}
                loading="lazy"
              />
              <span>desde 2006</span>
            </figure>
          )}
          <div>
            <span className="site-eyebrow">COMEÇOU NA ESCOLA. GANHOU A CIDADE.</span>
            <h2>{h.institutional_history_title}</h2>
            <details className="sl-home-story-more v5-story-more">
              <summary>
                Conheça nossa história <ArrowUpRight aria-hidden="true" />
              </summary>
              <p>{h.institutional_history}</p>
            </details>
            {h.sections?.impact && h.impact_number && (
              <div className="v5-impact">
                <div>
                  <strong>{h.impact_number}</strong>
                  <span>{h.impact_label}</span>
                </div>
                <div>
                  <strong>2006</strong>
                  <span>ano em que o Se Ligue nasceu, na escola</span>
                </div>
              </div>
            )}
            {h.institutional_instagram && (
              <a
                className="site-text-link"
                href={h.institutional_instagram}
                target="_blank"
                rel="noopener noreferrer"
              >
                Acompanhe o Se Ligue <ArrowUpRight aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </section>
    </EditablePublic>
  );
}
