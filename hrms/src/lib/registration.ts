import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { isDbDown } from "@/lib/db-health";

// One company per install: registration closes as soon as an organization exists. Tests that need several companies
// set ALLOW_MULTIPLE_ORGS=true in the server environment; production never does.
export const MULTI_ORG = config.multiOrg;

export async function registrationOpen(): Promise<boolean> {
  try {
    return MULTI_ORG || (await prisma.organization.count()) === 0;
  } catch (e) {
    if (isDbDown(e)) redirect("/unavailable");
    throw e;
  }
}
