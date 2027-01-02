'use client';
import { sendJson } from '@/shared/api/send-json';
import { useMutation } from '@/shared/lib/use-mutation';
import { ErrorText } from '@/shared/ui/error-text';

export function AddStudentForm() {
  const { error, busy, run } = useMutation();
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fullName = new FormData(form).get('fullName');
        void run(
          () => sendJson('/api/students', 'POST', { fullName }),
          () => form.reset(),
        );
      }}
    >
      <label className="block font-semibold">
        Full name <span aria-hidden="true">*</span>
        <input
          name="fullName"
          required
          maxLength={120}
          placeholder="Enter student's full name..."
          className="mt-2 w-full rounded-xl border border-white/30 bg-black/20 px-5 py-3 font-normal outline-none placeholder:text-white/55 focus:border-[#e6c158] focus:ring-2 focus:ring-[#e6c158]/40"
        />
      </label>
      <ErrorText message={error} />
      <button
        disabled={busy}
        className="flex items-center gap-3 rounded-full bg-[#e6c158] px-8 py-3 font-semibold text-[#06281b] transition hover:-translate-y-0.5 hover:brightness-110 disabled:opacity-50"
      >
        <span aria-hidden="true" className="text-xl leading-none">
          +
        </span>
        Add student
      </button>
    </form>
  );
}

// Styled here, not by a shared stylesheet, so the fields always keep their boxes.
const fieldClass =
  'h-12 w-full rounded-xl border border-emerald-300/50 bg-black/20 pr-4 pl-14 text-white [color-scheme:dark] outline-none focus:border-[#e6c158] focus:ring-2 focus:ring-[#e6c158]/40 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&[list]::-webkit-calendar-picker-indicator]:opacity-0';
const goldOutline =
  'flex items-center gap-3 rounded-full border border-[#e6c158] px-6 py-2 font-semibold text-[#e6c158] transition hover:bg-[#e6c158]/10 disabled:opacity-50';

const FIELD_ICONS = {
  person: 'M12 3a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9ZM4 21c0-5 3.500-7 8-7s8 2 8 7z',
  cap: 'M12 4 1 9l11 5 9-4v6h2V9L12 4ZM6 13v4c3 3 9 3 12 0v-4l-6 3-6-3Z',
  calendar: 'M7 2h2v2h6V2h2v2h3v18H4V4h3V2ZM6 9v11h12V9H6Zm2 2h3v3H8v-3Zm5 0h3v3h-3v-3Z',
  save: 'M4 3h13l3 3v15H4V3Zm3 2v5h9V5H7Zm5 8a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
};

function FieldIcon({ d, className }: { d: string; className: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d={d} />
    </svg>
  );
}

export function StudentActiveToggle({ student }: { student: { id: string; isActive: boolean } }) {
  const { error, busy, run } = useMutation();
  return (
    <div className="space-y-2">
      <ErrorText message={error} />
      <button
        disabled={busy}
        className="rounded-full border border-[#e6c158] px-6 py-2 font-semibold text-[#e6c158] transition hover:bg-[#e6c158]/10 disabled:opacity-50"
        onClick={() =>
          void run(() =>
            sendJson(`/api/students/${student.id}`, 'PATCH', { isActive: !student.isActive }),
          )
        }
      >
        {student.isActive ? 'Deactivate student' : 'Reactivate student'}
      </button>
    </div>
  );
}

export function LinkParentForm({
  studentId,
  options,
}: {
  studentId: string;
  options: { id: string; label: string }[];
}) {
  const { error, busy, run } = useMutation();
  if (options.length === 0) return <p>No other parents available. Add one under Parents.</p>;
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const parentId = new FormData(e.currentTarget).get('parentId');
        void run(() => sendJson(`/api/students/${studentId}/parents`, 'POST', { parentId }));
      }}
    >
      <div>
        <label htmlFor="link-parent-select">Parent</label>
        <select
          id="link-parent-select"
          name="parentId"
          required
          className="mt-2 h-12 w-full rounded-xl border border-emerald-300/50 bg-[#052d1f] px-4 text-white [color-scheme:dark]"
        >
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <ErrorText message={error} />
      <button
        disabled={busy}
        className="rounded-full border border-[#e6c158] px-6 py-2 font-semibold text-[#e6c158] transition hover:bg-[#e6c158]/10 disabled:opacity-50"
      >
        Link parent
      </button>
    </form>
  );
}

export function UnlinkParentButton({
  studentId,
  parentId,
}: {
  studentId: string;
  parentId: string;
}) {
  const { error, busy, run } = useMutation();
  return (
    <span>
      <button
        disabled={busy}
        className={goldOutline}
        onClick={() =>
          void run(() => sendJson(`/api/students/${studentId}/parents/${parentId}`, 'DELETE'))
        }
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className="size-5"
        >
          <path d="M10 14l4-4M8 11l-3 3a4 4 0 0 0 5 5l3-3M16 13l3-3a4 4 0 0 0-5-5l-3 3" />
        </svg>
        Unlink
      </button>
      <ErrorText message={error} />
    </span>
  );
}

export function EditStudentForm({
  student,
}: {
  student: {
    id: string;
    fullName: string;
    classLevel: string | null;
    joinedOn: string | null;
    dateOfBirth: string | null;
  };
}) {
  const { error, busy, run } = useMutation();
  const fields = [
    {
      name: 'fullName',
      label: 'Full name',
      icon: FIELD_ICONS.person,
      type: 'text',
      max: 120,
      value: student.fullName,
    },
    {
      name: 'classLevel',
      label: 'Class / level',
      icon: FIELD_ICONS.cap,
      type: 'text',
      max: 60,
      value: student.classLevel,
      list: 'class-levels',
    },
    {
      name: 'joinedOn',
      label: 'Joining date',
      icon: FIELD_ICONS.calendar,
      type: 'date',
      value: student.joinedOn,
    },
    {
      name: 'dateOfBirth',
      label: 'Date of birth (teacher only)',
      icon: FIELD_ICONS.calendar,
      type: 'date',
      value: student.dateOfBirth,
    },
  ];
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void run(() =>
          sendJson(
            `/api/students/${student.id}`,
            'PATCH',
            Object.fromEntries(fields.map((x) => [x.name, f.get(x.name)])),
          ),
        );
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((x) => (
          <div key={x.name}>
            <label htmlFor={`student-${x.name}`} className="mb-2 block font-semibold">
              {x.label}
            </label>
            <div className="relative">
              <FieldIcon
                d={x.icon}
                className={`pointer-events-none absolute top-1/2 left-4 size-6 -translate-y-1/2 ${x.name === 'fullName' || x.name === 'classLevel' ? 'text-[#e6c158]' : 'text-[#f1dc94]'}`}
              />
              <input
                id={`student-${x.name}`}
                name={x.name}
                type={x.type}
                list={x.list}
                maxLength={x.max}
                required={x.name === 'fullName'}
                defaultValue={x.value ?? ''}
                className={fieldClass}
              />
              {x.list && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              )}
            </div>
          </div>
        ))}
      </div>
      <datalist id="class-levels">
        <option value="Nazra" />
        <option value="Tajweed" />
        <option value="Hifz" />
      </datalist>
      <ErrorText message={error} />
      <button
        disabled={busy}
        className="mx-auto flex items-center justify-center gap-3 rounded-full bg-[#e6c158] px-16 py-3 font-semibold text-[#06281b] transition hover:-translate-y-0.5 hover:brightness-110 disabled:opacity-50"
      >
        <FieldIcon d={FIELD_ICONS.save} className="size-5" />
        Save changes
      </button>
    </form>
  );
}
