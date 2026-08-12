"use client";

import { useRef, useState, useEffect } from "react";
import { Camera, ImagePlus, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PhotoGallery } from "@/components/photo-gallery/photo-gallery";
import { LiveCameraSession } from "@/components/camera/live-camera-session";
import { ImageEditorModal } from "@/components/image-editor/ImageEditorModal";
import { compressImage } from "@/lib/image-comp-utility";

interface CameraCaptureProps {
  value: string[];
  onChange: (urls: string[]) => void;
  max?: number;
  projectId: string;
  category: string;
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

  // Queue state for multi-photo editing workflow
  const [editQueue, setEditQueue] = useState<Blob[]>([]);
  const [currentEditIndex, setCurrentEditIndex] = useState<number | null>(null);
  const [processedBlobs, setProcessedBlobs] = useState<Blob[]>([]);

  useEffect(() => {
    setLiveCameraSupported(
      typeof navigator !== "undefined" &&
        !!navigator.mediaDevices?.getUserMedia &&
        (window.isSecureContext ?? false)
    );
  }, []);

  // Upload compressed Blob directly to server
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

  // Stage selected photos into the editing queue
  async function stageFilesForEditing(rawSources: (File | Blob)[]) {
    if (!rawSources || rawSources.length === 0) return;
    setBusy(true);
    setErrorMessage(null);

    try {
      const remainingSlots = Math.max(0, max - value.length);
      const selectedSources = rawSources.slice(0, remainingSlots);

      // Pre-process HEIC / oversized images to standardized Blobs before opening editor
      const preparedBlobs = await Promise.all(
        selectedSources.map(async (src) => {
          const res = await compressImage(src, {
            maxWidth: 2560,
            maxHeight: 1440,
            quality: 0.9,
            type: "image/jpeg",
          });
          return res.blob;
        })
      );

      setEditQueue(preparedBlobs);
      setProcessedBlobs([]);
      setCurrentEditIndex(0); // Start editing first photo in queue
    } catch (error: unknown) {
      console.error("Error staging images for editor:", error);
      setErrorMessage(
        error instanceof Error ? error.message : "Failed to load selected photo(s) into editor."
      );
    } finally {
      setBusy(false);
    }
  }

  // Called when the user clicks "Save" inside ImageEditorModal
  async function handleEditorSave(editedBlob: Blob) {
    if (currentEditIndex === null) return;

    const updatedProcessed = [...processedBlobs, editedBlob];
    setProcessedBlobs(updatedProcessed);

    const nextIndex = currentEditIndex + 1;

    if (nextIndex < editQueue.length) {
      // Advance to next photo in queue
      setCurrentEditIndex(nextIndex);
    } else {
      // Queue finished -> close editor and upload all edited photos
      setCurrentEditIndex(null);
      setEditQueue([]);
      await uploadProcessedBatch(updatedProcessed);
    }
  }

  // Called if user cancels the editor modal mid-queue
  async function handleEditorCancel() {
    setCurrentEditIndex(null);
    setEditQueue([]);

    // Option: Upload any photos that were already saved before cancelling
    if (processedBlobs.length > 0) {
      await uploadProcessedBatch(processedBlobs);
    } else {
      setProcessedBlobs([]);
    }
  }

  // Final stage: Compress edited outputs to web size and push to backend
  async function uploadProcessedBatch(blobs: Blob[]) {
    setBusy(true);
    setErrorMessage(null);

    try {
      const compressedResults = await Promise.all(
        blobs.map((blob) =>
          compressImage(blob, {
            maxWidth: 1920,
            maxHeight: 1080,
            quality: 0.8,
            type: "image/jpeg",
          })
        )
      );

      const uploadedUrls = await Promise.all(
        compressedResults.map((result) => uploadBlob(result.blob))
      );

      onChange([...value, ...uploadedUrls]);
    } catch (error: unknown) {
      console.error("Batch upload error:", error);
      setErrorMessage("Failed to upload edited photo(s). Please try again.");
    } finally {
      setBusy(false);
      setProcessedBlobs([]);
    }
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
        {/* File gallery picker */}
        <input
          ref={libraryInputRef}
          type="file"
          accept="image/*,.heic,.heif"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) {
              stageFilesForEditing(Array.from(e.target.files));
            }
            e.target.value = "";
          }}
        />

        {/* Fallback browser camera capture */}
        <input
          ref={fallbackCameraInputRef}
          type="file"
          accept="image/*,.heic,.heif"
          capture="environment"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) {
              stageFilesForEditing(Array.from(e.target.files));
            }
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
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Camera className="h-4 w-4" />
          )}{" "}
          Take photo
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

      {/* Live Stream Camera Session Modal */}
      {liveSessionOpen && (
        <LiveCameraSession
          onCapture={(blobs) => {
            setLiveSessionOpen(false);
            stageFilesForEditing(blobs);
          }}
          onClose={() => setLiveSessionOpen(false)}
        />
      )}

      {/* Embedded Image Editor Modal Queue */}
      {currentEditIndex !== null && editQueue[currentEditIndex] && (
          <ImageEditorModal
            imageSource={editQueue[currentEditIndex]}
            filename={`photo-${currentEditIndex + 1}.jpg`}
            onSave={async (editedFile: File) => {
              await handleEditorSave(editedFile);
            }}
            onCancel={handleEditorCancel}
          />
      )}
    </div>
  );
}
