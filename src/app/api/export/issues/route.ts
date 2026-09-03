import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth/auth";
import { prisma } from "@/lib/prisma";
import { getUserProjects } from "@/lib/queries";
import { resolveLocationBreadcrumb } from "@/lib/location-tree";

/**
 * "I want to screenshot this for a board deck, or pull a CSV for finance.
 * There's no export anywhere." — there wasn't, anywhere in the app. This
 * is the fix: a real downloadable export, not a file generated for this
 * conversation. Hit directly from the browser via a plain <a href="...">
 * (see the "Export CSV" link on the management dashboard) — no client JS
 * needed, the browser handles the download from the Content-Disposition
 * header below.
 *
 * Restricted to PROJECT_MANAGER and ADMIN — the same roles who can see
 * the Management Dashboard this is linked from. Optionally scoped to one
 * project via ?projectId=; otherwise exports every project the caller can
 * see (respecting getUserProjects, so a PM only ever exports their own
 * projects, never the whole org).
 */

function escapeCsvField(value: string): string {
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function toCsvRow(fields: (string | number | null)[]): string {
  return fields.map((f) => escapeCsvField(f === null ? "" : String(f))).join(",");
}

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  if (session.user.role !== "PROJECT_MANAGER" && session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const requestedProjectId = request.nextUrl.searchParams.get("projectId");
  const accessibleProjects = await getUserProjects(session.user.id, session.user.role);
  const accessibleIds = new Set(accessibleProjects.map((p) => p.id));

  let projectIds: string[];
  if (requestedProjectId) {
    // Confirm the caller can actually see this project rather than trusting
    // the query param — same principle as requireProjectAccess elsewhere.
    if (!accessibleIds.has(requestedProjectId)) {
      return NextResponse.json({ error: "Not authorized for this project" }, { status: 403 });
    }
    projectIds = [requestedProjectId];
  } else {
    projectIds = Array.from(accessibleIds);
  }

  const issues = await prisma.issue.findMany({
    where: { projectId: { in: projectIds } },
    include: {
      project: { select: { name: true, code: true } },
      assignedPic: { select: { name: true } },
      // Same fixed-depth pattern as locationNodeWithAncestors in
      // src/lib/queries.ts — safe because tier depth is a hard constant.
      locationNode: { include: { parent: { include: { parent: { include: { parent: true } } } } } },
    },
    orderBy: { createdAt: "desc" },
  });

  const header = toCsvRow([
    "Issue Number",
    "Project",
    "Category",
    "Severity",
    "Status",
    "Tier 1",
    "Tier 2",
    "Tier 3",
    "Tier 4",
    "Location Detail",
    "Assigned PIC",
    "Due Date",
    "Created At",
    "Closed At",
  ]);

  const rows = issues.map((issue) => {
    // Split into individual tier columns rather than one combined
    // breadcrumb string — more useful for filtering/pivoting by a
    // specific level (e.g. "all issues on Floor 3") in a spreadsheet than
    // a single squashed "Block A / Floor 3 / Zone B" string would be.
    const chain = resolveLocationBreadcrumb(issue.locationNode);
    const tierName = (tier: number) => chain.find((n) => n.tier === tier)?.name ?? "";

    return toCsvRow([
      issue.number,
      issue.project.name,
      issue.category,
      issue.severity ?? "Needs triage",
      issue.status,
      tierName(1),
      tierName(2),
      tierName(3),
      tierName(4),
      issue.locationDetail ?? "",
      issue.assignedPic?.name ?? "Unassigned",
      issue.dueDate ? issue.dueDate.toISOString().slice(0, 10) : "",
      issue.createdAt.toISOString().slice(0, 10),
      issue.closedAt ? issue.closedAt.toISOString().slice(0, 10) : "",
    ]);
  });

  const csv = [header, ...rows].join("\n");
  const filename = requestedProjectId
    ? `issues-${accessibleProjects.find((p) => p.id === requestedProjectId)?.code ?? requestedProjectId}.csv`
    : "issues-all-projects.csv";

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
