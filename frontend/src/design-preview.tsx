import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  LayoutDashboard,
  GraduationCap,
  Compass,
  BookOpen,
  Users,
  School,
  Search,
  Plus,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  CircleAlert,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
} from 'lucide-react';
import { Button } from './components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './components/ui/card';
import { Input } from './components/ui/input';
import { PanelSelect } from './components/ui/panel-select';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from './components/ui/dialog';
import './index.css';
import './panel-design.css';
document.body.dataset.surface = 'panel';
const rows = [
  {
    name: 'Ana Oliveira',
    initials: 'AO',
    school: 'Escola Horizonte',
    class: '3º ano A',
    status: 'Autorizado',
  },
  {
    name: 'Lucas Santos',
    initials: 'LS',
    school: 'Escola Horizonte',
    class: '3º ano B',
    status: 'Não autorizado',
  },
  {
    name: 'Mariana Costa',
    initials: 'MC',
    school: 'Escola do Futuro',
    class: '9º ano A',
    status: 'Autorizado',
  },
];
function Preview() {
  const [query, setQuery] = useState(''),
    [status, setStatus] = useState(''),
    [open, setOpen] = useState(false),
    [notice, setNotice] = useState(''),
    [compact, setCompact] = useState(false),
    [mobile, setMobile] = useState(false);
  const data = rows.filter(
    (r) => r.name.toLowerCase().includes(query.toLowerCase()) && (!status || r.status === status),
  );
  return (
    <div className="sl-shell min-h-screen" data-collapsed={compact}>
      <aside
        className={
          'sl-sidebar fixed inset-y-0 left-0 flex-col border-r ' +
          (mobile ? '!flex !z-50 w-60' : 'hidden lg:flex')
        }
      >
        <a className="sl-brand" href="index.php">
          <div>
            <img src="assets/home/logo-2027.png" alt="Se Ligue" />
            <span className="sl-workspace-label">Workspace da equipe</span>
          </div>
        </a>
        <nav className="sl-navigation flex-1">
          <a href="#overview" aria-current="page" className="mb-2 flex items-center gap-3">
            <LayoutDashboard />
            Visão geral
          </a>
          <p className="mb-2 mt-6 px-3 text-[10px] uppercase tracking-wider text-muted-foreground">
            Projetos
          </p>
          {[
            [GraduationCap, 'Formaturas'],
            [Compass, 'FEJEF'],
            [BookOpen, 'AprovaQuest'],
          ].map(([Icon, label]: any) => (
            <a key={label} href="#tables" className="flex items-center gap-3">
              <Icon />
              {label}
            </a>
          ))}
          <p className="mb-2 mt-6 px-3 text-[10px] uppercase tracking-wider text-muted-foreground">
            Componentes
          </p>
          <a href="#forms" className="flex items-center gap-3">
            <Settings />
            Formulários e estados
          </a>
        </nav>
        <div className="sl-sidebar-footer border-t">
          <p className="text-xs font-semibold">Se Ligue Workspace</p>
          <p className="mt-1 text-[11px] text-muted-foreground">Biblioteca visual · 1.2</p>
          <Button className="mt-3 lg:hidden" variant="ghost" onClick={() => setMobile(false)}>
            <X />
            Fechar menu
          </Button>
        </div>
      </aside>
      <div className="sl-main-shell">
        <header className="sl-topbar sticky top-0 z-30 border-b">
          <div className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-3 px-4 sm:px-8">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                className="hidden lg:inline-flex"
                aria-label="Recolher ou expandir menu"
                onClick={() => setCompact(!compact)}
              >
                {compact ? <PanelLeftOpen /> : <PanelLeftClose />}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label="Abrir menu"
                onClick={() => setMobile(true)}
              >
                <Menu />
              </Button>
              <span className="text-xs text-muted-foreground">
                Grupo Se Ligue <span className="mx-2 text-slate-300">/</span> Workspace
              </span>
            </div>
            <a href="login" className="text-xs text-primary">
              Acessar painel <ArrowUpRight className="inline h-3 w-3" />
            </a>
          </div>
        </header>
        <main className="sl-page mx-auto max-w-[1480px] space-y-7 px-4 sm:px-8" id="overview">
          <div className="sl-page-heading">
            <p>SE LIGUE WORKSPACE</p>
            <h1>Mais clareza para cada projeto.</h1>
            <p>
              Prévia do novo design system. Dados fictícios; nenhuma ação desta página altera
              cadastros.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              [Users, 'Alunos', '248', 'Inscrições da temporada', '#0073ff', '#edf3fc'],
              [
                CheckCircle2,
                'Autorizações',
                '192',
                '77% dos alunos autorizados',
                '#23815b',
                '#edf9f2',
              ],
              [School, 'Escolas', '12', 'Distribuídas em 38 turmas', '#0073ff', '#edf3fc'],
              [
                Compass,
                'Voluntários FEJEF',
                '46',
                'Equipe para a próxima edição',
                '#6b8140',
                '#f4f8e9',
              ],
            ].map(([Icon, title, value, desc, color, bg]: any) => (
              <Card key={title}>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">{title}</span>
                    <span className="rounded-md p-2" style={{ color, background: bg }}>
                      <Icon size={16} />
                    </span>
                  </div>
                  <p className="mt-3 text-[28px] font-semibold tracking-tight">{value}</p>
                  <p className="mt-2 text-[11px] text-muted-foreground">{desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
          <Card id="tables">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>Alunos da temporada</CardTitle>
                  <CardDescription className="mt-2">
                    Consulte inscrições e identifique o próximo passo.
                  </CardDescription>
                </div>
                <Button onClick={() => setOpen(true)}>
                  <Plus />
                  Novo aluno
                </Button>
              </div>
            </CardHeader>
            <CardContent spacing="below-header">
              <div className="mb-5 flex flex-wrap items-center gap-3">
                <div className="relative min-w-48 flex-1">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    className="pl-9"
                    aria-label="Buscar aluno de exemplo" placeholder="Buscar aluno…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <PanelSelect
                  aria-label="Filtrar autorização"
                  className="w-48"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="">Todas as autorizações</option>
                  <option>Autorizado</option>
                  <option>Não autorizado</option>
                </PanelSelect>
                <span className="text-xs text-muted-foreground">
                  {data.length} de {rows.length} alunos
                </span>
              </div>
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-left">
                  <thead>
                    <tr>
                      {['Aluno', 'Escola', 'Turma', 'Autorização'].map((x) => (
                        <th scope="col" className="px-4" key={x}>
                          {x}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((r) => (
                      <tr key={r.name} className="border-b last:border-b-0">
                        <td className="px-4">
                          <div className="flex items-center gap-3">
                            <span className="grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-[10px] text-slate-500">
                              {r.initials}
                            </span>
                            <span className="font-medium">{r.name}</span>
                          </div>
                        </td>
                        <td className="px-4 text-muted-foreground">{r.school}</td>
                        <td className="whitespace-nowrap px-4 text-muted-foreground">{r.class}</td>
                        <td className="px-4">
                          <span
                            className={
                              'inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-1 text-[10px] font-medium ' +
                              (r.status === 'Autorizado'
                                ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
                                : 'border-rose-100 bg-rose-50 text-rose-700')
                            }
                          >
                            {r.status === 'Autorizado' ? (
                              <CheckCircle2 size={12} />
                            ) : (
                              <Clock size={12} />
                            )}
                            {r.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!data.length && (
                  <p className="p-8 text-center text-sm text-muted-foreground">
                    Nenhum aluno com esse filtro.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
          <div className="grid items-start gap-5 lg:grid-cols-2" id="forms">
            <Card>
              <CardHeader>
                <CardTitle>Campos que orientam</CardTitle>
                <CardDescription>Rótulos claros, bordas suaves e foco visível.</CardDescription>
              </CardHeader>
              <CardContent spacing="below-header">
                <form
                  className="space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setNotice('Exemplo validado. Nenhum dado foi gravado.');
                  }}
                >
                  <label className="grid gap-2">
                    Nome completo
                    <Input required placeholder="Como você se chama?" />
                  </label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="grid gap-2">
                      Escola
                      <PanelSelect required name="school" defaultValue="">
                        <option value="" disabled>
                          Selecione uma escola
                        </option>
                        <option value="1">Escola Horizonte</option>
                        <option value="2">Escola do Futuro</option>
                      </PanelSelect>
                    </label>
                    <label className="grid gap-2">
                      Turma
                      <PanelSelect required name="class" defaultValue="">
                        <option value="" disabled>
                          Selecione uma turma
                        </option>
                        <option>3º ano A</option>
                        <option>3º ano B</option>
                      </PanelSelect>
                    </label>
                  </div>
                  <div className="flex gap-2 pt-2">
                    <Button type="submit">Salvar exemplo</Button>
                    <Button variant="outline" type="reset">
                      Limpar
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Uma linguagem para todos os estados</CardTitle>
                <CardDescription>Cor, ícone e texto trabalham juntos.</CardDescription>
              </CardHeader>
              <CardContent spacing="below-header" className="space-y-3">
                {[
                  [
                    CheckCircle2,
                    'Autorização recebida',
                    'O aluno está pronto para a próxima etapa.',
                    'border-emerald-100 bg-emerald-50 text-emerald-800',
                  ],
                  [
                    Clock,
                    'Aguardando responsável',
                    'Envie o link da autorização para continuar.',
                    'border-amber-100 bg-amber-50 text-amber-800',
                  ],
                  [
                    CircleAlert,
                    'Confira os dados',
                    'Revise os campos destacados antes de salvar.',
                    'border-rose-100 bg-rose-50 text-rose-800',
                  ],
                ].map(([Icon, title, text, classes]: any) => (
                  <div
                    key={title}
                    className={'flex items-start gap-3 rounded-lg border p-3 ' + classes}
                  >
                    <Icon size={16} className="mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs font-medium">{title}</p>
                      <p className="mt-1 text-[11px] opacity-80">{text}</p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
          <p className="text-center text-[11px] text-muted-foreground">
            Identidade Se Ligue · Azul #0073ff · Verde #9BD622 · React + Tailwind + Shadcn/Radix
          </p>
        </main>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>Novo aluno</DialogTitle>
          <DialogDescription>Exemplo do padrão visual dos formulários do painel.</DialogDescription>
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              setOpen(false);
              setNotice('Prévia concluída. Nenhum aluno foi cadastrado.');
            }}
          >
            <label className="grid gap-2">
              Nome completo
              <Input required autoComplete="off" />
            </label>
            <label className="grid gap-2">
              Escola
              <PanelSelect required name="school" defaultValue="">
                <option value="" disabled>
                  Selecione
                </option>
                <option value="1">Escola Horizonte</option>
              </PanelSelect>
            </label>
            <div className="mt-2 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit">Concluir exemplo</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      {notice && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex max-w-[calc(100vw-40px)] items-center gap-3 rounded-lg border bg-white p-4 text-xs shadow-lg"
        >
          <CheckCircle2 size={17} className="text-emerald-600" />
          {notice}
          <button aria-label="Fechar mensagem" onClick={() => setNotice('')}>
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById('react-root')!).render(<Preview />);
