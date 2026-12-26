export type Question = {
  id: string;
  prompt: string;
  options: string[];
  answer: number;
  explanation?: string;
  image?: string;
  image_alt?: string;
  citation?: {
    institution: string;
    exam: string;
    year: number | null;
    booklet: string;
    number: string;
    url: string;
    kind: string;
  };
};
export type Stage = {
  id: string;
  title: string;
  area: string;
  xp: number;
  coins: number;
  questions: Question[];
  track?: string;
};
export type StudyContent = {
  stages: Stage[];
  quick: Question[];
  essays: { id: string; title: string; references: string[] }[];
};
export type StudyState = {
  version: 1;
  name: string;
  xp: number;
  coins: number;
  lives: number;
  streak: number;
  lastActivity: string;
  shields: number;
  completed: string[];
  owned: string[];
  title: string;
  best: number;
  focusTotal: number;
  day: string;
  correct: string[];
  stagesToday: string[];
  focusToday: number;
  essaysToday: string[];
  claimed: string[];
  drafts: Record<string, string>;
  essays: { id: string; theme: string; text: string; date: string }[];
  quiz: null | {
    stage: string;
    index: number;
    selected: number | null;
    answered: boolean;
    right: number;
    combo?: number;
  };
  quick: null | {
    id: string;
    order: string[];
    index: number;
    score: number;
    end: number;
    finished: boolean;
  };
  focus: { id: string; minutes: number; remaining: number; end: number; running: boolean };
  result: null | { title: string; score: number; total: number; xp: number };
};
export const STUDY_KEY = 'seligue.study.v1';
export const shop = [
  {
    id: 'life',
    title: 'Recarga de energia',
    description: 'Recupere seus cinco corações.',
    price: 40,
  },
  {
    id: 'shield',
    title: 'Proteção de sequência',
    description: 'Preserva a sequência por um dia sem estudar.',
    price: 60,
  },
  {
    id: 'explorer',
    title: 'Explorador do conhecimento',
    description: 'Um título para acompanhar sua jornada.',
    price: 100,
  },
  {
    id: 'writer',
    title: 'Pessoa de palavras',
    description: 'Um título para quem gosta de escrever.',
    price: 150,
  },
];
export function studyDay(now = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(now));
}
function distance(a: string, b: string) {
  return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);
}
export function freshStudy(now = Date.now()): StudyState {
  return {
    version: 1,
    name: '',
    xp: 0,
    coins: 0,
    lives: 5,
    streak: 0,
    lastActivity: '',
    shields: 0,
    completed: [],
    owned: [],
    title: '',
    best: 0,
    focusTotal: 0,
    day: studyDay(now),
    correct: [],
    stagesToday: [],
    focusToday: 0,
    essaysToday: [],
    claimed: [],
    drafts: {},
    essays: [],
    quiz: null,
    quick: null,
    focus: { id: '', minutes: 15, remaining: 900, end: 0, running: false },
    result: null,
  };
}
export function rollStudy(state: StudyState, now = Date.now()) {
  const s = structuredClone(state),
    day = studyDay(now);
  if (day !== s.day) {
    s.day = day;
    s.correct = [];
    s.stagesToday = [];
    s.focusToday = 0;
    s.essaysToday = [];
    s.claimed = [];
    s.lives = 5;
  }
  if (s.lastActivity && distance(s.lastActivity, day) > s.shields + 1) s.streak = 0;
  return s;
}
export function loadStudy(raw: string | null, now = Date.now()): StudyState {
  if (!raw) return freshStudy(now);
  try {
    if (raw.length > 2000000) throw Error();
    const v = JSON.parse(raw),
      base = freshStudy(now);
    if (v.version !== 1 || typeof v.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v.day))
      throw Error();
    for (const k of [
      'xp',
      'coins',
      'lives',
      'streak',
      'shields',
      'best',
      'focusTotal',
      'focusToday',
    ])
      if (!Number.isSafeInteger(v[k]) || v[k] < 0 || v[k] > 100000000) throw Error();
    if (v.lives > 5) throw Error();
    for (const k of ['completed', 'owned', 'correct', 'stagesToday', 'essaysToday', 'claimed'])
      if (
        !Array.isArray(v[k]) ||
        v[k].length > 1000 ||
        !v[k].every((x) => typeof x === 'string' && x.length < 160)
      )
        throw Error();
    for (const k of ['name', 'title', 'lastActivity'])
      if (typeof v[k] !== 'string' || v[k].length > 180) throw Error();
    if (v.lastActivity && !/^\d{4}-\d{2}-\d{2}$/.test(v.lastActivity)) throw Error();
    if (
      !v.drafts ||
      typeof v.drafts !== 'object' ||
      Array.isArray(v.drafts) ||
      Object.keys(v.drafts).length > 100 ||
      Object.values(v.drafts).some((t) => typeof t !== 'string' || (t as string).length > 10000)
    )
      throw Error();
    if (
      !Array.isArray(v.essays) ||
      v.essays.length > 30 ||
      v.essays.some(
        (e) =>
          !e ||
          typeof e.text !== 'string' ||
          e.text.length > 10000 ||
          typeof e.theme !== 'string' ||
          e.theme.length > 180 ||
          typeof e.id !== 'string' ||
          typeof e.date !== 'string',
      )
    )
      throw Error();
    const s = { ...base, ...v };
    if (
      s.quiz &&
      (!Number.isInteger(s.quiz.index) ||
        s.quiz.index < 0 ||
        s.quiz.index > 100 ||
        typeof s.quiz.stage !== 'string' ||
        typeof s.quiz.answered !== 'boolean' ||
        !Number.isInteger(s.quiz.right) ||
        s.quiz.right < 0 ||
        (s.quiz.selected !== null &&
          (!Number.isInteger(s.quiz.selected) || s.quiz.selected < 0 || s.quiz.selected > 5)))
    )
      s.quiz = null;
    if (
      s.quick &&
      (!Array.isArray(s.quick.order) ||
        s.quick.order.length > 100 ||
        !s.quick.order.every((x) => typeof x === 'string') ||
        !Number.isInteger(s.quick.index) ||
        s.quick.index < 0 ||
        s.quick.index > s.quick.order.length ||
        !Number.isInteger(s.quick.score) ||
        s.quick.score < 0 ||
        !Number.isFinite(s.quick.end) ||
        typeof s.quick.finished !== 'boolean')
    )
      s.quick = null;
    if (
      !s.focus ||
      ![15, 25].includes(s.focus.minutes) ||
      !Number.isFinite(s.focus.end) ||
      typeof s.focus.running !== 'boolean' ||
      !Number.isFinite(s.focus.remaining) ||
      s.focus.remaining < 0 ||
      s.focus.remaining > 1500
    )
      s.focus = base.focus;
    s.result = null;
    return rollStudy(s, now);
  } catch {
    return freshStudy(now);
  }
}
function activity(s: StudyState) {
  if (s.lastActivity === s.day) return;
  const gap = s.lastActivity ? distance(s.lastActivity, s.day) : 0;
  if (s.lastActivity && gap > 1 && s.shields >= gap - 1) {
    s.shields -= gap - 1;
    s.streak += 1;
  } else s.streak = s.lastActivity && gap === 1 ? s.streak + 1 : 1;
  s.lastActivity = s.day;
}
function reward(s: StudyState, xp: number, coins: number) {
  s.xp += xp;
  s.coins += coins;
}
export function missions(s: StudyState) {
  return [
    {
      id: 'questions',
      title: 'Aquecimento cerebral',
      description: 'Acerte cinco questões diferentes hoje.',
      current: Math.min(5, s.correct.length),
      goal: 5,
      xp: 50,
      coins: 25,
    },
    {
      id: 'stage',
      title: 'Explore a trilha',
      description: 'Conclua uma etapa hoje.',
      current: Math.min(1, s.stagesToday.length),
      goal: 1,
      xp: 60,
      coins: 30,
    },
    {
      id: 'focus',
      title: 'Um momento de concentração',
      description: 'Conclua um ciclo de foco ou salve um texto hoje.',
      current: Math.min(1, s.focusToday + s.essaysToday.length),
      goal: 1,
      xp: 70,
      coins: 35,
    },
  ];
}
export function studyLevel(xp: number) {
  const bounds = [0, 200, 500, 900, 1400, 2200],
    names = [
      'Primeiros passos',
      'Ritmo de estudo',
      'Mente curiosa',
      'Conhecimento em ação',
      'Jornada consistente',
      'Horizontes abertos',
    ];
  let i = bounds.filter((n) => xp >= n).length - 1;
  i = Math.max(0, i);
  return {
    level: i + 1,
    title: names[i],
    progress: i === 5 ? 100 : Math.min(100, ((xp - bounds[i]) / (bounds[i + 1] - bounds[i])) * 100),
    next: bounds[i + 1] || null,
  };
}
export function studyReduce(
  previous: StudyState,
  event: any,
  content: StudyContent,
  now = Date.now(),
): StudyState {
  const s = rollStudy(previous, now);
  if (
    event.type !== 'tick' &&
    ((s.focus.running && now >= s.focus.end) ||
      (s.quick && !s.quick.finished && now >= s.quick.end))
  )
    return studyReduce(studyReduce(s, { type: 'tick' }, content, now), event, content, now);
  switch (event.type) {
    case 'name':
      s.name = String(event.value).trim().slice(0, 80);
      break;
    case 'start-stage': {
      const target = content.stages.find((t) => t.id === event.id);
      if (!target) return s;
      const path = content.stages.filter(
          (t) => (t.track || 'admission') === (target.track || 'admission'),
        ),
        index = path.findIndex((t) => t.id === event.id);
      if (index > 0 && !s.completed.includes(path[index - 1].id)) return s;
      s.quiz = { stage: event.id, index: 0, selected: null, answered: false, right: 0, combo: 0 };
      s.result = null;
      break;
    }
    case 'select': {
      if (!s.quiz || s.quiz.answered) return s;
      const q = content.stages.find((t) => t.id === s.quiz.stage)?.questions[s.quiz.index];
      if (q && Number.isInteger(event.index) && event.index >= 0 && event.index < q.options.length)
        s.quiz.selected = event.index;
      break;
    }
    case 'answer': {
      const run = s.quiz;
      if (!run || run.answered || run.selected === null) return s;
      const q = content.stages.find((t) => t.id === run.stage)?.questions[run.index];
      if (!q) return s;
      run.answered = true;
      activity(s);
      if (run.selected === q.answer) {
        run.right++;
        run.combo = (run.combo || 0) + 1;
        if (!s.correct.includes(q.id)) {
          s.correct.push(q.id);
          reward(s, 15 * Math.min(3, run.combo), 5 * Math.min(3, run.combo));
        }
      } else {
        s.lives = Math.max(0, s.lives - 1);
        run.combo = 0;
      }
      break;
    }
    case 'next': {
      const run = s.quiz,
        stage = content.stages.find((t) => t.id === run?.stage);
      if (!run || !run.answered || !stage) return s;
      if (run.index + 1 < stage.questions.length) {
        run.index++;
        run.selected = null;
        run.answered = false;
      } else {
        const first = !s.completed.includes(stage.id);
        if (first) {
          s.completed.push(stage.id);
          reward(s, stage.xp, stage.coins);
        }
        if (!s.stagesToday.includes(stage.id)) s.stagesToday.push(stage.id);
        s.result = {
          title: stage.title,
          score: run.right,
          total: stage.questions.length,
          xp: first ? stage.xp : 0,
        };
        s.quiz = null;
        activity(s);
      }
      break;
    }
    case 'end-stage':
      s.quiz = null;
      break;
    case 'claim': {
      const mission = missions(s).find((m) => m.id === event.id);
      if (mission && mission.current >= mission.goal && !s.claimed.includes(mission.id)) {
        s.claimed.push(mission.id);
        reward(s, mission.xp, mission.coins);
      }
      break;
    }
    case 'start-quick': {
      if (s.quick && !s.quick.finished) return s;
      const order = Array.isArray(event.order) ? event.order : content.quick.map((q) => q.id);
      if (
        order.length !== content.quick.length ||
        new Set(order).size !== order.length ||
        order.some((id) => !content.quick.some((q) => q.id === id))
      )
        return s;
      s.quick = { id: String(now), order, index: 0, score: 0, end: now + 60000, finished: false };
      break;
    }
    case 'quick-answer': {
      const run = s.quick;
      if (!run || run.finished) return s;
      if (now >= run.end) {
        run.finished = true;
        s.best = Math.max(s.best, run.score);
        break;
      }
      if (event.indexAt !== run.index) return s;
      const q = content.quick.find((q) => q.id === run.order[run.index]);
      if (
        !q ||
        !Number.isInteger(event.answer) ||
        event.answer < 0 ||
        event.answer >= q.options.length
      )
        return s;
      activity(s);
      if (event.answer === q.answer) {
        run.score++;
        if (!s.correct.includes(q.id)) {
          s.correct.push(q.id);
          reward(s, 10, 3);
        }
      }
      run.index++;
      if (run.index >= run.order.length) {
        run.finished = true;
        s.best = Math.max(s.best, run.score);
      }
      break;
    }
    case 'tick':
      if (s.quick && !s.quick.finished && now >= s.quick.end) {
        s.quick.finished = true;
        s.best = Math.max(s.best, s.quick.score);
      }
      if (s.focus.running && now >= s.focus.end) {
        s.focus.running = false;
        s.focus.remaining = s.focus.minutes * 60;
        s.focus.end = 0;
        s.focusTotal++;
        s.focusToday++;
        if (s.focusToday <= 4) reward(s, 50, 20);
        activity(s);
      }
      break;
    case 'focus-duration':
      if ([15, 25].includes(event.minutes) && !s.focus.running)
        s.focus = {
          id: '',
          minutes: event.minutes,
          remaining: event.minutes * 60,
          end: 0,
          running: false,
        };
      break;
    case 'focus-start':
      if (!s.focus.running) {
        s.focus.running = true;
        s.focus.end = now + s.focus.remaining * 1000;
        s.focus.id = String(now);
      }
      break;
    case 'focus-pause':
      if (s.focus.running) {
        s.focus.remaining = Math.max(1, Math.ceil((s.focus.end - now) / 1000));
        s.focus.running = false;
        s.focus.end = 0;
      }
      break;
    case 'focus-reset':
      s.focus = {
        id: '',
        minutes: s.focus.minutes,
        remaining: s.focus.minutes * 60,
        end: 0,
        running: false,
      };
      break;
    case 'draft':
      if (content.essays.some((t) => t.id === event.id))
        s.drafts[event.id] = String(event.text).slice(0, 10000);
      break;
    case 'essay': {
      const t = content.essays.find((t) => t.id === event.id),
        text = (s.drafts[event.id] || '').trim();
      if (!t || text.length < 120) return s;
      const rewarded = s.essaysToday.includes(t.id);
      s.essays = [
        { id: String(now), theme: t.title, text, date: new Date(now).toISOString() },
        ...s.essays,
      ].slice(0, 30);
      if (!rewarded) {
        s.essaysToday.push(t.id);
        reward(s, 65, 25);
      }
      s.drafts[t.id] = '';
      activity(s);
      break;
    }
    case 'buy': {
      const item = shop.find((i) => i.id === event.id);
      if (!item) return s;
      if (s.owned.includes(item.id)) {
        s.title = item.title;
        break;
      }
      if (s.coins < item.price || (item.id === 'life' && s.lives === 5)) return s;
      s.coins -= item.price;
      if (item.id === 'life') s.lives = 5;
      else if (item.id === 'shield') s.shields++;
      else {
        s.owned.push(item.id);
        s.title = item.title;
      }
      break;
    }
  }
  return s;
}
