import { season } from './api';
export const schoolTabs = [
  ['summary', 'Resumo'],
  ['classes', 'Turmas e alunos'],
  ['agenda', 'Agenda'],
  ['contacts', 'Contatos'],
  ['notes', 'Anotações'],
] as const;
function validSchoolDay(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.toISOString().slice(0, 10) === value;
}
export function schoolRoute(hash = location.hash) {
  const [raw, query = ''] = hash.replace(/^#/, '').split('?');
  const empty = { id: 0, tab: 'summary', invalid: false, date: '', activity: '', status: '' };
  if (!raw || raw === 'schools') return { ...empty, invalid: !!query };
  const match = /^schools\/([1-9]\d*)(?:\/(summary|classes|agenda|contacts|notes))?$/.exec(raw);
  if (!match || !Number.isSafeInteger(Number(match[1]))) return { ...empty, invalid: true };
  const params = new URLSearchParams(query),
    date = params.get('date') || '',
    activity = params.get('activity') || '',
    status = params.get('status') || '',
    tab = match[2] || 'summary';
  if (
    (query && tab !== 'agenda') ||
    (date && !validSchoolDay(date)) ||
    (activity && !/^[a-f0-9]{32}$/.test(activity)) ||
    (status && !['planned', 'done', 'cancelled'].includes(status)) ||
    ((activity || status) && !date)
  )
    return { ...empty, invalid: true };
  return { id: Number(match[1]), tab, invalid: false, date, activity, status };
}
export function schoolActivityHref(id: number, date: string, activity = '', status = '') {
  const params = new URLSearchParams({ date });
  if (activity) params.set('activity', activity);
  if (status) params.set('status', status);
  return schoolHref(id, 'agenda') + '?' + params;
}
export function schoolHref(id: number, tab = 'summary') {
  return '#schools/' + id + '/' + tab;
}
export function schoolStudentLink(school: number, cls?: number, pending = false) {
  const p = new URLSearchParams({
    season: String(season),
    school: String(school),
    from_school: String(school),
  });
  if (cls) p.set('class', String(cls));
  if (pending) p.set('authorization', 'pending');
  return 'alunos.php?' + p;
}
