import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { extractStudyPdf, openStudyPdf } from '../src/lib/study-pdf';
import { pdfCandidates } from '../src/lib/study-import';
Object.defineProperty(globalThis, 'location', {
  value: { href: 'file://' + path.resolve('../sistema/universitarios-admin.php') },
  configurable: true,
});
const file = new File(
  [fs.readFileSync(new URL('./fixtures/prova-sintetica.pdf', import.meta.url))],
  'prova-sintetica.pdf',
  { type: 'application/pdf' },
);
let progress = 0;
const doc = await extractStudyPdf(file, (n) => (progress = n));
assert.equal(doc.pages.length, 1);
assert.match(doc.pages[0], /Quanto e 2 \+ 2/);
assert.match(doc.sha256, /^[a-f0-9]{64}$/);
assert.equal(progress, 1);
assert.equal(pdfCandidates(doc.pages, {}).length, 1);
const ctrl = new AbortController();
ctrl.abort();
await assert.rejects(
  extractStudyPdf(file, () => {}, ctrl.signal),
  { name: 'AbortError' },
);
await assert.rejects(
  extractStudyPdf(new File(['not pdf'], 'bad.pdf'), () => {}),
  /inválido/,
);
console.log(
  'PASS actual PDF.js extraction: synthetic PDF text/page/hash, candidate extraction, completion, cancellation and invalid signature.',
);

const { createCanvas } = await import('@napi-rs/canvas');
const opened = await openStudyPdf(file);
try {
  const page = await opened.pdf.getPage(1),
    viewport = page.getViewport({ scale: 1 }),
    canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  await page.render({
    canvas: canvas as any,
    canvasContext: canvas.getContext('2d') as any,
    viewport,
  }).promise;
  assert(canvas.toBuffer('image/png').length > 1000);
} finally {
  await opened.destroy();
}
console.log('PASS actual PDF page raster render using bundled worker and font resources.');
