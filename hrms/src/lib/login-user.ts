import { prisma } from "@/lib/prisma";

const include = { role: true, employee: true } as const;

// Which account a sign-in name means: an email, a username, or an employee number.
// Employee numbers repeat between organizations, so one only signs in when exactly one account in the system has it.
// A role is never a sign-in name: there is no alias that picks "some Super Admin".
export async function findLoginUser(identifier: string) {
  if (identifier.includes("@")) {
    return prisma.user.findFirst({ where: { email: { equals: identifier, mode: "insensitive" } }, include });
  }
  const byName = await prisma.user.findFirst({ where: { username: { equals: identifier, mode: "insensitive" } }, include });
  if (byName) return byName;
  const byNumber = await prisma.user.findMany({ where: { employee: { employeeNo: { equals: identifier, mode: "insensitive" } } }, include, take: 2 });
  return byNumber.length === 1 ? byNumber[0] : null;
}
