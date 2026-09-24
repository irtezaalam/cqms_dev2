import { prisma } from "@/lib/prisma";
import type { IssueStatus } from "@prisma/client";

/**
 * Resolves a location node's full ancestor chain in ONE query via a fixed-
 * depth nested include — safe specifically because MAX_TIER is a hard
 * constant (4, see src/lib/location-tree.ts): self + 3 parent hops always
 * terminates. Shared here rather than repeated at both call sites
 * (getIssueDetail, getInspectionDetail) so the depth only needs to be
 * correct in one place.
 */
const locationNodeWithAncestors = {
  include: {
    parent: {
      include: {
        parent: {
          include: {
            parent: true,
          },
        },
      },
    },
  },
} as const;

export async function getUserProjects(userId: string, globalRole: string) {
  if (globalRole === "ADMIN") {
    return prisma.project.findMany({
      where: { isArchived: false },
      orderBy: { name: "asc" },
    });
  }
  return prisma.project.findMany({
    where: { isArchived: false, members: { some: { userId } } },
    orderBy: { name: "asc" },
  });
}

/**
 * Same as getUserProjects but includes archived projects — used by the
 * projects list page's "Show archived" toggle. Without this, an archived
 * project (see archiveProject() in src/actions/projects.ts) becomes
 * permanently invisible in the UI even though the data — and every issue
 * and inspection under it — still exists.
 */
export async function getUserProjectsIncludingArchived(
  userId: string,
  globalRole: string,
) {
  if (globalRole === "ADMIN") {
    return prisma.project.findMany({
      orderBy: [{ isArchived: "asc" }, { name: "asc" }],
    });
  }
  return prisma.project.findMany({
    where: { members: { some: { userId } } },
    orderBy: [{ isArchived: "asc" }, { name: "asc" }],
  });
}

const issueCardInclude = {
  assignedPic: { select: { name: true } },
  locationNode: locationNodeWithAncestors,
  locationProposal: {
    select: {
      tier1Name: true,
      tier2Name: true,
      tier3Name: true,
      tier4Name: true,
      status: true,
    },
  },
} as const;

export async function listIssuesForProjects(
  projectIds: string[],
  filter?: { status?: IssueStatus[] },
) {
  return prisma.issue.findMany({
    where: {
      projectId: { in: projectIds },
      ...(filter?.status ? { status: { in: filter.status } } : {}),
    },
    include: issueCardInclude,
    orderBy: { dueDate: { sort: "asc", nulls: "last" } },
  });
}

/**
 * Issues a PIC still needs to act on — OPEN / IN_PROGRESS / REOPENED /
 * EXCEPTION_REJECTED. Explicitly excludes statuses where the PIC has done
 * their part and is waiting on the QC (PENDING_VERIFICATION,
 * EXCEPTION_REQUESTED) and CLOSED.
 *
 * Fix 8: the previous version excluded only CLOSED, so issues awaiting QC
 * verification — where the PIC can do nothing — stayed on the list, mixing
 * "I need to act" with "I'm waiting," making it impossible to tell them apart.
 *
 * Fix 2: orderBy with nulls: "last" so untriaged issues (no dueDate yet)
 * sort to the bottom rather than the top — the previous ASC with no nulls
 * clause sorts NULL first in Postgres, putting unactionable untriaged issues
 * above actionable ones with real due dates. Also sorts overdue (oldest due
 * date) first within the non-null group, which matches PIC priority correctly.
 */
export async function listIssuesNeedingAction(picId: string) {
  return prisma.issue.findMany({
    where: {
      assignedPicId: picId,
      status: { in: ["OPEN", "IN_PROGRESS", "REOPENED", "EXCEPTION_REJECTED"] },
    },
    include: issueCardInclude,
    orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }],
  });
}

/** Issues where the PIC has submitted a corrective action and is waiting on QC. */
export async function listIssuesWaitingOnQc(picId: string) {
  return prisma.issue.findMany({
    where: {
      assignedPicId: picId,
      status: {
        in: [
          "PENDING_VERIFICATION",
          "EXCEPTION_REQUESTED",
          "EXCEPTION_APPROVED",
        ],
      },
    },
    include: issueCardInclude,
    orderBy: { dueDate: { sort: "asc", nulls: "last" } },
  });
}

