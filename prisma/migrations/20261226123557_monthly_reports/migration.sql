-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('DRAFT', 'FINALIZED');

-- CreateEnum
CREATE TYPE "OverallRating" AS ENUM ('A', 'B', 'C', 'D');

-- CreateTable
CREATE TABLE "MonthlyReport" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "ReportStatus" NOT NULL DEFAULT 'DRAFT',
    "quranReading" TEXT,
    "tajweed" TEXT,
    "duasSurahs" TEXT,
    "behaviorFocus" TEXT,
    "teacherComments" TEXT,
    "overallRating" "OverallRating",
    "reviewedSections" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "snapshot" JSONB,
    "pdfStorageKey" TEXT,
    "finalizedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MonthlyReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MonthlyReport_studentId_year_month_idx" ON "MonthlyReport"("studentId", "year", "month");

-- CreateIndex
CREATE UNIQUE INDEX "MonthlyReport_studentId_year_month_version_key" ON "MonthlyReport"("studentId", "year", "month", "version");

-- AddForeignKey
ALTER TABLE "MonthlyReport" ADD CONSTRAINT "MonthlyReport_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MonthlyReport"
  ADD CONSTRAINT "MonthlyReport_month_check" CHECK ("month" BETWEEN 1 AND 12),
  ADD CONSTRAINT "MonthlyReport_year_check" CHECK ("year" BETWEEN 2000 AND 2100),
  ADD CONSTRAINT "MonthlyReport_version_check" CHECK ("version" >= 1),
  ADD CONSTRAINT "MonthlyReport_state_check" CHECK (
    ("status" = 'DRAFT'
       AND "finalizedAt" IS NULL AND "snapshot" IS NULL AND "pdfStorageKey" IS NULL)
    OR ("status" = 'FINALIZED'
       AND "finalizedAt" IS NOT NULL AND "snapshot" IS NOT NULL
       AND "pdfStorageKey" IS NOT NULL AND "overallRating" IS NOT NULL)
  );

-- At most one open draft per student and month.
CREATE UNIQUE INDEX "MonthlyReport_one_draft_per_month"
  ON "MonthlyReport" ("studentId", "year", "month")
  WHERE "status" = 'DRAFT';

-- A finalized report can never be changed or deleted. Corrections are new versions.
CREATE FUNCTION "monthly_report_immutable"() RETURNS trigger AS $$
BEGIN
  IF OLD."status" = 'FINALIZED' THEN
    RAISE EXCEPTION 'Finalized reports are immutable; create a new version';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "MonthlyReport_immutable"
  BEFORE UPDATE OR DELETE ON "MonthlyReport"
  FOR EACH ROW EXECUTE FUNCTION "monthly_report_immutable"();