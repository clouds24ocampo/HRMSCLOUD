-- CreateEnum
CREATE TYPE "DtrApprovalStatus" AS ENUM ('PENDING_SUPERVISOR', 'APPROVED_BY_SUPERVISOR', 'APPROVED_BY_UPLINE', 'REJECTED');

-- CreateEnum
CREATE TYPE "DisciplinaryCategory" AS ENUM ('HABITUAL_TARDINESS', 'UNAUTHORIZED_ABSENCE', 'UNDERTIME_EARLY_DEPARTURE', 'SCHEDULE_ABANDONMENT', 'CLOCK_PUNCH_FRAUD', 'POLICY_VIOLATION', 'MISCONDUCT');

-- CreateEnum
CREATE TYPE "DisciplinaryStatus" AS ENUM ('DRAFT', 'PENDING_UPLINE_APPROVAL', 'APPROVED_BY_UPLINE', 'REJECTED_BY_UPLINE', 'SERVED', 'RESOLVED');

-- AlterEnum
ALTER TYPE "ExamKind" ADD VALUE 'CRITICAL_DECISION';

-- AlterTable
ALTER TABLE "Employee" ADD COLUMN     "bloodType" TEXT,
ADD COLUMN     "emergencyContactName" TEXT,
ADD COLUMN     "emergencyContactPhone" TEXT,
ADD COLUMN     "employeeSignatureKey" TEXT;

-- AlterTable
ALTER TABLE "IdCardSettings" ADD COLUMN     "accentColor" TEXT NOT NULL DEFAULT '#35d0ff',
ADD COLUMN     "color1" TEXT NOT NULL DEFAULT '#06122e',
ADD COLUMN     "color2" TEXT NOT NULL DEFAULT '#0b2a5c',
ADD COLUMN     "companyType" TEXT NOT NULL DEFAULT 'Corporation',
ADD COLUMN     "departmentColors" JSONB,
ADD COLUMN     "fontFamily" TEXT NOT NULL DEFAULT 'Orbitron,Eurostile,''Segoe UI'',sans-serif',
ADD COLUMN     "fontSize" INTEGER NOT NULL DEFAULT 21,
ADD COLUMN     "returnPolicy" TEXT,
ADD COLUMN     "themeYear" INTEGER NOT NULL DEFAULT 2026;

-- AlterTable
ALTER TABLE "LeaveRequest" ADD COLUMN     "documentUrl" TEXT,
ADD COLUMN     "statutoryBasis" TEXT;

-- AlterTable
ALTER TABLE "LeaveType" ADD COLUMN     "applicableGender" TEXT DEFAULT 'ALL',
ADD COLUMN     "code" TEXT,
ADD COLUMN     "creditMode" TEXT NOT NULL DEFAULT 'AUTOMATIC',
ADD COLUMN     "documentReq" TEXT,
ADD COLUMN     "legalBasis" TEXT,
ADD COLUMN     "minMonthsTenure" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "requiresRegular" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "LeaveCreditGrant" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "leaveTypeId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "days" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "mode" TEXT NOT NULL DEFAULT 'AUTOMATIC',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "legalBasis" TEXT,
    "qualification" TEXT,
    "notes" TEXT,
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "decisionNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeaveCreditGrant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DtrApproval" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "dayKey" TEXT NOT NULL,
    "weekStartKey" TEXT,
    "status" "DtrApprovalStatus" NOT NULL DEFAULT 'PENDING_SUPERVISOR',
    "supervisorId" TEXT,
    "supervisorApprovedAt" TIMESTAMP(3),
    "supervisorNotes" TEXT,
    "uplineId" TEXT,
    "uplineApprovedAt" TIMESTAMP(3),
    "uplineNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DtrApproval_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DisciplinaryAction" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "issuerId" TEXT NOT NULL,
    "uplineApproverId" TEXT,
    "incidentDate" TEXT NOT NULL,
    "category" "DisciplinaryCategory" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "proposedSanction" TEXT NOT NULL,
    "status" "DisciplinaryStatus" NOT NULL DEFAULT 'PENDING_UPLINE_APPROVAL',
    "uplineNotes" TEXT,
    "uplineDecidedAt" TIMESTAMP(3),
    "employeeExplanation" TEXT,
    "employeeRespondedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DisciplinaryAction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LeaveCreditGrant_organizationId_status_idx" ON "LeaveCreditGrant"("organizationId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "LeaveCreditGrant_employeeId_leaveTypeId_year_key" ON "LeaveCreditGrant"("employeeId", "leaveTypeId", "year");

-- CreateIndex
CREATE INDEX "DtrApproval_organizationId_employeeId_idx" ON "DtrApproval"("organizationId", "employeeId");

-- CreateIndex
CREATE INDEX "DtrApproval_organizationId_dayKey_idx" ON "DtrApproval"("organizationId", "dayKey");

-- CreateIndex
CREATE UNIQUE INDEX "DtrApproval_organizationId_employeeId_dayKey_key" ON "DtrApproval"("organizationId", "employeeId", "dayKey");

-- CreateIndex
CREATE INDEX "DisciplinaryAction_organizationId_employeeId_idx" ON "DisciplinaryAction"("organizationId", "employeeId");

-- CreateIndex
CREATE INDEX "DisciplinaryAction_organizationId_issuerId_idx" ON "DisciplinaryAction"("organizationId", "issuerId");

-- CreateIndex
CREATE INDEX "DisciplinaryAction_organizationId_uplineApproverId_idx" ON "DisciplinaryAction"("organizationId", "uplineApproverId");

-- AddForeignKey
ALTER TABLE "LeaveCreditGrant" ADD CONSTRAINT "LeaveCreditGrant_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveCreditGrant" ADD CONSTRAINT "LeaveCreditGrant_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveCreditGrant" ADD CONSTRAINT "LeaveCreditGrant_leaveTypeId_fkey" FOREIGN KEY ("leaveTypeId") REFERENCES "LeaveType"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DtrApproval" ADD CONSTRAINT "DtrApproval_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DtrApproval" ADD CONSTRAINT "DtrApproval_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisciplinaryAction" ADD CONSTRAINT "DisciplinaryAction_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisciplinaryAction" ADD CONSTRAINT "DisciplinaryAction_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisciplinaryAction" ADD CONSTRAINT "DisciplinaryAction_issuerId_fkey" FOREIGN KEY ("issuerId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisciplinaryAction" ADD CONSTRAINT "DisciplinaryAction_uplineApproverId_fkey" FOREIGN KEY ("uplineApproverId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