/** Issues logged without severity/PIC/due-date yet — see triageIssue() in src/actions/issues.ts. */
export async function listIssuesNeedingTriage(projectIds: string[]) {
  return prisma.issue.findMany({
    where: {
      projectId: { in: projectIds },
      status: { not: "CLOSED" },
      OR: [{ severity: null }, { assignedPicId: null }, { dueDate: null }],
    },
    include: issueCardInclude,
    orderBy: { createdAt: "desc" },
  });
}

export async function getManagementDashboardStats(projectIds: string[]) {
  const [total, open, closed, severity, byProject, needsTriage] =
    await Promise.all([
      prisma.issue.count({ where: { projectId: { in: projectIds } } }),
      prisma.issue.count({
        where: { projectId: { in: projectIds }, status: { notIn: ["CLOSED"] } },
      }),
      prisma.issue.count({
        where: { projectId: { in: projectIds }, status: "CLOSED" },
      }),
      prisma.issue.groupBy({
        by: ["severity"],
        where: { projectId: { in: projectIds } },
        _count: { _all: true },
      }),
      prisma.issue.groupBy({
        by: ["projectId"],
        where: { projectId: { in: projectIds } },
        _count: { _all: true },
      }),
      prisma.issue.count({
        where: {
          projectId: { in: projectIds },
          OR: [{ severity: null }, { assignedPicId: null }, { dueDate: null }],
        },
      }),
    ]);

  // Fix 3: use UTC midnight so "overdue" is consistent with isOverdue() in
  // src/lib/utils.ts (which also uses UTC midnight). Using new Date() directly
  // would count issues whose due date falls sometime today as overdue.
  const todayUtcMidnight = new Date();
  todayUtcMidnight.setUTCHours(0, 0, 0, 0);

  const overdue = await prisma.issue.count({
    where: {
      projectId: { in: projectIds },
      status: { notIn: ["CLOSED"] },
      dueDate: { lt: todayUtcMidnight },
    },
  });

  const severityCounts = { CRITICAL: 0, MAJOR: 0, MINOR: 0 } as Record<
    string,
    number
  >;
  for (const row of severity) {
    if (row.severity === null) continue;
    severityCounts[row.severity] = row._count._all;
  }

  return {
    total,
    open,
    closed,
    overdue,
    needsTriage,
    severityCounts,
    byProject,
  };
}

export async function getQcDashboardStats(projectIds: string[]) {
  const [inspectionsCompleted, pendingVerification, issuesRaised, needsTriage] =
    await Promise.all([
      prisma.inspection.count({
        where: { projectId: { in: projectIds }, completedAt: { not: null } },
      }),
      prisma.issue.count({
        where: {
          projectId: { in: projectIds },
          status: "PENDING_VERIFICATION",
        },
      }),
      prisma.issue.count({ where: { projectId: { in: projectIds } } }),
      prisma.issue.count({
        where: {
          projectId: { in: projectIds },
          status: { not: "CLOSED" },
          OR: [{ severity: null }, { assignedPicId: null }, { dueDate: null }],
        },
      }),
    ]);

  return {
    inspectionsCompleted,
    pendingVerification,
    issuesRaised,
    needsTriage,
  };
}

/**
 * List inspections for the given projects that are not yet completed.
 * "Incomplete" is defined as completedAt === null.
 */
export async function listIncompleteInspections(projectIds: string[]) {
  return prisma.inspection.findMany({
    where: { projectId: { in: projectIds }, completedAt: null },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { findings: true, issues: true } } },
  });
}

/**
 * PIC dashboard stats.
 *
 * Fix 3: dueToday previously used setHours (local server time), causing
 * two bugs:
 *  a) Inconsistency with isOverdue() / formatDate() which both now use UTC.
 *  b) Double-counting: an issue "due today" that was past server-local-midnight
 *     but before the UTC equivalent was counted in both dueToday AND overdue.
 * Fixed by using UTC midnight for both boundaries, and by making "due today"
 * use a half-open interval [todayStart, todayEnd) that explicitly excludes
 * issues already in the overdue window (dueDate < todayStart).
 */
