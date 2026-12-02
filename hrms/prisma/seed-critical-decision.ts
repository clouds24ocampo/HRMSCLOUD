// Adds the universal "Critical Mindset & Strategic Decision Under Pressure Exam" for every position.
// Evaluates applicant decisions under intense pressure, ensuring they prioritize corporate continuity,
// ethical governance, institutional well-being, and asset protection.
// Safe to run again: if the organization already has it, nothing is added unless --refresh or --new-version is passed.
//   npm run critical-decision:seed
//   npm run critical-decision:seed -- --new-version
//   npm run critical-decision:seed -- --refresh
import { db } from "../src/lib/db-client";
import { CRITICAL_DECISION, CRITICAL_DECISION_INSTRUCTIONS, CRITICAL_DECISION_TITLE, psychOptions } from "../src/lib/exam-bank";

async function main() {
  const org = await db.organization.findFirst({ orderBy: { createdAt: "asc" } });
  if (!org) throw new Error("No organization yet. Register one first.");

  if (process.argv.includes("--new-version")) {
    const old = await db.exam.findMany({ where: { organizationId: org.id, kind: "CRITICAL_DECISION", active: true }, select: { id: true, title: true } });
    const stamp = new Date().toISOString().slice(0, 10);
    for (const e of old) await db.exam.update({ where: { id: e.id }, data: { active: false, title: `${e.title} (retired ${stamp})` } });
    const exam = await db.exam.create({
      data: {
        organizationId: org.id,
        jobId: null,
        kind: "CRITICAL_DECISION",
        title: CRITICAL_DECISION_TITLE,
        instructions: CRITICAL_DECISION_INSTRUCTIONS,
        timeLimitMin: 60,
        passingPct: null,
      },
    });
    await db.examQuestion.createMany({
      data: CRITICAL_DECISION.map((q, i) => ({
        examId: exam.id,
        text: q[1],
        trait: q[0],
        options: psychOptions(q, i),
        sort: i + 1,
      })),
    });
    return console.log(`new version: ${old.length} old exam(s) turned off, results kept; added ${CRITICAL_DECISION.length} questions`);
  }

  const have = await db.exam.findFirst({
    where: { organizationId: org.id, kind: "CRITICAL_DECISION" },
    include: { attempts: { select: { id: true, submittedAt: true, applicant: { select: { name: true } } } } },
  });

  if (have && !process.argv.includes("--refresh")) {
    return console.log("keep   critical decision exam: already exists");
  }

  if (have?.attempts.some((a) => a.submittedAt)) {
    throw new Error("Refused: applicants already submitted the critical decision exam. Their answers would no longer match the questions.");
  }

  if (have) {
    const open = have.attempts;
    if (open.length) {
      await db.examAttempt.deleteMany({ where: { id: { in: open.map((a) => a.id) } } });
      console.log(`reset  ${open.length} unfinished attempt(s): ${open.map((a) => a.applicant.name).join(", ")}`);
    }
    await db.examQuestion.deleteMany({ where: { examId: have.id } });
  }

  const exam = have
    ? await db.exam.update({ where: { id: have.id }, data: { title: CRITICAL_DECISION_TITLE, instructions: CRITICAL_DECISION_INSTRUCTIONS } })
    : await db.exam.create({
        data: {
          organizationId: org.id,
          jobId: null,
          kind: "CRITICAL_DECISION",
          title: CRITICAL_DECISION_TITLE,
          instructions: CRITICAL_DECISION_INSTRUCTIONS,
          timeLimitMin: 60,
          passingPct: null,
        },
      });

  await db.examQuestion.createMany({
    data: CRITICAL_DECISION.map((q, i) => ({
      examId: exam.id,
      text: q[1],
      trait: q[0],
      options: psychOptions(q, i),
      sort: i + 1,
    })),
  });

  console.log(`${have ? "replaced" : "added"} critical decision exam for every position: ${CRITICAL_DECISION.length} questions`);
}

main().then(
  () => db.$disconnect(),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
