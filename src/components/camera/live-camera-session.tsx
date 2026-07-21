"use client";

import { useEffect, useRef, useState } from "react";
import { X, Camera, RotateCcw, Check } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * "For a hairline crack I want a wide shot AND a close-up... I have to
 * tap 'Take photo' again, round-trip to the camera app again. Two photos
 * = two separate camera launches."
 *
 * The standard <input type="file" capture="environment" multiple> launches
 * the OS's native camera app and returns to the page after every single
 * shot — that round trip is a real platform limitation (especially on
 * iOS Safari), not something fixable by changing attributes on that input.
 * The actual fix is to never leave the page: open the device camera
 * in-page via getUserMedia, show a live preview, and let the QC tap the
 * shutter repeatedly, building up a filmstrip, before tapping "Done" once.
 *
 * Falls back gracefully — see CameraCapture, which only renders this when
 * getUserMedia is actually available; everywhere else (older browsers,
 * non-HTTPS contexts, permission denied) keeps using the native file
 * input instead of breaking entirely.
 */
export function LiveCameraSession({
  onCapture,
  onClose,
}: {
  onCapture: (dataUrls: string[]) => void;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [shots, setShots] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        if (cancelled) {
          // Component unmounted while the permission prompt was open —
          // stop immediately so the camera light doesn't stay on for a
          // session nothing is using anymore.
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setIsReady(true);
      } catch {
        setError("Could not access the camera. Check permissions, or use \"Choose photo\" instead.");
      }
    }

    start();

    // Cleanup runs on every unmount path — closing normally, navigating
    // away, or an error before the user ever taps "Done". Without this,
    // the camera stays active (the device's camera-in-use indicator stays
    // lit) until the whole page unloads.
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  function takeShot() {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    setShots((prev) => [...prev, canvas.toDataURL("image/jpeg", 0.85)]);
  }

  function removeShot(index: number) {
    setShots((prev) => prev.filter((_, i) => i !== index));
  }

  function handleDone() {
    if (shots.length > 0) onCapture(shots);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-charcoal-950">
      <div className="flex items-center justify-between p-3">
        <button
          type="button"
          onClick={onClose}
          aria-label="Cancel"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white"
        >
          <X className="h-5 w-5" />
        </button>
        <p className="text-sm font-medium text-white">{shots.length} photo{shots.length === 1 ? "" : "s"}</p>
        <div className="w-9" />
      </div>

      <div className="relative flex-1 overflow-hidden bg-black">
        {error ? (
          <div className="flex h-full items-center justify-center p-6 text-center text-sm text-white/80">
            {error}
          </div>
        ) : (
          // eslint-disable-next-line jsx-a11y/media-has-caption
          <video ref={videoRef} playsInline muted className="h-full w-full object-contain" />
        )}
      </div>

      {shots.length > 0 && (
        <div className="flex gap-2 overflow-x-auto px-3 py-2">
          {shots.map((shot, i) => (
            <div key={i} className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={shot} alt={`Shot ${i + 1}`} className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => removeShot(i)}
                aria-label={`Remove shot ${i + 1}`}
                className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/70 text-white"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-center gap-8 p-5 pb-8">
        <Button variant="ghost" className="text-white hover:bg-white/10" onClick={handleDone}>
          {shots.length > 0 ? (
            <>
              <Check className="h-4 w-4" /> Done
            </>
          ) : (
            "Cancel"
          )}
        </Button>
        <button
          type="button"
          onClick={takeShot}
          disabled={!isReady || !!error}
          aria-label="Take photo"
          className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-white/20 disabled:opacity-40"
        >
          <Camera className="h-6 w-6 text-white" />
        </button>
        <button
          type="button"
          onClick={() => setShots([])}
          disabled={shots.length === 0}
          aria-label="Clear all shots"
          className="flex h-9 w-9 items-center justify-center rounded-full text-white/70 disabled:opacity-30"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
