-- AlterTable
ALTER TABLE "Parent" ADD COLUMN     "phone" TEXT;

-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "classLevel" TEXT,
ADD COLUMN     "dateOfBirth" DATE,
ADD COLUMN     "joinedOn" DATE;

ALTER TABLE "Student"
  ADD CONSTRAINT "Student_classLevel_check"
    CHECK ("classLevel" IS NULL OR char_length(btrim("classLevel")) BETWEEN 1 AND 60),
  ADD CONSTRAINT "Student_joinedOn_check"
    CHECK ("joinedOn" IS NULL OR "joinedOn" >= DATE '2000-01-01'),
  ADD CONSTRAINT "Student_dateOfBirth_check"
    CHECK ("dateOfBirth" IS NULL OR "dateOfBirth" >= DATE '1900-01-01');

ALTER TABLE "Parent"
  ADD CONSTRAINT "Parent_phone_check"
    CHECK ("phone" IS NULL OR "phone" ~ '^\+[1-9][0-9]{7,14}$'),
  ADD CONSTRAINT "Parent_whatsapp_number_check"
    CHECK ("whatsappNumber" IS NULL OR "whatsappNumber" ~ '^\+[1-9][0-9]{7,14}$');