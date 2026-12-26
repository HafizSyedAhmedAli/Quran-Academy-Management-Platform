export function getAcademyConfig(): { academyName: string; teacherName: string } {
  return {
    academyName: process.env.ACADEMY_NAME?.trim() || 'Quran Academy',
    teacherName: process.env.TEACHER_NAME?.trim() || 'Teacher',
  };
}
