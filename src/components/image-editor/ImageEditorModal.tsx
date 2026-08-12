'use client';

import React, { useRef, useState, useCallback, useEffect } from 'react';
import type { IText } from 'fabric';
import type { ImageEditorProps } from '@/types/image-editor';
import { useFabricCanvas } from '@/hooks/useFabricCanvas';
import { useUndoRedo } from '@/hooks/useUndoRedo';
import { Toolbar } from './Toolbar';
import { exportCanvasToFile } from '@/lib/image/exportCanvas';
import { compressImage } from '@/lib/image/imageCompression';

export const ImageEditorModal: React.FC<ImageEditorProps> = ({
  imageSource,
  filename = 'annotated-image.jpg',
  onSave,
  onCancel,
  maxOutputDimension = 2048,
  compressionQuality = 0.85,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasElementRef = useRef<HTMLCanvasElement>(null);
  const fabricCanvasRef = useRef<ReturnType<typeof useFabricCanvas>['fabricCanvas']>(null);

  const [isSaving, setIsSaving] = useState(false);

  const {
    saveState,
    undo,
    redo,
    clearHistory,
    canUndo,
    canRedo,
  } = useUndoRedo(fabricCanvasRef);

  const handleStateChange = useCallback(() => {
    saveState();
  }, [saveState]);

  const {
    fabricCanvas,
    activeTool,
    setActiveTool,
    strokeColor,
    setStrokeColor,
    strokeWidth,
    setStrokeWidth,
    hasSelection,
    isLoading,
    error,
    deleteSelected,
    resetCanvas,
    zoom,
  } = useFabricCanvas(
    containerRef,
    canvasElementRef,
    imageSource,
    handleStateChange,
  );

  fabricCanvasRef.current = fabricCanvas;

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const activeObj = fabricCanvas?.getActiveObject();

      if (activeObj?.type === 'i-text' && (activeObj as IText).isEditing) {
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
        redo();
        } else {
        undo();
        }
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        deleteSelected();
      } else if (e.key === 'Escape') {
        onCancel();
      }
    };

    window.addEventListener('keydown', handleKey);

    return () => {
      window.removeEventListener('keydown', handleKey);
    };
  }, [undo, redo, deleteSelected, onCancel, fabricCanvas]);

  const handleSave = async () => {
    if (!fabricCanvas || isSaving) return;

    try {
      setIsSaving(true);

      const rawFile = await exportCanvasToFile(fabricCanvas, {
        filename,
      });

      const compressedBlob = await compressImage(rawFile, {
        maxDimension: maxOutputDimension,
        quality: compressionQuality,
      });

      const finalFile = new File([compressedBlob], filename, {
        type: 'image/jpeg',
        lastModified: Date.now(),
      });

      await onSave(finalFile);
    } catch (err) {
      console.error('Export failed:', err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/80 p-4 sm:p-6 backdrop-blur-md animate-in fade-in duration-200">
      <div className="flex flex-col w-full max-w-6xl h-[88vh] bg-white dark:bg-zinc-900 rounded-2xl overflow-hidden shadow-2xl border border-zinc-200 dark:border-zinc-800">
        {/* Header Bar */}
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/20" />

            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Annotate Image
            </h3>

            <span className="text-xs text-zinc-400 dark:text-zinc-500 font-mono hidden sm:inline">
              ({filename})
            </span>
          </div>

          <button
            type="button"
            onClick={onCancel}
            className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Toolbar */}
        <Toolbar
          activeTool={activeTool}
          setActiveTool={setActiveTool}
          strokeColor={strokeColor}
          setStrokeColor={setStrokeColor}
          strokeWidth={strokeWidth}
          setStrokeWidth={setStrokeWidth}
          canUndo={canUndo}
          canRedo={canRedo}
          hasSelection={hasSelection}
          onUndo={undo}
          onRedo={redo}
          onDelete={deleteSelected}
          onReset={() => {
            resetCanvas();
            clearHistory();
          }}
          onZoomIn={() => zoom(1.2)}
          onZoomOut={() => zoom(0.8)}
        />

        {/* Canvas Workspace Area */}
        <div
          ref={containerRef}
          className="relative flex-1 bg-zinc-900/95 dark:bg-zinc-950 flex items-center justify-center overflow-hidden touch-none select-none"
        >
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:16px_16px]" />

          {isLoading && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-zinc-900/80 backdrop-blur-sm gap-3">
              <div className="w-7 h-7 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-zinc-300 font-medium text-xs tracking-wide">
                Loading workspace...
              </span>
            </div>
          )}

          {error && !isLoading && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-zinc-900/90 gap-3 p-4 text-center">
              <p className="text-rose-400 font-medium text-sm">{error}</p>

              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-xs font-semibold transition"
              >
                Close Editor
              </button>
            </div>
          )}

          <canvas
            ref={canvasElementRef}
            className="block shadow-2xl rounded-sm max-w-full max-h-full"
          />
        </div>

        {/* Modal Actions Footer */}
        <div className="flex items-center justify-between px-6 py-4 bg-white dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800">
          <div className="text-xs text-zinc-400 dark:text-zinc-500">
            Press{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400">
              Esc
            </kbd>{' '}
            to cancel
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onCancel}
              disabled={isSaving}
              className="px-4 py-2 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg font-medium text-xs transition disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={isLoading || isSaving || !!error}
              className="flex items-center gap-2 px-5 py-2 bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 font-semibold text-xs rounded-lg shadow-sm transition disabled:opacity-50"
            >
              {isSaving && (
                <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
              )}

              {isSaving ? 'Compressing & Saving...' : 'Save & Continue'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
