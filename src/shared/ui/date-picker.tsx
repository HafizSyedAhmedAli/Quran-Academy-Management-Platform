'use client';
import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Popover } from 'radix-ui';
import { DayPicker } from 'react-day-picker';
import { fieldClass, popoverClass } from './field';
import { Select } from './select';
import { useFormReset } from './use-form-reset';

const pad = (n: number) => String(n).padStart(2, '0');
const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d || 1);
};
const format = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', options).format(fromIso(iso));

const MONTHS = Array.from({ length: 12 }, (_, i) => ({
  value: i,
  label: format(`2000-${pad(i + 1)}-01`, { month: 'long' }),
}));

const arrow =
  'flex size-9 shrink-0 items-center justify-center rounded-lg border border-white/20 hover:bg-white/10';

type Props = {
  name: string;
  id?: string;
  defaultValue?: string;
  placeholder?: string;
  /** Lets an optional value be emptied again. */
  clearable?: boolean;
  className?: string;
  'aria-label'?: string;
};

function PickerShell({
  name,
  id,
  placeholder,
  clearable,
  className = '',
  'aria-label': ariaLabel,
  defaultValue = '',
  display,
  children,
}: Props & {
  display: (value: string) => string;
  children: (value: string, choose: (value: string) => void) => React.ReactNode;
}) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const ref = useFormReset(() => setValue(defaultValue));
  const choose = (next: string) => {
    setValue(next);
    setOpen(false);
  };
  return (
    <span className={`relative flex ${className}`}>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          type="button"
          id={id}
          aria-label={ariaLabel}
          data-slot="field"
          className={fieldClass}
        >
          <span className={value ? '' : 'text-white/55'}>
            {value ? display(value) : (placeholder ?? 'Pick a date')}
          </span>
          <CalendarDays className="size-4 text-[#e6c158]" />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content sideOffset={6} collisionPadding={8} className={popoverClass}>
            {children(value, choose)}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {clearable && value && (
        <button
          type="button"
          aria-label="Clear date"
          onClick={() => setValue('')}
          className="absolute top-1/2 right-10 -translate-y-1/2 rounded p-1 hover:bg-white/10"
        >
          <X className="size-4" />
        </button>
      )}
      <input ref={ref} type="hidden" name={name} value={value} />
    </span>
  );
}

function Calendar({ value, choose }: { value: string; choose: (value: string) => void }) {
  const [month, setMonth] = useState(() => (value ? fromIso(value) : new Date()));
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: thisYear + 6 - 1940 }, (_, i) => {
    const year = thisYear + 5 - i;
    return { value: year, label: String(year) };
  });
  const move = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));

  return (
    <div className="w-72 space-y-2">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => move(-1)}
          className={arrow}
        >
          <ChevronLeft className="size-4" />
        </button>
        <Select
          aria-label="Month of the calendar"
          className="!px-2 !py-1.5 text-sm"
          options={MONTHS}
          value={String(month.getMonth())}
          onValueChange={(m) => setMonth(new Date(month.getFullYear(), Number(m), 1))}
        />
        <Select
          aria-label="Year of the calendar"
          className="!w-24 !px-2 !py-1.5 text-sm"
          options={years}
          value={String(month.getFullYear())}
          onValueChange={(y) => setMonth(new Date(Number(y), month.getMonth(), 1))}
        />
        <button type="button" aria-label="Next month" onClick={() => move(1)} className={arrow}>
          <ChevronRight className="size-4" />
        </button>
      </div>
      <DayPicker
        mode="single"
        month={month}
        onMonthChange={setMonth}
        selected={value ? fromIso(value) : undefined}
        onSelect={(day) => day && choose(toIso(day))}
        showOutsideDays
        hideNavigation
        classNames={{
          month_caption: 'hidden',
          month_grid: 'w-full border-collapse text-sm',
          weekday: 'py-1 font-medium text-white/60',
          day: 'p-0 text-center',
          day_button: 'size-9 rounded-lg hover:bg-emerald-700/60',
          today: 'font-bold text-[#e6c158]',
          outside: 'opacity-40',
          selected:
            '[&>button]:bg-[#e6c158] [&>button]:font-bold [&>button]:text-[#06281b] [&>button]:hover:bg-[#e6c158]',
        }}
      />
    </div>
  );
}

export function DatePicker(props: Props) {
  return (
    <PickerShell
      {...props}
      display={(v) => format(v, { day: 'numeric', month: 'short', year: 'numeric' })}
    >
      {(value, choose) => <Calendar value={value} choose={choose} />}
    </PickerShell>
  );
}

function MonthGrid({ value, choose }: { value: string; choose: (value: string) => void }) {
  const [year, setYear] = useState(() => (value ? fromIso(value) : new Date()).getFullYear());
  return (
    <div className="w-64 space-y-2">
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Previous year"
          onClick={() => setYear(year - 1)}
          className={arrow}
        >
          <ChevronLeft className="size-4" />
        </button>
        <span className="font-semibold">{year}</span>
        <button
          type="button"
          aria-label="Next year"
          onClick={() => setYear(year + 1)}
          className={arrow}
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-3 gap-1">
        {MONTHS.map((m) => {
          const month = `${year}-${pad(m.value + 1)}`;
          return (
            <button
              key={month}
              type="button"
              data-month={month}
              aria-pressed={month === value}
              onClick={() => choose(month)}
              className="rounded-lg py-2 text-sm hover:bg-emerald-700/60 aria-pressed:bg-[#e6c158] aria-pressed:font-bold aria-pressed:text-[#06281b]"
            >
              {m.label.slice(0, 3)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function MonthPicker(props: Props) {
  return (
    <PickerShell {...props} display={(v) => format(`${v}-01`, { month: 'long', year: 'numeric' })}>
      {(value, choose) => <MonthGrid value={value} choose={choose} />}
    </PickerShell>
  );
}
