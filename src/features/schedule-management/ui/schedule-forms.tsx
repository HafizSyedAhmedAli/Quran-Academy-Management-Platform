'use client';
import { CalendarDays, Clock, Hourglass } from 'lucide-react';
import { WEEKDAYS } from '@/entities/schedule';
import { sendJson } from '@/shared/api/send-json';
import { useMutation } from '@/shared/lib/use-mutation';
import { ErrorText } from '@/shared/ui/error-text';
import { Checkbox } from '@/shared/ui/checkbox';
import { DatePicker } from '@/shared/ui/date-picker';
import { Select } from '@/shared/ui/select';
import { TimePicker } from '@/shared/ui/time-picker';

const fieldClass =
  'rounded-xl border border-white/40 bg-black/20 px-4 py-2.5 text-white [color-scheme:dark] outline-none focus:border-[#e6c158]';
const inputClass = `mt-1 block w-full ${fieldClass}`;

const buttonClass =
  'rounded-full bg-[#e6c158] px-5 py-2.5 font-semibold text-[#06281b] hover:brightness-110 disabled:opacity-50';

export function AddScheduleForm({ studentId, today }: { studentId: string; today: string }) {
  const { error, busy, run } = useMutation();
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        const effectiveTo = String(f.get('effectiveTo') ?? '');
        void run(
          () =>
            sendJson('/api/schedules', 'POST', {
              studentId,
              weekdays: f.getAll('weekday').map(Number),
              startTime: f.get('startTime'),
              durationMinutes: Number(f.get('durationMinutes')),
              effectiveFrom: f.get('effectiveFrom'),
              effectiveTo: effectiveTo === '' ? null : effectiveTo,
            }),
          () => form.reset(),
        );
      }}
    >
      <fieldset className="flex flex-wrap gap-3">
        <legend className="mb-2 flex items-center gap-4 text-lg">
          <CalendarDays className="size-7 text-[#e6c158]" /> Class days
        </legend>
        {WEEKDAYS.map((d) => (
          <label
            key={d.value}
            className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/30 px-4 py-2 has-data-[state=checked]:border-emerald-300"
          >
            <Checkbox name="weekday" value={String(d.value)} /> {d.label}
          </label>
        ))}
      </fieldset>
      <div className="flex items-center gap-4">
        <Clock className="size-7 text-[#e6c158]" />
        <fieldset className="flex-1">
          <legend className="mb-1">Start time</legend>
          <TimePicker label="Start time" name="startTime" defaultValue="19:00" />
        </fieldset>
      </div>
      <div className="flex items-center gap-4">
        <Hourglass className="size-7 text-[#e6c158]" />
        <label className="flex-1">
          Duration (minutes)
          <input
            name="durationMinutes"
            type="number"
            required
            min={5}
            max={480}
            defaultValue={30}
            className={inputClass}
          />
        </label>
      </div>
      <div className="flex items-center gap-4">
        <CalendarDays className="size-7 text-[#e6c158]" />
        <div className="flex-1">
          <label htmlFor="schedule-from">Start date</label>
          <DatePicker
            id="schedule-from"
            name="effectiveFrom"
            className="mt-1"
            defaultValue={today}
          />
        </div>
      </div>
      <div className="flex items-center gap-4">
        <CalendarDays className="size-7 text-[#e6c158]" />
        <div className="flex-1">
          <label htmlFor="schedule-to">End date (optional)</label>
          <DatePicker
            id="schedule-to"
            name="effectiveTo"
            className="mt-1"
            clearable
            placeholder="No end date"
          />
        </div>
      </div>
      <ErrorText message={error} />
      <button disabled={busy} className={`${buttonClass} mx-auto block min-w-64`}>
        Add schedule
      </button>
    </form>
  );
}

export function SkipDateForm({ scheduleId, label }: { scheduleId: string; label: string }) {
  const { error, busy, run } = useMutation();
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        void run(
          () =>
            sendJson(`/api/schedules/${scheduleId}/exceptions`, 'POST', {
              localDate: f.get('localDate'),
              reason: f.get('reason'),
            }),
          () => form.reset(),
        );
      }}
    >
      <DatePicker name="localDate" aria-label={`Date to skip (${label})`} className="w-48" />
      <input
        name="reason"
        maxLength={200}
        placeholder="Reason (optional)"
        aria-label={`Skip reason (${label})`}
        className={fieldClass}
      />
      <button disabled={busy} className={buttonClass}>
        Skip date
      </button>
      <ErrorText message={error} />
    </form>
  );
}

export function EndScheduleForm({
  scheduleId,
  defaultDate,
}: {
  scheduleId: string;
  defaultDate: string;
}) {
  const { error, busy, run } = useMutation();
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const lastDate = new FormData(e.currentTarget).get('lastDate');
        void run(() => sendJson(`/api/schedules/${scheduleId}/end`, 'POST', { lastDate }));
      }}
    >
      <DatePicker
        name="lastDate"
        defaultValue={defaultDate}
        aria-label="Last class date"
        className="w-48"
      />
      <button disabled={busy} className={buttonClass}>
        End schedule
      </button>
      <ErrorText message={error} />
    </form>
  );
}

export function RemoveExceptionButton({ exceptionId }: { exceptionId: string }) {
  const { error, busy, run } = useMutation();
  return (
    <span>
      <button
        disabled={busy}
        className="underline"
        onClick={() =>
          void run(() => sendJson(`/api/schedule-exceptions/${exceptionId}`, 'DELETE'))
        }
      >
        Restore class
      </button>
      <ErrorText message={error} />
    </span>
  );
}

/** Ends the current schedule the day before the chosen date and starts a new one. */
export function ChangeScheduleForm({
  scheduleId,
  label,
  weekday,
  startTime,
  durationMinutes,
  defaultDate,
}: {
  scheduleId: string;
  label: string;
  weekday: number;
  startTime: string;
  durationMinutes: number;
  defaultDate: string;
}) {
  const { error, busy, run } = useMutation();
  return (
    <form
      aria-label={`Change ${label}`}
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void run(() =>
          sendJson(`/api/schedules/${scheduleId}/change`, 'POST', {
            weekday: Number(f.get('day')),
            startTime: f.get('time'),
            durationMinutes: Number(f.get('minutes')),
            effectiveFrom: f.get('from'),
          }),
        );
      }}
    >
      <div>
        <label htmlFor={`change-day-${scheduleId}`}>New day</label>
        <Select
          id={`change-day-${scheduleId}`}
          name="day"
          className="mt-1 !w-44"
          defaultValue={String(weekday)}
          options={WEEKDAYS}
        />
      </div>
      <fieldset className="w-64">
        <legend className="mb-1">New time</legend>
        <TimePicker label="New time" name="time" defaultValue={startTime} />
      </fieldset>
      <label>
        Minutes
        <input
          name="minutes"
          type="number"
          required
          min={5}
          max={480}
          defaultValue={durationMinutes}
          className={inputClass}
        />
      </label>
      <div>
        <label htmlFor={`change-from-${scheduleId}`}>Change from</label>
        <DatePicker
          id={`change-from-${scheduleId}`}
          name="from"
          className="mt-1 w-48"
          defaultValue={defaultDate}
        />
      </div>
      <button disabled={busy} className={buttonClass}>
        Save change
      </button>
      <ErrorText message={error} />
    </form>
  );
}
