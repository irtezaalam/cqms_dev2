import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

/**
 * Demo password for every seeded account, by explicit request — kept
 * intentionally simple and identical across all users. NOT a real
 * password policy (createUserSchema in src/lib/validations/user.ts still
 * requires 8+ characters for anyone created through the actual app); this
 * seed script bypasses that entirely by writing directly via Prisma, the
 * same way it always has.
 */
const DEMO_PASSWORD = "asdf";

const YEAR = new Date().getFullYear();

/**
 * Deliberately self-contained rather than importing nextNumber() from
 * src/lib/numbering.ts — this script runs via plain `tsx prisma/seed.ts`
 * (see package.json), with no confirmed @/ path-alias resolution outside
 * Next.js's own bundler, and the original version of this script already
 * established the same "no @/ imports" precedent. Output format matches
 * src/lib/numbering.ts exactly: {CODE}-{INSP|QA}-{YEAR}-{3-digit}.
 */
async function nextSeedNumber(projectId: string, code: string, type: "INSPECTION" | "ISSUE"): Promise<string> {
  const segment = type === "INSPECTION" ? "INSP" : "QA";
  const sequence = await prisma.numberSequence.upsert({
    where: { projectId_year_type: { projectId, year: YEAR, type } },
    create: { projectId, year: YEAR, type, lastNumber: 1 },
    update: { lastNumber: { increment: 1 } },
  });
  return `${code}-${segment}-${YEAR}-${String(sequence.lastNumber).padStart(3, "0")}`;
}

/** UTC-midnight-based, matching isOverdue()/formatDate() elsewhere in the app. */
function daysFromNow(days: number): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

// ---------------------------------------------------------------------------
// Roster
// ---------------------------------------------------------------------------

const ADMIN = { name: "M Irteza Alam", email: "irteza.alam@cqms.dev" };

/** Shared across projects — referenced by key from PROJECTS below, matching the "Prospero, Iris - Shaleh..." style grouping given. */
const QCS = {
  swapnil: { name: "Swapnil Das", email: "swapnil.das@cqms.dev" },
  shaleh: { name: "Shaleh Mahmud Shakkwar", email: "shaleh.shakkwar@cqms.dev" },
  galib: { name: "Md Abdullah Al Galib", email: "abdullah.galib@cqms.dev" },
} as const;

const PROJECTS = [
  {
    name: "Edison Desdemona",
    code: "DESD",
    pic: { name: "A. F. M. Al-Mamun", email: "afm.almamun@cqms.dev" },
    qc: "swapnil",
  },
  {
    name: "Edison Portia",
    code: "PORT",
    pic: { name: "Md. Kamruzzaman Mondal", email: "kamruzzaman.mondal@cqms.dev" },
    qc: "swapnil",
  },
  {
    name: "Edison Prospero",
    code: "PROS",
    pic: { name: "Md. Kamroul Hasan Shikder", email: "kamroul.shikder@cqms.dev" },
    qc: "shaleh",
  },
  {
    name: "Edison Iris",
    code: "IRIS",
    pic: { name: "Md. Shafiul", email: "shafiul@cqms.dev" },
    qc: "shaleh",
  },
  {
    name: "Edison Adriana",
    code: "ADRI",
    pic: { name: "Al Mamun Rana", email: "mamun.rana@cqms.dev" },
    qc: "swapnil",
  },
  {
    name: "Edison Luxe Vista",
    code: "LUXV",
    pic: { name: "Md. Rumman Hossen", email: "rumman.hossen@cqms.dev" },
    qc: "galib",
  },
  {
    name: "Edison Lavinia",
    code: "LAVI",
    pic: { name: "Chandan Kumar Sutradhar", email: "chandan.sutradhar@cqms.dev" },
    qc: "galib",
  },
] as const;

// Rotating pools of realistic construction-QA content, so the 56 findings
// across 7 projects don't all read identically.
const OBSERVATION_TEXT = [
  { description: "Minor dust accumulation on window sills, cleaning required before handover.", category: "Housekeeping" },
  { description: "Paint sheen slightly inconsistent between adjacent wall panels.", category: "Finishing — Paintwork" },
  { description: "Site signage for wet-floor warning missing near stairwell.", category: "Safety" },
  { description: "Formwork removed cleanly, surface finish acceptable for this stage.", category: "Structural — Concrete" },
];

