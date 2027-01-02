import {
  ArrowLeft,
  CalendarDays,
  ChartColumn,
  CircleCheck,
  Mail,
  UserRound,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireActor } from '@/server/auth/current-actor';
import { NotFoundError } from '@/server/domain/errors';
import {
  getStudentDetail,
  listParents,
  type StudentDetail,
} from '@/server/students/teacher-queries';
import {
  EditStudentForm,
  LinkParentForm,
  StudentActiveToggle,
  UnlinkParentButton,
} from '@/features/student-management';
import { getStudentAttendanceSummary } from '@/server/students/dashboard-queries';
import { SiteShell } from '../../../../_site/site-shell';

const card =
  'rise rounded-3xl border border-emerald-300/70 bg-gradient-to-br from-[#125c3a]/90 via-[#06392a]/90 to-[#0b4a31]/90 p-5 shadow-2xl [animation-delay:150ms] sm:p-7';

function CardTitle({ icon: TitleIcon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <h2 className="flex items-center gap-4 font-serif text-2xl font-bold">
      <TitleIcon className="size-7 text-[#e6c158]" />
      {children}
    </h2>
  );
}

export default async function TeacherStudentPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireActor('TEACHER');
  const { id } = await params;

  let student: StudentDetail;
  try {
    student = await getStudentDetail(actor, id);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }

  const linked = new Set(student.parents.map((p) => p.id));
  const options = (await listParents(actor))
    .filter((p) => p.isActive && !linked.has(p.id))
    .map((p) => ({ id: p.id, label: `${p.fullName} (${p.email})` }));
  const { totalClasses, attendanceRate } = await getStudentAttendanceSummary(actor, student.id);

  const base = `/teacher/students/${student.id}`;

  return (
    <SiteShell>
      <div className="relative z-10 w-full self-start">
        <div className="space-y-6 lg:ml-[22%] lg:w-[72%] lg:max-w-[1200px]">
          <header className="rise space-y-3">
            <Link
              href="/teacher/students"
              className="flex w-fit items-center gap-3 font-semibold text-[#e6c158] hover:underline"
            >
              <ArrowLeft className="size-5" /> Back to Students
            </Link>
            <div className="flex items-center gap-6 border-b border-emerald-300/30 pb-4">
              <span className="flex size-24 shrink-0 items-center justify-center rounded-full border-2 border-[#b9d46a]">
                <UserRound className="size-14 text-emerald-400" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-4">
                  <h1 className="font-serif text-4xl font-bold break-words sm:text-5xl">
                    {student.fullName}
                  </h1>
                  <p
                    data-testid="student-status"
                    className={`flex items-center gap-2 rounded-full bg-emerald-700/50 px-4 py-1 font-semibold before:size-2 before:rounded-full ${student.isActive ? 'before:bg-emerald-400' : 'before:bg-white/40'}`}
                  >
                    {student.isActive ? 'Active' : 'Inactive'}
                  </p>
                </div>
                <p className="mt-2 text-lg text-white/85">Manage student details and progress.</p>
              </div>
            </div>
          </header>

          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[2fr_1fr]">
            <div className="space-y-6">
              <section className={`${card} space-y-5`}>
                <CardTitle icon={UserRound}>Student Information</CardTitle>
                <EditStudentForm student={student} />
              </section>

              <section className={`${card} space-y-4`}>
                <CardTitle icon={Users}>Parents</CardTitle>
                {student.parents.length === 0 ? (
                  <p>No parents linked.</p>
                ) : (
                  <ul className="divide-y divide-emerald-300/30 border-t border-emerald-300/30">
                    {student.parents.map((p) => (
                      <li
                        key={p.id}
                        data-testid="linked-parent"
                        className="flex flex-wrap items-center justify-between gap-3 py-3"
                      >
                        <div className="min-w-0">
                          <p className="text-lg font-bold">{p.fullName}</p>
                          <p className="flex items-center gap-3 break-all text-white/85">
                            <Mail className="size-5 text-[#e6c158]" /> {p.email}
                          </p>
                          {p.whatsappNumber && (
                            <p className="text-sm text-white/70">WhatsApp: {p.whatsappNumber}</p>
                          )}
                        </div>
                        <UnlinkParentButton studentId={student.id} parentId={p.id} />
                      </li>
                    ))}
                  </ul>
                )}
                {options.length > 0 && <LinkParentForm studentId={student.id} options={options} />}
              </section>
            </div>

            <div className="space-y-6">
              <aside className={`${card} space-y-5`}>
                <CardTitle icon={ChartColumn}>Progress Overview</CardTitle>
                <div className="text-center">
                  <div
                    className="mx-auto flex size-36 items-center justify-center rounded-full"
                    style={{
                      background: `conic-gradient(#4ade80 ${attendanceRate ?? 0}%, #0a5c3c 0)`,
                    }}
                  >
                    <span className="flex size-28 items-center justify-center rounded-full bg-[#07392a] text-3xl font-bold">
                      {attendanceRate === null ? '–' : `${attendanceRate}%`}
                    </span>
                  </div>
                  <p className="mt-3 text-lg">Attendance</p>
                </div>
                <p className="flex items-center gap-4 border-t border-emerald-300/30 pt-4">
                  <CalendarDays className="size-6 text-[#e6c158]" />
                  Total Classes <strong className="ml-auto text-lg">{totalClasses}</strong>
                </p>
                <p className="flex items-center gap-4">
                  <CircleCheck className="size-6 text-[#e6c158]" />
                  Attendance Rate
                  <strong className="ml-auto text-lg">
                    {attendanceRate === null ? '–' : `${attendanceRate}%`}
                  </strong>
                </p>
              </aside>

              <section className={`${card} space-y-3`}>
                <h2 className="font-serif text-xl font-bold">Manage</h2>
                <nav aria-label="Student records" className="flex flex-col gap-2">
                  {[
                    { label: 'Manage schedule', href: `${base}/schedule` },
                    { label: 'Progress', href: `${base}/progress` },
                    { label: 'Reports', href: `${base}/reports` },
                  ].map((l) => (
                    <Link
                      key={l.href}
                      href={l.href}
                      className="rounded-full border border-emerald-300/50 px-5 py-2 text-center font-semibold transition hover:bg-white/10"
                    >
                      {l.label}
                    </Link>
                  ))}
                </nav>
                <div className="flex justify-center">
                  <StudentActiveToggle student={student} />
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </SiteShell>
  );
}
