import React, { useState } from 'react';
import { request } from '@/lib/api';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { useQuery, useDebounce, ErrorBox } from './shared';
import { confirmAction } from './confirmation';
export function AuthorizationLink({ row, onSaved }: any) {
  const [q, setQ] = useState(row.original_student_name || ''),
    [selected, select] = useState<any>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const query = useDebounce(q),
    results = useQuery(
      'list',
      { kind: 'students', q: query, page_size: 15 },
      false,
      0,
      query.length >= 2,
    );
  async function save() {
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      const p = await request('authorization_link_preview', {
        id: row.id,
        student_id: selected.id,
      });
      if (
        !(await confirmAction(
          `Associar o aceite original de ${row.guardian} a ${p.student.name}, da escola ${p.student.school_name}, turma ${p.student.class_name}? Confira esses dados com o registro original.`,
          { title: 'Confirmar vínculo da autorização', confirmLabel: 'Confirmar vínculo' },
        ))
      )
        return;
      await request('authorization_link_apply', {
        id: row.id,
        student_id: selected.id,
        digest: p.digest,
      });
      onSaved();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-3 rounded-lg border p-4" aria-label="Conferir vínculo com aluno">
      <h3 className="font-semibold">Conferir vínculo com aluno</h3>
      <p className="text-xs text-muted-foreground">
        Original: {row.original_student_name || 'Nome ausente'} · {row.original_school_name} ·{' '}
        {row.original_class_name}. Selecione apenas após conferir a identidade.
      </p>
      <Input
        aria-label="Pesquisar aluno para vincular autorização"
        value={q}
        disabled={busy}
        onChange={(e) => {
          setQ(e.target.value);
          select(null);
        }}
        placeholder="Nome ou WhatsApp do aluno"
      />
      {results.error && <ErrorBox message={results.error} />}
      <div className="max-h-52 space-y-2 overflow-y-auto">
        {results.data?.rows?.map((st: any) => (
          <label key={st.id} className="flex items-start gap-2 rounded-lg border p-3 text-xs">
            <input
              type="radio"
              name="authorization-student"
              checked={selected?.id === st.id}
              disabled={busy}
              onChange={() => select(st)}
            />
            <span>
              <strong>{st.name}</strong>
              <br />
              {st.school_name} · {st.class_name} · {st.whatsapp}
            </span>
          </label>
        ))}
      </div>
      {error && <ErrorBox message={error} />}
      <Button disabled={busy || !selected} onClick={save}>
        {busy ? 'Conferindo…' : 'Conferir e vincular'}
      </Button>
    </section>
  );
}
