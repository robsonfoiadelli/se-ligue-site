export const columns = [
  'prompt',
  'A',
  'B',
  'C',
  'D',
  'E',
  'answer',
  'explanation',
  'discipline',
  'subject',
  'course',
  'track',
  'institution',
  'year',
  'exam',
  'booklet',
  'number',
  'page',
  'answer_url',
  'kind',
];
export function parseCsv(text: string) {
  if (text.length > 1200000) throw Error('Divida o arquivo em lotes menores.');
  text = text.replace(/^\ufeff/, '');
  const delimiter = text.split(/\r?\n/)[0].includes(';') ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [],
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
  if (quoted) throw Error('Aspas não fechadas no CSV.');
  row.push(cell);
  if (row.some((v) => v.trim())) rows.push(row);
  const header = rows.shift()?.map((v) => v.trim());
  if (!header || new Set(header).size !== header.length) throw Error('Cabeçalho CSV inválido.');
  return rows.map((r, i) => {
    if (r.length !== header.length) throw Error('Confira as colunas da linha ' + (i + 2) + '.');
    return Object.fromEntries(header.map((k, j) => [k, r[j]]));
  });
}
function answer(value: any, length: number) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < length)
    return value;
  const letter = String(value).trim().toUpperCase();
  if (/^[A-E]$/.test(letter) && letter.charCodeAt(0) - 65 < length)
    return letter.charCodeAt(0) - 65;
  throw Error(
    'Gabarito inválido. No CSV, use letras A–E; no JSON, letras ou índice começando em zero.',
  );
}
export function importQuestions(text: string, format: 'csv' | 'json', defaults: any) {
  let rows: any;
  if (format === 'csv') rows = parseCsv(text);
  else {
    const parsed = JSON.parse(text);
    rows = Array.isArray(parsed) ? parsed : parsed.items || parsed.questions;
  }
  if (!Array.isArray(rows) || !rows.length || rows.length > 100)
    throw Error('Use um lote de 1 a 100 questões.');
  return rows.map((row: any, i: number) => {
    if (!row || typeof row !== 'object' || Array.isArray(row))
      throw Error('Questão inválida na linha ' + (i + 1));
    const data = {
        ...defaults,
        ...Object.fromEntries(Object.entries(row).filter(([k, v]) => v !== '')),
      },
      options = Array.isArray(row.options)
        ? row.options
        : [row.A || '', row.B || '', row.C || '', row.D || '', row.E || ''];
    while (options.length > 2 && !options.at(-1)) options.pop();
    if (!data.prompt || typeof data.prompt !== 'string')
      throw Error('Enunciado ausente na linha ' + (i + 1));
    return {
      ...data,
      options,
      answer: answer(data.answer, options.length),
      year: data.year ? Number(data.year) : null,
      page: data.page ? Number(data.page) : null,
      image_required: row.image_required === true || row.image_required === 'true',
      answer_verified: false,
      layout_verified: false,
      rights_verified: false,
    };
  });
}
export function templateCsv() {
  const quote = (v: string) => '"' + v.replaceAll('"', '""') + '"';
  return (
    '\ufeff' +
    columns.join(',') +
    '\r\n' +
    [
      'Quanto é 2 + 2?',
      '3',
      '4',
      '5',
      '6',
      '',
      'B',
      'Somando duas unidades a outras duas, obtemos quatro.',
      'Matemática',
      'Operações básicas',
      '',
      'admission',
      '',
      '',
      '',
      '',
      '1',
      '',
      '',
      'authorial',
    ]
      .map(quote)
      .join(',')
  );
}
export function pdfCandidates(pages: string[], defaults: any) {
  const result: any[] = [];
  pages.forEach((page, p) => {
    const matches = [...page.matchAll(/(?:^|\n)\s*QUEST[ÃA]O\s*(\d{1,3})[^\S\r\n]*(?:[:.\-])?/gim)];
    for (let i = 0; i < matches.length; i++) {
      const start = matches[i].index! + matches[i][0].length,
        end = matches[i + 1]?.index ?? page.length,
        text = page.slice(start, end).trim();
      if (!text) continue;
      const options = [...text.matchAll(/(?:^|\n)\s*[([]?([A-E])\s*[)\].-]\s*/gm)];
      const prompt = options.length >= 2 ? text.slice(0, options[0].index).trim() : text;
      const values =
        options.length >= 2
          ? options.map((m, n) =>
              text.slice(m.index! + m[0].length, options[n + 1]?.index ?? text.length).trim(),
            )
          : ['', '', '', ''];
      result.push({
        ...defaults,
        prompt: prompt || text,
        options: values.slice(0, 5),
        answer: null,
        number: matches[i][1],
        page: p + 1,
        answer_verified: false,
        layout_verified: false,
        rights_verified: false,
      });
    }
  });
  if (result.length > 100)
    throw Error('O PDF tem mais de cem questões. Divida-o em lotes menores.');
  return result;
}
