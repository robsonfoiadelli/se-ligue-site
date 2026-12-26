import { DraftNotice, useFormDraft } from './form-draft';
import { StudentPhoneField } from './student-phone';
import React, { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, GraduationCap, LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Field, PhoneField, SelectField, Modal, ErrorBox, SaveButton } from './shared';
import { Address, checkAddress } from './address';
import { request, season } from '@/lib/api';
const steps = ['Escola e turma', 'Aluno', 'Responsável', 'Endereço', 'Conferir e salvar'];
export function StudentForm({ row = {}, catalog, onClose, onSaved, onsite = false }: any) {
  const [school, setSchool] = useState(String(row.school_id || '')),
    [cls, setCls] = useState(String(row.class_id || '')),
    [keep, setKeep] = useState(onsite),
    [step, setStep] = useState(onsite && row.school_id && row.class_id ? 1 : 0),
    [generation, next] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [initial, setInitial] = useState(row),
    [review, setReview] = useState<any>({});
  const form = useRef<HTMLFormElement>(null),
    panels = useRef<(HTMLElement | null)[]>([]);
  const draft = useFormDraft(!row.id ? 'staff-student' : undefined, form, generation);
  const scope = () => ({ school_id: school, class_id: cls });
  function remember(s = school, c = cls) {
    if (keep && !row.id)
      try {
        sessionStorage.setItem(
          'react-onsite-' + season,
          JSON.stringify({ school_id: s, class_id: c }),
        );
        sessionStorage.setItem(
          'onsite-scope-' + season,
          JSON.stringify({ school_id: s, class_id: c }),
        );
      } catch {}
  }
  function go(n: number) {
    setError('');
    setStep(n);
    requestAnimationFrame(() =>
      panels.current[n]
        ?.querySelector<HTMLElement>('input:not([type=hidden]),select,button')
        ?.focus(),
    );
  }
  function valid(n: number) {
    for (const el of Array.from(
      panels.current[n]?.querySelectorAll<HTMLInputElement>('input,select,textarea') || [],
    )) {
      if (el.type === 'hidden') continue;
      if (el.required && el.disabled) {
        go(n);
        setError('Escolha a escola e a turma para continuar.');
        return false;
      }
      if (!el.checkValidity()) {
        go(n);
        requestAnimationFrame(() => el.reportValidity());
        return false;
      }
    }
    return true;
  }
  async function advance() {
    if (busy || !valid(step)) return;
    if (step === 3) {
      setBusy(true);
      try {
        await checkAddress(new FormData(form.current!));
      } catch (e: any) {
        setError(e.message);
        setBusy(false);
        return;
      }
      setBusy(false);
    }
    if (step === 0) remember();
    if (step === 3) setReview(Object.fromEntries(new FormData(form.current!)));
    go(Math.min(4, step + 1));
  }
  async function submit(e: any) {
    e.preventDefault();
    if (busy) return;
    if (step < 4) {
      await advance();
      return;
    }
    for (let n = 0; n < 4; n++) if (!valid(n)) return;
    setBusy(true);
    setError('');
    try {
      const f = new FormData(form.current!);
      await checkAddress(f);
      await request('save_student', f);
      draft.clear();
      onSaved();
      if (keep && !row.id) {
        remember();
        setInitial({});
        setReview({});
        next((v) => v + 1);
        go(1);
      } else onClose();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const schoolName =
      catalog.schools.find((s) => String(s.id) === school)?.name || 'Escolha a escola',
    className = catalog.classes.find((c) => String(c.id) === cls)?.name || 'Escolha a turma';
  return (
    <Modal
      title={row.id ? 'Editar aluno' : onsite ? 'Inscrição presencial em lote' : 'Adicionar aluno'}
      open
      onClose={onClose}
      busy={busy}
      description="Preencha uma etapa por vez. Os dados do responsável são separados dos dados do aluno."
    >
      <div className="student-wizard space-y-5">
        <div className="scope-strip flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-sky-50 p-4">
          <div className="flex items-center gap-3">
            <GraduationCap className="h-5 w-5 text-sky-700" />
            <div>
              <p className="text-sm font-semibold">{schoolName}</p>
              <p className="text-xs text-muted-foreground">
                {className}
                {keep ? ' · mantidas para os próximos alunos' : ''}
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" type="button" disabled={busy} onClick={() => go(0)}>
            Alterar escola / turma
          </Button>
        </div>
        <div aria-label="Progresso do cadastro" className="space-y-3">
          <p aria-live="polite" className="text-sm font-medium">
            Etapa {step + 1} de {steps.length} · {steps[step]}
          </p>
          <progress className="h-2 w-full overflow-hidden rounded-full" max={5} value={step + 1} />
          <ol className="flex flex-wrap gap-2">
            {steps.map((s, i) => (
              <li key={s}>
                <button
                  type="button"
                  disabled={busy || i > step}
                  aria-current={step === i ? 'step' : undefined}
                  className={
                    'rounded-full border px-3 py-1.5 text-xs ' +
                    (i === step
                      ? 'border-sky-300 bg-sky-50 text-sky-800'
                      : 'bg-white text-slate-500')
                  }
                  onClick={() => go(i)}
                >
                  {i < step ? '✓' : i + 1} {s}
                </button>
              </li>
            ))}
          </ol>
        </div>
        <form
          ref={form}
          key={generation}
          onSubmit={submit}
          noValidate
          data-address-prepared="1"
          data-cep-ready="1"
          className="space-y-5"
        >
          {!row.id && (
            <DraftNotice
              draft={draft}
              onRestore={(v: any) => {
                setInitial(v);
                setSchool(v.school_id || '');
                setCls(v.class_id || '');
                next((n) => n + 1);
                go(0);
              }}
            />
          )}
          <input name="id" type="hidden" value={row.id || ''} />
          <input name="facebook" type="hidden" value={initial.facebook || ''} />
          <section
            ref={(n) => {
              panels.current[0] = n;
            }}
            hidden={step !== 0}
            inert={step !== 0}
            aria-label={steps[0]}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                label="Escola"
                name="school_id"
                value={school}
                required
                onChange={(e: any) => {
                  setSchool(e.target.value);
                  setCls('');
                  remember(e.target.value, '');
                }}
              >
                <option value="">Selecione a escola</option>
                {catalog.schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </SelectField>
              <SelectField
                label="Turma"
                name="class_id"
                value={cls}
                required
                disabled={!school}
                onChange={(e: any) => {
                  setCls(e.target.value);
                  remember(school, e.target.value);
                }}
              >
                <option value="">Selecione a turma</option>
                {catalog.classes
                  .filter((c) => String(c.school_id) === school)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </SelectField>
            </div>
            {keep && (
              <p className="mt-3 text-xs text-muted-foreground">
                A escola e a turma ficam fixas até você alterá-las. Cada novo cadastro começa nos
                dados do aluno.
              </p>
            )}
          </section>
          <section
            ref={(n) => {
              panels.current[1] = n;
            }}
            hidden={step !== 1}
            inert={step !== 1}
            aria-label={steps[1]}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nome completo do aluno" name="name" defaultValue={initial.name || ''} />
              <StudentPhoneField value={initial.whatsapp} excludeId={Number(row.id || 0)} />
              <Field
                label="E-mail de contato"
                name="email"
                type="email"
                required={false}
                defaultValue={initial.email || ''}
              />
              <Field
                label="Instagram"
                name="instagram"
                required={false}
                defaultValue={initial.instagram || ''}
              />
            </div>
          </section>
          <section
            ref={(n) => {
              panels.current[2] = n;
            }}
            hidden={step !== 2}
            inert={step !== 2}
            aria-label={steps[2]}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Nome completo do responsável"
                name="guardian_name"
                defaultValue={initial.guardian_name || ''}
              />
              <PhoneField
                label="WhatsApp do responsável"
                name="guardian_whatsapp"
                value={initial.guardian_whatsapp}
              />
            </div>
          </section>
          <section
            ref={(n) => {
              panels.current[3] = n;
            }}
            hidden={step !== 3}
            inert={step !== 3}
            aria-label={steps[3]}
          >
            <Address initial={initial} />
          </section>
          <section
            ref={(n) => {
              panels.current[4] = n;
            }}
            hidden={step !== 4}
            inert={step !== 4}
            aria-label={steps[4]}
          >
            <div className="space-y-3 rounded-xl border bg-slate-50 p-4 text-sm">
              <p>
                <strong>Aluno:</strong> {review.name}
              </p>
              <p>
                <strong>WhatsApp:</strong> {review.whatsapp}
              </p>
              <p>
                <strong>E-mail:</strong> {review.email || 'Não informado'}
              </p>
              <hr />
              <p>
                <strong>Responsável:</strong> {review.guardian_name}
              </p>
              <p>
                <strong>WhatsApp:</strong> {review.guardian_whatsapp}
              </p>
              <hr />
              <p>
                <strong>Endereço:</strong> {review.street}, {review.number} · {review.district} ·{' '}
                {review.city}
              </p>
            </div>
            {!row.id && (
              <div className="mt-4 flex items-start gap-3 rounded-xl bg-sky-50 p-4">
                <Checkbox
                  id="keep-class"
                  checked={keep}
                  onCheckedChange={(v) => {
                    setKeep(v === true);
                    if (v === true)
                      try {
                        sessionStorage.setItem('react-onsite-' + season, JSON.stringify(scope()));
                      } catch {}
                  }}
                />
                <Label htmlFor="keep-class" className="leading-relaxed">
                  Continuar cadastrando nesta escola e turma
                  <span className="block text-xs font-normal text-muted-foreground">
                    Após salvar, os dados pessoais são limpos. Escola e turma permanecem.
                  </span>
                </Label>
              </div>
            )}
          </section>
          {error && <ErrorBox message={error} />}
          <div className="flex flex-wrap justify-between gap-3 border-t pt-4">
            <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>
              Cancelar
            </Button>
            <div className="flex gap-2">
              {step > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => go(step - 1)}
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Voltar
                </Button>
              )}
              {step < 4 ? (
                <Button type="submit" disabled={busy}>
                  {busy ? 'Conferindo…' : 'Continuar'}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              ) : (
                <SaveButton busy={busy}>
                  {keep && !row.id ? 'Salvar e cadastrar próximo' : 'Salvar aluno'}
                </SaveButton>
              )}
            </div>
          </div>
        </form>
      </div>
    </Modal>
  );
}
