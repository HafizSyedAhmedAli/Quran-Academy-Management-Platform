'use client';
import { useState } from 'react';
import { Select } from './select';
import { useFormReset } from './use-form-reset';

const pad = (n: number) => String(n).padStart(2, '0');
const HOURS = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: String(i + 1) }));
const MINUTES = Array.from({ length: 60 }, (_, i) => ({ value: pad(i), label: pad(i) }));
const PERIODS = [
  { value: 'AM', label: 'AM' },
  { value: 'PM', label: 'PM' },
];

/** Submits a 24-hour "HH:MM" value, like the browser's own time input. */
export function TimePicker({
  label,
  name,
  defaultValue,
}: {
  label: string;
  name: string;
  defaultValue: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const ref = useFormReset(() => setValue(defaultValue));
  const [h, minute] = value.split(':');
  const period = Number(h) < 12 ? 'AM' : 'PM';
  const hour = Number(h) % 12 || 12;
  const set = (nextHour: number, nextMinute: string, nextPeriod: string) =>
    setValue(`${pad((nextHour % 12) + (nextPeriod === 'PM' ? 12 : 0))}:${nextMinute}`);

  return (
    <span className="grid grid-cols-3 gap-2">
      <Select
        aria-label={`${label} hour`}
        options={HOURS}
        value={String(hour)}
        onValueChange={(v) => set(Number(v), minute, period)}
      />
      <Select
        aria-label={`${label} minute`}
        options={MINUTES}
        value={minute}
        onValueChange={(v) => set(hour, v, period)}
      />
      <Select
        aria-label={`${label} AM or PM`}
        options={PERIODS}
        value={period}
        onValueChange={(v) => set(hour, minute, v)}
      />
      <input ref={ref} type="hidden" name={name} value={value} />
    </span>
  );
}
