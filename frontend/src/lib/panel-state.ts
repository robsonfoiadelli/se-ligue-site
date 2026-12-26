import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { boot, season } from './api';
export function scopeKey(key: string) {
  return `seligue:48:${boot.user?.id || boot.user?.role || 'public'}:${season}:${key}`;
}
export function readStored<T>(key: string, fallback: T, permanent = false): T {
  try {
    const raw = (permanent ? localStorage : sessionStorage).getItem(scopeKey(key));
    if (!raw) return fallback;
    const v = JSON.parse(raw);
    if (!Number.isFinite(v.expires) || v.expires < Date.now()) {
      (permanent ? localStorage : sessionStorage).removeItem(scopeKey(key));
      return fallback;
    }
    return v.value ?? fallback;
  } catch {
    return fallback;
  }
}
export function writeStored(key: string, value: any, permanent = false) {
  try {
    (permanent ? localStorage : sessionStorage).setItem(
      scopeKey(key),
      JSON.stringify({ value, expires: Date.now() + (permanent ? 90 : 1) * 86400000 }),
    );
  } catch {}
}
const linkStarts = new Set<string>();
export function usePanelState<T>(key: string, initial: T, permanent = false, fromLink = false) {
  const scoped = scopeKey(key),
    fresh = fromLink && !linkStarts.has(scoped);
  const [entry, set] = useState(() => ({
    key: scoped,
    value: fresh ? initial : readStored(key, initial, permanent),
  }));
  const value =
    entry.key === scoped ? entry.value : fresh ? initial : readStored(key, initial, permanent);
  const ref = useRef(value);
  ref.current = value;
  useEffect(() => {
    if (fromLink && !linkStarts.has(scoped)) {
      linkStarts.add(scoped);
      writeStored(key, ref.current, permanent);
    }
    set((old) => (old.key === scoped ? old : { key: scoped, value: ref.current }));
  }, [scoped]);
  const update = (next: T | ((v: T) => T)) => {
    const v = typeof next === 'function' ? (next as any)(ref.current) : next;
    ref.current = v;
    writeStored(key, v, permanent);
    set({ key: scoped, value: v });
  };
  return [value, update] as const;
}
export function usePanelScroll(route: string) {
  const key = scopeKey('scroll:' + route);
  useLayoutEffect(() => {
    let cancelled = false,
      restoring = true,
      last = 0;
    let raf = 0;
    let target = 0;
    try {
      target = Number(sessionStorage.getItem(key) || 0);
    } catch {}
    const stop = () => {
      cancelled = true;
      restoring = false;
      last = window.scrollY;
      cancelAnimationFrame(raf);
    };
    const restore = () => {
      if (cancelled) return;
      window.scrollTo(0, target);
      if (document.documentElement.scrollHeight - window.innerHeight >= target) {
        restoring = false;
        last = target;
        return;
      }
      raf = requestAnimationFrame(restore);
    };
    if (target > 0) raf = requestAnimationFrame(restore);
    else {
      window.scrollTo(0, 0);
      restoring = false;
    }
    const save = () => {
      if (!restoring) {
        last = window.scrollY;
        try {
          sessionStorage.setItem(key, String(last));
        } catch {}
      }
    };
    const timer = setTimeout(stop, 5000);
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    addEventListener('scroll', save);
    addEventListener('wheel', stop, { passive: true });
    addEventListener('touchstart', stop, { passive: true });
    addEventListener('keydown', stop);
    addEventListener('pointerdown', stop);
    return () => {
      clearTimeout(timer);
      window.history.scrollRestoration = previous;
      cancelAnimationFrame(raf);
      try {
        sessionStorage.setItem(key, String(restoring ? target : last));
      } catch {}
      removeEventListener('scroll', save);
      removeEventListener('wheel', stop);
      removeEventListener('touchstart', stop);
      removeEventListener('keydown', stop);
      removeEventListener('pointerdown', stop);
    };
  }, [key]);
}