export async function getPicDashboardStats(picId: string) {
  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setUTCHours(24, 0, 0, 0);

  const [assigned, dueToday, overdue, waitingOnQc] = await Promise.all([
    prisma.issue.count({
      where: { assignedPicId: picId, status: { not: "CLOSED" } },
    }),
    prisma.issue.count({
      where: {
        assignedPicId: picId,
        status: {
          in: ["OPEN", "IN_PROGRESS", "REOPENED", "EXCEPTION_REJECTED"],
        },
        // Half-open interval: exactly today, not before, not after. Separate
        // from overdue (dueDate < todayStart), so an issue can't appear in both.
        dueDate: { gte: todayStart, lt: todayEnd },
      },
    }),
    prisma.issue.count({
      where: {
        assignedPicId: picId,
        status: {
          in: ["OPEN", "IN_PROGRESS", "REOPENED", "EXCEPTION_REJECTED"],
        },
        dueDate: { lt: todayStart },
      },
    }),
    prisma.issue.count({
      where: {
        assignedPicId: picId,
        status: {
          in: [
            "PENDING_VERIFICATION",
            "EXCEPTION_REQUESTED",
            "EXCEPTION_APPROVED",
          ],
        },
      },
    }),
  ]);

  return { assigned, dueToday, overdue, waitingOnQc };
}

export async function getIssueDetail(issueId: string) {
  return prisma.issue.findUnique({
    where: { id: issueId },
    include: {
      project: true,
      inspection: true,
      // Fix 9: include finding attachments so the PIC can see the original
      // photos of the defect the QC took during the inspection — previously
      // `finding: true` returned only scalar fields (no relations), so the
      // PIC had a text description and no photos to work from.
      finding: { include: { attachments: true } },
      locationNode: locationNodeWithAncestors,
      locationProposal: true,
      assignedPic: { select: { id: true, name: true } },
      correctiveActions: {
        orderBy: { createdAt: "desc" },
        include: { submittedBy: { select: { name: true } }, attachments: true },
      },
      comments: {
        orderBy: { createdAt: "asc" },
        include: { author: { select: { name: true } }, attachments: true },
      },
      timelineEvents: {
        orderBy: { createdAt: "asc" },
        include: { actor: { select: { name: true } } },
      },
    },
  });
}

export async function getProjectPics(projectId: string) {
  const members = await prisma.projectMember.findMany({
    where: { projectId, role: "PIC" },
    include: { user: { select: { id: true, name: true } } },
  });
  return members.map((m) => ({
    id: m.user.id,
    name: m.user.name,
    trade: m.trade,
  }));
}

export async function getInspectionDetail(inspectionId: string) {
  return prisma.inspection.findUnique({
    where: { id: inspectionId },
    include: {
      // Already ordered newest-first — findings[0], if present, IS the
      // "most recently logged finding," which is exactly the sticky
      // location default the inspection page reads from. No separate
      // "get last location" query needed.
      findings: {
        orderBy: { createdAt: "desc" },
        include: {
          attachments: true,
          locationNode: locationNodeWithAncestors,
          issue: {
            select: {
              id: true,
              number: true,
              status: true,
              severity: true,
              assignedPicId: true,
              dueDate: true,
            },
          },
        },
      },
      project: true,
    },
  });
}

