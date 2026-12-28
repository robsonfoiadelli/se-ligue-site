export { PhotoGallery as Gallery } from './components/photo-gallery';
import { PublicFooter, PublicHeader, PublicScrollProgress } from './public-layout';
import { InstitutionalHome } from './institutional-home';
import React, { useEffect } from 'react';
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

export function Home() {
  useEffect(() => {
    document.body.classList.add('institutional-home');
    return () => document.body.classList.remove('institutional-home');
  }, []);
  return (
    <div className="public-site institutional-home">
      <a
        className="skip"
        href="#conteudo"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('conteudo')?.focus();
        }}
      >
        Pular para conteúdo
      </a>
      <PublicHeader />
      <PublicScrollProgress />
      <main id="conteudo" tabIndex={-1} className="page-enter">
        <InstitutionalHome h={boot.home} />
      </main>
      <PublicFooter />
    </div>
  );
}
