/*
  Warnings:

  - A unique constraint covering the columns `[id,studentId]` on the table `ClassSession` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "ProgressCategory" AS ENUM ('QURAN_READING', 'TAJWEED', 'DUA_SURAH');

-- CreateEnum
CREATE TYPE "ProgressStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED');

-- CreateTable
CREATE TABLE "ProgressEntry" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "category" "ProgressCategory" NOT NULL,
    "surahNumber" INTEGER,
    "ayahFrom" INTEGER,
    "ayahTo" INTEGER,
    "topic" TEXT,
    "status" "ProgressStatus" NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProgressEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProgressEntry_studentId_category_idx" ON "ProgressEntry"("studentId", "category");

-- CreateIndex
CREATE INDEX "ProgressEntry_sessionId_idx" ON "ProgressEntry"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "ClassSession_id_studentId_key" ON "ClassSession"("id", "studentId");

-- AddForeignKey
ALTER TABLE "ProgressEntry" ADD CONSTRAINT "ProgressEntry_sessionId_studentId_fkey" FOREIGN KEY ("sessionId", "studentId") REFERENCES "ClassSession"("id", "studentId") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ProgressEntry"
  ADD CONSTRAINT "ProgressEntry_surah_check"
    CHECK ("surahNumber" IS NULL OR "surahNumber" BETWEEN 1 AND 114),
  ADD CONSTRAINT "ProgressEntry_ayah_check"
    CHECK (
      ("surahNumber" IS NULL AND "ayahFrom" IS NULL AND "ayahTo" IS NULL)
      OR ("surahNumber" IS NOT NULL AND "ayahFrom" IS NOT NULL AND "ayahTo" IS NOT NULL
          AND "ayahFrom" >= 1 AND "ayahTo" >= "ayahFrom")
    ),
  ADD CONSTRAINT "ProgressEntry_category_shape_check"
    CHECK (
      ("category" = 'QURAN_READING' AND "surahNumber" IS NOT NULL AND "topic" IS NULL)
      OR ("category" = 'TAJWEED' AND "surahNumber" IS NULL AND "topic" IS NOT NULL)
      OR ("category" = 'DUA_SURAH' AND (("surahNumber" IS NOT NULL) <> ("topic" IS NOT NULL)))
    ),
  ADD CONSTRAINT "ProgressEntry_text_check"
    CHECK (
      ("topic" IS NULL OR char_length(btrim("topic")) BETWEEN 1 AND 120)
      AND ("note" IS NULL OR char_length("note") <= 1000)
    );