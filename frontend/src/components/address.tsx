import { useDraftValues } from './form-draft';
import React, { useEffect, useState, useRef } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Field, useDebounce } from './shared';
import { request } from '@/lib/api';
export function Suggest({
  name,
  label,
  value,
  set,
  city = '',
  uf = '',
  onPick,
  required = true,
}: any) {
  const query = useDebounce(value),
    [items, update] = useState<any[]>([]),
    [open, show] = useState(false),
    [active, select] = useState(-1);
  useEffect(() => {
    const c = new AbortController();
    update([]);
    select(-1);
    if (query.trim().length < 3 || (name === 'district' && !city)) return;
    request('location_suggest', undefined, { kind: name, q: query, city, uf }, false, c.signal)
      .then((d) => {
        if (!c.signal.aborted) update(d.suggestions || []);
      })
      .catch(() => {});
    return () => c.abort();
  }, [query, city, uf, name]);
  const pick = (item: any) => {
    set(item.value);
    onPick?.(item);
    show(false);
  };
  return (
    <div className="relative space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        value={value}
        required={required}
        maxLength={120}
        autoComplete="off"
        role="combobox"
        aria-expanded={open && query === value && items.length > 0}
        aria-controls={name + '-options'}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? name + '-option-' + active : undefined}
        onFocus={() => show(true)}
        onBlur={() => show(false)}
        onChange={(e) => {
          set(e.target.value);
          show(true);
        }}
        onKeyDown={(e) => {
          if (!open || !items.length) return;
          if (e.key === 'Escape') {
            show(false);
            e.preventDefault();
          }
          if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
            e.preventDefault();
            select((active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length);
          }
          if (e.key === 'Enter' && active >= 0) {
            e.preventDefault();
            pick(items[active]);
          }
        }}
      />
      {open && query === value && !!items.length && (
        <div
          id={name + '-options'}
          role="listbox"
          className="absolute top-full z-50 mt-1 max-h-56 w-full overflow-auto rounded-lg border bg-white p-1 shadow-lg"
        >
          {items.map((item, i) => (
            <button
              key={item.label}
              id={name + '-option-' + i}
              role="option"
              aria-selected={active === i}
              className={
                'block w-full rounded px-3 py-2 text-left text-sm hover:bg-sky-50 ' +
                (active === i ? 'bg-sky-50' : '')
              }
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                pick(item);
              }}
              onClick={() => pick(item)}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export async function checkAddress(f: FormData) {
  const city = await request('city_verify', undefined, {
    city: f.get('city'),
    uf: f.get('city_state') || '',
  });
  const district = await request('district_verify', undefined, {
    city: city.city,
    uf: city.uf,
    district: f.get('district'),
    proof: f.get('district_proof') || '',
  });
  f.set('city', city.city);
  f.set('city_state', city.uf);
  f.set('district', district.district);
  return district;
}
export function Address({ initial: supplied = {} }: any) {
  const initial = { ...useDraftValues(), ...supplied };
  const [city, setCity] = useState(initial.city || ''),
    [district, setDistrict] = useState(initial.district || ''),
    [uf, setUf] = useState(initial.city_state || ''),
    [proof, setProof] = useState(''),
    [street, setStreet] = useState(initial.street || ''),
    [cep, setCep] = useState(''),
    [busy, setBusy] = useState(false),
    [message, msg] = useState('CEP é opcional. Informe cidade antes do bairro.');
  const revision = useRef(0),
    mounted = useRef(true),
    latest = useRef('');
  latest.current = cep;
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  async function lookup() {
    setBusy(true);
    const snapshot = cep,
      edit = revision.current;
    try {
      const v = await request('cep_lookup', undefined, { cep: cep.replace(/\D/g, '') });
      if (mounted.current && snapshot === latest.current && edit === revision.current) {
        setCity(v.city || '');
        setDistrict(v.district || '');
        setStreet(v.street || '');
        setUf(v.state || '');
        setProof(v.district_proof || '');
        msg('Endereço preenchido pelo CEP. Confira e informe o número.');
      }
    } catch (e: any) {
      if (mounted.current) msg(e.message);
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <fieldset className="col-span-full space-y-4 rounded-xl border bg-slate-50/60 p-4">
      <legend className="px-1 text-sm font-semibold">Endereço completo</legend>
      <div className="flex items-end gap-2">
        <div className="flex-1 space-y-2">
          <Label htmlFor="cep">CEP · opcional</Label>
          <Input
            id="cep"
            value={cep}
            onChange={(e) =>
              setCep(
                e.target.value
                  .replace(/\D/g, '')
                  .slice(0, 8)
                  .replace(/(\d{5})(\d)/, '$1-$2'),
              )
            }
            inputMode="numeric"
            autoComplete="postal-code"
            placeholder="00000-000"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={busy || cep.replace(/\D/g, '').length !== 8}
          onClick={lookup}
        >
          {busy ? 'Buscando…' : 'Buscar CEP'}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground" role="status">
        {message}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Suggest
          name="city"
          label="Cidade"
          value={city}
          set={(v: any) => {
            revision.current++;
            setCity(v);
            setUf('');
            setProof('');
          }}
          onPick={(v) => setUf(v.uf)}
        />
        <Suggest
          name="district"
          label="Bairro"
          value={district}
          set={(v: any) => {
            revision.current++;
            setDistrict(v);
          }}
          city={city}
          uf={uf}
        />
        <Field
          label="Rua"
          name="street"
          value={street}
          onChange={(e: any) => {
            revision.current++;
            setStreet(e.target.value);
          }}
          maxLength={190}
        />
        <Field
          label="Número"
          name="number"
          defaultValue={initial.number || ''}
          maxLength={40}
          placeholder="Número ou S/N"
        />
      </div>
      <input name="city_state" type="hidden" value={uf} />
      <input name="district_proof" type="hidden" value={proof} />
    </fieldset>
  );
}
