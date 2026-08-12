"use client";

import { useEffect, useRef, useState } from "react";
import { X, Camera, RotateCcw, Check } from "lucide-react";
import { Button } from "@/components/ui/button";

interface LiveShot {
  blob: Blob;
  previewUrl: string;
}

interface LiveCameraSessionProps {
  onCapture: (blobs: Blob[]) => void;
  onClose: () => void;
  onError?: (err: Error) => void;
}

export function LiveCameraSession({
  onCapture,
  onClose,
  onError,
}: LiveCameraSessionProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [shots, setShots] = useState<LiveShot[]>([]);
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
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setIsReady(true);
      } catch (err) {
        const errObj = err instanceof Error ? err : new Error("Camera access failed");
        setError("Could not access camera. Check permissions or select photos from gallery.");
        onError?.(errObj);
      }
    }

    start();

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [onError]);

  // Cleanup Preview URLs on unmount
  useEffect(() => {
    return () => {
      shots.forEach((shot) => URL.revokeObjectURL(shot.previewUrl));
    };
  }, [shots]);

  function takeShot() {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;

    const MAX_WIDTH = 1920;
    const MAX_HEIGHT = 1080;
    let width = video.videoWidth;
    let height = video.videoHeight;

    if (width > MAX_WIDTH || height > MAX_HEIGHT) {
      const ratio = Math.min(MAX_WIDTH / width, MAX_HEIGHT / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const previewUrl = URL.createObjectURL(blob);
        setShots((prev) => [...prev, { blob, previewUrl }]);
      },
      "image/jpeg",
      0.8
    );
  }

  function removeShot(index: number) {
    setShots((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  }

  function handleDone() {
    if (shots.length > 0) {
      onCapture(shots.map((s) => s.blob));
    }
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
        <p className="text-sm font-medium text-white">
          {shots.length} photo{shots.length === 1 ? "" : "s"}
        </p>
        <div className="w-9" />
      </div>

      <div className="relative flex-1 overflow-hidden bg-black">
        {error ? (
          <div className="flex h-full items-center justify-center p-6 text-center text-sm text-white/80">
            {error}
          </div>
        ) : (
          <video ref={videoRef} playsInline muted className="h-full w-full object-contain" />
        )}
      </div>

      {shots.length > 0 && (
        <div className="flex gap-2 overflow-x-auto px-3 py-2">
          {shots.map((shot, i) => (
            <div key={i} className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={shot.previewUrl} alt={`Shot ${i + 1}`} className="h-full w-full object-cover" />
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
          onClick={() => {
            shots.forEach((s) => URL.revokeObjectURL(s.previewUrl));
            setShots([]);
          }}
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
