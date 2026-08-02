"use client";

import { useRef, useState, useEffect } from "react";
import { Camera, ImagePlus, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PhotoGallery } from "@/components/photo-gallery/photo-gallery";
import { LiveCameraSession } from "@/components/camera/live-camera-session";
import { compressImage } from "@/lib/image-comp-utility";

interface CameraCaptureProps {
  value: string[];
  onChange: (urls: string[]) => void;
  max?: number;
  projectId: string; // e.g., "GVT"
  category: string;  // e.g., "findings", "corrective-actions"
}

export function CameraCapture({
  value,
  onChange,
  max = 10,
  projectId,
  category,
}: CameraCaptureProps) {
  const libraryInputRef = useRef<HTMLInputElement>(null);
  const fallbackCameraInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [liveSessionOpen, setLiveSessionOpen] = useState(false);
  const [liveCameraSupported, setLiveCameraSupported] = useState(false);

  useEffect(() => {
    setLiveCameraSupported(
      typeof navigator !== "undefined" &&
        !!navigator.mediaDevices?.getUserMedia &&
        (window.isSecureContext ?? false)
    );
  }, []);

  // Upload compressed Blob directly to /api/upload
  async function uploadBlob(blob: Blob): Promise<string> {
    const formData = new FormData();
    formData.append("file", blob, "captured.jpg");
    formData.append("projectId", projectId);
    formData.append("category", category);

    const res = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });

    if (!res.ok) {
      throw new Error("Failed to upload photo to server.");
    }

    const data = await res.json();
    return data.url;
  }

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    setErrorMessage(null);

    try {
      const remaining = Math.max(0, max - value.length);
      const selected = Array.from(files).slice(0, remaining);

      // 1. Compress raw client-side file
      const compressedResults = await Promise.all(
        selected.map((file) =>
          compressImage(file, {
            maxWidth: 1920,
            maxHeight: 1080,
            quality: 0.8,
            type: "image/jpeg",
          })
        )
      );

      // 2. Upload compressed blobs to server
      const uploadedUrls = await Promise.all(
        compressedResults.map((result) => uploadBlob(result.blob))
      );

      onChange([...value, ...uploadedUrls]);
    } catch (error: any) {
      console.error("Image processing error:", error);
      setErrorMessage(
        error?.message || "Failed to process selected image(s). Please try again."
      );
    } finally {
      setBusy(false);
    }
  }

  function handleLiveCapture(dataUrls: string[]) {
    (async () => {
      setBusy(true);
      setErrorMessage(null);

      try {
        const remaining = Math.max(0, max - value.length);
        const selectedUrls = dataUrls.slice(0, remaining);

        // 1. Compress live frame URLs into Blobs
        const compressedResults = await Promise.all(
          selectedUrls.map(async (url) => {
            const res = await fetch(url);
            const blob = await res.blob();
            return compressImage(blob, {
              maxWidth: 1920,
              maxHeight: 1080,
              quality: 0.8,
              type: "image/jpeg",
            });
          })
        );

        // 2. Upload compressed Blobs to endpoint
        const uploadedUrls = await Promise.all(
          compressedResults.map((result) => uploadBlob(result.blob))
        );

        onChange([...value, ...uploadedUrls]);
      } catch (error: any) {
        console.error("Failed to process live camera frame:", error);
        setErrorMessage("Error capturing photo from live camera session.");
      } finally {
        setBusy(false);
      }
    })();
  }

  return (
    <div className="space-y-3">
      {errorMessage && (
        <div className="flex items-center gap-2 rounded-md bg-destructive/15 p-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="flex gap-2">
        <input
          ref={libraryInputRef}
          type="file"
          accept="image/*,.heic,.heif"
          multiple
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={fallbackCameraInputRef}
          type="file"
          accept="image/*,.heic,.heif"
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
            setErrorMessage(null);
            if (liveCameraSupported) {
              setLiveSessionOpen(true);
            } else {
              fallbackCameraInputRef.current?.click();
            }
          }}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />} Take photo
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => {
            setErrorMessage(null);
            libraryInputRef.current?.click();
          }}
        >
          <ImagePlus className="h-4 w-4" /> Choose photo
        </Button>
      </div>

      <PhotoGallery
        urls={value}
        onRemove={(i) => onChange(value.filter((_, idx) => idx !== i))}
      />

      {liveSessionOpen && (
        <LiveCameraSession
          onCapture={handleLiveCapture}
          onClose={() => setLiveSessionOpen(false)}
        />
      )}
    </div>
  );
}
