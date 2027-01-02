'use client';
import { WEEKDAYS } from '@/entities/schedule';
import { sendJson } from '@/shared/api/send-json';
import { useMutation } from '@/shared/lib/use-mutation';
import { ErrorText } from '@/shared/ui/error-text';
import { Icon } from '@/shared/ui/icon';

const fieldClass =
  'rounded-xl border border-white/40 bg-black/20 px-4 py-2.5 text-white [color-scheme:dark] outline-none focus:border-[#e6c158]';
const inputClass = `mt-1 block w-full ${fieldClass}`;

const ICONS = {
  calendar: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h1M12 14h1M16 14h1M8 17h1M12 17h1',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7v5l4 2',
  hourglass: 'M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9',
};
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
          <Icon d={ICONS.calendar} className="size-7 text-[#e6c158]" /> Class days
        </legend>
        {WEEKDAYS.map((d) => (
          <label
            key={d.value}
            className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/30 px-4 py-2 has-checked:border-emerald-300"
          >
            <input
              type="checkbox"
              name="weekday"
              value={d.value}
              className="size-4 accent-emerald-500 [color-scheme:dark]"
            />{' '}
            {d.label}
          </label>
        ))}
      </fieldset>
      <div className="flex items-center gap-4">
        <Icon d={ICONS.clock} className="size-7 text-[#e6c158]" />
        <label className="flex-1">
          Start time
          <input
            name="startTime"
            type="time"
            required
            defaultValue="19:00"
            className={inputClass}
          />
        </label>
      </div>
      <div className="flex items-center gap-4">
        <Icon d={ICONS.hourglass} className="size-7 text-[#e6c158]" />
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
        <Icon d={ICONS.calendar} className="size-7 text-[#e6c158]" />
        <label className="flex-1">
          Start date
          <input
            name="effectiveFrom"
            type="date"
            required
            defaultValue={today}
            className={inputClass}
          />
        </label>
      </div>
      <div className="flex items-center gap-4">
        <Icon d={ICONS.calendar} className="size-7 text-[#e6c158]" />
        <label className="flex-1">
          End date (optional)
          <input name="effectiveTo" type="date" className={inputClass} />
        </label>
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
      <input name="localDate" type="date" required aria-label={`Date to skip (${label})`} />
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
      <input
        name="lastDate"
        type="date"
        required
        defaultValue={defaultDate}
        aria-label="Last class date"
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
      <label>
        New day
        <select name="day" defaultValue={weekday} className={inputClass}>
          {WEEKDAYS.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        New time
        <input name="time" type="time" required defaultValue={startTime} className={inputClass} />
      </label>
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
      <label>
        Change from
        <input name="from" type="date" required defaultValue={defaultDate} className={inputClass} />
      </label>
      <button disabled={busy} className={buttonClass}>
        Save change
      </button>
      <ErrorText message={error} />
    </form>
  );
}