/** Unread notifications for a user — capped at 20, newest first. */
export async function getUnreadNotifications(userId: string) {
  return prisma.notification.findMany({
    where: { userId, isRead: false },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
}

export async function getUnreadNotificationCount(userId: string) {
  return prisma.notification.count({ where: { userId, isRead: false } });
}

/**
 * Issue created/closed counts bucketed by week, for the "Issue trends"
 * requirement in AGENTS.md's Management Dashboard spec — flagged as an
 * unbuilt gap in two earlier rounds, and the first thing an executive
 * actually asks for ("is this better or worse than last month").
 *
 * Buckets in JS rather than a SQL date_trunc('week', ...) query: this
 * environment has no live Postgres instance to verify raw-SQL syntax
 * against, and at the scale a CQMS realistically operates at (hundreds to
 * low thousands of issues per project), fetching the window and bucketing
 * in memory is simpler and safer than a raw query I can't test.
 */
export async function getIssueTrends(projectIds: string[], weeks = 8) {
  const windowStart = new Date();
  windowStart.setUTCHours(0, 0, 0, 0);
  windowStart.setUTCDate(windowStart.getUTCDate() - weeks * 7);

  const issues = await prisma.issue.findMany({
    where: {
      projectId: { in: projectIds },
      OR: [
        { createdAt: { gte: windowStart } },
        { closedAt: { gte: windowStart } },
      ],
    },
    select: { createdAt: true, closedAt: true },
  });

  const buckets: { weekStart: string; created: number; closed: number }[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    start.setUTCDate(start.getUTCDate() - i * 7);
    buckets.push({
      weekStart: start.toISOString().slice(0, 10),
      created: 0,
      closed: 0,
    });
  }

  function bucketIndexFor(date: Date): number | null {
    const daysAgo = Math.floor(
      (Date.now() - date.getTime()) / (1000 * 60 * 60 * 24),
    );
    const weeksAgo = Math.floor(daysAgo / 7);
    const index = weeks - 1 - weeksAgo;
    return index >= 0 && index < weeks ? index : null;
  }

  for (const issue of issues) {
    const createdIndex = bucketIndexFor(issue.createdAt);
    if (createdIndex !== null) {
      const bucket = buckets[createdIndex];
      if (bucket) {
        bucket.created += 1;
      }
    }

    if (issue.closedAt) {
      const closedIndex = bucketIndexFor(issue.closedAt);
      if (closedIndex !== null) {
        const bucket = buckets[closedIndex];
        if (bucket) {
          bucket.closed += 1;
        }
      }
    }
  }

  return buckets;
}

/**
 * Open-issue workload per PIC, across every project the caller can see —
 * not scoped to one project, since the same PIC is often assigned issues
 * on several projects and an executive's real question is "how loaded is
 * this person," not "how loaded is this person on this one project."
 */
export async function getPicWorkloadRanking(projectIds: string[]) {
  const grouped = await prisma.issue.groupBy({
    by: ["assignedPicId"],
    where: {
      projectId: { in: projectIds },
      assignedPicId: { not: null },
      status: { not: "CLOSED" },
    },
    _count: { _all: true },
  });

  if (grouped.length === 0) return [];

  const picIds = grouped
    .map((g) => g.assignedPicId)
    .filter((id): id is string => id !== null);

  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);

  const [users, overdueCounts] = await Promise.all([
    prisma.user.findMany({
      where: { id: { in: picIds } },
      select: { id: true, name: true },
    }),
    prisma.issue.groupBy({
      by: ["assignedPicId"],
      where: {
        projectId: { in: projectIds },
        assignedPicId: { in: picIds },
        status: { not: "CLOSED" },
        dueDate: { lt: todayStart },
      },
      _count: { _all: true },
    }),
  ]);

  const nameById = new Map(users.map((u) => [u.id, u.name]));
  const overdueById = new Map(
    overdueCounts.map((o) => [o.assignedPicId, o._count._all]),
  );

  return grouped
    .map((g) => ({
      picId: g.assignedPicId as string,
      name: nameById.get(g.assignedPicId as string) ?? "Unknown",
      openCount: g._count._all,
      overdueCount: overdueById.get(g.assignedPicId) ?? 0,
    }))
    .sort((a, b) => b.openCount - a.openCount);
}

/**
 * Inspections completed per QC, across every project the caller can see.
 * Deliberately kept to this one clean metric rather than also trying to
 * attribute "issues raised" per QC — Issue has no direct creator field
 * (only inferable via the ISSUE_CREATED timeline event's actorId, which
 * would need an extra join for a nice-to-have number); Inspection.createdById
 * is a direct field and "who's actually walking the sites" is itself a
 * meaningful, honest signal on its own.
 */
export async function getQcActivityRanking(projectIds: string[]) {
  const grouped = await prisma.inspection.groupBy({
    by: ["createdById"],
    where: { projectId: { in: projectIds } },
    _count: { _all: true },
  });

  if (grouped.length === 0) return [];

  const userIds = grouped.map((g) => g.createdById);
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, name: true },
  });
  const nameById = new Map(users.map((u) => [u.id, u.name]));

  return grouped
    .map((g) => ({
      qcId: g.createdById,
      name: nameById.get(g.createdById) ?? "Unknown",
      inspectionCount: g._count._all,
    }))
    .sort((a, b) => b.inspectionCount - a.inspectionCount);
}

