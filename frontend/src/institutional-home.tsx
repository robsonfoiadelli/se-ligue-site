import { ActionLink, EditablePublic, SceneHero, TextLink } from './public-layout';
import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Compass,
  GraduationCap,
  Instagram,
  MapPin,
  Sparkles,
  X,
} from 'lucide-react';

// Home exatamente como o Se-Ligue-Preview-v5.html: mesma ordem, textos,
// imagens, classes e medidas. Textos institucionais editáveis continuam
// vindo de boot.home quando o preview também os lia da configuração.
function Counter({ value, label }: any) {
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches)
      return;
    setShown(0);
    let frame = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const p = Math.min((now - start) / 1250, 1);
          setShown(Math.round(value * (1 - Math.pow(1 - p, 3))));
          if (p < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.35 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value]);
  return (
    <strong ref={ref} aria-label={label}>
      <span aria-hidden="true">{value === 2006 ? shown : shown.toLocaleString('pt-BR')}</span>
    </strong>
  );
}

function SectionHead({ title, description }: any) {
  return (
    <div className="section-head">
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  );
}

function Gallery({ items }: any) {
  const [index, setIndex] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const touchRef = useRef<number | null>(null);
  const move = (delta: number) =>
    setIndex((current) => (current === null ? current : (current + delta + items.length) % items.length));
  useEffect(() => {
    if (index === null) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIndex(null);
      if (e.key === 'ArrowLeft') move(-1);
      if (e.key === 'ArrowRight') move(1);
      if (e.key === 'Tab') {
        const buttons = [...document.querySelectorAll<HTMLButtonElement>('.lightbox button')];
        const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
        if (at < 0 || (!e.shiftKey && at === buttons.length - 1) || (e.shiftKey && at === 0)) {
          e.preventDefault();
          buttons[e.shiftKey ? buttons.length - 1 : 0]?.focus();
        }
      }
    };
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      openerRef.current?.focus();
    };
  }, [index, items.length]);
  return (
    <>
      <div className="gallery-grid" data-gallery-count={items.length}>
        {items.map((item: any, i: number) => (
          <button
            key={item.src + i}
            type="button"
            className={'gallery-photo g' + i}
            aria-label={'Ampliar: ' + item.alt}
            onClick={(e) => {
              openerRef.current = e.currentTarget;
              setIndex(i);
            }}
          >
            <img src={item.src} alt={item.alt} loading="lazy" decoding="async" />
            <i className="gallery-expand" aria-hidden="true">
              <ArrowRight size={20} />
            </i>
          </button>
        ))}
      </div>
      {index !== null && (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Galeria ampliada"
          onClick={() => setIndex(null)}
        >
          <button
            ref={closeRef}
            type="button"
            className="light-close"
            aria-label="Fechar"
            onClick={() => setIndex(null)}
          >
            <X />
          </button>
          <figure
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => (touchRef.current = e.changedTouches[0].clientX)}
            onTouchEnd={(e) => {
              if (touchRef.current !== null) {
                const delta = e.changedTouches[0].clientX - touchRef.current;
                if (Math.abs(delta) > 45) move(delta < 0 ? 1 : -1);
                touchRef.current = null;
              }
            }}
          >
            <img key={index} src={items[index].src} alt={items[index].alt} />
          </figure>
          <div className="light-controls" onClick={(e) => e.stopPropagation()}>
            <button type="button" aria-label="Foto anterior" onClick={() => move(-1)}>
              <ArrowLeft />
            </button>
            <span aria-live="polite">
              {index + 1} / {items.length}
            </span>
            <button type="button" aria-label="Próxima foto" onClick={() => move(1)}>
              <ArrowRight />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function InstitutionalHome({ h }: any) {
  const gallery = [
    ...(h.gallery || []),
    { src: 'assets/fejef/galeria-1.jpg', alt: 'Participantes da FEJEF', caption: 'FEJEF' },
    { src: 'assets/fejef/galeria-2.jpg', alt: 'Participantes da FEJEF', caption: 'FEJEF' },
  ];
  return (
    <EditablePublic extras={false}>
      <div className="institutional-opening">
        <SceneHero
          variant="home"
          title={
            <>
              O futuro muda
              <br className="hero-break" /> quando a gente <span>se liga.</span>
            </>
          }
          description={h.institutional_intro}
          image="assets/home/turma.jpg"
          imageAlt="Turma do Se Ligue celebrando sua formatura"
          label={
            <>
              <MapPin size={16} aria-hidden="true" /> Ferraz de Vasconcelos, SP
            </>
          }
        >
          <ActionLink href="#projetos" kind="lime">Conheça nossos projetos</ActionLink>
          <ActionLink href="formatura" kind="glass">Minha formatura</ActionLink>
        </SceneHero>
      </div>
      <section className="shell section projects-v2 institutional-projects" id="projetos">
        <SectionHead
          title="Projetos para cada etapa da sua história."
          description="Conheça iniciativas que aproximam estudantes, famílias e oportunidades."
        />
        <div className="v2-projects">
          <article className="v2-project" data-public-block="home-project-graduation">
            <a className="v2-project-image green-surface" href="formatura">
              <img src="assets/home/momento-4.jpg" alt="Formandos Se Ligue" />
              <span>
                <GraduationCap size={21} aria-hidden="true" /> Formaturas
              </span>
            </a>
            <h3>Uma conquista para celebrar.</h3>
            <p>{h.institutional_graduation_text}</p>
            <TextLink href="formatura">Acessar formaturas</TextLink>
          </article>
          <article className="v2-project" data-public-block="home-project-fejef">
            <a className="v2-project-image blue-surface" href="fejef">
              <img src="assets/fejef/galeria-1.jpg" alt="Jovens explorando a feira" />
              <span>
                <Compass size={21} aria-hidden="true" /> FEJEF
              </span>
            </a>
            <h3>Descubra novos caminhos.</h3>
            <p>{h.institutional_fejef_text}</p>
            <TextLink href="fejef">Conhecer a feira</TextLink>
          </article>
          <article className="v2-project institutional-study">
            <a className="v2-project-image study-surface" href="universitarios">
              <div className="v2-study-art" aria-hidden="true">
                <BookOpen size={88} strokeWidth={1.35} />
                <Sparkles size={32} />
              </div>
              <span>
                <BookOpen size={21} aria-hidden="true" /> AprovaQuest
              </span>
            </a>
            <h3>Estude no seu ritmo.</h3>
            <p>{h.institutional_study_text}</p>
            <TextLink href="universitarios">Bora estudar</TextLink>
          </article>
        </div>
      </section>
      <section className="story v2-story institutional-history" id="sobre">
        <div className="shell story-grid">
          <div className="story-img">
            <img src="assets/fejef/galeria-3.jpg" alt="Comunidade em um encontro Se Ligue" />
          </div>
          <div>
            <h2>{h.institutional_history_title}</h2>
            <p>{h.institutional_history}</p>
            <div className="v2-impact">
              <div>
                <Counter value={2006} label="Fundado em 2006" />
                <span>O ano em que tudo começou</span>
              </div>
              <div>
                <Counter value={7000} label="Aproximadamente 7 mil alunos" />
                <span>{h.impact_label}</span>
              </div>
            </div>
            <TextLink href={h.institutional_instagram}>Acompanhe o Se Ligue</TextLink>
          </div>
        </div>
      </section>
      <section className="shell section home-gallery" id="momentos">
        <SectionHead title={h.gallery_title} description={h.gallery_intro} />
        <Gallery items={gallery} />
      </section>
      <section className="shell contact home-contact" id="contato">
        <div>
          <h2>{h.contact_title}</h2>
          <p>{h.institutional_contact_text}</p>
        </div>
        <a
          className="action blue"
          href={h.institutional_instagram}
          target="_blank"
          rel="noreferrer"
        >
          <Instagram aria-hidden="true" /> Siga o Se Ligue
        </a>
      </section>
    </EditablePublic>
  );
}
