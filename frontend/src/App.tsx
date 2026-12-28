import { PanelSelect } from '@/components/ui/panel-select';
const NodeLegal = React.lazy(() => import('./components/node-legal').then((m) => ({ default: m.NodeLegal })));
import { PanelSearch } from './components/panel-search';
const SeasonWorkspace = React.lazy(() => import('./components/season-workspace').then((m) => ({ default: m.SeasonWorkspace })));
import { GraduationOverview } from '@/components/graduation-overview';
import { SiteOverview } from '@/components/site-overview';
import { usePanelScroll } from '@/lib/panel-state';
import { sections } from './lib/panel-sections';
const GraduationCalendar = React.lazy(() => import('./components/graduation-calendar').then((m) => ({ default: m.GraduationCalendar })));
const FejefAdmin = React.lazy(() => import('./components/fejef-admin').then((m) => ({ default: m.FejefAdmin })));
const UniversityAdmin = React.lazy(() => import('./components/university-admin').then((m) => ({ default: m.UniversityAdmin })));
const PageEditor = React.lazy(() => import('./components/page-editor').then((m) => ({ default: m.PageEditor })));
import { formaturaGroups, graduationTools, outsideSidebar } from './lib/navigation';
import { Preferences } from './components/preferences';
import React, { Suspense, useEffect, useState } from 'react';
const GraduationOps = React.lazy(() =>
  import('./components/graduation-ops').then((m) => ({ default: m.GraduationOps })),
);
import {
  PanelLeftClose,
  PanelLeftOpen,
  LayoutDashboard,
  GraduationCap,
  Compass,
  Users,
  School,
  ContactRound,
  ShieldCheck,
  Camera,
  CalendarDays,
  ScanLine,
  Mail,
  DatabaseBackup,
  Settings,
  LogOut,
  Menu,
  CheckCircle2,
  CircleAlert,
  X,
  ClipboardList,
  Tags,
  History,
  FileText,
  UserRound,
  HelpCircle,
  Globe,
  ChevronDown,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Schools } from '@/components/overview';
