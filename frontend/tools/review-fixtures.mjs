import { mkdir, writeFile } from 'node:fs/promises';
import { Snapshot } from '../../server/store.mjs';
import { dispatch } from '../../server/api.mjs';
import '../../server/index.mjs';
const s = new Snapshot(),
  c = {
    user: {
      id: 1,
      name: 'Equipe de demonstração',
      email: 'demo@example.test',
      role: 'admin',
      active: 1,
    },
    season: 2026,
    write: false,
    publicUrl: 'http://localhost:3000',
  };
s.put('users', 1, c.user);
s.put('seasons', 2025, { id: 2025, year: 2025, archived: true });
s.put('seasons', 2026, { id: 2026, year: 2026, archived: false });
for (const name of ['Escola Horizonte', 'Escola do Futuro']) s.add('schools', { name, hidden: 0 });
for (const [school_id, name] of [
  [1, '3º ano A'],
  [1, '3º ano B'],
  [2, '9º ano A'],
])
  s.add('classes', { school_id, name });
for (const [i, name] of ['Ana Oliveira', 'Lucas Santos', 'Mariana Costa'].entries())
  s.add('students', {
    name,
    class_id: i + 1,
    season: 2026,
    whatsapp: '1190000000' + i,
    guardian_name: 'Responsável de demonstração',
    guardian_whatsapp: '11900000099',
    street: 'Rua Exemplo',
    number: '100',
    district: 'Centro',
    city: 'Ferraz de Vasconcelos',
    status: 'inscrito',
    email: '',
    created_at: '2026-11-01T12:00:00Z',
  });
s.add('authorizations', {
  student_id: 1,
  season: 2026,
  guardian: 'Responsável de demonstração',
  accepted: 1,
  created_at: '2026-11-02T12:00:00Z',
});
s.add('packages', {
  name: 'Pacote de exemplo',
  price: 200,
  entry_amount: 50,
  active: 1,
  season: 2026,
});
s.add('contracts', {
  student_id: 1,
  season: 2026,
  package_name: 'Pacote de exemplo',
  total: 200,
  paid: 100,
  production: 'Em produção',
  delivery: 'Pendente',
  created_at: '2026-11-02T12:00:00Z',
});
s.set('public_url', 'http://localhost:3000');
const fixtures = {};
for (const [action, params] of [
  ['catalog', {}],
  ['site_overview', {}],
  ['summary', {}],
  ['school_overview', {}],
  ['tags_list', {}],
  ['settings', {}],
  ['smtp_admin', {}],
  ['wp_import_history', {}],
  ['fejef_admin', {}],
  ['fejef_list', {}],
  ['school_detail', { school_id: 1 }],
  ['finance_schools', {}],
  ['graduation_calendar_list', {}],
  ...[
    'mail_center_admin',
    'communication_admin',
    'mail_queue_list',
    'university_admin',
    'study_bank_status',
    'study_bank_sources',
    'study_bank_list',
    'home_get',
    'page_admin',
    'profile',
    'backup_list',
    'sessions',
    'directory_list',
    'legal_admin',
  ].map((a) => [a, {}]),
  ['page_editor_get', { key: 'inscricao' }],
]) {
  try {
    fixtures[action] = await dispatch(action, s, c, params);
  } catch (e) {
    console.log(action + ': ' + e.message);
  }
}
for (const kind of ['students', 'guests', 'authorizations', 'contracts'])
  fixtures['list:' + kind] = await dispatch('list', s, c, { kind, page: 1, page_size: 30 });
for (let id = 1; id <= 3; id++)
  for (const action of ['student_detail', 'student_progress'])
    fixtures[action + ':' + id] = await dispatch(action, s, c, { id });
await mkdir(new URL('../../public/assets/review/', import.meta.url), { recursive: true });
await writeFile(
  new URL('../../public/assets/review/fixtures.json', import.meta.url),
  JSON.stringify(fixtures),
);
console.log('Fixtures sintéticas geradas; nenhum banco foi aberto.');
