import assert from 'node:assert/strict';
import { parseCsv, importQuestions, pdfCandidates, templateCsv } from '../src/lib/study-import';
let rows = importQuestions(templateCsv(), 'csv', { year: 2026 });
assert.equal(rows[0].answer, 1);
assert.equal(rows[0].kind, 'authorial');
assert.equal(rows[0].options.length, 4);
assert(!rows[0].answer_verified);
assert.equal(rows[0].year, 2026);
assert.equal(
  parseCsv('\ufeffprompt;A;B;answer\n"Um texto; com ponto\ne linha";0;1;B')[0].prompt,
  'Um texto; com ponto\ne linha',
);
assert.throws(() => parseCsv('a,a\n1,2'), /Cabeçalho/);
assert.throws(() => parseCsv('a,b\n"ab,2'), /Aspas/);
assert.throws(
  () => importQuestions('[{"prompt":"Teste","options":["A","B"],"answer":4}]', 'json', {}),
  /Gabarito/,
);
rows = importQuestions(
  JSON.stringify({ questions: [{ prompt: 'Teste', options: ['0', '1'], answer: 'A', page: 2 }] }),
  'json',
  {},
);
assert.equal(rows[0].answer, 0);
assert.equal(rows[0].page, 2);
const pdf = pdfCandidates(
  ['QUESTÃO 01\nQuanto é 2+2?\nA) 3\nB) 4\nC) 5\nD) 6\nQUESTÃO 02\nTexto sem alternativas.'],
  { year: 2024 },
);
assert.equal(pdf.length, 2);
assert.equal(pdf[0].number, '01');
assert.deepEqual(pdf[0].options, ['3', '4', '5', '6']);
assert.equal(pdf[0].answer, null);
assert.equal(pdf[1].options[0], '');
assert.equal(pdf[0].page, 1);
assert.equal(pdfCandidates(['imagem sem texto'], {}).length, 0);
assert.throws(
  () =>
    importQuestions(
      JSON.stringify(Array.from({ length: 101 }, () => ({ prompt: 'Teste', options: ['A', 'B'] }))),
      'json',
      {},
    ),
  /100/,
);
console.log(
  'PASS study import: CSV BOM/quotes/newlines/separators and templates, JSON letters/zero-index, numeric option zero, malformed/large input guards, PDF candidate boundaries/pages, unanswered/incomplete draft safety and scanned-document fallback.',
);