/**
 * Projects with zero QC or zero PIC members. A project staffed by neither
 * role silently never gets inspected or worked — nothing else in the UI
 * would ever surface that, since an empty project just looks quiet rather
 * than broken.
 */
export async function getUnstaffedProjects(projectIds: string[]) {
  const projects = await prisma.project.findMany({
    where: { id: { in: projectIds } },
    select: {
      id: true,
      name: true,
      code: true,
      members: { select: { role: true } },
    },
  });

  return projects
    .map((p) => ({
      id: p.id,
      name: p.name,
      code: p.code,
      hasQc: p.members.some((m) => m.role === "QC"),
      hasPic: p.members.some((m) => m.role === "PIC"),
    }))
    .filter((p) => !p.hasQc || !p.hasPic);
}

const AUDIT_LOG_PAGE_SIZE = 30;

/**
 * Paginated audit log listing — the first UI anywhere in this codebase
 * that reads from AuditLog. The table existed and a handful of actions
 * wrote to it (issue created/closed/triaged, finding edited), but nothing
 * displayed it. AGENTS.md lists audit_logs as a required table specifically
 * for defensibility; a required compliance table with no way to view it
 * defeats the point of having it.
 */
export async function listAuditLogs(options?: { page?: number }) {
  const page = Math.max(1, options?.page ?? 1);

  const [logs, totalCount] = await Promise.all([
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * AUDIT_LOG_PAGE_SIZE,
      take: AUDIT_LOG_PAGE_SIZE,
      include: { actor: { select: { name: true, email: true } } },
    }),
    prisma.auditLog.count(),
  ]);

  return { logs, totalCount, page, pageSize: AUDIT_LOG_PAGE_SIZE };
}

const USERS_PAGE_SIZE = 25;

/**
 * The full location hierarchy for one project — every node, including
 * archived ones (the admin management page needs to show and unarchive
 * them, unlike getLocationChildren() in src/actions/locations.ts, which
 * only ever returns active nodes for the QC's cascading picker). Returned
 * flat and grouped by tier client-side in the management page, rather than
 * nested, since the admin UI needs to render "all Tier 2 nodes under this
 * Tier 1" style groupings that are simpler to build from a flat list plus
 * a parentId lookup than from a deeply nested tree structure.
 */
export async function getProjectLocationTree(projectId: string) {
  return prisma.locationNode.findMany({
    where: { projectId },
    orderBy: [{ tier: "asc" }, { name: "asc" }],
  });
}

export async function getUsersWithMemberships(options?: { page?: number }) {
  const page = Math.max(1, options?.page ?? 1);

  const [users, totalCount] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * USERS_PAGE_SIZE,
      take: USERS_PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        projectMemberships: {
          select: {
            role: true,
            trade: true,
            project: { select: { id: true, name: true, code: true } },
          },
        },
      },
    }),
    prisma.user.count(),
  ]);

  return { users, totalCount, page, pageSize: USERS_PAGE_SIZE };
}

/**
 * Every user NOT already a member of the given project — the fix for
 * AddMemberForm requiring an admin to type a user's exact email from
 * memory with no way to browse. Excludes existing members entirely rather
 * than just flagging them, since re-adding an existing member belongs to
 * the "change their role" flow (still the same addProjectMember action,
 * just reached differently), not a fresh pick from this list.
 */
export async function getUsersNotOnProject(projectId: string) {
  return prisma.user.findMany({
    where: { projectMemberships: { none: { projectId } }, isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true, email: true, role: true },
  });
}
