"use client";

import { X } from "lucide-react";

/** "Photo gallery UI required." Simple responsive thumbnail grid with an optional remove action for forms still being edited. */
export function PhotoGallery({
  urls,
  onRemove,
}: {
  urls: string[];
  onRemove?: (index: number) => void;
}) {
  if (urls.length === 0) return null;

  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {urls.map((url, i) => (
        <div key={i} className="group relative aspect-square overflow-hidden rounded-md bg-charcoal-900/5 dark:bg-white/5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={`Evidence ${i + 1}`} className="h-full w-full object-cover" />
          {onRemove && (
            <button
              type="button"
              onClick={() => onRemove(i)}
              aria-label="Remove photo"
              className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-charcoal-950/70 text-white opacity-0 transition-opacity group-hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
