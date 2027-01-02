'use client';
import { useState } from 'react';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import { Select as Primitive } from 'radix-ui';
import { fieldClass, popoverClass } from './field';
import { useFormReset } from './use-form-reset';

// The library does not allow an item with an empty value.
const NONE = '__none__';

export type SelectOption = { value: string | number; label: string };

export function Select({
  options,
  name,
  id,
  defaultValue,
  value,
  onValueChange,
  placeholder,
  className = '',
  'aria-label': ariaLabel,
}: {
  options: readonly SelectOption[];
  name?: string;
  id?: string;
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  /** Shown while the value is empty. Without it, the first option starts selected. */
  placeholder?: string;
  className?: string;
  'aria-label'?: string;
}) {
  const initial = defaultValue ?? (placeholder ? '' : String(options[0]?.value ?? ''));
  const [internal, setInternal] = useState(initial);
  const current = value ?? internal;
  const ref = useFormReset(() => setInternal(initial));

  return (
    <>
      <Primitive.Root
        value={current === '' ? (placeholder ? '' : NONE) : current}
        onValueChange={(next) => {
          const chosen = next === NONE ? '' : next;
          setInternal(chosen);
          onValueChange?.(chosen);
        }}
      >
        <Primitive.Trigger
          id={id}
          aria-label={ariaLabel}
          data-slot="field"
          className={`${fieldClass} data-[placeholder]:text-white/55 ${className}`}
        >
          <span className="min-w-0 truncate">
            <Primitive.Value placeholder={placeholder} />
          </span>
          <Primitive.Icon asChild>
            <ChevronDown className="size-4 text-[#e6c158]" />
          </Primitive.Icon>
        </Primitive.Trigger>
        <Primitive.Portal>
          <Primitive.Content
            position="popper"
            sideOffset={6}
            className={`${popoverClass} max-h-[min(20rem,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] overflow-hidden`}
          >
            <Primitive.ScrollUpButton className="flex justify-center py-1">
              <ChevronUp className="size-4" />
            </Primitive.ScrollUpButton>
            <Primitive.Viewport>
              {options.map((o) => {
                const itemValue = String(o.value) || NONE;
                return (
                  <Primitive.Item
                    key={itemValue}
                    value={itemValue}
                    className="flex cursor-pointer items-center justify-between gap-6 rounded-lg px-3 py-2 outline-none select-none data-[highlighted]:bg-emerald-700/60 data-[state=checked]:text-[#e6c158]"
                  >
                    <Primitive.ItemText>{o.label}</Primitive.ItemText>
                    <Primitive.ItemIndicator>
                      <Check className="size-4" />
                    </Primitive.ItemIndicator>
                  </Primitive.Item>
                );
              })}
            </Primitive.Viewport>
            <Primitive.ScrollDownButton className="flex justify-center py-1">
              <ChevronDown className="size-4" />
            </Primitive.ScrollDownButton>
          </Primitive.Content>
        </Primitive.Portal>
      </Primitive.Root>
      <input ref={ref} type="hidden" name={name} value={current} />
    </>
  );
}
