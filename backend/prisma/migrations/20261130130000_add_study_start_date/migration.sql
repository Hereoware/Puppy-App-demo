-- CreateTable
CREATE TABLE "StudyConfig" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "studyStartDate" DATE,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "StudyConfig_pkey" PRIMARY KEY ("id")
);

