import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { JSDOM } from 'jsdom';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '../src/components/ui/card';
import { formatDate } from '../src/lib/formatters';
const html = renderToStaticMarkup(
  <>
    <Card>
      <CardContent>Indicador</CardContent>
    </Card>
    <Card>
      <CardHeader>
        <CardTitle>Título</CardTitle>
        <CardDescription>Contexto</CardDescription>
      </CardHeader>
      <CardContent spacing="below-header">Conteúdo</CardContent>
    </Card>
    <Card>
      <CardContent spacing="none">Tabela</CardContent>
    </Card>
  </>,
);
const doc = new JSDOM(html).window.document;
assert.equal(
  doc.querySelectorAll('[data-ui=card]').length,
  3,
  'titles must never become card surfaces',
);
assert.equal(doc.querySelector('[data-ui=card-title]')?.tagName, 'H2');
assert.ok(doc.querySelector('[data-spacing=full]')?.className.includes('sm:p-5'));
assert.ok(doc.querySelector('[data-spacing=below-header]')?.className.includes('sm:px-5'));
assert.ok(!doc.querySelector('[data-spacing=below-header]')?.className.includes('pt-'));
assert.ok(doc.querySelector('[data-spacing=none]')?.className.includes('p-0'));
assert.equal(formatDate('2026-11-01'), '01/11/2026');
assert.equal(formatDate('2026-11-01 12:30:00'), '01/11/2026 12:30');
assert.match(formatDate('2026-11-01T02:30:00Z'), /31\/10\/2026.*23:30/);
assert.ok(!formatDate('2026-11-01T12:00:00Z').includes('T12'));
assert.equal(formatDate(null), 'Não informada');
console.log(
  'PASS design audit: card surface semantics, spacing modes, heading hierarchy and Brazilian calendar/instant dates.',
);
