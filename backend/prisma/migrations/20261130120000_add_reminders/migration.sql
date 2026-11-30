-- AlterEnum
ALTER TYPE "ParticipantStatus" ADD VALUE 'COMPLETED';

-- AlterTable
ALTER TABLE "Participant" ADD COLUMN     "endReason" VARCHAR(80),
ADD COLUMN     "endedAt" TIMESTAMPTZ(3),
ADD COLUMN     "remindersEnabled" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "TaskCompletion" (
    "id" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "trialNumber" INTEGER NOT NULL,
    "studyDate" DATE NOT NULL,
    "taskKey" VARCHAR(30) NOT NULL,
    "durationMs" INTEGER,
    "completedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TaskCompletion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MissedDay" (
    "id" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "studyDate" DATE NOT NULL,
    "trialNumber" INTEGER NOT NULL,
    "tasksDone" INTEGER NOT NULL,
    "tasksTotal" INTEGER NOT NULL,
    "doneTaskKeys" TEXT[],
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MissedDay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ParticipantContact" (
    "participantId" TEXT NOT NULL,
    "phoneNumber" VARCHAR(15),
    "smsConsent" BOOLEAN NOT NULL DEFAULT false,
    "smsConsentAt" TIMESTAMPTZ(3),
    "smsOptedOut" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ParticipantContact_pkey" PRIMARY KEY ("participantId")
);

-- CreateTable
CREATE TABLE "PushSubscription" (
    "id" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSuccessAt" TIMESTAMPTZ(3),

    CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationLog" (
    "id" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "studyDate" VARCHAR(10) NOT NULL,
    "trialNumber" INTEGER NOT NULL,
    "slot" VARCHAR(60) NOT NULL,
    "channel" VARCHAR(10) NOT NULL,
    "status" VARCHAR(20) NOT NULL,
    "templateKey" VARCHAR(60),
    "tasksLeft" INTEGER NOT NULL,
    "message" TEXT NOT NULL,
    "error" TEXT,
    "dedupeKey" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "clickedAt" TIMESTAMPTZ(3),

    CONSTRAINT "NotificationLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TaskCompletion_studyDate_idx" ON "TaskCompletion"("studyDate");

-- CreateIndex
CREATE UNIQUE INDEX "TaskCompletion_participantId_studyDate_taskKey_key" ON "TaskCompletion"("participantId", "studyDate", "taskKey");

-- CreateIndex
CREATE INDEX "MissedDay_studyDate_idx" ON "MissedDay"("studyDate");

-- CreateIndex
CREATE UNIQUE INDEX "MissedDay_participantId_studyDate_key" ON "MissedDay"("participantId", "studyDate");

-- CreateIndex
CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");

-- CreateIndex
CREATE INDEX "PushSubscription_participantId_idx" ON "PushSubscription"("participantId");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationLog_dedupeKey_key" ON "NotificationLog"("dedupeKey");

-- CreateIndex
CREATE INDEX "NotificationLog_participantId_idx" ON "NotificationLog"("participantId");

-- CreateIndex
CREATE INDEX "NotificationLog_studyDate_slot_idx" ON "NotificationLog"("studyDate", "slot");

-- AddForeignKey
ALTER TABLE "TaskCompletion" ADD CONSTRAINT "TaskCompletion_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "Participant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MissedDay" ADD CONSTRAINT "MissedDay_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "Participant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParticipantContact" ADD CONSTRAINT "ParticipantContact_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "Participant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PushSubscription" ADD CONSTRAINT "PushSubscription_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "Participant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationLog" ADD CONSTRAINT "NotificationLog_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "Participant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

