"use client";

import { useRef, useState, useEffect } from "react";
import { Camera, ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PhotoGallery } from "@/components/photo-gallery/photo-gallery";
import { LiveCameraSession } from "@/components/camera/live-camera-session";
import { fileToDataUrl } from "@/lib/files";

/**
 * "Camera capture is the default for evidence."
 *
 * "Take photo" opens an in-page live camera session (LiveCameraSession)
 * that supports taking several shots in one continuous session — fixing a
 * real pain point with the previous version, which used a bare
 * <input capture="environment">: that launches the OS's native camera app
 * and returns to the page after every single shot, so two photos meant two
 * full round trips. Only used when the browser actually supports
 * getUserMedia over a secure context; everywhere else (older browsers,
 * non-HTTPS, or if the live session reports an error) this falls back to
 * the original file-input behavior so capture still works, just without
 * the multi-shot improvement.
 *
 * "Choose photo" stays a plain file input — that's a deliberate gallery
 * picker, not a camera, and the native picker is the right tool for it.
 *
 * STORAGE NOTE: photos are read client-side into base64 data URLs and
 * stored directly as Attachment.url so the whole capture → evidence →
 * gallery flow works with zero extra infra. Swap this for direct-to-bucket
 * upload (S3/GCS presigned URLs) before relying on this for real evidence
 * volume — data URLs are fine for a working scaffold, not for production
 * file sizes.
 */
export function CameraCapture({
  value,
  onChange,
  max = 10,
}: {
  value: string[];
  onChange: (urls: string[]) => void;
  max?: number;
}) {
  const libraryInputRef = useRef<HTMLInputElement>(null);
  const fallbackCameraInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [liveSessionOpen, setLiveSessionOpen] = useState(false);
  const [liveCameraSupported, setLiveCameraSupported] = useState(false);

  useEffect(() => {
    // Secure-context + getUserMedia check, done once on mount rather than
    // at click time, so the button can just work or fall back without an
    // extra round of state changes when tapped.
    setLiveCameraSupported(
      typeof navigator !== "undefined" &&
        !!navigator.mediaDevices?.getUserMedia &&
        (window.isSecureContext ?? false)
    );
  }, []);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    try {
      const remaining = Math.max(0, max - value.length);
      const selected = Array.from(files).slice(0, remaining);
      const dataUrls = await Promise.all(selected.map(fileToDataUrl));
      onChange([...value, ...dataUrls]);
    } finally {
      setBusy(false);
    }
  }

  function handleLiveCapture(dataUrls: string[]) {
    const remaining = Math.max(0, max - value.length);
    onChange([...value, ...dataUrls.slice(0, remaining)]);
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input
          ref={libraryInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
        {/* Fallback only — rendered but unused unless getUserMedia is unavailable or the live session errors out. */}
        <input
          ref={fallbackCameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          multiple
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
        />

        <Button
          type="button"
          variant="primary"
          disabled={busy}
          onClick={() => {
            if (liveCameraSupported) {
              setLiveSessionOpen(true);
            } else {
              fallbackCameraInputRef.current?.click();
            }
          }}
        >
          <Camera className="h-4 w-4" /> Take photo
        </Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => libraryInputRef.current?.click()}>
          <ImagePlus className="h-4 w-4" /> Choose photo
        </Button>
      </div>
      <PhotoGallery urls={value} onRemove={(i) => onChange(value.filter((_, idx) => idx !== i))} />

      {liveSessionOpen && (
        <LiveCameraSession onCapture={handleLiveCapture} onClose={() => setLiveSessionOpen(false)} />
      )}
    </div>
  );
}
