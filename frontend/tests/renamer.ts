import assert from 'node:assert/strict';
import { unzipSync, strFromU8 } from 'fflate';
import {
  photoFiles,
  initialPairs,
  safeFolder,
  exportPlan,
  csvEncode,
  csvImport,
  createPhotoZip,
} from '../src/lib/photo-renamer';
const files = photoFiles([
  new File(['official10'], '10.JPG'),
  new File(['paper2'], '2.jpg'),
  new File(['official3'], '3.jpg'),
  new File(['paper9'], '9.png'),
]);
assert.deepEqual(
  files.map((f) => f.name),
  ['2.jpg', '3.jpg', '9.png', '10.JPG'],
);
assert.throws(() => photoFiles([files[0], files[0]]), /mesmo nome/);
assert.throws(() => photoFiles([new File([''], 'raw.cr2')]), /JPG/);
assert.equal(initialPairs(files.slice(0, 3))[1].official, '');
let pairs = initialPairs(files).map((p) => ({ ...p, name: 'Maria / Teste', reviewed: true }));
assert.equal(safeFolder('CON'), '_CON');
assert.throws(() => safeFolder('..'));
assert(!safeFolder('../../nome').includes('/'));
assert.deepEqual(
  exportPlan(pairs, files).map((p) => p.folder),
  ['Maria Teste', 'Maria Teste (2)'],
);
assert.throws(
  () => exportPlan([pairs[0], { ...pairs[1], paper: pairs[0].paper }], files),
  /mais de uma/,
);
assert.throws(() => exportPlan([{ ...pairs[0], official: '' }], files), /duas fotos/);
assert.throws(() => exportPlan([{ ...pairs[0], reviewed: false }], files), /Revise/);
const csv = csvEncode([{ ...pairs[0], name: 'Maria, "Exemplo"\nSilva' }]);
let imported = csvImport(csv, files);
assert.equal(imported[0].name, 'Maria, "Exemplo"\nSilva');
assert.equal(imported[0].reviewed, false);
assert.equal(
  csvImport('foto_papel;foto_oficial;nome;revisao\r\n2.jpg;3.jpg;Teste;OK', files)[0].name,
  'Teste',
);
assert.throws(
  () => csvImport('foto_papel,foto_oficial,nome,revisao\n2.jpg,NO.jpg,Nome,OK', files),
  /não selecionada/,
);
assert.throws(() => csvImport(csv + '\n2.jpg,3.jpg,Outro,REVISAR', files), /repetida/);
assert.throws(() => csvImport('x,y', files), /colunas/);
const blob = await createPhotoZip(pairs, files, () => {}),
  zip = unzipSync(new Uint8Array(await blob.arrayBuffer()));
assert.equal(strFromU8(zip['Maria Teste/01_PAPEL.jpg']), 'paper2');
assert.equal(strFromU8(zip['Maria Teste/02_OFICIAL.jpg']), 'official3');
assert.equal(strFromU8(zip['Maria Teste (2)/01_PAPEL.png']), 'paper9');
assert.equal(strFromU8(zip['Maria Teste (2)/02_OFICIAL.jpg']), 'official10');
assert(strFromU8(zip['mapeamento.csv']).includes('foto_papel'));
const controller = new AbortController();
controller.abort();
await assert.rejects(
  createPhotoZip(pairs, files, () => {}, controller.signal),
  { name: 'AbortError' },
);
const mid = new AbortController();
await assert.rejects(
  createPhotoZip(pairs, files, () => mid.abort(), mid.signal),
  { name: 'AbortError' },
);
console.log(
  'PASS renamer: natural order, CSV quoting/BOM/delimiter, complete reviewed pairs, collisions, safe folders, original ZIP bytes and cancellation.',
);
