import React, { useEffect, useRef, useState, useId } from 'react';
import * as Select from '@radix-ui/react-select';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';

const EMPTY = '__se_ligue_empty__';
function optionsOf(
  children: React.ReactNode,
): { value: string; label: React.ReactNode; disabled: boolean }[] {
  const result: { value: string; label: React.ReactNode; disabled: boolean }[] = [];
  React.Children.forEach(children, (child: any) => {
    if (!React.isValidElement(child)) return;
    const p: any = child.props;
    if (child.type === 'option')
      result.push({
        value: String(p.value ?? p.children ?? ''),
        label: p.children,
        disabled: !!p.disabled,
      });
    else if (p.children) result.push(...optionsOf(p.children));
  });
  return result;
}

/** Custom, keyboard-accessible selector. Keeps native form serialization and required validation. */
export function PanelSelect({
  children,
  value,
  defaultValue,
  onChange,
  name,
  required,
  disabled,
  className,
  id,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const errorId = useId();
  const options = optionsOf(children),
    trigger = useRef<HTMLButtonElement>(null);
  const [local, setLocal] = useState(String(defaultValue ?? options[0]?.value ?? ''));
  const requested = value !== undefined ? String(value ?? '') : local;
  const current = options.some((o) => o.value === requested)
    ? requested
    : value !== undefined || options.some((o) => o.value === '')
      ? ''
      : options.find((o) => !o.disabled)?.value || '';
  const selectedLabel = options.find((o) => o.value === current)?.label || 'Selecione';
  const [invalid, setInvalid] = useState(false);
  const control = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const form = control.current?.form;
    const reset = () => {
      setLocal(String(defaultValue ?? options[0]?.value ?? ''));
      setInvalid(false);
    };
    form?.addEventListener('reset', reset);
    return () => form?.removeEventListener('reset', reset);
  }, [defaultValue, children]);
  return (
    <>
      <Select.Root
        value={current || EMPTY}
        disabled={disabled}
        onValueChange={(next) => {
          const value = next === EMPTY ? '' : next;
          setLocal(value);
          setInvalid(false);
          onChange?.({
            target: { value, name },
            currentTarget: { value, name },
          } as React.ChangeEvent<HTMLSelectElement>);
        }}
      >
        <Select.Trigger
          ref={trigger}
          id={id}
          className={cn('sl-select-trigger w-full', className)}
          aria-label={props['aria-label']}
          aria-labelledby={props['aria-labelledby']}
          aria-describedby={
            [props['aria-describedby'], invalid ? errorId : null].filter(Boolean).join(' ') ||
            undefined
          }
          aria-invalid={invalid || props['aria-invalid']}
          aria-required={required}
          title={props.title}
          onBlur={props.onBlur as any}
        >
          <Select.Value placeholder="Selecione">{selectedLabel}</Select.Value>
          <Select.Icon>
            <ChevronDown size={14} />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content
            position="popper"
            sideOffset={5}
            collisionPadding={12}
            className="sl-select-content"
          >
            <Select.ScrollUpButton className="sl-select-scroll">
              <ChevronUp size={14} />
            </Select.ScrollUpButton>
            <Select.Viewport className="sl-select-viewport">
              {options
                .filter((o, i) => options.findIndex((x) => x.value === o.value) === i)
                .map((o) => (
                  <Select.Item
                    key={o.value || EMPTY}
                    value={o.value || EMPTY}
                    disabled={o.disabled}
                    className="sl-select-item"
                  >
                    <Select.ItemText>{o.label}</Select.ItemText>
                    <Select.ItemIndicator>
                      <Check size={14} />
                    </Select.ItemIndicator>
                  </Select.Item>
                ))}
            </Select.Viewport>
            <Select.ScrollDownButton className="sl-select-scroll">
              <ChevronDown size={14} />
            </Select.ScrollDownButton>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
      <input
        ref={control}
        name={name}
        value={current}
        required={required}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden="true"
        className="sl-select-validation"
        onChange={(e) => {
          setLocal(e.target.value);
          setInvalid(false);
          onChange?.(e as unknown as React.ChangeEvent<HTMLSelectElement>);
        }}
        onInvalid={(e) => {
          e.preventDefault();
          setInvalid(true);
          trigger.current?.focus();
        }}
      />
      {invalid && (
        <span id={errorId} role="alert" className="sl-field-error">
          Selecione uma opção para continuar.
        </span>
      )}
    </>
  );
}
