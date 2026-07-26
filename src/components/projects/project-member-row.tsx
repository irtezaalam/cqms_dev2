"use client";

import { useState, useTransition } from "react";
import { X, Pencil } from "lucide-react";
import { addProjectMember, removeProjectMember } from "@/actions/projects";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";

export interface ProjectMemberData {
  userId: string;
  name: string;
  email: string;
  role: "QC" | "PIC" | "PROJECT_MANAGER" | "ADMIN";
  trade: string | null;
}

/**
 * Fix: the member list used to be pure static text — the only way to
 * change someone's role was to already know that re-submitting
 * AddMemberForm with the same email upserts their role (nothing on the
 * page hinted this was possible), and there was no way to remove someone
 * from a project at all. Now each row has its own inline "change role"
 * (an explicit, discoverable version of the same upsert) and "remove"
 * (with a confirm, since it's not reversible the way archiving is).
 */
export function ProjectMemberRow({ projectId, member }: { projectId: string; member: ProjectMemberData }) {
  const [editing, setEditing] = useState(false);
  const [role, setRole] = useState(member.role);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleRoleChange(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        await addProjectMember({
          projectId,
          email: member.email,
          role,
          trade: member.trade ?? undefined,
        });
        setEditing(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not change role.");
      }
    });
  }

  function handleRemove() {
    if (!window.confirm(`Remove ${member.name} from this project? They'll keep their account and any issues already assigned to them, just no longer show up as a member here.`)) {
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        await removeProjectMember({ projectId, userId: member.userId });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not remove this member.");
      }
    });
  }

  if (editing) {
    return (
      <form onSubmit={handleRoleChange} className="flex items-center gap-2 py-1">
        <span className="text-sm">{member.name}</span>
        <Select value={role} onChange={(e) => setRole(e.target.value as typeof role)} className="h-8 w-auto">
          <option value="QC">QC</option>
          <option value="PIC">PIC</option>
          <option value="PROJECT_MANAGER">Project Manager</option>
          <option value="ADMIN">Admin</option>
        </Select>
        <Button type="submit" size="sm" disabled={isPending}>
          Save
        </Button>
        <button type="button" onClick={() => setEditing(false)} className="text-charcoal-500 dark:text-concrete-200/60">
          <X className="h-4 w-4" />
        </button>
      </form>
    );
  }

  return (
    <div className="flex items-center justify-between py-1">
      <div>
        <p className="text-sm font-medium">{member.name}</p>
        <p className="text-xs text-charcoal-500 dark:text-concrete-200/60">{member.email}</p>
        {error && <p className="text-xs text-site-red">{error}</p>}
      </div>
      <div className="flex items-center gap-2">
        <Badge>{member.role.replace("_", " ")}</Badge>
        <button
          type="button"
          onClick={() => setEditing(true)}
          aria-label={`Change ${member.name}'s role`}
          className="text-charcoal-500 hover:text-charcoal-700 dark:text-concrete-200/60"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleRemove}
          disabled={isPending}
          aria-label={`Remove ${member.name}`}
          className="text-charcoal-500 hover:text-site-red dark:text-concrete-200/60"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
