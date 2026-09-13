"use client";

import { addProjectMember } from "@/actions/projects";
import { createUserAndAddToProject } from "@/actions/users";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Check, Copy } from "lucide-react";
import { useState, useTransition } from "react";

export interface ExistingUserOption {
  id: string;
  name: string;
  email: string;
}

type Role = "QC" | "PIC" | "PROJECT_MANAGER" | "ADMIN";

/**
 * Fix: this used to be a single blind email <Input> — the admin had to
 * already know a person's exact email from memory, with no way to browse
 * who exists. Now a dropdown of every user NOT already on this project
 * (getUsersNotOnProject in src/lib/queries.ts), plus a toggle into an
 * inline "create a new user" form for when the person doesn't have an
 * account yet at all — previously a fully separate trip to /admin/users
 * with no way to also add them to a project in that same step.
 */
export function AddMemberForm({
  projectId,
  existingUsers,
}: {
  projectId: string;
  existingUsers: ExistingUserOption[];
}) {
  const [mode, setMode] = useState<"existing" | "new">(
    existingUsers.length > 0 ? "existing" : "new",
  );

  return (
    <div className="space-y-3">
      {existingUsers.length > 0 && (
        <div className="flex gap-1">
          <ModeButton
            active={mode === "existing"}
            onClick={() => setMode("existing")}
            label="Add existing user"
          />
          <ModeButton
            active={mode === "new"}
            onClick={() => setMode("new")}
            label="Create new user"
          />
        </div>
      )}
      {mode === "existing" ? (
        <ExistingUserForm projectId={projectId} existingUsers={existingUsers} />
      ) : (
        <NewUserForm projectId={projectId} />
      )}
    </div>
  );
}

function ModeButton({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        active
          ? "rounded-sm bg-charcoal-900 px-2.5 py-1 text-xs font-medium text-white dark:bg-white dark:text-charcoal-900"
          : "rounded-sm bg-charcoal-900/5 px-2.5 py-1 text-xs font-medium text-charcoal-700 hover:bg-charcoal-900/10 dark:bg-white/5 dark:text-concrete-200/80 dark:hover:bg-white/10"
      }
    >
      {label}
    </button>
  );
}

function ExistingUserForm({
  projectId,
  existingUsers,
}: {
  projectId: string;
  existingUsers: ExistingUserOption[];
}) {
  const [userId, setUserId] = useState(existingUsers[0]?.id ?? "");
  const [role, setRole] = useState<Role>("PIC");
  const [trade, setTrade] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const user = existingUsers.find((u) => u.id === userId);
    if (!user) return;
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      try {
        await addProjectMember({
          projectId,
          email: user.email,
          role,
          trade: trade || undefined,
        });
        setSuccess(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not add member.");
      }
    });
  }

  if (existingUsers.length === 0) {
    return (
      <p className="text-sm text-charcoal-500 dark:text-concrete-200/60">
        Everyone with an account is already on this project — use &quot;Create
        new user&quot; to add someone new.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-2">
      <div className="flex-1">
        <label className="mb-1 block text-xs font-medium">Person</label>
        <Select value={userId} onChange={(e) => setUserId(e.target.value)}>
          {existingUsers.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name} — {u.email}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium">
          Role on this project
        </label>
        <Select value={role} onChange={(e) => setRole(e.target.value as Role)}>
          <option value="QC">QC</option>
          <option value="PIC">PIC</option>
          <option value="PROJECT_MANAGER">Project Manager</option>
          <option value="ADMIN">Admin</option>
        </Select>
      </div>
      {role === "PIC" && (
        <div>
          <label className="mb-1 block text-xs font-medium">
            Trade (optional)
          </label>
          <Input
            value={trade}
            onChange={(e) => setTrade(e.target.value)}
            placeholder="e.g. Electrical"
          />
        </div>
      )}
      <Button type="submit" size="sm" disabled={isPending}>
        {isPending ? "Adding…" : "Add to project"}
      </Button>
      {error && <p className="w-full text-sm text-site-red">{error}</p>}
      {success && !error && (
        <p className="w-full text-sm text-site-green">Added.</p>
      )}
    </form>
  );
}

function NewUserForm({ projectId }: { projectId: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("PIC");
  const [trade, setTrade] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [setupUrl, setSetupUrl] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      try {
        const result = await createUserAndAddToProject({
          name,
          email,
          role,
          projectId,
          trade: trade || undefined,
        });
        setName("");
        setEmail("");
        setTrade("");
        setSetupUrl(result.setupUrl);
        setSuccess(true);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not create and add this user.",
        );
      }
    });
  }

  const canSubmit = name.trim() && email.trim();

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-xs font-medium">Name</label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium">Email</label>
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium">
            Role on this project
          </label>
          <Select
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
          >
            <option value="QC">QC</option>
            <option value="PIC">PIC</option>
            <option value="PROJECT_MANAGER">Project Manager</option>
            <option value="ADMIN">Admin</option>
          </Select>
        </div>
      </div>
      {role === "PIC" && (
        <div>
          <label className="mb-1 block text-xs font-medium">
            Trade (optional)
          </label>
          <Input
            value={trade}
            onChange={(e) => setTrade(e.target.value)}
            placeholder="e.g. Electrical"
          />
        </div>
      )}
      {error && <p className="text-sm text-site-red">{error}</p>}
      {success && !error && setupUrl && <SetupLink url={setupUrl} />}
      <Button type="submit" size="sm" disabled={isPending || !canSubmit}>
        {isPending ? "Creating…" : "Create & add to project"}
      </Button>
    </form>
  );
}

function SetupLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
  }

  return (
    <div className="col-span-2 space-y-2 rounded-md border border-site-green/20 bg-site-green/10 p-3 text-sm text-site-green">
      <p>Created and added. Share this setup link; it expires in 24 hours.</p>
      <div className="flex gap-2">
        <Input
          readOnly
          value={url}
          className="min-w-0 bg-white text-xs dark:bg-charcoal-900"
        />
        <Button type="button" size="sm" variant="outline" onClick={copyLink}>
          {copied ? (
            <Check className="h-4 w-4" />
          ) : (
            <Copy className="h-4 w-4" />
          )}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
    </div>
  );
}
