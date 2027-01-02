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
        <select id="link-parent-select" name="parentId" required className="mt-2 w-full">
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
        className="rounded-full border border-[#e6c158] px-6 py-2 font-semibold text-[#e6c158] transition hover:bg-[#e6c158]/10 disabled:opacity-50"
        onClick={() =>
          void run(() => sendJson(`/api/students/${studentId}/parents/${parentId}`, 'DELETE'))
        }
      >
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
    { name: 'fullName', label: 'Full name', type: 'text', max: 120, value: student.fullName },
    {
      name: 'classLevel',
      label: 'Class / level',
      type: 'text',
      max: 60,
      value: student.classLevel,
    },
    { name: 'joinedOn', label: 'Joining date', type: 'date', value: student.joinedOn },
    {
      name: 'dateOfBirth',
      label: 'Date of birth (teacher only)',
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
            <input
              id={`student-${x.name}`}
              name={x.name}
              type={x.type}
              maxLength={x.max}
              required={x.name === 'fullName'}
              defaultValue={x.value ?? ''}
              className="w-full"
            />
          </div>
        ))}
      </div>
      <ErrorText message={error} />
      <button
        disabled={busy}
        className="mx-auto flex items-center justify-center gap-3 rounded-full bg-[#e6c158] px-10 py-3 font-semibold text-[#06281b] transition hover:-translate-y-0.5 hover:brightness-110 disabled:opacity-50"
      >
        Save changes
      </button>
    </form>
  );
}
