import { requireActor } from '@/server/auth/current-actor';
import { listStudentsWithParents } from '@/server/students/teacher-queries';
import { StudentList } from '@/entities/student';
import { AddStudentForm } from '@/features/student-management';
import { TeacherPage, panel } from '../../_components/teacher-page';

export default async function TeacherStudentsPage() {
  const actor = await requireActor('TEACHER');
  const students = await listStudentsWithParents(actor);
  return (
    <TeacherPage
      active="/teacher/students"
      title="My"
      accent="Students"
      intro={'Add students and open their records.'}
    >
      <div className={`rise ${panel} space-y-4`}>
        <h2 className="font-serif text-2xl font-bold">Add a student</h2>
        <AddStudentForm />
      </div>
      <div className={`rise ${panel} space-y-4`}>
        <h2 className="font-serif text-2xl font-bold">All students</h2>
        <StudentList students={students} hrefBase="/teacher/students" />
      </div>
    </TeacherPage>
  );
}
