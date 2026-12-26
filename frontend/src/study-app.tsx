import { Dialog, DialogContent, DialogTitle, DialogDescription } from './components/ui/dialog';
import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Crown,
  Star,
  ChevronRight,
  Clock,
  Coins,
  Flame,
  GraduationCap,
  Heart,
  Lock,
  Map,
  Medal,
  Moon,
  Pause,
  Play,
  RotateCcw,
  ShoppingBag,
  Sun,
  Trophy,
  Zap,
} from 'lucide-react';
import { Button } from './components/ui/button';
import { Input } from './components/ui/input';
import { Textarea } from './components/ui/textarea';
import {
  StudyContent,
  StudyState,
  STUDY_KEY,
  freshStudy,
  loadStudy,
  missions,
  shop,
  studyDay,
  studyLevel,
  studyReduce,
} from './lib/study';
import seed from './study-seed.json';
export const defaultStudyContent = seed as StudyContent;
export function useStudy(content: StudyContent) {
  const persistent = useRef(true);
  const storage = () => {
    try {
      return persistent.current ? localStorage.getItem(STUDY_KEY) : null;
    } catch {
      return null;
    }
  };
  const [state, setState] = useState(() => loadStudy(storage())),
    ref = useRef(state),
    [warning, setWarning] = useState('');
  function dispatch(event: any) {
    const raw = storage(),
      latest = raw ? loadStudy(raw) : ref.current,
      next = studyReduce(latest, event, content);
    ref.current = next;
    setState(next);
    try {
      localStorage.setItem(STUDY_KEY, JSON.stringify(next));
    } catch {
      persistent.current = false;
      setWarning(
        'O navegador não conseguiu salvar o progresso. Mantenha a página aberta; em modo privado, os dados podem ser apagados ao sair.',
      );
    }
    return next;
  }
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key !== STUDY_KEY) return;
      const s = loadStudy(e.newValue);
      ref.current = s;
      setState(s);
    };
    addEventListener('storage', sync);
    try {
      localStorage.setItem(STUDY_KEY, JSON.stringify(ref.current));
    } catch {
      persistent.current = false;
      setWarning(
        'O armazenamento está indisponível. O progresso será mantido somente enquanto esta página ficar aberta.',
      );
    }
    return () => removeEventListener('storage', sync);
  }, []);
  return { state, dispatch, warning };
}
const tabs = [
  { id: 'trail', label: 'Trilha', icon: Map },
  { id: 'missions', label: 'Missões', icon: Zap },
  { id: 'focus', label: 'Foco e escrita', icon: Clock },
  { id: 'awards', label: 'Conquistas', icon: Trophy },
];
function Panel({ title, children, aside }: any) {
  return (
    <section className="min-w-0 space-y-5 rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
function time(seconds: number) {
  const n = Math.max(0, Math.ceil(seconds));
  return (
    Math.floor(n / 60)
      .toString()
      .padStart(2, '0') +
    ':' +
    (n % 60).toString().padStart(2, '0')
  );
}
export function StudyApp({ config, brand = 'Grupo Se Ligue', logo = '' }: any) {
  const content: StudyContent = config.content || defaultStudyContent,
    { state: s, dispatch: changeStudy, warning } = useStudy(content),
    [tab, setTab] = useState('trail'),
    [clock, setClock] = useState(Date.now()),
    [theme, setTheme] = useState(() => {
      try {
        return localStorage.getItem('seligue.study.theme.v1') === 'dark';
      } catch {
        return false;
      }
    }),
    [notice, setNotice] = useState(''),
    [themeId, setThemeId] = useState(content.essays[0]?.id || ''),
    [showProfile, setShowProfile] = useState(false),
    [track, setTrack] = useState('admission'),
    [rewardToast, setRewardToast] = useState<any>(null),
    [victory, setVictory] = useState<any>(null),
    [pendingConfirm, setPendingConfirm] = useState<any>(null);
  const visibleStages = content.stages.filter((t) => (t.track || 'admission') === track);
  function dispatch(event: any) {
    const next = changeStudy(event);
    if (next.xp > s.xp)
      setRewardToast({
        xp: next.xp - s.xp,
        coins: Math.max(0, next.coins - s.coins),
        id: Date.now(),
      });
    return next;
  }
  useEffect(() => {
    if (s.result) setVictory(s.result);
  }, [s.result]);
  useEffect(() => {
    if (!rewardToast) return;
    const t = setTimeout(() => setRewardToast(null), 2800);
    return () => clearTimeout(t);
  }, [rewardToast]);
  const level = studyLevel(s.xp),
    active = content.stages.find((t) => t.id === s.quiz?.stage),
    question = active?.questions[s.quiz?.index || 0],
    quickQuestion = content.quick.find((q) => q.id === s.quick?.order[s.quick.index]),
    essay = content.essays.find((t) => t.id === themeId) || content.essays[0];
  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      setClock(now);
      if (
        studyDay(now) !== s.day ||
        (s.focus.running && now >= s.focus.end) ||
        (s.quick && !s.quick.finished && now >= s.quick.end)
      )
        dispatch({ type: 'tick' });
    };
    const timer = setInterval(tick, 500);
    const visible = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener('visibilitychange', visible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [s]);
  useEffect(() => {
    try {
      localStorage.setItem('seligue.study.theme.v1', theme ? 'dark' : 'light');
    } catch {}
  }, [theme]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(''), 7000);
    return () => clearTimeout(id);
  }, [notice]);
  function changeTab(id: string) {
    setTab(id);
    document.getElementById('study-content')?.focus();
  }
  function startStage(id: string) {
    if (s.quiz?.stage === id) {
      setTab('trail');
      return;
    }
    if (s.quiz) {
      setPendingConfirm({
        message:
          'Iniciar outra etapa e encerrar a tentativa atual? Os pontos já conquistados serão mantidos.',
        event: { type: 'start-stage', id },
        tab: 'trail',
      });
      return;
    }
    dispatch({ type: 'start-stage', id });
    setTab('trail');
  }
  const nextStage = visibleStages.find((t) => !s.completed.includes(t.id)) || visibleStages[0];
  const focusSeconds = s.focus.running ? (s.focus.end - clock) / 1000 : s.focus.remaining;
  if (!config.enabled)
    return (
      <div className="mx-auto max-w-2xl space-y-5 p-8">
        <a href="index.php" className="text-sm text-sky-700">
          ← Voltar ao site
        </a>
        <h1 className="text-3xl font-bold">{config.title}</h1>
        <p>Estamos preparando as próximas atividades. Volte em breve.</p>
      </div>
    );
  return (
    <div
      className={
        (theme ? 'study-dark ' : '') + 'aq-game min-h-screen bg-background text-foreground'
      }
    >
      <a
        href="#study-content"
        className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-card focus:p-4"
      >
        Pular para atividades
      </a>
      <header className="aq-header border-b bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <a href="index.php" className="flex items-center gap-3">
            {logo ? (
              <img className="h-12 max-w-40 object-contain" src={logo} alt={brand} />
            ) : (
              <GraduationCap className="h-8 w-8 text-primary" />
            )}
            <span className="text-sm font-semibold">
              {brand}
              <span className="block text-xs font-normal text-muted-foreground">
                Universitários
              </span>
            </span>
          </a>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setShowProfile(!showProfile)}>
              Meu progresso
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setTheme(!theme)}
              aria-label={theme ? 'Usar tema claro' : 'Usar tema escuro'}
            >
              {theme ? <Sun /> : <Moon />}
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href="index.php">Voltar ao site</a>
            </Button>
          </div>
        </div>
      </header>
      <main
        id="study-content"
        tabIndex={-1}
        className="mx-auto max-w-6xl space-y-6 px-4 py-7 pb-28 outline-none sm:px-6 md:pb-10"
      >
        <section className="aq-hero grid gap-6 overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-700 p-6 text-white shadow-sm sm:p-8 md:grid-cols-[1fr_280px]">
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[.18em] text-indigo-100">
              Universitários · aprenda no seu ritmo
            </p>
            <h1 className="text-3xl font-bold leading-tight sm:text-4xl">{config.title}</h1>
            <p className="max-w-xl text-sm leading-relaxed text-indigo-100">{config.intro}</p>
            <p className="aq-player-title pt-2 text-sm font-semibold">
              {s.name ? 'Olá, ' + s.name + '. ' : ''}
              {s.title || level.title}
            </p>
          </div>
          <div className="self-center rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span>Nível {level.level}</span>
              <strong>{s.xp} XP</strong>
            </div>
            <progress
              aria-label="Progresso do nível"
              className="mt-3 h-2 w-full"
              value={level.progress}
              max={100}
            />
            <p className="mt-3 text-xs text-indigo-100">
              {level.next
                ? level.next - s.xp + ' XP para o próximo nível'
                : 'Último nível da jornada inicial'}
            </p>
            <p className="mt-2 text-xs text-indigo-100">
              {s.completed.filter((id) => content.stages.some((t) => t.id === id)).length} de{' '}
              {content.stages.length} etapas concluídas
            </p>
          </div>
        </section>
        <div className="aq-stats grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            [Flame, 'Sequência', s.streak + ' dia(s)'],
            [Coins, 'Moedas de estudo', s.coins],
            [Heart, 'Energia', s.lives + '/5'],
            [CheckCircle2, 'Acertos de hoje', s.correct.length],
          ].map(([Icon, label, value]: any) => (
            <div className="flex items-center gap-3 rounded-xl border bg-card p-4" key={label}>
              <Icon className="h-5 w-5 shrink-0 text-primary" />
              <div>
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-1 text-lg font-semibold">{value}</p>
              </div>
            </div>
          ))}
        </div>
        {warning && (
          <p role="alert" className="rounded-xl border border-amber-300 bg-card p-4 text-sm">
            {warning}
          </p>
        )}
        <p className="text-xs leading-relaxed text-muted-foreground">
          Seu progresso é pessoal e fica salvo neste navegador. Não há sincronização entre
          aparelhos. A fonte aparece nas questões importadas. Exercícios autorais são identificados
          separadamente; a plataforma não tem vínculo com as instituições. Moedas e títulos são
          virtuais.
        </p>
        {showProfile && (
          <Panel title="Meu progresso">
            <label className="block max-w-sm space-y-2 text-sm">
              Como quer ser chamado?
              <Input
                maxLength={80}
                defaultValue={s.name}
                onBlur={(e) => dispatch({ type: 'name', value: e.target.value })}
              />
            </label>
            <p className="text-sm text-muted-foreground">
              {s.focusTotal} ciclo(s) de foco concluído(s) · recorde relâmpago: {s.best} acertos.
              Missões e energia renovam à meia-noite de Brasília. Proteções disponíveis: {s.shields}
              .
            </p>
            <p className="text-sm text-muted-foreground">
              A energia indica seu treino; ela não bloqueia o aprendizado. Repetir um acerto no
              mesmo dia não concede novos pontos. A conclusão de uma etapa concede o bônus somente
              uma vez.
            </p>
          </Panel>
        )}
        <nav
          className="hidden gap-2 rounded-xl border bg-card p-2 md:flex"
          aria-label="Atividades de estudo"
        >
          {tabs.map((t) => (
            <Button
              key={t.id}
              className="flex-1"
              variant={tab === t.id ? 'default' : 'ghost'}
              aria-current={tab === t.id ? 'page' : undefined}
              onClick={() => changeTab(t.id)}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
            </Button>
          ))}
        </nav>
        {notice && (
          <p role="status" className="rounded-xl border border-emerald-400 bg-card p-4 text-sm">
            {notice}
          </p>
        )}
        {tab === 'trail' &&
          (s.quiz && active && question ? (
            <Panel
              title={active.title}
              aside={
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setPendingConfirm({
                      message:
                        'Encerrar esta tentativa? Seus pontos já conquistados serão mantidos.',
                      event: { type: 'end-stage' },
                    });
                  }}
                >
                  Encerrar tentativa
                </Button>
              }
            >
              <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
                <span>
                  Questão {s.quiz.index + 1} de {active.questions.length}
                </span>
                <span>{active.area}</span>
              </div>
              <progress
                className="h-2 w-full"
                max={active.questions.length}
                value={s.quiz.index + 1}
              />
              <div className="aq-arena">
                <span className="aq-eyebrow">
                  {s.quiz.combo ? 'COMBO ' + Math.min(3, s.quiz.combo) + '× · ' : ''}MISSÃO EM
                  ANDAMENTO
                </span>
              </div>
              <h3 className="whitespace-pre-wrap text-xl font-semibold leading-relaxed">
                {question.prompt}
              </h3>
              {question.image && (
                <img
                  src={question.image}
                  alt={question.image_alt || 'Imagem da questão'}
                  className="max-h-[500px] max-w-full rounded-xl border bg-white object-contain"
                />
              )}
              {!question.citation && <p className="aq-citation">Exercício autoral de prática</p>}
              {question.citation && (
                <p className="aq-citation">
                  {question.citation.kind === 'official' ? 'Fonte: ' : 'Exercício autoral · '}
                  {[
                    question.citation.institution,
                    question.citation.exam,
                    question.citation.year,
                    question.citation.booklet ? 'caderno ' + question.citation.booklet : '',
                    question.citation.number ? 'questão ' + question.citation.number : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  {question.citation.url && (
                    <>
                      {' '}
                      ·{' '}
                      <a href={question.citation.url} target="_blank" rel="noopener noreferrer">
                        Conferir origem
                      </a>
                    </>
                  )}
                </p>
              )}
              <div role="radiogroup" aria-label="Alternativas" className="grid gap-3">
                {question.options.map((option, i) => (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={s.quiz!.selected === i}
                    disabled={s.quiz!.answered}
                    key={i}
                    onClick={() => dispatch({ type: 'select', index: i })}
                    onKeyDown={(e) => {
                      if (['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(e.key)) {
                        e.preventDefault();
                        const n =
                          (i +
                            (['ArrowDown', 'ArrowRight'].includes(e.key)
                              ? 1
                              : question.options.length - 1)) %
                          question.options.length;
                        dispatch({ type: 'select', index: n });
                        (
                          e.currentTarget.parentElement?.querySelectorAll('button')[
                            n
                          ] as HTMLButtonElement
                        )?.focus();
                      }
                    }}
                    className={
                      'flex items-start gap-3 rounded-xl border p-4 text-left text-sm leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ' +
                      (s.quiz!.answered && i === question.answer
                        ? 'border-emerald-500 bg-emerald-500/10'
                        : s.quiz!.selected === i
                          ? 'border-primary bg-accent'
                          : 'hover:bg-accent')
                    }
                  >
                    <span className="font-bold">{String.fromCharCode(65 + i)}.</span>
                    {option}
                  </button>
                ))}
              </div>
              {s.quiz.answered && (
                <div
                  role="status"
                  className={
                    'aq-feedback ' +
                    (s.quiz.selected === question.answer ? 'is-correct' : 'is-wrong')
                  }
                >
                  <p className="font-semibold">
                    {s.quiz.selected === question.answer
                      ? 'Resposta correta!'
                      : 'Vamos aprender com esta questão.'}
                  </p>
                  <p className="text-sm">Resposta: {question.options[question.answer]}</p>
                  <p className="text-sm leading-relaxed">{question.explanation}</p>
                </div>
              )}
              <div className="flex justify-end">
                <Button
                  disabled={s.quiz.selected === null}
                  onClick={() => dispatch({ type: s.quiz!.answered ? 'next' : 'answer' })}
                >
                  {s.quiz.answered
                    ? s.quiz.index + 1 === active.questions.length
                      ? 'Concluir etapa'
                      : 'Próxima questão'
                    : 'Conferir resposta'}
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </Panel>
          ) : (
            <div className="space-y-5">
              {s.result && (
                <Panel title="Etapa concluída">
                  <p className="text-sm">
                    {s.result.title} · {s.result.score}/{s.result.total} acertos · +{s.result.xp} XP
                    de bônus de conclusão.
                  </p>
                </Panel>
              )}
              <div className="aq-path-picker">
                <div>
                  <p className="aq-eyebrow">ESCOLHA SUA JORNADA</p>
                  <h2 className="text-2xl font-bold">Um desafio de cada vez.</h2>
                </div>
                <div className="aq-path-pills">
                  {[
                    ['admission', 'Rumo à universidade'],
                    ['graduation', 'Já estou na graduação'],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={track === id}
                      onClick={() => setTrack(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              {nextStage && (
                <div className="aq-next-mission">
                  <div>
                    <span className="aq-eyebrow">
                      {s.completed.includes(nextStage.id)
                        ? 'CONTINUE PRATICANDO'
                        : 'SUA PRÓXIMA MISSÃO'}
                    </span>
                    <h3>{nextStage.title}</h3>
                    <p>{nextStage.questions.length} desafios para avançar na jornada</p>
                  </div>
                  <Button onClick={() => startStage(nextStage.id)}>
                    Jogar agora <Play className="h-4 w-4" />
                  </Button>
                </div>
              )}
              <div className="aq-world-map" aria-label="Mapa de fases">
                {visibleStages.map((stage, i) => {
                  const complete = s.completed.includes(stage.id),
                    unlocked = i === 0 || s.completed.includes(visibleStages[i - 1].id),
                    boss = i === visibleStages.length - 1;
                  return (
                    <article
                      key={stage.id}
                      className={
                        'aq-stage aq-color-' +
                        (i % 4) +
                        (complete ? ' is-complete' : !unlocked ? ' is-locked' : ' is-ready')
                      }
                    >
                      <div className="aq-stage-node" aria-hidden="true">
                        {complete ? (
                          <CheckCircle2 />
                        ) : !unlocked ? (
                          <Lock />
                        ) : boss ? (
                          <Crown />
                        ) : (
                          <Star />
                        )}
                        <span>{i + 1}</span>
                      </div>
                      <div className="aq-stage-card">
                        <div className="aq-stage-label">
                          <span>
                            FASE {i + 1} · {stage.area}
                          </span>
                          <span>
                            {complete
                              ? '✓ CONQUISTADA'
                              : !unlocked
                                ? 'BLOQUEADA'
                                : boss
                                  ? 'DESAFIO FINAL'
                                  : 'SUA VEZ!'}
                          </span>
                        </div>
                        <h2>{stage.title}</h2>
                        <p>
                          {stage.questions.length} questões ·{' '}
                          {complete
                            ? 'Revisar também faz parte da jornada.'
                            : 'Conclua para liberar a próxima fase.'}
                        </p>
                        <div className="aq-loot">
                          <span>
                            <Zap />+{stage.xp} XP
                          </span>
                          <span>
                            <Coins />+{stage.coins}
                          </span>
                          <small>Bônus na primeira conclusão</small>
                        </div>
                        <Button
                          disabled={!unlocked}
                          variant={complete ? 'outline' : 'default'}
                          onClick={() => startStage(stage.id)}
                        >
                          {s.quiz?.stage === stage.id
                            ? 'Retomar etapa'
                            : complete
                              ? 'Praticar novamente'
                              : 'Começar etapa'}
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </article>
                  );
                })}
                {!visibleStages.length && (
                  <section className="aq-empty">
                    <GraduationCap />
                    <h3>Uma nova jornada está chegando.</h3>
                    <p>
                      As missões de graduação aparecerão aqui quando forem revisadas e publicadas
                      pela equipe.
                    </p>
                  </section>
                )}
              </div>
            </div>
          ))}
        {tab === 'missions' && (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Panel title="Missões de hoje">
              <p className="text-sm text-muted-foreground">
                Pequenos objetivos para construir uma rotina.
              </p>
              {missions(s).map((m) => (
                <article className="space-y-3 rounded-xl border p-4" key={m.id}>
                  <div className="flex justify-between gap-3">
                    <h3 className="font-semibold">{m.title}</h3>
                    <span className="text-xs text-muted-foreground">
                      {m.current}/{m.goal}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">{m.description}</p>
                  <progress className="h-2 w-full" value={m.current} max={m.goal} />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-muted-foreground">
                      +{m.xp} XP · {m.coins} moedas
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={m.current < m.goal || s.claimed.includes(m.id)}
                      onClick={() => {
                        dispatch({ type: 'claim', id: m.id });
                        setNotice('Recompensa da missão resgatada.');
                      }}
                    >
                      {s.claimed.includes(m.id) ? 'Resgatada' : 'Resgatar recompensa'}
                    </Button>
                  </div>
                </article>
              ))}
            </Panel>
            <Panel title="Desafio relâmpago">
              <p className="text-sm text-muted-foreground">
                Até {content.quick.length} questões em 60 segundos. Os acertos já pontuados hoje
                continuam valendo como prática.
              </p>
              {s.quick && !s.quick.finished && quickQuestion ? (
                <>
                  <div className="flex items-center justify-between text-sm">
                    <span>
                      Questão {s.quick.index + 1}/{s.quick.order.length}
                    </span>
                    <strong>{time((s.quick.end - clock) / 1000)}</strong>
                  </div>
                  <h3 className="text-lg font-semibold">{quickQuestion.prompt}</h3>
                  <div className="grid gap-3">
                    {quickQuestion.options.map((o, i) => (
                      <Button
                        key={i}
                        variant="outline"
                        className="h-auto min-h-11 whitespace-normal justify-start text-left"
                        onClick={() =>
                          dispatch({ type: 'quick-answer', indexAt: s.quick!.index, answer: i })
                        }
                      >
                        {o}
                      </Button>
                    ))}
                  </div>
                  <p className="text-sm">{s.quick.score} acerto(s)</p>
                </>
              ) : (
                <>
                  {s.quick?.finished && (
                    <p role="status" className="rounded-xl bg-accent p-4 text-sm">
                      Desafio concluído: {s.quick.score} acertos. Recorde pessoal: {s.best}.
                    </p>
                  )}
                  <Button
                    onClick={() => {
                      const order = content.quick.map((q) => q.id);
                      for (let i = order.length - 1; i > 0; i--) {
                        const j = Math.floor(Math.random() * (i + 1));
                        [order[i], order[j]] = [order[j], order[i]];
                      }
                      dispatch({ type: 'start-quick', order });
                    }}
                  >
                    <Zap className="h-4 w-4" />
                    {s.quick ? 'Tentar novamente' : 'Iniciar desafio de 60 segundos'}
                  </Button>
                </>
              )}
            </Panel>
          </div>
        )}
        {tab === 'focus' && (
          <div className="grid items-start gap-5 lg:grid-cols-[.8fr_1.2fr]">
            <Panel title="Uma coisa de cada vez">
              <p className="text-sm text-muted-foreground">
                Escolha um objetivo, silencie as distrações e reserve um tempo para estudar.
              </p>
              <div className="flex gap-3">
                {[15, 25].map((n) => (
                  <Button
                    key={n}
                    variant={s.focus.minutes === n ? 'default' : 'outline'}
                    disabled={s.focus.running}
                    onClick={() => dispatch({ type: 'focus-duration', minutes: n })}
                  >
                    {n} minutos
                  </Button>
                ))}
              </div>
              <div className="rounded-2xl border bg-accent p-7 text-center">
                <p
                  className="font-mono text-5xl font-semibold tracking-tight"
                  aria-label="Tempo restante de foco"
                >
                  {time(focusSeconds)}
                </p>
                <p className="mt-3 text-sm text-muted-foreground">
                  {s.focus.running
                    ? 'Seu tempo de concentração está em andamento.'
                    : 'Pronto para começar ou continuar.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button
                  onClick={() =>
                    dispatch({ type: s.focus.running ? 'focus-pause' : 'focus-start' })
                  }
                >
                  {s.focus.running ? <Pause /> : <Play />}
                  {s.focus.running ? 'Pausar' : 'Iniciar foco'}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    if (s.focus.running) {
                      setPendingConfirm({
                        message: 'Zerar o cronômetro e encerrar o ciclo atual?',
                        event: { type: 'focus-reset' },
                      });
                      return;
                    }
                    dispatch({ type: 'focus-reset' });
                  }}
                >
                  <RotateCcw />
                  Reiniciar
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                O tempo continua ao mudar de aba ou recarregar a página. Até quatro ciclos por dia
                concedem pontos; você pode continuar usando o cronômetro depois disso.
              </p>
            </Panel>
            <Panel title="Redação express">
              <p className="text-sm text-muted-foreground">
                Pratique um parágrafo ou uma tese. O texto é salvo neste navegador; não há correção
                automática, envio para professor ou nota de IA.
              </p>
              <label className="block space-y-2 text-sm">
                Tema de escrita
                <select value={essay.id} onChange={(e) => setThemeId(e.target.value)}>
                  {content.essays.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </label>
              <details className="rounded-xl border p-4">
                <summary className="cursor-pointer text-sm font-medium">
                  Ideias de repertório para pesquisar
                </summary>
                <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
                  {essay.references.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-muted-foreground">
                  Confira as fontes originais antes de usar citações ou dados no seu texto.
                </p>
              </details>
              <label className="block space-y-2 text-sm">
                Seu texto
                <Textarea
                  rows={8}
                  maxLength={10000}
                  value={s.drafts[essay.id] || ''}
                  onChange={(e) => dispatch({ type: 'draft', id: essay.id, text: e.target.value })}
                  placeholder="Apresente sua ideia e desenvolva um argumento…"
                />
              </label>
              <p className="text-xs text-muted-foreground">
                {(s.drafts[essay.id] || '').trim().length}/10.000 caracteres · mínimo de 120 para
                salvar · rascunho automático
              </p>
              <Button
                disabled={(s.drafts[essay.id] || '').trim().length < 120}
                onClick={() => {
                  dispatch({ type: 'essay', id: essay.id });
                  setNotice(
                    'Texto salvo no seu histórico pessoal. A recompensa é concedida uma vez por tema a cada dia.',
                  );
                }}
              >
                Salvar texto no histórico
              </Button>
              {s.essays.length > 0 && (
                <details className="rounded-xl border p-4">
                  <summary className="cursor-pointer text-sm font-medium">
                    Meus textos ({s.essays.length}/30)
                  </summary>
                  <div className="mt-4 space-y-4">
                    {s.essays.map((e, i) => (
                      <article key={e.id + '-' + i} className="space-y-2 border-t pt-4">
                        <h3 className="text-sm font-semibold">{e.theme}</h3>
                        <p className="text-xs text-muted-foreground">
                          {new Date(e.date).toLocaleString('pt-BR')}
                        </p>
                        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                          {e.text}
                        </p>
                      </article>
                    ))}
                  </div>
                  <Button
                    variant="outline"
                    className="mt-4"
                    onClick={() => {
                      const text = s.essays
                          .map((e) => e.theme + '\n' + e.date + '\n\n' + e.text)
                          .join('\n\n---\n\n'),
                        url = URL.createObjectURL(
                          new Blob([text], { type: 'text/plain;charset=utf-8' }),
                        ),
                        a = document.createElement('a');
                      a.href = url;
                      a.download = 'meus-textos.txt';
                      a.click();
                      setTimeout(() => URL.revokeObjectURL(url), 10000);
                    }}
                  >
                    Baixar meus textos
                  </Button>
                </details>
              )}
            </Panel>
          </div>
        )}
        {tab === 'awards' && (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Panel title="Suas conquistas">
              <p className="text-sm text-muted-foreground">
                Sua evolução é o ponto de comparação. Sem ranking simulado ou dados de outros
                estudantes.
              </p>
              {[
                {
                  title: 'Primeira etapa',
                  done: s.completed.length > 0,
                  description: 'Conclua uma etapa da trilha.',
                },
                {
                  title: 'Mente rápida',
                  done: s.best >= 5,
                  description: 'Acerte cinco questões no desafio relâmpago.',
                },
                {
                  title: 'Tempo para aprender',
                  done: s.focusTotal > 0,
                  description: 'Conclua um ciclo de foco.',
                },
                {
                  title: 'Um novo horizonte',
                  done: s.xp >= 200,
                  description: 'Alcance o nível 2.',
                },
              ].map((a) => (
                <div className="flex items-start gap-3 rounded-xl border p-4" key={a.title}>
                  <Medal
                    className={
                      'h-6 w-6 shrink-0 ' + (a.done ? 'text-primary' : 'text-muted-foreground')
                    }
                  />
                  <div>
                    <h3 className="text-sm font-semibold">
                      {a.title} {a.done ? '· Conquistada' : '· Em progresso'}
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">{a.description}</p>
                  </div>
                </div>
              ))}
            </Panel>
            <Panel
              title="Lojinha de estudo"
              aside={<ShoppingBag className="h-5 w-5 text-primary" />}
            >
              <p className="text-sm text-muted-foreground">
                Use as moedas conquistadas nas atividades. Não há pagamento ou prêmio em dinheiro.
                Continuar aprendendo nunca depende da energia.
              </p>
              {shop.map((item) => {
                const owned = s.owned.includes(item.id),
                  disabled =
                    (!owned && s.coins < item.price) || (item.id === 'life' && s.lives === 5);
                return (
                  <article className="space-y-3 rounded-xl border p-4" key={item.id}>
                    <h3 className="font-semibold">{item.title}</h3>
                    <p className="text-sm text-muted-foreground">{item.description}</p>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs text-muted-foreground">
                        {owned ? 'Já conquistado' : item.price + ' moedas'}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={disabled}
                        onClick={() => {
                          dispatch({ type: 'buy', id: item.id });
                          setNotice(
                            owned ? 'Título ativado.' : 'Item adquirido com suas moedas de estudo.',
                          );
                        }}
                      >
                        {owned
                          ? 'Usar título'
                          : item.id === 'life' && s.lives === 5
                            ? 'Energia completa'
                            : s.coins < item.price
                              ? 'Faltam moedas'
                              : 'Trocar moedas'}
                      </Button>
                    </div>
                  </article>
                );
              })}
            </Panel>
          </div>
        )}
      </main>
      {rewardToast && (
        <div role="status" className="aq-reward-toast" key={rewardToast.id}>
          <Zap />
          <strong>+{rewardToast.xp} XP</strong>
          {rewardToast.coins > 0 && <span>+{rewardToast.coins} moedas</span>}
        </div>
      )}
      <Dialog
        open={!!pendingConfirm}
        onOpenChange={(open) => {
          if (!open) setPendingConfirm(null);
        }}
      >
        <DialogContent>
          <DialogTitle>Vamos confirmar?</DialogTitle>
          <DialogDescription>{pendingConfirm?.message}</DialogDescription>
          <div className="flex flex-wrap justify-end gap-3">
            <Button variant="outline" onClick={() => setPendingConfirm(null)}>
              Voltar
            </Button>
            <Button
              onClick={() => {
                dispatch(pendingConfirm.event);
                if (pendingConfirm.tab) setTab(pendingConfirm.tab);
                setPendingConfirm(null);
              }}
            >
              Confirmar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!victory}
        onOpenChange={(open) => {
          if (!open) setVictory(null);
        }}
      >
        <DialogContent className="aq-victory sm:max-w-lg">
          <DialogTitle>Missão conquistada!</DialogTitle>
          <DialogDescription>{victory?.title}</DialogDescription>
          <div className="aq-victory-badge">
            <Trophy />
          </div>
          <p className="aq-victory-score">
            {victory?.score}/{victory?.total}
            <span>acertos nesta etapa</span>
          </p>
          <p className="text-center text-sm">
            {victory?.xp
              ? '+' + victory.xp + ' XP de bônus de conclusão'
              : 'Revisão concluída. Continue fortalecendo seu conhecimento.'}
          </p>
          <Button onClick={() => setVictory(null)}>
            Continuar jornada <ChevronRight />
          </Button>
        </DialogContent>
      </Dialog>
      <nav
        className="aq-mobile-nav fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t bg-card/95 px-2 pb-[max(.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur md:hidden"
        aria-label="Atividades de estudo no celular"
      >
        {tabs.map((t) => (
          <button
            type="button"
            key={t.id}
            aria-current={tab === t.id ? 'page' : undefined}
            className={
              'flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-medium ' +
              (tab === t.id ? 'bg-accent text-primary' : 'text-muted-foreground')
            }
            onClick={() => changeTab(t.id)}
          >
            <t.icon className="h-5 w-5" />
            {t.label}
          </button>
        ))}
      </nav>
      <footer className="mx-auto max-w-6xl px-5 pb-28 text-center text-xs text-muted-foreground md:pb-8">
        <a href="privacidade.php" className="underline">
          Privacidade
        </a>{' '}
        · {brand}
      </footer>
    </div>
  );
}
