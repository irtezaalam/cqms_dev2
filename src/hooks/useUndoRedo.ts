import { useRef, useCallback, useState } from 'react';
import type { Canvas as FabricCanvas } from 'fabric';

export function useUndoRedo(fabricCanvasRef: React.MutableRefObject<FabricCanvas | null>) {
  const historyRef = useRef<string[]>([]);
  const historyIndexRef = useRef<number>(-1);
  const isLockedRef = useRef<boolean>(false);

  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const updateFlags = useCallback(() => {
    setCanUndo(historyIndexRef.current > 0);
    setCanRedo(historyIndexRef.current < historyRef.current.length - 1);
  }, []);

  const saveState = useCallback(() => {
    const canvas = fabricCanvasRef.current;
    if (!canvas || isLockedRef.current) return;

    const json = JSON.stringify(canvas.toJSON());
    if (historyIndexRef.current < historyRef.current.length - 1) {
      historyRef.current = historyRef.current.slice(0, historyIndexRef.current + 1);
    }
    historyRef.current.push(json);
    historyIndexRef.current = historyRef.current.length - 1;
    updateFlags();
  }, [fabricCanvasRef, updateFlags]);

  const undo = useCallback(async () => {
    const canvas = fabricCanvasRef.current;
    if (!canvas || historyIndexRef.current <= 0) return;

    isLockedRef.current = true;
    historyIndexRef.current -= 1;

    const currentState = historyRef.current[historyIndexRef.current];
    if (currentState) {
    await canvas.loadFromJSON(JSON.parse(currentState));
    }

    canvas.renderAll();
    isLockedRef.current = false;
    updateFlags();
  }, [fabricCanvasRef, updateFlags]);

  const redo = useCallback(async () => {
    const canvas = fabricCanvasRef.current;
    if (!canvas || historyIndexRef.current >= historyRef.current.length - 1) return;

    isLockedRef.current = true;
    historyIndexRef.current += 1;
    const currentState = historyRef.current[historyIndexRef.current];
    if (currentState) {
      await canvas.loadFromJSON(JSON.parse(currentState));
    }
    canvas.renderAll();
    isLockedRef.current = false;
    updateFlags();
  }, [fabricCanvasRef, updateFlags]);

  const clearHistory = useCallback(() => {
    historyRef.current = [];
    historyIndexRef.current = -1;
    updateFlags();
  }, [updateFlags]);

  return { saveState, undo, redo, clearHistory, canUndo, canRedo };
}
