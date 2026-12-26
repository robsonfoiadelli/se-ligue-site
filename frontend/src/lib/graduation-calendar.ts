export const activityTypes: any = {
  visit: 'Visita à escola',
  parents: 'Reunião de pais',
  photos: 'Sessão de fotos',
  delivery: 'Entrega de fotos',
  other: 'Outra atividade',
};
export const activityStates: any = {
  planned: 'Prevista',
  done: 'Realizada',
  cancelled: 'Cancelada',
};
export const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseDay = (s: string) =>
  new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)), 12);
export const addDays = (s: string, n: number) => {
  const d = parseDay(s);
  d.setDate(d.getDate() + n);
  return dateKey(d);
};
export function calendarRange(anchor: string, view: string) {
  const d = parseDay(anchor);
  if (view === 'day') return { from: anchor, to: anchor, days: [anchor] };
  if (view === 'week') {
    const start = addDays(anchor, -((d.getDay() + 6) % 7));
    return {
      from: start,
      to: addDays(start, 6),
      days: Array.from({ length: 7 }, (_, i) => addDays(start, i)),
    };
  }
  d.setDate(1);
  if (view === 'list') {
    const from = dateKey(d);
    d.setMonth(d.getMonth() + 1);
    d.setDate(0);
    const to = dateKey(d);
    return { from, to, days: Array.from({ length: d.getDate() }, (_, i) => addDays(from, i)) };
  }
  const first = dateKey(d),
    from = addDays(first, -((d.getDay() + 6) % 7));
  return {
    from,
    to: addDays(from, 41),
    days: Array.from({ length: 42 }, (_, i) => addDays(from, i)),
  };
}
export const activitiesOn = (events: any[], day: string) =>
  events.filter((e) => e.start <= day && e.end >= day);
export function shiftCalendar(anchor: string, view: string, delta: number) {
  if (view === 'day' || view === 'week') return addDays(anchor, delta * (view === 'week' ? 7 : 1));
  const d = parseDay(anchor);
  d.setDate(1);
  d.setMonth(d.getMonth() + delta);
  return dateKey(d);
}
