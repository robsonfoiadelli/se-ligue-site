import { useDraftValues } from './form-draft';
import React, { useEffect, useRef, useState } from 'react';
import { Field } from './shared';
import { Button } from './ui/button';
import { maskPhone, request } from '@/lib/api';
const format = (value: string) => {
  let d = String(value || '').replace(/\D/g, '');
  if ([12, 13].includes(d.length) && d.startsWith('55')) d = d.slice(2);
  return maskPhone(d);
};
/** The native validity participates in both public and staff multi-step validation. */
export function StudentPhoneField({
  value,
  excludeId = 0,
}: {
  value?: string;
  excludeId?: number;
}) {
  const draft = useDraftValues();
  const [phone, setPhone] = useState(format(value ?? draft.whatsapp ?? '')),
    [state, setState] = useState({ message: '', pending: false, error: false }),
    [retry, setRetry] = useState(0);
  const box = useRef<HTMLDivElement>(null),
    revision = useRef(0);
  useEffect(() => {
    const input = box.current?.querySelector('input');
    if (!input) return;
    const digits = phone.replace(/\D/g, ''),
      version = ++revision.current,
      ctrl = new AbortController();
    if (digits.length < 10) {
      input.setCustomValidity(digits ? 'Informe um WhatsApp válido com DDD.' : '');
      setState({ message: '', pending: false, error: false });
      return;
    }
    input.setCustomValidity('Aguarde a conferência do WhatsApp.');
    setState({ message: 'Conferindo WhatsApp…', pending: true, error: false });
    const timer = setTimeout(async () => {
      try {
        const result = await request(
          'student_phone_check',
          undefined,
          { whatsapp: digits, ...(excludeId ? { exclude_id: excludeId } : {}) },
          false,
          ctrl.signal,
        );
        if (ctrl.signal.aborted || version !== revision.current) return;
        const message = result.exists ? result.message : '';
        input.setCustomValidity(message);
        setState({ message, pending: false, error: false });
      } catch (e: any) {
        if (ctrl.signal.aborted || version !== revision.current) return;
        const message = 'Não foi possível conferir o WhatsApp. ' + e.message;
        input.setCustomValidity(message);
        setState({ message, pending: false, error: true });
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [phone, excludeId, retry]);
  return (
    <div ref={box} className="space-y-2">
      <Field
        label="WhatsApp do aluno"
        name="whatsapp"
        type="tel"
        autoComplete="tel-national"
        inputMode="tel"
        value={phone}
        aria-describedby="student-phone-feedback"
        aria-invalid={!!state.message && !state.pending}
        onChange={(e: any) => {
          const input = e.target;
          input.setCustomValidity('Aguarde a conferência do WhatsApp.');
          revision.current++;
          setPhone(format(input.value));
        }}
      />
      <div
        id="student-phone-feedback"
        role="status"
        aria-live="polite"
        className={
          'rounded-xl text-sm leading-relaxed ' +
          (state.message ? 'border p-3 ' : '') +
          (state.pending
            ? 'border-sky-100 bg-sky-50 text-sky-800'
            : 'border-amber-200 bg-amber-50 text-amber-900')
        }
      >
        {state.message}
        {state.error && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={() => setRetry((n) => n + 1)}
          >
            Tentar novamente
          </Button>
        )}
      </div>
    </div>
  );
}
