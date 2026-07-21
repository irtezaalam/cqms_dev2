"use client";

import { useState, useTransition } from "react";
import type { IssueStatus, Role } from "@prisma/client";
import { verifyIssue, closeIssue, reopenIssue, requestException, decideException } from "@/actions/issues";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

/**
 * Buttons shown here are a UX convenience only — hiding a button from a
 * PIC does not grant or deny anything. Every action this component calls
 * re-checks permissions and the lifecycle transition server-side
 * (src/lib/permissions.ts + src/lib/issue-lifecycle.ts) regardless of what
 * is or isn't rendered here.
 */
export function IssueActions({ issueId, status, role }: { issueId: string; status: IssueStatus; role: Role }) {
  // QC-only note: used for verification decisions and exception decisions.
  const [qcNote, setQcNote] = useState("");
  // Fix 5: the exception reason used to be hardcoded to the string
  // "Exception requested from issue detail" — the PIC never had a textarea
  // to type their actual reason, so every exception request arrived at the
  // QC with a meaningless placeholder.
  const [exceptionReason, setExceptionReason] = useState("");
  const [reopenReason, setReopenReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const isQcOrAdmin = role === "QC" || role === "ADMIN";
  const isPicOrAdmin = role === "PIC" || role === "ADMIN";

  function run(action: () => Promise<unknown>) {
    setError(null);
    startTransition(async () => {
      try {
        await action();
        setQcNote("");
        setExceptionReason("");
        setReopenReason("");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Action failed.");
      }
    });
  }

  const rows: React.ReactNode[] = [];

  if (status === "PENDING_VERIFICATION" && isQcOrAdmin) {
    rows.push(
      <div key="verify" className="space-y-2">
        <p className="text-sm font-medium">Verify corrective action</p>
        <Textarea
          value={qcNote}
          onChange={(e) => setQcNote(e.target.value)}
          placeholder="Add a note for the PIC (required when rejecting)"
          rows={2}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            onClick={() => run(() => verifyIssue({ issueId, decision: "APPROVE", note: qcNote }))}
            disabled={isPending}
          >
            Approve & close
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => run(() => verifyIssue({ issueId, decision: "REQUEST_INFO", note: qcNote }))}
            disabled={isPending || !qcNote.trim()}
          >
            Request more info
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => run(() => verifyIssue({ issueId, decision: "REJECT", note: qcNote }))}
            disabled={isPending || !qcNote.trim()}
          >
            Reject
          </Button>
        </div>
        {!qcNote.trim() && (
          <p className="text-xs text-charcoal-500 dark:text-concrete-200/60">
            A note is required when rejecting or requesting more information — the PIC sees it alongside their submission.
          </p>
        )}
      </div>
    );
  }

  if (
    ["OPEN", "IN_PROGRESS", "REOPENED", "EXCEPTION_REJECTED"].includes(status) &&
    (isPicOrAdmin || isQcOrAdmin)
  ) {
    rows.push(
      <div key="exception" className="space-y-2">
        <p className="text-sm font-medium">Request exception</p>
        <Textarea
          value={exceptionReason}
          onChange={(e) => setExceptionReason(e.target.value)}
          placeholder="Why is an exception needed? The QC will see this when deciding."
          rows={2}
        />
        <Button
          size="sm"
          variant="outline"
          onClick={() => run(() => requestException({ issueId, reason: exceptionReason }))}
          disabled={isPending || exceptionReason.trim().length < 3}
        >
          Submit exception request
        </Button>
      </div>
    );
  }

  if (status === "EXCEPTION_REQUESTED" && isQcOrAdmin) {
    rows.push(
      <div key="exception-decision" className="space-y-2">
        <p className="text-sm font-medium">Exception decision</p>
        <Textarea
          value={qcNote}
          onChange={(e) => setQcNote(e.target.value)}
          placeholder="Note to include with your decision (optional)"
          rows={2}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            onClick={() => run(() => decideException({ issueId, approve: true, note: qcNote }))}
            disabled={isPending}
          >
            Approve exception
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => run(() => decideException({ issueId, approve: false, note: qcNote }))}
            disabled={isPending}
          >
            Reject exception
          </Button>
        </div>
      </div>
    );
  }

  if (status === "EXCEPTION_APPROVED" && isQcOrAdmin) {
    rows.push(
      <Button key="close" size="sm" onClick={() => run(() => closeIssue({ issueId }))} disabled={isPending}>
        Close issue
      </Button>
    );
  }

  if (status === "CLOSED" && isQcOrAdmin) {
    rows.push(
      <div key="reopen" className="space-y-2">
        <Textarea
          value={reopenReason}
          onChange={(e) => setReopenReason(e.target.value)}
          placeholder="Why is this issue being reopened?"
          rows={2}
        />
        <Button
          size="sm"
          variant="outline"
          onClick={() => run(() => reopenIssue({ issueId, reason: reopenReason || "Reopened" }))}
          disabled={isPending}
        >
          Reopen issue
        </Button>
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <p className="text-sm text-charcoal-500 dark:text-concrete-200/60">
        No actions available for your role at this stage.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {rows}
      {error && <p className="text-sm text-site-red">{error}</p>}
    </div>
  );
}