import { Records } from '@/components/records';
import { Contacts } from '@/components/contacts';
import { PhotoWorkspace } from '@/components/photos';
import { Operations } from '@/components/operations';
import { Administration } from '@/components/administration';
import { ContentEditor, PublicPages } from '@/components/content-editors';
import { useQuery, Busy, ErrorBox } from '@/components/shared';
import { boot, request, setSeason, season } from '@/lib/api';
class Boundary extends React.Component<any, any> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <main className="mx-auto max-w-xl space-y-4 p-8">
        <h1 className="text-xl font-semibold">Não foi possível carregar o painel.</h1>
        <p>Atualize a página para tentar novamente.</p>
        <Button onClick={() => location.reload()}>Recarregar</Button>
      </main>
    ) : (
      this.props.children
    );
  }
}
export default function App() {
  return (
    <Boundary>
      <Dashboard />
    </Boundary>
  );
}
function resolveRoute(route: string) {
  return (
    ({ settings: 'pages', renamer: 'contracts', production: 'contracts', delivery: 'contracts' } as any)[route] || route
  );
}
function Dashboard() {
  const [version, refresh] = useState(0),
    catalogState = useQuery('catalog', {}, false, version),
    [route, navigate] = useState(
      resolveRoute(location.hash.slice(1) || boot.section || 'overview'),
    ),
    [mobile, setMobile] = useState(false),
    [notice, setNotice] = useState<any>(null),
    [changing, setChanging] = useState(false),
    [toolsOpen, setToolsOpen] = useState(false),
    [collapsed, setCollapsed] = useState(() => {
      try {
        return localStorage.getItem('seligue.sidebar.compact') === '1';
      } catch {
        return false;
      }
    });
  useEffect(() => {
    try {
      localStorage.setItem('seligue.sidebar.compact', collapsed ? '1' : '0');
    } catch {}
  }, [collapsed]);
  usePanelScroll(route.startsWith('schools') ? route : route + ':' + location.search);
  const catalog = catalogState.data;
  useEffect(() => {
    const f = () => {
      navigate(resolveRoute(location.hash.slice(1) || boot.section || 'overview'));
      setMobile(false);
    };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  useEffect(() => {
    if (!notice || notice.error) return;
    const t = setTimeout(() => setNotice(null), 7000);
    return () => clearTimeout(t);
  }, [notice]);
  function can(cap: string, write = false) {
    return (
      catalog?.permissions?.includes('*') ||
      catalog?.permissions?.includes(cap + (write ? ':w' : ':r'))
    );
  }
  const allowed = sections.filter((s) =>
      s.cap === 'admin'
        ? boot.user.role === 'admin'
        : s.cap === 'any'
          ? true
          : s.cap === 'events'
            ? can('guests') || can('finance')
            : s.cap === 'checkin'
              ? can('guests', true)
              : can(s.cap),
    ),
    current = allowed.find((s) => s.id === route.split('/')[0]) || allowed[0],
    notify = (message: string, error = false) => setNotice({ message, error });
  const url = (href: string) => href + (href.includes('?') ? '&' : '?') + 'season=' + season;
  async function changeYear(value: string) {
    setChanging(true);
    try {
      await request('season_select', { year: value });
      setSeason(Number(value));
      const next = new URL(location.href);
      next.searchParams.set('season', value);
      history.replaceState(null, '', next);
      refresh((v) => v + 1);
    } catch (e: any) {
      notify(e.message, true);
    } finally {
      setChanging(false);
    }
  }
  const admin = boot.user.role === 'admin';
  const nav = (
    <>
      <a href="index.php" className="sl-brand">
        {boot.logo ? (
          <img
            src={boot.logo}
            alt={boot.brand}
            className="h-14 max-w-44 object-contain object-left"
          />
        ) : (
          <span className="text-xl font-bold">{boot.brand}</span>
        )}
        <span className="sl-workspace-label">Painel administrativo</span>
      </a>
      <nav aria-label="Menu principal" className="sl-navigation flex-1 overflow-y-auto">
        {allowed
          .filter((s) => s.id === 'overview')
          .map((s) => (
            <SideLink key={s.id} section={s} current={current?.id} close={() => setMobile(false)} />
          ))}
        <FormaturasMenu
          sections={allowed}
          current={current?.id}
          close={() => setMobile(false)}
          collapsed={collapsed}
          expand={() => setCollapsed(false)}
        />
        <FejefMenu
          sections={allowed}
          current={current?.id}
          close={() => setMobile(false)}
          collapsed={collapsed}
          expand={() => setCollapsed(false)}
        />
        {allowed
          .filter((s) => s.id === 'university')
          .map((s) => (
            <SideLink key={s.id} section={s} current={current?.id} close={() => setMobile(false)} />
          ))}
      </nav>
      <div className="sl-sidebar-footer border-t">
        <p className="text-xs font-semibold">{boot.user.name}</p>
        <p className="mt-1 text-[11px] text-muted-foreground">
          {admin ? 'Administrador' : 'Equipe'}
        </p>
        <form action="logout.php" method="post" className="mt-2">
          <input type="hidden" name="csrf" value={boot.csrf} />
          <Button type="submit" variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
            <LogOut className="mr-2 h-4 w-4" />
            Sair da conta
          </Button>
        </form>
      </div>
    </>
  );
  return (
    <div className="sl-shell min-h-screen" data-collapsed={collapsed}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-white focus:p-3"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main-content')?.focus();
        }}
      >
        Pular para conteúdo
      </a>
      <aside
        className="sl-sidebar fixed inset-y-0 left-0 hidden flex-col border-r lg:flex"
        onClickCapture={() => {
          if (collapsed) setCollapsed(false);
        }}
      >
        {nav}
      </aside>
      <Dialog open={mobile} onOpenChange={setMobile}>
        <DialogContent className="inset-y-0 left-0 right-auto top-0 h-dvh w-[min(300px,88vw)] max-w-none translate-x-0 translate-y-0 rounded-none p-0">
          <DialogTitle className="sr-only">Menu do painel</DialogTitle>
          <DialogDescription className="sr-only">Navegação entre módulos.</DialogDescription>
          <div className="flex h-dvh flex-col overflow-hidden">{nav}</div>
        </DialogContent>
      </Dialog>
      <div className="sl-main-shell">
        <header className="sl-topbar sticky top-0 z-30 border-b backdrop-blur">
          <div className="mx-auto flex min-h-16 max-w-[1480px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-7">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                className="hidden lg:inline-flex"
                aria-label={collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
                aria-expanded={!collapsed}
                onClick={() => setCollapsed(!collapsed)}
              >
                {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
              </Button>
              <Button
                size="icon"
                variant="outline"
                className="lg:hidden"
                aria-label="Abrir menu"
                onClick={() => setMobile(true)}
              >
                <Menu className="h-5 w-5" />
              </Button>
              <p className="max-w-[180px] truncate text-xs text-muted-foreground sm:max-w-none">
                {String(current?.id).startsWith('fejef')
                  ? 'FEJEF · Organização da feira'
                  : current?.id === 'university'
                    ? boot.brand
                    : boot.siteName}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {admin && (
                <Button asChild variant="outline" size="sm">
                  <a href="#contacts" aria-label="Contatos gerais" title="Contatos gerais">
                    <ContactRound className="h-4 w-4" />
                    <span className="hidden sm:inline">Contatos gerais</span>
                  </a>
                </Button>
              )}
              <PanelSearch key={season} sections={allowed} />
              <Button
                variant="outline"
                size="sm"
                aria-label="Site e conta"
                title="Site e conta"
                onClick={() => setToolsOpen(true)}
              >
                <Settings className="h-4 w-4" />
                <span className="hidden sm:inline">Site e conta</span>
              </Button>
              {catalog &&
                !outsideSidebar.includes(current?.id || '') &&
                current?.id !== 'university' &&
                !String(current?.id).startsWith('fejef') && (
                  <label className="ml-1 flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="hidden sm:inline">Temporada</span>
                    <PanelSelect
                      aria-label="Temporada"
                      className="h-9 w-24 text-xs"
                      value={season}
                      disabled={changing}
                      onChange={(e) => changeYear(e.target.value)}
                    >
                      {catalog.seasons.map((s) => (
                        <option key={s.year} value={s.year}>
                          {s.year}
                        </option>
                      ))}
                    </PanelSelect>
                  </label>
                )}
            </div>
          </div>
        </header>
        <main
          id="main-content"
          tabIndex={-1}
          className="sl-page mx-auto max-w-[1480px] space-y-6 px-4 sm:px-8"
        >
          {catalogState.loading ? (
            <Busy />
          ) : catalogState.error ? (
            <ErrorBox message={catalogState.error} retry={() => refresh((v) => v + 1)} />
          ) : !current ? (
            <ErrorBox message="Seu perfil não possui acesso a estes módulos." />
          ) : (
            <>
              <div className="sl-page-heading">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                  {current.id === 'overview'
                    ? 'SE LIGUE WORKSPACE'
                    : current.id.startsWith('fejef')
                      ? 'FEJEF'
                      : current.id === 'university'
                        ? 'UNIVERSITÁRIOS'
                        : current.id === 'contacts'
                          ? 'CONTATOS GERAIS'
                          : current.id === 'page-editor'
                            ? 'FORMATURAS ' + season
                            : outsideSidebar.includes(current.id)
                              ? 'SITE E CONTA'
                              : 'FORMATURA ' + season}
                </p>
                <h1 className="mt-2 text-[28px] font-bold leading-tight sm:text-[30px]">
                  {route === 'students/plaquinhas' && current.id === 'students' ? 'Pré-cadastro por QR Code' : current.id === 'overview' ? 'Visão geral' : current.title}
                </h1>
                <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
                  {route === 'students/plaquinhas' && current.id === 'students' ? 'Importe as fotos das plaquinhas, confira os dados e libere o pré-cadastro.' : current.subtitle}
                </p>
              </div>
              {current.id !== 'university' && !boot.guardianReady && can('students', true) && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  Ative os dados do responsável em{' '}
                  <a href="atualizar-inscricoes.php" className="underline">
                    atualizar inscrições
                  </a>
                  .
                </p>
              )}
              {catalog?.season_archived &&
                !outsideSidebar.includes(current.id) &&
                !current.id.startsWith('fejef') &&
                current.id !== 'university' && (
                  <div
                    role="status"
                    className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
                  >
                    Temporada {season} arquivada. Formulários públicos de formatura fechados;
                    acompanhamento interno disponível.{' '}
                    <a href="#seasons" className="font-medium underline">
                      {admin ? 'Gerenciar temporada' : 'Consultar com o administrador'}
                    </a>
                  </div>
                )}
              <section key={current.id + '-' + season}><Suspense fallback={<Busy />}>
                {current.id.startsWith('fejef') ? (
                  <FejefAdmin mode={current.id} notify={notify} />
                ) : current.id === 'graduation-calendar' ? (
                  <GraduationCalendar
                    catalog={catalog}
                    can={can}
                    notify={notify}
                    initialDate={
                      /^\d{4}-\d{2}-\d{2}$/.test(route.split('/')[1] || '')
                        ? route.split('/')[1]
                        : undefined
                    }
                    highlightedActivity={route.split('/')[2]}
                  />
                ) : current.id === 'overview' ? (
                  <SiteOverview can={can} />
                ) : current.id === 'students' && route === 'students/plaquinhas' ? (
                  <GraduationOps key={route} mode="plaquinhas" catalog={catalog} can={can} notify={notify} />
                ) : current.id === 'graduation-ops' ? (
                  <Suspense fallback={<Busy />}>
                    <GraduationOps catalog={catalog} can={can} notify={notify} />
                  </Suspense>
                ) : current.id === 'graduation-overview' ? (
                  <GraduationOverview />
                ) : current.id === 'schools' ? (
                  <Schools
                    catalog={catalog}
                    can={can}
                    notify={notify}
                    onChange={() => refresh((v) => v + 1)}
                  />
                ) : current.id === 'contacts' ? (
                  <Contacts notify={notify} />
                ) : ['contracts', 'finance', 'attendance', 'packages'].includes(current.id) ? (
                  <PhotoWorkspace mode={current.id} catalog={catalog} can={can} notify={notify} />
                ) : ['authorizations'].includes(current.id) ? (
                  <Operations mode={current.id} catalog={catalog} can={can} notify={notify} />
                ) : current.id === 'seasons' ? (
                  <SeasonWorkspace
                    admin={admin}
                    notify={notify}
                    onChange={() => refresh((v) => v + 1)}
                  />
                ) : current.id === 'site-settings' ? (
                  <Preferences mode={current.id} notify={notify} />
                ) : ['team', 'profile', 'backups'].includes(current.id) ? (
                  <Administration mode={current.id} notify={notify} />
                ) : current.id === 'legal-editor' ? (
                  <NodeLegal notify={notify} />
                ) : ['home-editor'].includes(current.id) ? (
                  <ContentEditor mode={current.id} notify={notify} />
                ) : current.id === 'university' ? (
                  <UniversityAdmin notify={notify} />
                ) : current.id === 'page-editor' ? (
                  <PageEditor notify={notify} />
                ) : current.id === 'pages' ? (
                  <PublicPages notify={notify} />
                ) : current.id === 'emails' ? (
                  <GraduationOps mode="communication" catalog={catalog} can={can} notify={notify} />
                ) : current.id === 'help' ? (
                  <>
                    <p>
                      Use o menu para organizar as escolas, inscrições, documentos, fotos e
                      convites. As alterações são separadas por temporada.
                    </p>
                    {admin && (
                      <div className="my-5 flex flex-wrap gap-3">
                        {[
                          ['atualizar-emails.php', 'Central de e-mails'],
                          ['atualizar-privacidade.php', 'Privacidade'],
                          ['atualizar-inscricoes.php', 'Responsável'],
                        ].map(([href, label]) => (
                          <a
                            className="rounded-lg border bg-white p-3 text-sm text-sky-700"
                            key={href}
                            href={href}
                          >
                            Ativação: {label}
                          </a>
                        ))}
                      </div>
                    )}
                    {boot.user.role === 'admin' && (
                      <Operations mode="help" catalog={catalog} can={can} notify={notify} />
                    )}
                  </>
                ) : (
                  <Records kind={current.id} catalog={catalog} can={can} notify={notify} />
                )}
              </Suspense></section>
            </>
          )}
          <footer className="border-t pt-5 text-center text-xs text-muted-foreground">
            {boot.brand} ·{' '}
            <a href="index.php" className="hover:underline">
              Voltar ao site
            </a>
          </footer>
        </main>
      </div>
      <Dialog open={toolsOpen} onOpenChange={setToolsOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
          <DialogTitle>Site e conta</DialogTitle>
          <DialogDescription>
            Ferramentas gerais. A organização das formaturas fica no menu lateral.
          </DialogDescription>
          <div className="grid gap-3 sm:grid-cols-2">
            {allowed
              .filter(
                (s) => outsideSidebar.includes(s.id) && !['contacts', 'page-editor'].includes(s.id),
              )
              .map((s) => (
                <a
                  key={s.id}
                  className="flex items-start gap-3 rounded-xl border p-4 transition hover:bg-slate-50"
                  href={'#' + s.id}
                  title={s.title}
                  onClick={() => setToolsOpen(false)}
                >
                  <s.icon className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" />
                  <div>
                    <p className="text-sm font-semibold">{s.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{s.subtitle}</p>
                  </div>
                </a>
              ))}
          </div>
        </DialogContent>
      </Dialog>
      {notice && (
        <div
          role={notice.error ? 'alert' : 'status'}
          className={
            'fixed bottom-4 right-4 z-[100] flex max-w-[calc(100%-32px)] items-start gap-3 rounded-xl border bg-white p-4 text-sm shadow-lg sm:max-w-sm ' +
            (notice.error ? 'border-rose-200 text-rose-800' : 'border-emerald-200 text-slate-700')
          }
        >
          {notice.error ? (
            <CircleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <p>{notice.message}</p>
          <button
            className="sl-toast-dismiss"
            aria-label="Fechar mensagem"
            onClick={() => setNotice(null)}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

function SideLink({ section: s, current, close }: any) {
  return (
    <a
      href={'#' + s.id}
      title={s.title}
      aria-current={current === s.id ? 'page' : undefined}
      onClick={close}
      className={
        'mb-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors ' +
        (current === s.id ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50')
      }
    >
      <s.icon className="h-[18px] w-[18px] shrink-0" />
      {s.navTitle || s.title}
    </a>
  );
}
function NavGroup({ group, sections, current, close }: any) {
  const items = group.items
    .map((id: string) => sections.find((s: any) => s.id === id))
    .filter(Boolean);
  const active = items.some((s: any) => s.id === current);
  const [open, setOpen] = useState(active);
  useEffect(() => { setOpen(active); }, [current, active]);
  if (!items.length) return null;
  return (
    <div className="sl-nav-section" role="group" aria-label={group.title}>
      <button type="button" className="sl-nav-group-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>{group.title}</span><ChevronDown aria-hidden="true" className={open ? "rotate-180" : ""} />
      </button>
      <div hidden={!open} className="sl-nav-group-items">
        {items.map((s: any) => (
          <SideLink key={s.id} section={s} current={current} close={close} />
        ))}
      </div>
    </div>
  );
}

function FormaturasMenu({ sections, current, close, collapsed, expand }: any) {
  const ids = [
      'graduation-overview',
      ...formaturaGroups.flatMap((g) => g.items),
      ...graduationTools,
      'page-editor',
    ],
    active = ids.includes(current),
    [open, setOpen] = useState(active);
  useEffect(() => {
    setOpen(active);
  }, [current]);
  if (!sections.some((s) => ids.includes(s.id))) return null;
  return (
    <div className="mb-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="navigation-formaturas"
        className={
          'sl-project-trigger flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold ' +
          (active ? 'bg-sky-50 text-sky-800' : 'text-slate-700 hover:bg-slate-50')
        }
        onClick={() => {
          if (collapsed) {
            expand?.();
            setOpen(true);
          } else setOpen(!open);
        }}
      >
        <GraduationCap className="h-5 w-5" />
        Formaturas
        <ChevronDown
          className={'ml-auto h-4 w-4 transition-transform ' + (open ? 'rotate-180' : '')}
        />
      </button>
      <div id="navigation-formaturas" hidden={!open} className="sl-project-navigation">
        {sections
          .filter((s: any) => s.id === 'graduation-overview')
          .map((s: any) => (
            <SideLink key={s.id} section={s} current={current} close={close} />
          ))}
        {formaturaGroups.map((group) => (
          <NavGroup
            key={group.id}
            group={group}
            sections={sections}
            current={current}
            close={close}
          />
        ))}
        {!!sections.filter((s: any) => graduationTools.includes(s.id)).length && (
          <details className="sl-nav-tools" open={graduationTools.includes(current)} key={current}>
            <summary>
              Ferramentas e ajustes
              <ChevronDown className="h-4 w-4 transition-transform" aria-hidden="true" />
            </summary>
            {sections
              .filter((s: any) => graduationTools.includes(s.id))
              .map((s: any) => (
                <SideLink key={s.id} section={s} current={current} close={close} />
              ))}
          </details>
        )}
      </div>
    </div>
  );
}

function FejefMenu({ sections, current, close, collapsed, expand }: any) {
  const active = String(current).startsWith('fejef'),
    [open, setOpen] = useState(active);
  useEffect(() => {
    setOpen(active);
  }, [current]);
  const entries = sections.filter((s) => s.id.startsWith('fejef'));
  if (!entries.length) return null;
  return (
    <div className="mb-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="navigation-fejef"
        className={
          'sl-project-trigger flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold ' +
          (active ? 'bg-sky-50 text-sky-800' : 'text-slate-700 hover:bg-slate-50')
        }
        onClick={() => {
          if (collapsed) {
            expand?.();
            setOpen(true);
          } else setOpen(!open);
        }}
      >
        <Compass className="h-5 w-5" />
        FEJEF
        <ChevronDown
          className={'ml-auto h-4 w-4 transition-transform ' + (open ? 'rotate-180' : '')}
        />
      </button>
      <div id="navigation-fejef" hidden={!open} className="mt-2">
        {entries.map((s) => (
          <SideLink key={s.id} section={s} current={current} close={close} />
        ))}
      </div>
    </div>
  );
}
