const AccessPage = React.lazy(() => import('./components/access-page').then((m) => ({ default: m.AccessPage })));
import { EditablePublic, PublicBreadcrumb, PublicFooter, PublicHeader, PublicScrollProgress, SceneHero, TextLink } from './public-layout';
import React, { Suspense } from 'react';
const GraduationPublic = React.lazy(() => import('./graduation-public').then((m) => ({ default: m.GraduationPublic })));
const FejefPublic = React.lazy(() => import('./fejef-public').then((m) => ({ default: m.FejefPublic })));
import { createRoot } from 'react-dom/client';
const Home = React.lazy(() => import('./public-home').then((m) => ({ default: m.Home })));
const PublicForms = React.lazy(() => import('./public-forms').then((m) => ({ default: m.PublicForms })));
const PublicTickets = React.lazy(() => import('./public-tickets').then((m) => ({ default: m.PublicTickets })));
const PublicAdmissions = React.lazy(() => import('./public-tickets').then((m) => ({ default: m.PublicAdmissions })));
const Family = React.lazy(() => import('./public-tickets').then((m) => ({ default: m.Family })));
import { Button } from './components/ui/button';
import { ChevronDown, GraduationCap, ShieldCheck } from 'lucide-react';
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
    <article className="public-document">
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
  const legal = [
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
    ),
    titles: any = {
      formatura: 'Formaturas Se Ligue',
      inscricao: 'Inscrição do aluno',
      autorizacao: 'Autorização para a formatura',
      contratacao: 'Contratação de fotos',
      'convidados-publico': 'Cadastro de convidados',
      convites: 'Convites extras',
      ingressos: 'Meus ingressos',
      familia: 'Portal da família',
      fejef: 'FEJEF',
      'fejef-visitante': 'Inscrição de visitante',
      'fejef-voluntario': 'Inscrição de voluntário',
      privacidade: 'Política de privacidade',
      lgpd: 'Central LGPD',
      'termos-de-uso': 'Termos de uso',
      cookies: 'Cookies',
      'termos-fotos': 'Condições das fotos',
      'termos-convites': 'Condições dos convites',
      'termos-participacao': 'Termos de participação',
      'autorizacao-imagem': 'Autorização de imagem',
      'privacidade-fejef': 'Privacidade FEJEF',
    },
    title = titles[boot.page] || boot.title,
    back = fejef ? 'fejef' : legal ? './' : 'formatura',
    backLabel = fejef
      ? 'Voltar para FEJEF'
      : legal
        ? 'Voltar ao início'
        : 'Voltar para Formaturas Se Ligue';
  return (
    <div className="public-site public-interior min-h-screen">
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
        {boot.page === 'formatura' ? (
          <GraduationPublic />
        ) : fejef ? (
          <FejefPublic />
        ) : legal ? (
          <>
            <PublicBreadcrumb back={back} backLabel={backLabel} current={title} />
            <SceneHero
              variant="compact"
              title={title}
              label={
                <>
                  <ShieldCheck size={17} aria-hidden="true" /> Grupo Se Ligue
                </>
              }
            />
            <div className="shell legal-content">
              <LegalDocument />
            </div>
          </>
        ) : (
          <EditablePublic>
            <PublicBreadcrumb back={back} backLabel={backLabel} current={title} />
            <div className="public-page-hero">
              <SceneHero
                variant="compact"
                title={title}
                description={c?.overview || boot.intro}
                image={boot.page === 'contratacao' ? 'assets/home/momento-3.jpg' : 'assets/home/momento-1.jpg'}
                label={
                  <>
                    <GraduationCap size={18} aria-hidden="true" /> Formaturas Se Ligue
                  </>
                }
              />
            </div>
            <section className="shell v2-form-layout">
              <div className="journey-main">
                <section id="formulario" className="public-form">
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
                {c?.faq?.length > 0 && (
                  <section className="section faq public-faq">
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
              </div>
              <aside className="v2-form-help" aria-label="Como funciona">
                {c?.form_intro && (
                  <div className="prepare">
                    <b>Antes de começar</b>
                    <p>{c.form_intro}</p>
                  </div>
                )}
                {c?.steps?.length > 0 && (
                  <div className="journey-guide">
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
                )}
                <div className="v2-help-foot">
                  <p>
                    Precisa de ajuda?
                    <br />
                    {c?.whatsapp ? (
                      <TextLink
                        href={'https://wa.me/' + (c.whatsapp.length <= 11 ? '55' : '') + c.whatsapp}
                      >
                        Falar com a organização
                      </TextLink>
                    ) : (
                      <TextLink href="formatura">Volte para as informações do projeto</TextLink>
                    )}
                  </p>
                </div>
              </aside>
            </section>
          </EditablePublic>
        )}
      </main>
      <PublicFooter />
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