const ISSUE_TEXT = [
  { description: "Hairline crack observed running diagonally across the wall surface.", category: "Structural — Cracking" },
  { description: "Uneven tile grout lines, spacing exceeds tolerance in several rows.", category: "Finishing — Tiling" },
  { description: "Water staining visible on ceiling, possible plumbing leak above.", category: "MEP — Plumbing" },
  { description: "Exposed rebar at column edge, insufficient concrete cover.", category: "Structural — Reinforcement" },
];

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  const admin = await prisma.user.upsert({
    where: { email: ADMIN.email },
    update: {},
    create: { name: ADMIN.name, email: ADMIN.email, role: "ADMIN", passwordHash },
  });

  const qcUsers = new Map<keyof typeof QCS, { id: string }>();
  for (const [key, qc] of Object.entries(QCS) as [keyof typeof QCS, (typeof QCS)[keyof typeof QCS]][]) {
    const user = await prisma.user.upsert({
      where: { email: qc.email },
      update: {},
      create: { name: qc.name, email: qc.email, role: "QC", passwordHash },
    });
    qcUsers.set(key, user);
  }

  for (const [projectIndex, projectDef] of PROJECTS.entries()) {
    const pic = await prisma.user.upsert({
      where: { email: projectDef.pic.email },
      update: {},
      create: { name: projectDef.pic.name, email: projectDef.pic.email, role: "PIC", passwordHash },
    });
    const qc = qcUsers.get(projectDef.qc)!;

    const project = await prisma.project.upsert({
      where: { code: projectDef.code },
      update: {},
      create: {
        name: projectDef.name,
        code: projectDef.code,
        // Default tier labels (Block/Floor/Zone/Room) — none were
        // specified per-project, so every project uses the schema's own
        // defaults rather than inventing customized terminology.
        locationTier1Label: "Block",
        locationTier2Label: "Floor",
        locationTier3Label: "Zone",
        locationTier4Label: "Room",
      },
    });

    await prisma.projectMember.upsert({
      where: { projectId_userId: { projectId: project.id, userId: admin.id } },
      update: { role: "ADMIN" },
      create: { projectId: project.id, userId: admin.id, role: "ADMIN" },
    });
    await prisma.projectMember.upsert({
      where: { projectId_userId: { projectId: project.id, userId: qc.id } },
      update: { role: "QC" },
      create: { projectId: project.id, userId: qc.id, role: "QC" },
    });
    await prisma.projectMember.upsert({
      where: { projectId_userId: { projectId: project.id, userId: pic.id } },
      update: { role: "PIC" },
      create: { projectId: project.id, userId: pic.id, role: "PIC" },
    });

    // Guard the location hierarchy + inspections behind a single check so
    // re-running the seed never duplicates them, matching the original
    // script's own idempotency pattern for its one demo inspection.
    const alreadySeeded = await prisma.locationNode.findFirst({ where: { projectId: project.id } });
    if (alreadySeeded) continue;

    // --- Location hierarchy: enough depth to exercise both work types ---
    // (Structural only needs Tier 1+2; Finishing needs all four.)
    const towerA = await prisma.locationNode.create({ data: { projectId: project.id, tier: 1, name: "Tower A" } });
    const towerB = await prisma.locationNode.create({ data: { projectId: project.id, tier: 1, name: "Tower B" } });
    const floor1 = await prisma.locationNode.create({
      data: { projectId: project.id, tier: 2, name: "Floor 1", parentId: towerA.id },
    });
    await prisma.locationNode.create({
      data: { projectId: project.id, tier: 2, name: "Floor 2", parentId: towerA.id },
    });
    const groundFloor = await prisma.locationNode.create({
      data: { projectId: project.id, tier: 2, name: "Ground Floor", parentId: towerB.id },
    });
    const zone1 = await prisma.locationNode.create({
      data: { projectId: project.id, tier: 3, name: "Zone 1", parentId: floor1.id },
    });
    const room101 = await prisma.locationNode.create({
      data: { projectId: project.id, tier: 4, name: "Room 101", parentId: zone1.id },
    });

    // --- Inspections: one Finishing (needs Tier 1-4), one Structural (Tier 1+2 only) ---
    const inspectionDefs = [
      { workType: "FINISHING" as const, title: `${projectDef.name} — Level 1 Finishing Walk`, locationNodeId: room101.id },
      { workType: "STRUCTURAL" as const, title: `${projectDef.name} — Tower B Structural Walk`, locationNodeId: groundFloor.id },
    ];

    for (const [inspectionIndex, inspectionDef] of inspectionDefs.entries()) {
      const inspectionNumber = await nextSeedNumber(project.id, project.code, "INSPECTION");
      const inspection = await prisma.inspection.create({
        data: {
          number: inspectionNumber,
          projectId: project.id,
          title: inspectionDef.title,
          workType: inspectionDef.workType,
          createdById: qc.id,
        },
      });

      // 2 observations + 2 issues per inspection — "multiple" of each,
      // per project, across both work types.
      for (let i = 0; i < 2; i++) {
        const obs = OBSERVATION_TEXT[(inspectionIndex * 2 + i) % OBSERVATION_TEXT.length];
        await prisma.finding.create({
          data: {
            inspectionId: inspection.id,
            type: "OBSERVATION",
            description: obs.description,
            category: obs.category,
            locationNodeId: inspectionDef.locationNodeId,
            createdById: qc.id,
          },
        });
      }

      for (let i = 0; i < 2; i++) {
        const issueText = ISSUE_TEXT[(inspectionIndex * 2 + i) % ISSUE_TEXT.length];
        const finding = await prisma.finding.create({
          data: {
            inspectionId: inspection.id,
            type: "ISSUE",
            description: issueText.description,
            category: issueText.category,
            locationNodeId: inspectionDef.locationNodeId,
            createdById: qc.id,
          },
        });

        // First issue per inspection is triaged (assigned to the
        // project's own PIC, given a severity + SLA-based due date);
        // the second is left untriaged — demonstrates both states
        // across the seed rather than every issue looking identical.
        const isTriaged = i === 0;
        const severities = ["CRITICAL", "MAJOR", "MINOR"] as const;
        // Combines projectIndex with inspectionIndex — using
        // inspectionIndex alone would only ever take values 0 or 1 (2
        // inspections per project), so `% 3` could never reach index 2
        // (MINOR) and every triaged issue in the whole seed would end up
        // CRITICAL or MAJOR only. Spanning across all 7 projects gives
        // genuine rotation through all three severities.
        const severity = isTriaged ? severities[(projectIndex * 2 + inspectionIndex) % 3] : undefined;
        const slaDays = severity === "CRITICAL" ? 1 : severity === "MAJOR" ? 3 : 7;

        const issueNumber = await nextSeedNumber(project.id, project.code, "ISSUE");
        const issue = await prisma.issue.create({
          data: {
            number: issueNumber,
            projectId: project.id,
            inspectionId: inspection.id,
            findingId: finding.id,
            category: issueText.category,
            severity,
            locationNodeId: inspectionDef.locationNodeId,
            assignedPicId: isTriaged ? pic.id : undefined,
            dueDate: isTriaged ? daysFromNow(slaDays) : undefined,
            status: "OPEN",
          },
        });

        await prisma.timelineEvent.create({
          data: {
            issueId: issue.id,
            type: "ISSUE_CREATED",
            actorId: qc.id,
            metadata: { category: issueText.category, severity: severity ?? null },
          },
        });
        if (isTriaged) {
          await prisma.timelineEvent.create({
            data: { issueId: issue.id, type: "ISSUE_TRIAGED", actorId: qc.id, metadata: { severity } },
          });
        }
      }
    }
  }

  console.log("Seed complete.\n");
  console.log(`All accounts use password: ${DEMO_PASSWORD}\n`);
  console.log(`Admin: ${ADMIN.name} <${ADMIN.email}>\n`);
  console.log("QC (shared across projects):");
  for (const qc of Object.values(QCS)) {
    console.log(`  ${qc.name} <${qc.email}>`);
  }
  console.log("\nProjects:");
  for (const p of PROJECTS) {
    const qc = QCS[p.qc as keyof typeof QCS];
    console.log(`  ${p.name} (${p.code}) — PIC: ${p.pic.name} <${p.pic.email}> · QC: ${qc.name}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
