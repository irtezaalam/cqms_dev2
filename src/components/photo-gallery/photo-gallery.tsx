"use client";

import { useState, useEffect, useCallback } from "react";
import { X, ChevronLeft, ChevronRight, Maximize2 } from "lucide-react";

/** "Photo gallery UI required." Simple responsive thumbnail grid with lightbox and an optional remove action for forms still being edited. */
export function PhotoGallery({
  urls,
  onRemove,
}: {
  urls: string[];
  onRemove?: (index: number) => void;
}) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const handleClose = () => setSelectedIndex(null);

  const handlePrev = useCallback(() => {
    setSelectedIndex((prev) => (prev !== null ? (prev === 0 ? urls.length - 1 : prev - 1) : null));
  }, [urls.length]);

  const handleNext = useCallback(() => {
    setSelectedIndex((prev) => (prev !== null ? (prev === urls.length - 1 ? 0 : prev + 1) : null));
  }, [urls.length]);

  // Keyboard navigation (Escape, Left, Right)
  useEffect(() => {
    if (selectedIndex === null) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") handleClose();
      if (e.key === "ArrowLeft") handlePrev();
      if (e.key === "ArrowRight") handleNext();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedIndex, handlePrev, handleNext]);

  if (urls.length === 0) return null;

  return (
    <>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {urls.map((url, i) => (
          <div
            key={i}
            className="group relative aspect-square overflow-hidden rounded-md bg-charcoal-900/5 dark:bg-white/5"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt={`Evidence ${i + 1}`}
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
            />

            {/* Click area to trigger full-screen preview */}
            <button
              type="button"
              onClick={() => setSelectedIndex(i)}
              aria-label={`View photo ${i + 1} full screen`}
              className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/25"
            >
              <Maximize2 className="h-5 w-5 text-white opacity-0 transition-opacity group-hover:opacity-100" />
            </button>

            {onRemove && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(i);
                }}
                aria-label="Remove photo"
                className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-charcoal-950/70 text-white opacity-0 transition-opacity group-hover:opacity-100 hover:bg-charcoal-950/90"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Full-screen Lightbox Modal */}
      {selectedIndex !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
          onClick={handleClose}
        >
          {/* Top Bar / Controls */}
          <div className="absolute top-4 inset-x-4 flex items-center justify-between text-white text-xs font-medium">
            <span>
              {selectedIndex + 1} / {urls.length}
            </span>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close full screen view"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Previous Image Button */}
          {urls.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handlePrev();
              }}
              aria-label="Previous photo"
              className="absolute left-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          )}

          {/* Full Image */}
          <div
            className="relative flex items-center justify-center max-h-[85vh] max-w-[90vw]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={urls[selectedIndex]}
              alt={`Evidence full view ${selectedIndex + 1}`}
              className="max-h-[85vh] max-w-[90vw] rounded-md object-contain shadow-2xl"
            />
          </div>

          {/* Next Image Button */}
          {urls.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleNext();
              }}
              aria-label="Next photo"
              className="absolute right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          )}
        </div>
      )}
    </>
  );
}
