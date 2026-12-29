-- The 30-second step of the last authenticator code used, so each code works only once.
ALTER TABLE "User" ADD COLUMN "totpLastStep" INTEGER;
