'use client';
import { sendJson } from '@/shared/api/send-json';
import { useMutation } from '@/shared/lib/use-mutation';
import { ErrorText } from '@/shared/ui/error-text';

const inputClass = 'mt-1 w-full rounded border p-2';
const buttonClass = 'rounded bg-black px-4 py-2 text-white disabled:opacity-50';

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

export function EditStudentForm({ student }: { student: { id: string; fullName: string } }) {
  const { error, busy, run } = useMutation();
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const fullName = new FormData(e.currentTarget).get('fullName');
        void run(() => sendJson(`/api/students/${student.id}`, 'PATCH', { fullName }));
      }}
    >
      <label className="block">
        Student name
        <input
          name="fullName"
          defaultValue={student.fullName}
          required
          maxLength={120}
          className={inputClass}
        />
      </label>
      <ErrorText message={error} />
      <button disabled={busy} className={buttonClass}>
        Save name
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
        className={buttonClass}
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
        <select id="link-parent-select" name="parentId" required className={inputClass}>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <ErrorText message={error} />
      <button disabled={busy} className={buttonClass}>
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
        className="underline"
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

export function EditStudentProfileForm({
  student,
}: {
  student: {
    id: string;
    classLevel: string | null;
    joinedOn: string | null;
    dateOfBirth: string | null;
  };
}) {
  const { error, busy, run } = useMutation();
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void run(() =>
          sendJson(`/api/students/${student.id}`, 'PATCH', {
            classLevel: f.get('classLevel'),
            joinedOn: f.get('joinedOn'),
            dateOfBirth: f.get('dateOfBirth'),
          }),
        );
      }}
    >
      <div>
        <label htmlFor="student-class-level">Class / level</label>
        <input
          id="student-class-level"
          name="classLevel"
          maxLength={60}
          defaultValue={student.classLevel ?? ''}
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="student-joined">Joining date</label>
        <input
          id="student-joined"
          name="joinedOn"
          type="date"
          defaultValue={student.joinedOn ?? ''}
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="student-dob">Date of birth (teacher only)</label>
        <input
          id="student-dob"
          name="dateOfBirth"
          type="date"
          defaultValue={student.dateOfBirth ?? ''}
          className={inputClass}
        />
      </div>
      <ErrorText message={error} />
      <button disabled={busy} className={buttonClass}>
        Save profile
      </button>
    </form>
  );
}
