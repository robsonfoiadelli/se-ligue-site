import { ActionLink, EditablePublic, SceneHero, TextLink } from './public-layout';
import React from 'react';
import {
  CalendarDays,
  Camera,
  Check,
  ChevronDown,
  CircleArrowRight,
  GraduationCap,
  MapPin,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { boot } from './lib/api';
import { useQuery } from './components/shared';

// Página da formatura exatamente como o preview v5, com prazos, WhatsApp e
// estado aberto/fechado vindos da configuração real.
export function GraduationPublic() {
  const c = boot.content,
    catalog = useQuery('catalog'),
    cat = catalog.data || {},
    cfg = cat.public_config || {},
    helpWhatsapp = cfg.help_whatsapp || c.whatsapp || '';
  const roles = [
    {
      key: 'inscricao',
      title: 'Sou aluno',
      desc: 'Faça sua inscrição para participar da formatura.',
      Icon: GraduationCap,
      open: cat.registration_open,
      windowKind: 'registration',
    },
    {
      key: 'autorizacao',
      title: 'Sou responsável',
      desc: 'Autorize a participação do aluno na cerimônia.',
      Icon: ShieldCheck,
      open: cat.authorization_open,
      windowKind: 'authorization',
    },
    {
      key: 'convidados-publico',
      title: 'Cadastrar convidados',
      desc: 'Organize os nomes dos seus acompanhantes.',
      Icon: Users,
      open: cat.guests_open,
      windowKind: 'guests',
    },
    {
      key: 'contratacao',
      title: 'Contratar fotos',
      desc: 'Conheça as opções para guardar essa conquista.',
      Icon: Camera,
      open: cat.contracts_open,
      windowKind: 'contracts',
    },
  ];
  const formatDeadline = (value: string) =>
    new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  return (
    <EditablePublic>
      <div className="public-page-hero">
        <SceneHero
          title={
            <>
              A formatura é sua. <span>O orgulho é de todos.</span>
            </>
          }
          description="Celebre uma etapa importante da sua vida com o Se Ligue. Inscrição gratuita para as escolas participantes."
          image="assets/home/momento-4.jpg"
          imageAlt="Jovens de beca sorrindo na formatura"
          label="Formaturas Se Ligue"
        >
          <ActionLink href="inscricao" kind="lime">Fazer minha inscrição</ActionLink>
          <ActionLink href="autorizacao" kind="glass">Sou responsável</ActionLink>
        </SceneHero>
      </div>
      <section className="shell section role-section" data-public-block="graduation-paths">
        <div className="section-head">
          <h2>Como podemos ajudar?</h2>
          <p>Escolha o que você precisa fazer.</p>
        </div>
        <div className="roles">
          {roles.map(({ key, title, desc, Icon, open, windowKind }, i) => (
            <a key={key} href={key} className={'role-card role-' + i} data-public-block={key}>
              <div className="role-icon">
                <Icon size={32} aria-hidden="true" />
              </div>
              <div>
                <h3>{title}</h3>
                <p>{desc}</p>
                {open !== undefined && open !== null && !catalog.loading && !catalog.error && (
                  <p className="graduation-state" aria-live="polite">
                    {cat.form_windows?.[windowKind]?.message ||
                      (open ? 'Formulário aberto' : 'Envios fechados no momento')}
                  </p>
                )}
              </div>
              <span className="circle-arrow">
                <CircleArrowRight aria-hidden="true" />
              </span>
            </a>
          ))}
        </div>
        <div className="extra-links">
          <TextLink href="convites">Convites extras</TextLink>
          <TextLink href="ingressos">Meus ingressos</TextLink>
          <TextLink href="familia">Acompanhar inscrição</TextLink>
        </div>
      </section>
      {(cfg.registration_deadline || cfg.authorization_deadline || helpWhatsapp) && (
        <div className="shell event-info" data-public-block="graduation-info">
          {cfg.registration_deadline && (
            <div>
              <CalendarDays aria-hidden="true" />
              <span>
                <b>Inscrições</b>até {formatDeadline(cfg.registration_deadline)}
              </span>
            </div>
          )}
          {cfg.authorization_deadline && (
            <div>
              <CalendarDays aria-hidden="true" />
              <span>
                <b>Autorizações</b>até {formatDeadline(cfg.authorization_deadline)}
              </span>
            </div>
          )}
          {helpWhatsapp && (
            <div>
              <MapPin aria-hidden="true" />
              <span>
                <b>Ajuda</b>
                <a
                  href={'https://wa.me/' + (helpWhatsapp.length <= 11 ? '55' : '') + helpWhatsapp}
                  target="_blank"
                  rel="noopener"
                >
                  Falar pelo WhatsApp
                </a>
              </span>
            </div>
          )}
        </div>
      )}
      <section className="shell section graduation-info" data-public-block="public-overview">
        <div>
          <h2>{c.overview_title}</h2>
          <p>{c.overview}</p>
          <div className="chips">
            <span><Check aria-hidden="true" /> Inscrição gratuita</span>
            <span><Check aria-hidden="true" /> Foto oficial na escola</span>
            <span><Check aria-hidden="true" /> Fotos extras opcionais</span>
          </div>
        </div>
        <img src="assets/home/momento-3.jpg" alt="Encontro especial em uma formatura" />
      </section>
      <section className="shell section" data-public-block="graduation-more">
        {c.steps.length > 0 && (
          <div className="steps">
            <h2>{c.steps_title}</h2>
            <div className="steps-grid">
              {c.steps.map((s: any, i: number) => (
                <article key={i}>
                  <span className="step-num">{i + 1}</span>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </article>
              ))}
            </div>
          </div>
        )}
        {c.faq.length > 0 && (
          <section className="section faq">
            <h2>{c.faq_title || 'Perguntas frequentes'}</h2>
            <div>
              {c.faq.map((f: any, i: number) => (
                <details key={i}>
                  <summary>
                    {f.question}
                    <ChevronDown size={20} aria-hidden="true" />
                  </summary>
                  <p>{f.answer}</p>
                </details>
              ))}
            </div>
          </section>
        )}
      </section>
    </EditablePublic>
  );
}
