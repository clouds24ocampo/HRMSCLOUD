-- On-the-job trainees: an applicant tagged OJT with a goal of productive hours.
ALTER TABLE "Applicant" ADD COLUMN "ojt" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Applicant" ADD COLUMN "ojtGoalHours" INTEGER;
