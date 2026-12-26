import React, { useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import {
  Field,
  PhoneField,
  Modal,
  ErrorBox,
  SaveButton,
  SelectField,
  useQuery,
  useDebounce,
} from './shared';
import { request } from '@/lib/api';
export function GuestForm({ catalog, row = {}, onClose, onSaved }: any) {
  const [school, schoolSet] = useState(String(row.school_id || '')),
    [cls, classSet] = useState(String(row.class_id || '')),
    [search, searchSet] = useState(''),
    [student, studentSet] = useState<any>(
      row.student_id ? { id: row.student_id, name: row.student_name } : null,
    ),
    [rows, rowSet] = useState([1]),
    [next, nextSet] = useState(2),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const q = useDebounce(search),
    found = useQuery('search', { school_id: school, class_id: cls, q: q.length >= 2 ? q : '' });
  async function submit(e: any) {
    e.preventDefault();
    if (busy) return;
    if (!student) {
      setError('Pesquise e selecione o aluno.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const f = new FormData(e.currentTarget);
      f.set('student_id', String(student.id));
      if (!row.id) {
        f.set(
          'guests',
          JSON.stringify(
            rows.map((id) => ({
              name: f.get('name-' + id),
              whatsapp: f.get('whatsapp-' + id),
              email: f.get('email-' + id),
              quantity: 1,
            })),
          ),
        );
        for (const id of rows)
          for (const key of ['name', 'whatsapp', 'email']) f.delete(key + '-' + id);
      }
      await request(row.id ? 'save_guest' : 'guest_batch', f);
      onSaved();
      onClose();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={row.id ? 'Editar convidado' : 'Adicionar convidados em lote'}
      open
      onClose={onClose}
      busy={busy}
      description="Selecione o aluno uma vez e adicione até 30 convidados por envio."
    >
      <form onSubmit={submit} className="space-y-5">
        <input name="id" type="hidden" value={row.id || ''} />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            name="school_id"
            label="Escola"
            required
            value={school}
            onChange={(e: any) => {
              schoolSet(e.target.value);
              classSet('');
              studentSet(null);
              searchSet('');
            }}
          >
            <option value="">Selecione</option>
            {catalog.schools.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </SelectField>
          <SelectField
            name="class_id"
            label="Turma"
            required
            value={cls}
            disabled={!school}
            onChange={(e: any) => {
              classSet(e.target.value);
              studentSet(null);
              searchSet('');
            }}
          >
            <option value="">Selecione</option>
            {catalog.classes
              .filter((c) => String(c.school_id) === school)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </SelectField>
        </div>
        <div className="space-y-2">
          <Label htmlFor="guest-student-search">Buscar aluno</Label>
          <Input
            id="guest-student-search"
            value={search}
            disabled={!cls}
            placeholder="Digite pelo menos duas letras"
            onChange={(e) => {
              searchSet(e.target.value);
              studentSet(null);
            }}
          />
          {student ? (
            <p className="rounded-lg bg-sky-50 p-3 text-sm">Aluno selecionado: {student.name}</p>
          ) : search === q && q.length >= 2 && cls ? (
            <div className="max-h-44 overflow-auto rounded-lg border">
              {found.error ? (
                <ErrorBox message={found.error} />
              ) : found.loading ? (
                <p className="p-3">Buscando…</p>
              ) : found.data?.length ? (
                found.data.map((s) => (
                  <button
                    type="button"
                    key={s.id}
                    className="block min-h-11 w-full px-3 py-2 text-left text-sm hover:bg-sky-50"
                    onClick={() => {
                      studentSet(s);
                      searchSet('');
                    }}
                  >
                    {s.name}
                  </button>
                ))
              ) : (
                <p className="p-3 text-sm">Nenhum aluno encontrado.</p>
              )}
            </div>
          ) : null}
        </div>
        {row.id ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nome completo" name="name" defaultValue={row.name} />
              <PhoneField label="WhatsApp" name="whatsapp" value={row.whatsapp} />
              <Field
                label="E-mail"
                name="email"
                type="email"
                required={false}
                defaultValue={row.email}
              />
              <Field
                label="Quantidade"
                name="quantity"
                type="number"
                min={1}
                max={100}
                defaultValue={row.quantity || 1}
              />
              <SelectField
                label="Tipo"
                name="invitation_type"
                defaultValue={row.invitation_type || 'extra'}
              >
                <option value="extra">Extra</option>
                <option value="cortesia">Cortesia</option>
              </SelectField>
              <label className="flex items-center gap-2">
                <input
                  name="present"
                  type="checkbox"
                  value="1"
                  defaultChecked={!!Number(row.present)}
                />
                Presença confirmada
              </label>
            </div>
          </>
        ) : (
          <div className="space-y-4">
            {rows.map((id, i) => (
              <fieldset key={id} className="rounded-xl border p-4">
                <legend className="px-1 text-sm font-semibold">Convidado {i + 1}</legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Nome completo" name={'name-' + id} />
                  <PhoneField label="WhatsApp" name={'whatsapp-' + id} />
                  <Field label="E-mail" name={'email-' + id} type="email" required={false} />
                </div>
                <Button
                  className="mt-3"
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={rows.length === 1 || busy}
                  onClick={() => rowSet(rows.filter((n) => n !== id))}
                >
                  Remover convidado
                </Button>
              </fieldset>
            ))}
            <Button
              type="button"
              variant="outline"
              disabled={rows.length >= 30 || busy}
              onClick={() => {
                rowSet([...rows, next]);
                nextSet(next + 1);
              }}
            >
              + Outro convidado
            </Button>
          </div>
        )}
        {error && <ErrorBox message={error} />}
        <div className="flex justify-end gap-2 border-t pt-4">
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
            Cancelar
          </Button>
          <SaveButton busy={busy}>{row.id ? 'Salvar convidado' : 'Salvar convidados'}</SaveButton>
        </div>
      </form>
    </Modal>
  );
}
