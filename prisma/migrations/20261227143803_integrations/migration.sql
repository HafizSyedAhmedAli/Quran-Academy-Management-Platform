-- CreateEnum
CREATE TYPE "WhatsappConsent" AS ENUM ('UNKNOWN', 'OPTED_IN', 'OPTED_OUT');

-- CreateEnum
CREATE TYPE "MeetProvider" AS ENUM ('GOOGLE_MEET', 'MANUAL');

-- CreateEnum
CREATE TYPE "DeliveryChannel" AS ENUM ('WHATSAPP_API', 'WHATSAPP_MANUAL');

-- CreateEnum
CREATE TYPE "DeliveryStatus" AS ENUM ('PENDING', 'SENT', 'DELIVERED', 'READ', 'FAILED');

-- AlterTable
ALTER TABLE "ClassSession" ADD COLUMN     "meetConferenceId" TEXT,
ADD COLUMN     "meetCreatedAt" TIMESTAMPTZ(3),
ADD COLUMN     "meetEventId" TEXT,
ADD COLUMN     "meetProvider" "MeetProvider",
ADD COLUMN     "meetUrl" TEXT;

-- AlterTable
ALTER TABLE "Parent" ADD COLUMN     "whatsappConsent" "WhatsappConsent" NOT NULL DEFAULT 'UNKNOWN',
ADD COLUMN     "whatsappConsentAt" TIMESTAMPTZ(3),
ADD COLUMN     "whatsappConsentNote" TEXT;

-- CreateTable
CREATE TABLE "GoogleConnection" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "refreshTokenCipher" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GoogleConnection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReportDelivery" (
    "id" UUID NOT NULL,
    "reportId" UUID NOT NULL,
    "parentId" UUID NOT NULL,
    "channel" "DeliveryChannel" NOT NULL,
    "recipient" TEXT NOT NULL,
    "status" "DeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "providerMessageId" TEXT,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "sentAt" TIMESTAMPTZ(3),
    "deliveredAt" TIMESTAMPTZ(3),
    "readAt" TIMESTAMPTZ(3),
    "failedAt" TIMESTAMPTZ(3),

    CONSTRAINT "ReportDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WebhookEvent" (
    "id" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "eventKey" TEXT NOT NULL,
    "messageId" TEXT,
    "status" TEXT,
    "occurredAt" TIMESTAMPTZ(3),
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "receivedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "appliedAt" TIMESTAMPTZ(3),

    CONSTRAINT "WebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GoogleConnection_userId_key" ON "GoogleConnection"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ReportDelivery_providerMessageId_key" ON "ReportDelivery"("providerMessageId");

-- CreateIndex
CREATE INDEX "ReportDelivery_reportId_idx" ON "ReportDelivery"("reportId");

-- CreateIndex
CREATE INDEX "WebhookEvent_messageId_idx" ON "WebhookEvent"("messageId");

-- CreateIndex
CREATE UNIQUE INDEX "WebhookEvent_provider_eventKey_key" ON "WebhookEvent"("provider", "eventKey");

-- AddForeignKey
ALTER TABLE "GoogleConnection" ADD CONSTRAINT "GoogleConnection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportDelivery" ADD CONSTRAINT "ReportDelivery_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "MonthlyReport"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportDelivery" ADD CONSTRAINT "ReportDelivery_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Parent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Parent"
  ADD CONSTRAINT "Parent_whatsapp_consent_check" CHECK (
    ("whatsappConsent" = 'UNKNOWN' AND "whatsappConsentAt" IS NULL)
    OR ("whatsappConsent" <> 'UNKNOWN' AND "whatsappConsentAt" IS NOT NULL)
  );

ALTER TABLE "ClassSession"
  ADD CONSTRAINT "ClassSession_meet_check" CHECK (
    ("meetUrl" IS NULL AND "meetProvider" IS NULL AND "meetEventId" IS NULL AND "meetCreatedAt" IS NULL)
    OR ("meetUrl" IS NOT NULL AND "meetProvider" IS NOT NULL AND "meetCreatedAt" IS NOT NULL
        AND char_length("meetUrl") <= 300)
  );

ALTER TABLE "ReportDelivery"
  ADD CONSTRAINT "ReportDelivery_sent_check"
    CHECK ("status" IN ('PENDING', 'FAILED') OR "sentAt" IS NOT NULL),
  ADD CONSTRAINT "ReportDelivery_failed_check"
    CHECK ("status" <> 'FAILED' OR "failedAt" IS NOT NULL),
  ADD CONSTRAINT "ReportDelivery_api_message_id_check"
    CHECK ("channel" <> 'WHATSAPP_API' OR "status" IN ('PENDING', 'FAILED') OR "providerMessageId" IS NOT NULL);

-- One active (non-failed) delivery per report, parent and channel. A failed attempt can be retried.
CREATE UNIQUE INDEX "ReportDelivery_one_active"
  ON "ReportDelivery" ("reportId", "parentId", "channel")
  WHERE "status" <> 'FAILED';