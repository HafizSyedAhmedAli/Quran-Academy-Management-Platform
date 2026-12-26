-- CreateEnum
CREATE TYPE "AttendanceStatus" AS ENUM ('PRESENT', 'STUDENT_ABSENT', 'TEACHER_LEAVE', 'CANCELLED', 'RESCHEDULED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "SessionStatus" ADD VALUE 'IN_PROGRESS';
ALTER TYPE "SessionStatus" ADD VALUE 'COMPLETED';

-- AlterTable
ALTER TABLE "AuditEvent" ADD COLUMN     "metadata" JSONB;

-- AlterTable
ALTER TABLE "ClassSession" ADD COLUMN     "actualEnd" TIMESTAMPTZ(3),
ADD COLUMN     "actualStart" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "Attendance" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "status" "AttendanceStatus" NOT NULL,
    "remarks" TEXT,
    "markedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LessonRecord" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "sabaqJadeed" TEXT,
    "tajweedDua" TEXT,
    "homeworkRemarks" TEXT,
    "behaviorFocus" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LessonRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Attendance_sessionId_key" ON "Attendance"("sessionId");

-- CreateIndex
CREATE INDEX "Attendance_status_idx" ON "Attendance"("status");

-- CreateIndex
CREATE UNIQUE INDEX "LessonRecord_sessionId_key" ON "LessonRecord"("sessionId");

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ClassSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LessonRecord" ADD CONSTRAINT "LessonRecord_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ClassSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ClassSession"
  ADD CONSTRAINT "ClassSession_actual_times_check"
  CHECK ("actualEnd" IS NULL OR ("actualStart" IS NOT NULL AND "actualEnd" > "actualStart"));

ALTER TABLE "Attendance"
  ADD CONSTRAINT "Attendance_remarks_length_check" CHECK (char_length("remarks") <= 500);

ALTER TABLE "LessonRecord"
  ADD CONSTRAINT "LessonRecord_not_empty_check"
    CHECK (num_nonnulls("sabaqJadeed", "tajweedDua", "homeworkRemarks", "behaviorFocus") >= 1),
  ADD CONSTRAINT "LessonRecord_length_check"
    CHECK (
      char_length("sabaqJadeed") <= 2000 AND char_length("tajweedDua") <= 2000 AND
      char_length("homeworkRemarks") <= 2000 AND char_length("behaviorFocus") <= 2000
    );