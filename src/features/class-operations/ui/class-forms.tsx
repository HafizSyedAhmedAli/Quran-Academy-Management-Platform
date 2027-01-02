'use client';
import { useState } from 'react';
import { ATTENDANCE_OPTIONS } from '@/entities/attendance';
import { sendJson } from '@/shared/api/send-json';
import { useMutation } from '@/shared/lib/use-mutation';
import { ErrorText } from '@/shared/ui/error-text';

const inputClass = 'mt-1 w-full rounded border p-2';
const buttonClass = 'rounded bg-black px-4 py-2 text-white disabled:opacity-50';

function FieldIcon({ d }: { d: string }) {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute top-1/2 left-4 size-6 -translate-y-1/2 text-[#e6c158]"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

export function StartClassButton({ sessionId }: { sessionId: string }) {
  const { error, busy, run } = useMutation();
  return (
    <div className="space-y-2">
      <ErrorText message={error} />
      <button
        disabled={busy}
        className={buttonClass}
        onClick={() => void run(() => sendJson(`/api/classes/${sessionId}/start`, 'POST'))}
      >
        Start class
      </button>
    </div>
  );
}

export function EndClassForm({ sessionId }: { sessionId: string }) {
  const { error, busy, run } = useMutation();
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void run(() =>
          sendJson(`/api/classes/${sessionId}/end`, 'POST', {
            attendance: f.get('attendance'),
            remarks: f.get('remarks'),
          }),
        );
      }}
    >
      <div>
        <label htmlFor="end-attendance">Attendance</label>
        <select id="end-attendance" name="attendance" className={inputClass}>
          <option value="PRESENT">Present</option>
          <option value="STUDENT_ABSENT">Student absent</option>
        </select>
      </div>
      <div>
        <label htmlFor="end-remarks">Attendance remarks (optional)</label>
        <input id="end-remarks" name="remarks" maxLength={500} className={inputClass} />
      </div>
      <ErrorText message={error} />
      <button disabled={busy} className={buttonClass}>
        End class
      </button>
    </form>
  );
}

export function AttendanceForm({
  sessionId,
  sessionStatus,
  current,
}: {
  sessionId: string;
  sessionStatus: string;
  current: { status: string; remarks: string | null } | null;
}) {
  const { error, busy, run } = useMutation();
  const options =
    sessionStatus === 'SCHEDULED'
      ? ATTENDANCE_OPTIONS.filter((o) => o.value !== 'PRESENT')
      : ATTENDANCE_OPTIONS;
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void run(() =>
          sendJson(`/api/classes/${sessionId}/attendance`, 'POST', {
            status: f.get('status'),
            remarks: f.get('remarks'),
          }),
        );
      }}
    >
      <div className="with-icon relative">
        <label htmlFor="attendance-select" className="sr-only">
          Attendance
        </label>
        <FieldIcon d="M9 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM3 19c0-7 12-7 12 0zM16 6a3 3 0 0 1 0 5M18 14c2 1 3 2.500 3 5" />
        <select
          id="attendance-select"
          name="status"
          defaultValue={current?.status}
          className={inputClass}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <div className="with-icon relative">
        <label htmlFor="attendance-remarks" className="sr-only">
          Attendance remarks (optional)
        </label>
        <FieldIcon d="M4 5h16v11H9l-5 4zM8 9h8M8 12h5" />
        <input
          id="attendance-remarks"
          name="remarks"
          maxLength={500}
          placeholder="Add any remarks (optional)..."
          defaultValue={current?.remarks ?? ''}
          className={inputClass}
        />
      </div>
      <ErrorText message={error} />
      <button disabled={busy} className={`${buttonClass} mx-auto block w-full max-w-xs`}>
        {current ? 'Correct attendance' : 'Record attendance'}
      </button>
    </form>
  );
}

type Lesson = {
  sabaqJadeed: string | null;
  tajweedDua: string | null;
  homeworkRemarks: string | null;
  behaviorFocus: string | null;
};

const LESSON_FIELDS = [
  { name: 'sabaqJadeed', label: 'Sabaq Jadeed' },
  { name: 'tajweedDua', label: 'Tajweed / Dua' },
  { name: 'homeworkRemarks', label: 'Homework / Remarks' },
  { name: 'behaviorFocus', label: 'Behavior / Focus (teacher only)' },
] as const;

export function LessonForm({ sessionId, lesson }: { sessionId: string; lesson: Lesson | null }) {
  const { error, busy, run } = useMutation();
  const [saved, setSaved] = useState(false);
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setSaved(false);
        void run(
          () =>
            sendJson(`/api/classes/${sessionId}/lesson`, 'PUT', {
              sabaqJadeed: f.get('sabaqJadeed'),
              tajweedDua: f.get('tajweedDua'),
              homeworkRemarks: f.get('homeworkRemarks'),
              behaviorFocus: f.get('behaviorFocus'),
            }),
          () => setSaved(true),
        );
      }}
    >
      {LESSON_FIELDS.map((field) => (
        <div key={field.name}>
          <label htmlFor={`lesson-${field.name}`}>{field.label}</label>
          <textarea
            id={`lesson-${field.name}`}
            name={field.name}
            rows={2}
            maxLength={2000}
            defaultValue={lesson?.[field.name] ?? ''}
            className={inputClass}
          />
        </div>
      ))}
      <ErrorText message={error} />
      {saved && <p data-testid="lesson-saved">Saved</p>}
      <button disabled={busy} className={buttonClass}>
        Save lesson
      </button>
    </form>
  );
}
