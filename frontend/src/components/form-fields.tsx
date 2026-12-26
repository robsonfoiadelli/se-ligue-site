import { PanelSelect } from '@/components/ui/panel-select';
import { useDraftValues } from './form-draft';
import React, { useState } from 'react';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { maskPhone } from '@/lib/api';
export function Field({
  label,
  name,
  required = true,
  type = 'text',
  value,
  onChange,
  ...props
}: any) {
  const draft = useDraftValues();
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>
        {label}
        {!required && (
          <span className="ml-1 text-xs font-normal text-muted-foreground">· opcional</span>
        )}
      </Label>
      <Input
        id={name}
        name={name}
        required={required}
        type={type}
        maxLength={type === 'text' ? 180 : undefined}
        {...(value !== undefined ? { value, onChange } : {})}
        {...(value === undefined && props.defaultValue === undefined && draft[name] !== undefined
          ? { defaultValue: draft[name] }
          : {})}
        {...props}
      />
    </div>
  );
}
export function PhoneField({ label, name, value, required = true, international = false }: any) {
  const draft = useDraftValues();
  const format = (v: any) =>
    international && String(v || '').replace(/\D/g, '').length > 11
      ? '+' + String(v).replace(/\D/g, '').slice(0, 15)
      : maskPhone(v);
  const [v, set] = useState(format(value ?? draft[name] ?? ''));
  return (
    <Field
      label={label}
      name={name}
      type="tel"
      inputMode="tel"
      required={required}
      value={v}
      onChange={(e: any) => set(format(e.target.value))}
      maxLength={international ? 25 : 19}
      placeholder="(11) 99999-9999"
    />
  );
}
export function SelectField({
  label,
  name,
  value,
  onChange,
  children,
  required = false,
  disabled = false,
  ...props
}: any) {
  const draft = useDraftValues();
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <PanelSelect
        aria-label={props['aria-label'] || label}
        id={name}
        name={name}
        value={value}
        onChange={onChange}
        required={required}
        disabled={disabled}
        {...(value === undefined && props.defaultValue === undefined && draft[name] !== undefined
          ? { defaultValue: draft[name] }
          : {})}
        {...props}
      >
        {children}
      </PanelSelect>
    </div>
  );
}
