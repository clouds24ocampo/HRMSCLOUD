-- The OJT version of a position: a job whose applicants are tagged OJT with a goal of hours.
ALTER TABLE "JobPosting" ADD COLUMN "ojt" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "JobPosting" ADD COLUMN "ojtGoalHours" INTEGER;
