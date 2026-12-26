import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { JSDOM } from 'jsdom';
import { StudentProgress, progressTone } from '../src/components/student-progress';
const steps = [
  { label: 'Inscrição', done: true, value: 'Inscrito' },
  { label: 'Autorização', done: true, value: 'Autorizado' },
  { label: 'Pagamento de fotos', done: true, value: 'Quitado' },
  { label: 'Convites', done: false, value: 'Aguardando' },
  { label: 'Entrega', done: false, value: 'Pendente' },
  { label: 'Fotos', done: false, value: 'Sem contratação' },
];
const dom = new JSDOM(renderToStaticMarkup(<StudentProgress steps={steps} />)),
  doc = dom.window.document;
assert.equal(doc.querySelectorAll('dl > div').length, 6);
assert(doc.querySelector('dl')!.classList.contains('sm:grid-cols-3'));
assert.equal(doc.querySelectorAll('.bg-emerald-50').length, 3);
assert.equal(doc.querySelectorAll('.bg-amber-50').length, 2);
assert.equal(doc.querySelectorAll('.bg-slate-50').length, 1);
assert.equal(doc.querySelectorAll('svg[aria-hidden=true]').length, 6);
assert.equal(progressTone({ done: false, value: 'Cancelado' }), 'danger');
assert.equal(progressTone({ done: false, value: 'Indisponível para seu perfil' }), 'neutral');
assert.equal(renderToStaticMarkup(<StudentProgress />), '');
console.log(
  'PASS compact student summary: six statuses in responsive two/three columns, semantic colors/icons, pending and unavailable distinguished, empty result hidden.',
);
