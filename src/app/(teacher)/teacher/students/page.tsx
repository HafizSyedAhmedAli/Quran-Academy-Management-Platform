import Image from 'next/image';
import Link from 'next/link';
import { requireActor } from '@/server/auth/current-actor';
import { listStudentsWithParents } from '@/server/students/teacher-queries';
import { AddStudentForm, StudentRoster } from '@/features/student-management';
import { SiteShell } from '../../../_site/site-shell';
import { Icon } from '../../_components/teacher-page';
import quran from './quran.webp';

const card =
  'rise overflow-hidden rounded-3xl border border-emerald-300/70 bg-gradient-to-br from-[#125c3a]/90 via-[#06392a]/90 to-[#0b4a31]/90 shadow-2xl [animation-delay:150ms]';

export default async function TeacherStudentsPage() {
  const actor = await requireActor('TEACHER');
  const students = await listStudentsWithParents(actor);
  return (
    <SiteShell>
      <div className="relative z-10 w-full self-start">
        <div className="space-y-6 lg:ml-[23%] lg:w-[68%] lg:max-w-[1200px]">
          <header className="rise space-y-3">
            <Link
              href="/teacher"
              className="flex w-fit items-center gap-3 font-semibold text-[#e6c158] hover:underline"
            >
              <Icon d="M20 12H4M10 6l-6 6 6 6" className="size-5" /> Back to Dashboard
            </Link>
            <div className="flex items-center gap-6">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-20 fill-[#e6c158]">
                <path d="M12 4a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7ZM6 20v-2c0-6 12-6 12 0v2zM4.500 7a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5ZM19.500 7a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5ZM1 19c0-5 3-6 6-5-2 1-2 3-2 5zM23 19c0-5-3-6-6-5 2 1 2 3 2 5z" />
              </svg>
              <div>
                <h1 className="font-serif text-4xl font-bold sm:text-5xl">Students</h1>
                <p className="mt-1 text-lg text-white/85">Add and manage your students.</p>
              </div>
            </div>
          </header>

          <section className={`${card} relative p-5 sm:p-8`}>
            <Image
              src={quran}
              alt=""
              className="pointer-events-none absolute top-1/2 right-6 hidden w-72 -translate-y-1/2 [mask-image:radial-gradient(closest-side,black_60%,transparent)] md:block"
            />
            <div className="relative space-y-4 md:max-w-[58%]">
              <h2 className="flex items-center gap-4 font-serif text-2xl font-bold">
                <span
                  aria-hidden="true"
                  className="flex size-9 items-center justify-center rounded-full bg-[#e6c158] text-[#06281b]"
                >
                  +
                </span>
                Add New Student
              </h2>
              <AddStudentForm />
            </div>
          </section>

          <section className={card}>
            <StudentRoster students={students} />
          </section>
        </div>
      </div>
    </SiteShell>
  );
}
