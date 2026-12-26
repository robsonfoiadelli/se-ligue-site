import assert from 'node:assert/strict';
import {
  freshStudy,
  loadStudy,
  studyReduce,
  studyDay,
  studyLevel,
  missions,
} from '../src/lib/study';
import seed from '../src/study-seed.json';
const c = seed,
  now = Date.parse('2026-11-13T15:00:00Z');
let s = freshStudy(now);
const run = (event: any, t = now) => (s = studyReduce(s, event, c, t));
assert.equal(studyDay(Date.parse('2026-11-14T02:59:00Z')), '2026-11-13');
assert.equal(studyDay(Date.parse('2026-11-14T03:00:00Z')), '2026-11-14');
assert.equal(s.xp, 0);
assert.equal(s.streak, 0);
run({ type: 'start-stage', id: c.stages[1].id });
assert.equal(s.quiz, null);
run({ type: 'claim', id: 'stage' });
assert.equal(s.xp, 0);
run({ type: 'start-stage', id: c.stages[0].id });
run({ type: 'next' });
assert.equal(s.quiz!.index, 0);
run({ type: 'answer' });
assert(!s.quiz!.answered);
let correct = 0;
for (const q of c.stages[0].questions) {
  run({ type: 'select', index: q.answer });
  run({ type: 'answer' });
  const xp = s.xp;
  run({ type: 'answer' });
  assert.equal(s.xp, xp);
  run({ type: 'next' });
  correct++;
}
assert(s.completed.includes(c.stages[0].id));
assert.equal(s.correct.length, correct);
assert.equal(s.streak, 1);
const first = s.xp;
run({ type: 'claim', id: 'stage' });
assert.equal(s.xp, first + 60);
run({ type: 'claim', id: 'stage' });
assert.equal(s.xp, first + 60);
const beforeReplay = s.xp;
run({ type: 'start-stage', id: c.stages[0].id });
for (const q of c.stages[0].questions) {
  run({ type: 'select', index: q.answer });
  run({ type: 'answer' });
  run({ type: 'next' });
}
assert.equal(s.xp, beforeReplay);
assert.equal(s.stagesToday.length, 1);
run({ type: 'start-quick' });
const startIndex = s.quick!.index;
run({ type: 'quick-answer', indexAt: startIndex, answer: c.quick[0].answer });
const quickXp = s.xp;
run({ type: 'quick-answer', indexAt: startIndex, answer: c.quick[0].answer });
assert.equal(s.xp, quickXp);
assert.equal(s.quick!.index, 1);
run({ type: 'quick-answer', indexAt: 1, answer: c.quick[1].answer }, now + 60001);
assert(s.quick!.finished);
assert.equal(s.quick!.score, 1);
assert.equal(s.best, 1);
run({ type: 'focus-start' });
run({ type: 'focus-pause' }, now + 10000);
assert.equal(s.focus.remaining, 890);
run({ type: 'focus-start' }, now + 20000);
run({ type: 'tick' }, now + 910001);
assert.equal(s.focusTotal, 1);
const focusXp = s.xp;
run({ type: 'tick' }, now + 920000);
assert.equal(s.xp, focusXp);
assert.equal(s.focusTotal, 1);
const theme = c.essays[0];
run({ type: 'essay', id: theme.id });
assert.equal(s.essays.length, 0);
run({ type: 'draft', id: theme.id, text: 'Um argumento para desenvolver. '.repeat(8) });
assert(loadStudy(JSON.stringify(s), now).drafts[theme.id]);
run({ type: 'essay', id: theme.id });
assert.equal(s.essays.length, 1);
const essayXp = s.xp;
run({ type: 'draft', id: theme.id, text: 'Outro argumento para desenvolver. '.repeat(8) });
run({ type: 'essay', id: theme.id });
assert.equal(s.xp, essayXp);
assert.equal(s.essays.length, 2);
run({ type: 'buy', id: 'writer' });
assert(s.coins >= 0);
s.coins = 300;
run({ type: 'buy', id: 'writer' });
const balance = s.coins;
run({ type: 'buy', id: 'writer' });
assert.equal(s.coins, balance);
assert.equal(s.owned.filter((x) => x === 'writer').length, 1);
assert.equal(loadStudy('bad', now).xp, 0);
assert.equal(loadStudy(JSON.stringify({ ...s, lives: 99 }), now).xp, 0);
assert.equal(studyLevel(2500).progress, 100);
s.shields = 1;
const tomorrow = Date.parse('2026-11-14T15:00:00Z');
run({ type: 'tick' }, tomorrow);
assert.equal(s.correct.length, 0);
assert.equal(s.claimed.length, 0);
assert.equal(s.stagesToday.length, 0);
assert.equal(s.essaysToday.length, 0);
assert.equal(s.lives, 5);
assert(s.completed.length);
assert.equal(missions(s)[1].current, 0);
const afterGap = Date.parse('2026-11-15T15:00:00Z');
run(
  { type: 'draft', id: theme.id, text: 'Estudo após um dia sem atividades. '.repeat(8) },
  afterGap,
);
run({ type: 'essay', id: theme.id }, afterGap);
assert.equal(s.streak, 2);
assert.equal(s.shields, 0);
console.log(
  'PASS study domain: zero/demo-free start, locked stages, explicit answer validation, duplicate guards, daily reset in Brasília, per-day missions, replay rewards, elapsed focus/quick deadlines, drafts/history, shop balances/titles, streak protection and safe storage loading.',
);

const large = freshStudy(now);
large.essays = Array.from({ length: 30 }, (_, i) => ({
  id: String(i),
  theme: 'Tema',
  text: 'a'.repeat(10000),
  date: new Date(now).toISOString(),
}));
large.drafts = Object.fromEntries(
  Array.from({ length: 20 }, (_, i) => ['tema-' + i, 'b'.repeat(10000)]),
);
assert(JSON.stringify(large).length > 400000);
assert.equal(loadStudy(JSON.stringify(large), now).essays.length, 30);
assert.equal(Object.keys(loadStudy(JSON.stringify(large), now).drafts).length, 20);

const tracks = structuredClone(c) as any;
tracks.stages.push({ ...structuredClone(c.stages[0]), id: 'grad-1', track: 'graduation' });
const grad = studyReduce(freshStudy(now), { type: 'start-stage', id: 'grad-1' }, tracks, now);
assert.equal(grad.quiz?.stage, 'grad-1');
let comboState = freshStudy(now);
comboState = studyReduce(comboState, { type: 'start-stage', id: c.stages[0].id }, c, now);
for (const q of c.stages[0].questions) {
  comboState = studyReduce(comboState, { type: 'select', index: q.answer }, c, now);
  comboState = studyReduce(comboState, { type: 'answer' }, c, now);
  comboState = studyReduce(comboState, { type: 'next' }, c, now);
}
assert.equal(comboState.xp, 15 + 30 + 45 + c.stages[0].xp);
