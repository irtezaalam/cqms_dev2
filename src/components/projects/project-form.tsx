"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createProject } from "@/actions/projects";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

/**
 * "Each project must have a short code... Never use full project name in
 * IDs." Also collects the location-hierarchy tier LABELS — "configured
 * during the creation of every new project" — pre-filled with sensible
 * defaults so an admin who doesn't need custom terminology can just leave
 * them as-is. The actual location VALUES (specific blocks, floors, ...)
 * are added afterward via the project's /locations management page, not
 * here — entering hundreds of individual locations in a single creation
 * form isn't practical.
 */
export function ProjectForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [tier1Label, setTier1Label] = useState("Block");
  const [tier2Label, setTier2Label] = useState("Floor");
  const [tier3Label, setTier3Label] = useState("Zone");
  const [tier4Label, setTier4Label] = useState("Room");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        const project = await createProject({
          name,
          code: code.toUpperCase(),
          description,
          locationTier1Label: tier1Label,
          locationTier2Label: tier2Label,
          locationTier3Label: tier3Label,
          locationTier4Label: tier4Label,
        });
        router.push(`/projects/${project.id}/locations`);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not create project.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label className="mb-1 block text-sm font-medium">Project name</label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Edison Desdemona" required />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Project code</label>
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="DESD"
          maxLength={10}
          required
        />
        <p className="mt-1 text-xs text-charcoal-500 dark:text-concrete-200/60">
          Used in every inspection/issue number — e.g. {code || "GVT"}-INSP-2026-001
        </p>
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Description (optional)</label>
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
      </div>

      <div className="rounded-md border border-charcoal-900/10 p-3 dark:border-white/10">
        <p className="mb-2 text-sm font-medium">Location hierarchy tier names</p>
        <p className="mb-3 text-xs text-charcoal-500 dark:text-concrete-200/60">
          Match your project&apos;s terminology — you can rename these any time later. Actual locations (specific
          blocks, floors, etc.) are added after the project is created.
        </p>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
              Tier 1
            </label>
            <Input value={tier1Label} onChange={(e) => setTier1Label(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
              Tier 2
            </label>
            <Input value={tier2Label} onChange={(e) => setTier2Label(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
              Tier 3
            </label>
            <Input value={tier3Label} onChange={(e) => setTier3Label(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-charcoal-500 dark:text-concrete-200/60">
              Tier 4
            </label>
            <Input value={tier4Label} onChange={(e) => setTier4Label(e.target.value)} />
          </div>
        </div>
      </div>

      {error && <p className="text-sm text-site-red">{error}</p>}
      <Button
        type="submit"
        disabled={
          isPending ||
          name.trim().length < 2 ||
          code.trim().length < 2 ||
          !tier1Label.trim() ||
          !tier2Label.trim() ||
          !tier3Label.trim() ||
          !tier4Label.trim()
        }
      >
        {isPending ? "Creating…" : "Create project"}
      </Button>
    </form>
  );
}
