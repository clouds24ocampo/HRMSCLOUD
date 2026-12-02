import type { DtrApprovalStatus } from "@/generated/prisma/client";

export type DtrApprovalRecord = {
  id: string;
  employeeId: string;
  dayKey: string;
  status: DtrApprovalStatus;
  supervisorId: string | null;
  supervisorApprovedAt: Date | null;
  supervisorNotes: string | null;
  uplineId: string | null;
  uplineApprovedAt: Date | null;
  uplineNotes: string | null;
};
