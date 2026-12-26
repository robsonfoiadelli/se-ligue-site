import React, { useEffect, useRef, useState } from 'react';
import { Input } from './ui/input';
import { Label } from './ui/label';
export function MoneyField({ name, label, value = 0, max = 99999999, onValue }: any) {
  const [cents, setCents] = useState(Math.max(0, Math.round(Number(value || 0) * 100))),
    input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.setCustomValidity(
      cents > Math.round(Number(max) * 100)
        ? 'O valor não pode ultrapassar ' +
            Number(max).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) +
            '.'
        : '',
    );
  }, [cents, max]);
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <Input
        ref={input}
        id={name}
        inputMode="numeric"
        autoComplete="off"
        value={(cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
        onChange={(e) => {
          const v = Number(e.target.value.replace(/\D/g, '').slice(0, 11));
          setCents(v);
          onValue?.(v / 100);
        }}
      />
      <input type="hidden" name={name} value={(cents / 100).toFixed(2)} />
    </div>
  );
}
