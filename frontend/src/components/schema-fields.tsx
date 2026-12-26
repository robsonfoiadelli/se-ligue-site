import { PanelSelect } from '@/components/ui/panel-select';
export const F = (
  name: string,
  label: string,
  type = 'text',
  required = true,
  extra: any = {},
) => ({ name, label, type, required, ...extra });
import React from 'react';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
export function Fields({ fields, values = {} }: any) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((f) => (
        <label
          key={f.name}
          className={(f.type === 'textarea' ? 'col-span-full ' : '') + 'block space-y-2 text-sm'}
        >
          <span>
            {f.label}
            {!f.required && f.type !== 'checkbox' ? ' · opcional' : ''}
          </span>
          {f.type === 'textarea' ? (
            <Textarea
              name={f.name}
              required={f.required}
              maxLength={f.maxLength || 12000}
              rows={f.rows || 4}
              defaultValue={values[f.name] ?? f.value ?? ''}
            />
          ) : f.type === 'select' ? (
            <PanelSelect
              name={f.name}
              required={f.required}
              defaultValue={values[f.name] ?? f.value ?? ''}
            >
              {f.options?.map((v) => (
                <option key={Array.isArray(v) ? v[0] : v} value={Array.isArray(v) ? v[0] : v}>
                  {Array.isArray(v) ? v[1] : v}
                </option>
              ))}
            </PanelSelect>
          ) : f.type === 'checkbox' ? (
            <input
              type="checkbox"
              name={f.name}
              value="1"
              defaultChecked={!!Number(values[f.name] ?? f.value)}
            />
          ) : (
            <Input
              name={f.name}
              type={f.type}
              required={f.required}
              defaultValue={f.type === 'file' ? undefined : (values[f.name] ?? f.value ?? '')}
              min={f.min}
              max={f.max}
              step={f.step}
              minLength={f.minLength}
              maxLength={f.maxLength || 1000}
              accept={f.accept}
              autoComplete={f.type === 'password' ? 'off' : undefined}
            />
          )}
        </label>
      ))}
    </div>
  );
}
