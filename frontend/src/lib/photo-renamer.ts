import { Zip, ZipPassThrough } from 'fflate';
export type Pair = { id: string; paper: string; official: string; name: string; reviewed: boolean };
export function photoFiles(files: File[]) {
  if (!files.length) throw Error('Selecione as fotos.');
  if (files.length > 500 || files.reduce((n, f) => n + f.size, 0) > 250 * 1024 * 1024)
    throw Error('Use lotes de até 500 fotos e 250 MB.');
  const seen = new Set<string>();
  for (const f of files) {
    if (!/\.(jpe?g|png|webp)$/i.test(f.name)) throw Error('Use apenas JPG, PNG ou WebP: ' + f.name);
    const key = f.name.toLowerCase();
    if (seen.has(key)) throw Error('Existem arquivos com o mesmo nome: ' + f.name);
    seen.add(key);
  }
  return [...files].sort((a, b) =>
    new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' }).compare(a.name, b.name),
  );
}
export function initialPairs(files: File[]): Pair[] {
  return Array.from({ length: Math.ceil(files.length / 2) }, (_, i) => ({
    id: String(i + 1),
    paper: files[i * 2].name,
    official: files[i * 2 + 1]?.name || '',
    name: '',
    reviewed: false,
  }));
}
export function safeFolder(name: string) {
  let n = name
    .normalize('NFC')
    .replace(/[\\/:*?"<>|\x00-\x1f\x7f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '')
    .slice(0, 100)
    .trim()
    .replace(/[. ]+$/, '');
  if (!n || n === '.' || n === '..') throw Error('Preencha um nome válido para cada par.');
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(n)) n = '_' + n;
  return n;
}
export function exportPlan(pairs: Pair[], files: File[]) {
  const selected = pairs.filter((p) => p.reviewed);
  if (!selected.length) throw Error('Revise e confirme pelo menos um par.');
  const available = new Set(files.map((f) => f.name)),
    used = new Set<string>(),
    folders = new Set<string>();
  return selected.map((p) => {
    if (
      !p.paper ||
      !p.official ||
      p.paper === p.official ||
      !available.has(p.paper) ||
      !available.has(p.official)
    )
      throw Error('Confira as duas fotos de ' + (p.name || 'cada pessoa') + '.');
    for (const f of [p.paper, p.official]) {
      if (used.has(f)) throw Error('Uma foto está atribuída a mais de uma pessoa: ' + f);
      used.add(f);
    }
    const base = safeFolder(p.name);
    let folder = base,
      i = 2;
    while (folders.has(folder.toLowerCase())) folder = base + ' (' + i++ + ')';
    folders.add(folder.toLowerCase());
    return { ...p, folder };
  });
}
export function csvEncode(pairs: Pair[]) {
  const quote = (s: string) => '"' + s.replaceAll('"', '""') + '"';
  return (
    '\ufefffoto_papel,foto_oficial,nome,revisao\r\n' +
    pairs
      .map((p) => [p.paper, p.official, p.name, p.reviewed ? 'OK' : 'REVISAR'].map(quote).join(','))
      .join('\r\n')
  );
}
function csvRows(text: string) {
  text = text.replace(/^\ufeff/, '');
  const first = text.split(/\r?\n/)[0],
    delimiter = first.includes(';') ? ';' : ',';
  let rows: string[][] = [],
    row: string[] = [],
    cell = '',
    quoted = false,
    closed = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else cell += ch;
    } else if (ch === '"') {
      if (cell || closed) throw Error('Aspas inválidas no CSV.');
      quoted = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
      closed = false;
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
      cell = '';
      closed = false;
    } else {
      if (closed && !/\s/.test(ch)) throw Error('CSV inválido após as aspas.');
      if (!closed) cell += ch;
    }
  }
  if (quoted) throw Error('Há aspas abertas no CSV.');
  row.push(cell);
  if (row.some((v) => v.trim())) rows.push(row);
  return rows;
}
export function csvImport(text: string, files: File[]): Pair[] {
  if (text.length > 2000000) throw Error('CSV muito grande.');
  const rows = csvRows(text),
    header = rows.shift()?.map((v) => v.trim().toLowerCase());
  if (!header || header.join(',') !== 'foto_papel,foto_oficial,nome,revisao')
    throw Error('Use as colunas foto_papel, foto_oficial, nome, revisao, nesta ordem.');
  if (!rows.length || rows.length > 500) throw Error('Confira a quantidade de linhas do CSV.');
  const lookup = new Map(files.map((f) => [f.name.toLowerCase(), f.name])),
    used = new Set<string>();
  return rows.map((row, i) => {
    if (row.length !== 4) throw Error('Confira as quatro colunas na linha ' + (i + 2) + '.');
    const [paper, official, name, status] = row.map((v) => v.trim());
    if (!['OK', 'REVISAR', ''].includes(status.toUpperCase()))
      throw Error('Revisão inválida na linha ' + (i + 2) + '.');
    const names = [paper, official].map((f) => {
      const found = lookup.get(f.toLowerCase());
      if (!f || !found) throw Error('Foto não selecionada: ' + (f || 'linha ' + (i + 2)));
      if (used.has(found)) throw Error('Foto repetida no CSV: ' + found);
      used.add(found);
      return found;
    });
    return { id: String(i + 1), paper: names[0], official: names[1], name, reviewed: false };
  });
}
export async function createPhotoZip(
  pairs: Pair[],
  files: File[],
  onProgress: (n: number) => void,
  signal?: AbortSignal,
): Promise<Blob> {
  const plan = exportPlan(pairs, files),
    lookup = new Map(files.map((f) => [f.name, f])),
    total = plan.reduce((n, p) => n + lookup.get(p.paper)!.size + lookup.get(p.official)!.size, 0),
    chunks: Uint8Array[] = [];
  let done = 0,
    zipError: Error | undefined;
  const zip = new Zip((err, data) => {
    if (err) zipError = err;
    else chunks.push(data.slice());
  });
  const check = () => {
    if (signal?.aborted) {
      zip.terminate();
      throw new DOMException('Exportação cancelada.', 'AbortError');
    }
    if (zipError) throw zipError;
  };
  try {
    for (const p of plan) {
      for (const [name, prefix] of [
        [p.paper, '01_PAPEL'],
        [p.official, '02_OFICIAL'],
      ]) {
        check();
        const file = lookup.get(name)!,
          entry = new ZipPassThrough(
            p.folder + '/' + prefix + '.' + name.split('.').pop()!.toLowerCase(),
          );
        zip.add(entry);
        const reader = file.stream().getReader();
        try {
          while (true) {
            check();
            const { done: finished, value } = await reader.read();
            check();
            if (finished) break;
            entry.push(value);
            done += value.length;
            onProgress(total ? done / total : 1);
          }
          entry.push(new Uint8Array(), true);
        } finally {
          await reader.cancel();
          reader.releaseLock();
        }
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    check();
    const manifest = new ZipPassThrough('mapeamento.csv');
    zip.add(manifest);
    manifest.push(new TextEncoder().encode(csvEncode(plan)), true);
    zip.end();
    check();
    onProgress(1);
    return new Blob(chunks as BlobPart[], { type: 'application/zip' });
  } catch (e) {
    zip.terminate();
    throw e;
  }
}
