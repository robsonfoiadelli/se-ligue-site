import { PhotoGallery as Gallery } from './components/photo-gallery';
export { PhotoGallery as Gallery } from './components/photo-gallery';
import { EditablePublic } from './public-layout';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { InstitutionalHome } from './institutional-home';
import React, { useEffect, useState } from 'react';
import { boot } from './lib/api';
export function LegalFooter() {
  return (
    <nav className="flex flex-wrap justify-center gap-x-5 gap-y-2 py-6 text-xs text-slate-500">
      {[
        ['privacidade', 'Privacidade'],
        ['lgpd', 'Central LGPD'],
        ['termos-de-uso', 'Termos de Uso'],
        ['cookies', 'Cookies'],
        ['termos-fotos', 'Condições das fotos'],
        ['termos-convites', 'Condições dos convites'],
      ].map(([url, label]) => (
        <a key={url} className="hover:underline" href={url}>
          {label}
        </a>
      ))}
    </nav>
  );
}
function Link({ label, href, className = 'site-button' }: any) {
  return label && href ? (
    <a href={href} className={className}>
      {label}
      <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
    </a>
  ) : null;
}
export function Home() {
  const h = boot.home,
    [open, setOpen] = useState(false);
  useEffect(() => {
    document.body.classList.add('institutional-home');
    return () => document.body.classList.remove('institutional-home');
  }, []);
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    addEventListener('keydown', escape);
    return () => removeEventListener('keydown', escape);
  }, []);
  const wa = String(h.whatsapp || '').replace(/\D/g, '');
  return (
    <div className="public-site institutional-home">
      <a className="skip-content" href="#conteudo">
        Pular para conteúdo
      </a>
      <header className="site-header">
        <div className="site-container site-header-inner">
          <a className="site-brand" href="./">
            {h.logo ? (
              <img src={h.logo} alt={h.logo_alt} width="192" height="108" />
            ) : (
              <strong>{h.brand}</strong>
            )}
          </a>
          <button
            className="site-menu-toggle"
            type="button"
            aria-expanded={open}
            aria-controls="site-navigation"
            onClick={() => setOpen(!open)}
          >
            {open ? <X className="inline h-4 w-4" /> : <Menu className="inline h-4 w-4" />} Menu
          </button>
          <nav
            id="site-navigation"
            className={'site-navigation ' + (open ? 'is-open' : '')}
            aria-label="Navegação principal"
          >
            {[
              { label: 'Início', href: './' },
              { label: 'Formaturas', href: 'formatura' },
              { label: 'FEJEF', href: 'fejef' },
              { label: 'Projetos', href: '#iniciativas' },
              { label: 'Nossa história', href: '#sobre' },
              { label: 'Momentos', href: '#momentos' },
              ...(h.sections.contact ? [{ label: 'Contato', href: '#contato' }] : []),
            ].map((n, i) => (
              <a key={i} href={n.href} onClick={() => setOpen(false)}>
                {n.label}
              </a>
            ))}
          </nav>
          <Link
            label={h.institutional_button}
            href="#iniciativas"
            className="site-button header-cta"
          />
        </div>
      </header>
      <main id="conteudo">
        <InstitutionalHome h={h} />
        <EditablePublic>
          {h.sections.gallery && h.section_order.includes('gallery') && (
            <section className="home-gallery site-section sl-home-gallery v5-gallery-section" id="momentos">
              <div className="site-container">
                <div className="sl-home-section-heading v5-section-head">
                  <div>
                    <span className="site-eyebrow">{h.gallery_eyebrow}</span>
                    <h2>{h.gallery_title}</h2>
                  </div>
                  <p>{h.gallery_intro}</p>
                </div>
                <Gallery items={h.gallery} />
              </div>
            </section>
          )}
          {h.sections.contact && (
            <section className="home-contact sl-home-contact v5-contact-wrap" id="contato">
              <div className="site-container"><div className="contact-grid v5-contact">
                <div>
                  <span className="site-eyebrow">{h.brand}</span>
                  <h2>{h.contact_title}</h2>
                  <p>{h.institutional_contact_text}</p>
                </div>
                <div className="contact-actions">
                  {wa ? (
                    <a
                      className="site-button"
                      href={'https://wa.me/' + (wa.length <= 11 ? '55' : '') + wa}
                      target="_blank"
                      rel="noopener"
                    >
                      WhatsApp <ArrowUpRight className="h-4 w-4" />
                    </a>
                  ) : (
                    <Link label="Novidades do Se Ligue" href={h.institutional_instagram} />
                  )}
                  {h.email && (
                    <a className="contact-email" href={'mailto:' + h.email}>
                      {h.email}
                    </a>
                  )}
                </div>
              </div>
              </div>
            </section>
          )}
        </EditablePublic>
      </main>
      <footer className="site-footer">
        <div className="site-container">
          <div className="footer-top">
            <div>
              <strong>{h.brand}</strong>
              <p>{h.tagline}</p>
              <small>{h.location}</small>
            </div>
            <div className="footer-links v5-footer-col">
              <h3>Formaturas</h3>
              <a href="inscricao">Inscrição do aluno</a>
              <a href="autorizacao">Autorização do responsável</a>
              <a href="contratacao">Fotos</a>
              <a href="familia">Portal da família</a>
            </div>
            <div className="footer-links v5-footer-col">
              <h3>Projetos</h3>
              <a href="formatura">Formaturas</a>
              <a href="fejef">FEJEF</a>
              <a href="#sobre">Nossa história</a>
              <a href="#momentos">Momentos</a>
            </div>
            <div className="footer-links v5-footer-col">
              <h3>Canais</h3>
              {h.instagram && (
                <a href={h.instagram} target="_blank" rel="noopener">
                  Instagram <ArrowUpRight className="inline h-4 w-4" />
                </a>
              )}
              {h.facebook && (
                <a href={h.facebook} target="_blank" rel="noopener">
                  Facebook <ArrowUpRight className="inline h-4 w-4" />
                </a>
              )}
              <a href="login">{h.team_label}</a>
            </div>
          </div>
          <div className="footer-bottom">
            <small>
              © {new Date().getFullYear()} {h.footer_text}
            </small>
            <Link label={h.privacy_label} href={h.privacy_href} className="" />
          </div>
          <LegalFooter />
        </div>
      </footer>
    </div>
  );
}
