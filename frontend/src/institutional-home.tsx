import { EditablePublic } from './public-layout';
import React from 'react';
import { ArrowDown, ArrowUpRight, BookOpen, Sparkles, Users } from 'lucide-react';
import { PublicArt } from './public-art';
import { boot } from './lib/api';
export function InstitutionalHome({ h }: any) {
  const photos = h.gallery || [],
    main = photos.find((p: any) => /fejef/.test(p.src)) || photos[0],
    secondary = photos.find((p: any) => p.src !== main?.src) || photos[1];
  return (
    <EditablePublic extras={false}>
      <section className="institutional-opening sl-home-opening">
        <div className="site-container sl-home-hero">
          <div className="sl-home-intro">
            <span className="site-eyebrow">{h.institutional_eyebrow}</span>
            <h1>{h.institutional_title}</h1>
            <p>{h.institutional_intro}</p>
            <div className="hero-actions">
              <a className="site-button" href="#iniciativas">
                {h.institutional_button}
                <ArrowUpRight aria-hidden="true" />
              </a>
              <a className="site-text-link" href="#momentos">
                Vem ver de perto <ArrowDown aria-hidden="true" />
              </a>
            </div>
          </div>
          <div className="sl-home-collage">
            <span className="sl-home-sun" aria-hidden="true">
              ✳
            </span>
            {main ? (
              <figure className="sl-home-photo-main">
                <img
                  src={main.src}
                  alt={main.alt || 'Um encontro do Se Ligue'}
                  width="640"
                  height="720"
                  fetchPriority="high"
                />
              </figure>
            ) : (
              <PublicArt kind="community" />
            )}
            {secondary && (
              <figure className="sl-home-photo-small">
                <img
                  src={secondary.src}
                  alt={secondary.alt || 'Celebrando conquistas juntos'}
                  width="320"
                  height="360"
                />
                <figcaption>Tem lugar pra você aqui.</figcaption>
              </figure>
            )}
            <span className="sl-home-sticker">
              <Sparkles aria-hidden="true" /> Juntos, a gente vai além.
            </span>
          </div>
        </div>
        <a className="site-container sl-home-jump" href="#iniciativas">
          Educação. Encontros. Novos caminhos. <ArrowDown aria-hidden="true" />
        </a>
      </section>
      <section className="institutional-projects sl-home-projects" id="iniciativas">
        <div className="site-container">
          <div className="sl-home-section-heading">
            <div>
              <span className="site-eyebrow">SE LIGUE NAS POSSIBILIDADES</span>
              <h2>{h.institutional_projects_title}</h2>
            </div>
            <span className="sl-home-heading-note">Qual é o seu próximo passo?</span>
          </div>
          <div className="sl-home-paths">
            <article
              className="sl-home-path sl-home-path-graduation"
              data-public-block="home-project-graduation"
            >
              <div className="sl-home-path-art" aria-hidden="true">
                <PublicArt kind="celebrate" />
              </div>
              <span className="sl-home-path-number">01 / CELEBRAR</span>
              <h3>Formaturas</h3>
              <p>{h.institutional_graduation_text}</p>
              <a className="site-text-link" href="formatura">
                Aluno, responsável ou convidado? <ArrowUpRight aria-hidden="true" />
              </a>
            </article>
            <article
              className="sl-home-path sl-home-path-fair"
              data-public-block="home-project-fejef"
            >
              <span className="sl-home-path-symbol" aria-hidden="true">
                <Users />
              </span>
              <span className="sl-home-path-number">02 / DESCOBRIR</span>
              <h3>FEJEF</h3>
              <p>{h.institutional_fejef_text}</p>
              <a className="site-text-link" href="fejef">
                Visitar ou ser voluntário <ArrowUpRight aria-hidden="true" />
              </a>
            </article>
            <article className="institutional-study sl-home-path sl-home-path-study">
              <span className="sl-home-path-symbol" aria-hidden="true">
                <BookOpen />
              </span>
              <span className="sl-home-path-number">03 / IR ALÉM</span>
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
                <span className="sl-home-coming">Em preparação</span>
              )}
            </article>
          </div>
        </div>
      </section>
      <section className="institutional-history sl-home-story" id="sobre">
        <div className="site-container sl-home-story-inner">
          <div className="sl-home-year" aria-label="Desde 2006">
            desde{' '}
            <strong>
              2006<span aria-hidden="true">↗</span>
            </strong>
          </div>
          <div>
            <span className="site-eyebrow">COMEÇOU NA ESCOLA. GANHOU A CIDADE.</span>
            <h2>{h.institutional_history_title}</h2>
            <details className="sl-home-story-more">
              <summary>
                Conheça nossa história <ArrowUpRight aria-hidden="true" />
              </summary>
              <p>{h.institutional_history}</p>
            </details>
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
