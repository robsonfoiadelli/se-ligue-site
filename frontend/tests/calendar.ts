import assert from 'node:assert/strict';
import { calendarRange, activitiesOn, shiftCalendar } from '../src/lib/graduation-calendar';
assert.deepEqual(calendarRange('2026-11-16', 'week').days, [
  '2026-11-16',
  '2026-11-17',
  '2026-11-18',
  '2026-11-19',
  '2026-11-20',
  '2026-11-21',
  '2026-11-22',
]);
assert.equal(calendarRange('2028-02-15', 'list').days.length, 29);
assert.equal(calendarRange('2026-02-15', 'list').days.length, 28);
assert.equal(calendarRange('2026-11-16', 'month').days.length, 42);
assert.equal(shiftCalendar('2026-12-31', 'month', 1), '2027-01-01');
assert.equal(shiftCalendar('2026-12-31', 'day', 1), '2027-01-01');
assert.equal(activitiesOn([{ start: '2026-11-15', end: '2026-11-17' }], '2026-11-16').length, 1);
assert.equal(activitiesOn([{ start: '2026-11-15', end: '2026-11-17' }], '2026-11-18').length, 0);
console.log(
  'PASS calendar month/week/day ranges, leap year, year transition and multi-day coverage.',
);
