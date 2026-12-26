import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { scopeKey } from '@/lib/panel-state';
import { Button } from './ui/button';
const TTL = 2 * 60 * 60 * 1000;
export const draftFields = [
  'name',
  'whatsapp',
  'phone',
  'email',
  'instagram',
  'guardian_name',
  'guardian_whatsapp',
  'guardian_phone',
  'street',
  'number',
  'city',
  'district',
  'city_state',
  'school_id',
  'class_id',
  'school_choice',
  'school_other',
  'shirt',
  'area',
];
const Context = createContext<Record<string, string>>({});
export const DraftValues = Context.Provider;
export const useDraftValues = () => useContext(Context);
export function readDraft(key: string, now = Date.now()): any {
  try {
    const k = scopeKey('draft:' + key),
      raw = sessionStorage.getItem(k);
    if (!raw) return null;
    const v = JSON.parse(raw);
    if (!v.expires || v.expires <= now) {
      sessionStorage.removeItem(k);
      return null;
    }
    const values = Object.fromEntries(
      Object.entries(v.values || {}).filter(
        ([k, v]) => draftFields.includes(k) && typeof v === 'string',
      ),
    );
    return Object.values(values).some(Boolean) ? { ...v, values } : null;
  } catch {
    return null;
  }
}
export function useFormDraft(
  key: string | undefined,
  form: React.RefObject<HTMLFormElement | null>,
  generation = 0,
) {
  const scoped = key ? scopeKey('draft:' + key) : '';
  const [pending, setPending] = useState<any>(() => (key ? readDraft(key) : null)),
    [status, setStatus] = useState(''),
    [expires, setExpires] = useState<number>(pending?.expires || 0);
  const timer = useRef<any>(null);
  const clear = () => {
    clearTimeout(timer.current);
    timer.current = null;
    try {
      if (scoped) sessionStorage.removeItem(scoped);
    } catch {}
    setPending(null);
    setExpires(0);
    setStatus('');
  };
  useEffect(() => {
    const loaded = key ? readDraft(key) : null;
    setPending(loaded);
    setExpires(loaded?.expires || 0);
    setStatus('');
  }, [scoped]);
  useEffect(() => {
    if (!key || !form.current || pending) return;
    const node = form.current;
    const persist = (publish = true) => {
      const values: any = {};
      for (const [k, v] of new FormData(node))
        if (draftFields.includes(k) && typeof v === 'string') values[k] = v;
      if (!Object.values(values).some(Boolean)) return;
      try {
        const expires = Date.now() + TTL;
        sessionStorage.setItem(scoped, JSON.stringify({ values, expires }));
        if (publish) {
          setExpires(expires);
          setStatus('Rascunho salvo nesta aba por até 2 horas.');
        }
      } catch {
        if (publish)
          setStatus(
            'O navegador não permitiu salvar o rascunho. Você pode continuar o preenchimento.',
          );
      }
    };
    const save = () => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        timer.current = null;
        persist();
      }, 500);
    };
    const flush = () => {
      if (timer.current !== null) {
        clearTimeout(timer.current);
        timer.current = null;
        persist(false);
      }
    };
    window.addEventListener('pagehide', flush);
    node.addEventListener('input', save);
    node.addEventListener('change', save);
    return () => {
      flush();
      window.removeEventListener('pagehide', flush);
      node.removeEventListener('input', save);
      node.removeEventListener('change', save);
    };
  }, [scoped, generation, !!pending]);
  useEffect(() => {
    if (!expires) return;
    const t = setTimeout(
      () => {
        setPending(null);
        clear();
      },
      Math.max(0, expires - Date.now()),
    );
    return () => clearTimeout(t);
  }, [expires, scoped]);
  return {
    pending,
    status,
    clear,
    resume: () => {
      const v = key ? readDraft(key) : null;
      setPending(null);
      setExpires(v?.expires || 0);
      return v?.values || null;
    },
  };
}
export function DraftNotice({ draft, onRestore }: any) {
  return (
    <>
      {draft.pending && (
        <aside className="space-y-3 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm">
          <p className="font-semibold">Você tem uma inscrição não enviada nesta aba.</p>
          <p>
            Retome o rascunho ou descarte os dados. Ele expira em até 2 horas após a última edição.
            Os consentimentos precisam ser marcados novamente.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => {
                const v = draft.resume();
                if (v) onRestore(v);
              }}
            >
              Retomar rascunho
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={draft.clear}>
              Descartar rascunho
            </Button>
          </div>
        </aside>
      )}
      {draft.status && (
        <p role="status" className="text-xs text-muted-foreground">
          {draft.status} Os dados ainda não foram enviados.
        </p>
      )}
    </>
  );
}
