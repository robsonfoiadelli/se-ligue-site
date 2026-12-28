const AccessPage = React.lazy(() => import('./components/access-page').then((m) => ({ default: m.AccessPage })));
import { EditablePublic } from './public-layout';
import React, { Suspense } from 'react';
const GraduationPublic = React.lazy(() => import('./graduation-public').then((m) => ({ default: m.GraduationPublic })));
const FejefPublic = React.lazy(() => import('./fejef-public').then((m) => ({ default: m.FejefPublic })));
import { createRoot } from 'react-dom/client';
import { LegalFooter } from './public-home';
const Home = React.lazy(() => import('./public-home').then((m) => ({ default: m.Home })));
const PublicForms = React.lazy(() => import('./public-forms').then((m) => ({ default: m.PublicForms })));
const PublicTickets = React.lazy(() => import('./public-tickets').then((m) => ({ default: m.PublicTickets })));
const PublicAdmissions = React.lazy(() => import('./public-tickets').then((m) => ({ default: m.PublicAdmissions })));
const Family = React.lazy(() => import('./public-tickets').then((m) => ({ default: m.Family })));
import { Button } from './components/ui/button';
import { boot } from './lib/api';
import './index.css';
import './panel-design.css';
class Boundary extends React.Component<any, any> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <main className="mx-auto max-w-xl space-y-4 p-8">
        <h1 className="text-xl font-bold">Não foi possível carregar esta página.</h1>
        <Button onClick={() => location.reload()}>Recarregar</Button>
      </main>
    ) : (
      this.props.children
    );
  }
}
function LegalDocument() {
  const d = boot.document;
  return (
    <article className="public-document v5-legal mx-auto max-w-4xl space-y-5">
      <h1 className="text-3xl font-bold">{d?.title || 'Documentos em preparação'}</h1>
      <nav className="flex flex-wrap gap-3 text-sm text-sky-700">
        {[
          ['privacidade', 'Privacidade'],
          ['lgpd', 'Central LGPD'],
          ['termos-de-uso', 'Termos de Uso'],
          ['cookies', 'Cookies'],
          ['termos-fotos', 'Fotos'],
          ['termos-convites', 'Convites'],
          ['termos-participacao', 'Participação'],
          ['autorizacao-imagem', 'Imagem'],
        ].map(([k, l]) => (
          <a key={k} href={k + location.search}>
            {l}
          </a>
        ))}
      </nav>
      {d ? (
        <>
          <p className="text-xs text-muted-foreground">
            {d.published_at} · {d.version.slice(0, 12)}
          </p>
          {d.body.split(/\n\n+/).map((p, i) =>
            p.startsWith('## ') ? (
              <h2 key={i} className="pt-3 text-xl font-semibold">
                {p.slice(3)}
              </h2>
            ) : (
              <p className="whitespace-pre-wrap text-sm leading-relaxed" key={i}>
                {p}
              </p>
            ),
          )}
          <h2 className="text-xl font-semibold">Informações desta operação</h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            {Object.entries(d.profile).map(([k, v]: any) => (
              <div key={k} className="rounded-lg border p-3">
                <dt className="text-xs text-muted-foreground">{d.labels[k]}</dt>
                <dd className="mt-1 whitespace-pre-wrap break-words text-sm">
                  {v || 'PREENCHER NO PAINEL'}
                </dd>
              </div>
            ))}
          </dl>
          {d.specific && (
            <section className="space-y-3">
              <h2 className="text-xl font-semibold">
                Condições específicas atuais · {boot.season}
              </h2>
              <p className="whitespace-pre-wrap text-sm">{d.specific}</p>
              <p className="text-xs text-muted-foreground">
                O registro individual guarda as condições aceitas naquela ocasião.
              </p>
            </section>
          )}
          {boot.page === 'lgpd' && d.profile.privacy_email && (
            <Button asChild>
              <a
                href={
                  'mailto:' +
                  d.profile.privacy_email +
                  '?subject=' +
                  encodeURIComponent('Solicitação de privacidade — formatura')
                }
              >
                Solicitar atendimento de privacidade
              </a>
            </Button>
          )}
        </>
      ) : (
        <p>
          A organização está preparando os documentos. Consulte os canais de contato da página
          inicial.
        </p>
      )}
    </article>
  );
}
function AdditionalInformation({ content: c, expanded }: any) {
  const body = (
    <>
      {(c?.overview_title || c?.overview) && (
        <section className="public-overview">
          <h2 className="text-xl font-semibold">{c.overview_title}</h2>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
            {c.overview}
          </p>
        </section>
      )}
      {c?.steps?.length > 0 && (
        <section className="public-steps space-y-4">
          <h2 className="text-xl font-semibold">{c.steps_title}</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {c.steps.map((s: any, i: number) => (
              <article className="public-step" key={i}>
                <p className="mb-3 text-xs font-semibold text-sky-600">
                  {String(i + 1).padStart(2, '0')}
                </p>
                <h3 className="font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  );
  return expanded ? (
    <section className="sl-journey-details sl-journey-information">
      <h2>Informações</h2>
      {body}
    </section>
  ) : (
    <details className="sl-journey-details">
      <summary>Informações complementares</summary>
      {body}
    </details>
  );
}
function PublicAppInner() {
  if (['login', 'cadastro', 'recuperar-senha', 'redefinir-senha'].includes(boot.page))
    return <AccessPage />;
  if (boot.page === 'index') return <Home />;
  const auth = ['login', 'recuperar-senha', 'redefinir-senha'].includes(boot.page),
    legal = [
      'privacidade',
      'lgpd',
      'termos-de-uso',
      'cookies',
      'termos-fotos',
      'termos-convites',
      'termos-participacao',
      'autorizacao-imagem',
    ].includes(boot.page),
    c = boot.content,
    fejef = ['fejef', 'fejef-voluntario', 'fejef-visitante', 'privacidade-fejef'].includes(
      boot.page,
    );
  return (
    <div className="public-site public-interior min-h-screen">
      <a className="skip-content" href="#public-content">
        Pular para conteúdo
      </a>
      <header className="public-header">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5">
          <a href="./">
            {boot.logo ? (
              <img
                className="h-16 max-w-48 object-contain object-left"
                src={boot.logo}
                alt={boot.brand}
              />
            ) : (
              <strong>{boot.brand}</strong>
            )}
          </a>
          <nav className="v5-interior-nav" aria-label="Navegação principal">
            <a href="./">Início</a>
            <a href="formatura" aria-current={boot.page === 'formatura' ? 'page' : undefined}>
              Formaturas
            </a>
            <a href="fejef">FEJEF</a>
            <a href="familia">Portal da família</a>
          </nav>
        </div>
      </header>
      <main
        id="public-content"
        className={
          'public-main mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 ' +
          (['inscricao', 'autorizacao', 'contratacao', 'convidados-publico'].includes(boot.page)
            ? 'sl-focused-form'
            : '')
        }
      >
        {boot.page === 'formatura' ? (
          <GraduationPublic />
        ) : fejef ? (
          <FejefPublic />
        ) : legal ? (
          <LegalDocument />
        ) : (
          <EditablePublic>
            <section className="public-page-hero native-reveal v5-scene-hero v5-scene-compact">
              <div className="v5-scene-media" aria-hidden="true">
                <img src={c?.image || 'assets/home/turma.jpg'} alt="" />
              </div>
              <div className="v5-scene-shade" aria-hidden="true" />
              <div className="v5-scene-body">
                <span className="v5-scene-label">{c?.eyebrow || 'ORGANIZAÇÃO DE FORMATURAS'}</span>
                <h1>
                  {boot.title ||
                    {
                      familia: 'Acompanhamento da família',
                      ingressos: 'Seus ingressos',
                      convites: 'Convites extras',
                    }[boot.page]}
                </h1>
                <p className="whitespace-pre-wrap">{boot.intro}</p>
                {c && (
                  <div className="hero-actions v5-scene-actions">
                    <a className="site-button v5-action-lime" href="#formulario">
                      {c.button}
                    </a>
                  </div>
                )}
              </div>
            </section>
            <div className="v5-form-layout">
              <section
                id="formulario"
                className="public-form v5-wizard scroll-mt-6 space-y-5"
              >
                <h2 className="text-2xl font-semibold">{c?.form_title}</h2>
                <p className="text-sm text-muted-foreground">{c?.form_intro}</p>
                {['inscricao', 'autorizacao', 'contratacao', 'convidados-publico'].includes(
                  boot.page,
                ) ? (
                  <PublicForms />
                ) : boot.page === 'convites' ? (
                  <PublicTickets />
                ) : boot.page === 'ingressos' ? (
                  <PublicAdmissions />
                ) : (
                  <Family />
                )}
              </section>
              {c?.steps?.length > 0 && (
                <aside className="v5-form-help" aria-label="Como funciona">
                  <div className="v5-journey-guide">
                    <h2>{c.steps_title}</h2>
                    {c.steps.map((step: any, i: number) => (
                      <div key={i}>
                        <span>{i + 1}</span>
                        <div>
                          <b>{step.title}</b>
                          <p>{step.body}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </aside>
              )}
            </div>
            <AdditionalInformation content={c ? { ...c, steps: [] } : c} expanded={false} />
            {c?.faq?.length > 0 && (
              <section className="public-faq v5-faq space-y-3">
                <h2 className="text-xl font-semibold">{c.faq_title}</h2>
                {c.faq.map((f, i) => (
                  <details key={i}>
                    <summary className="cursor-pointer font-medium">{f.question}</summary>
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                      {f.answer}
                    </p>
                  </details>
                ))}
              </section>
            )}
            {c?.whatsapp && (
              <Button asChild variant="outline">
                <a
                  href={'https://wa.me/' + (c.whatsapp.length <= 11 ? '55' : '') + c.whatsapp}
                  target="_blank"
                  rel="noopener"
                >
                  Falar com a organização
                </a>
              </Button>
            )}
          </EditablePublic>
        )}
      </main>
      <footer className="mx-auto max-w-6xl px-5">
        <LegalFooter />
      </footer>
    </div>
  );
}
createRoot(document.getElementById('react-root')!).render(
  <Boundary>
    <PublicApp />
  </Boundary>,
);

function PublicApp() {
  // Fallback nulo: com elemento no fallback, a troca fallback→conteúdo
  // quebrava a reconciliação (removeChild) e mostrava "Não foi possível
  // carregar esta página" nas páginas lazy que recarregam dados ao
  // montar (formatura, FEJEF). Bug pré-existente na main.
  return (
    <Suspense fallback={null}>
      <PublicAppInner />
    </Suspense>
  );
}
