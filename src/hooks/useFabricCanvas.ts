"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import type {
  FabricImage,
  FabricObject,
  TPointerEvent,
  TPointerEventInfo,
} from "fabric";
import type {
  ToolType,
  CustomFabricCanvas,
} from "@/types/image-editor";
import { createArrowGroup } from "@/lib/image/canvasUtils";

export function useFabricCanvas(
  containerRef: React.RefObject<HTMLDivElement | null>,
  canvasElementRef: React.RefObject<HTMLCanvasElement | null>,
  imageSource: File | Blob | string,
  onStateChange?: () => void
) {
  const fabricRef = useRef<CustomFabricCanvas | null>(null);
  const originalImageRef = useRef<FabricImage | null>(null);

  const onStateChangeRef = useRef(onStateChange);
  onStateChangeRef.current = onStateChange;

  const [activeTool, setActiveTool] = useState<ToolType>("select");
  const [strokeColor, setStrokeColor] = useState("#ef4444");
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [hasSelection, setHasSelection] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const drawingRef = useRef<{
    startX: number;
    startY: number;
    activeObj: FabricObject | null;
  } | null>(null);

  const activeToolRef = useRef(activeTool);
  activeToolRef.current = activeTool;

  const strokeColorRef = useRef(strokeColor);
  strokeColorRef.current = strokeColor;

  const strokeWidthRef = useRef(strokeWidth);
  strokeWidthRef.current = strokeWidth;

  // Initialize Canvas & Load Image
  useEffect(() => {
    let isMounted = true;

    async function init() {
      if (!canvasElementRef.current || !containerRef.current) {
        if (isMounted) {
          setIsLoading(false);
        }

        return;
      }

      try {
        setIsLoading(true);
        setError(null);

        const { Canvas, FabricImage } = await import("fabric");

        if (!isMounted) {
          return;
        }

        const width = containerRef.current.clientWidth || 800;
        const height = containerRef.current.clientHeight || 600;

        const canvas = new Canvas(canvasElementRef.current, {
          width,
          height,
          selection: true,
          preserveObjectStacking: true,
        }) as CustomFabricCanvas;

        fabricRef.current = canvas;

        const imageUrl =
          typeof imageSource === "string"
            ? imageSource
            : URL.createObjectURL(imageSource);

        try {
          const img = await FabricImage.fromURL(imageUrl, {
            crossOrigin: "anonymous",
          });

          if (!isMounted) {
            return;
          }

          originalImageRef.current = img;

          const scale = Math.min(
            width / (img.width || 1),
            height / (img.height || 1)
          );

          canvas.setDimensions({
            width: (img.width || width) * scale,
            height: (img.height || height) * scale,
          });

          img.scale(scale);

          canvas.backgroundImage = img;
          canvas.renderAll();
        } finally {
          if (typeof imageSource !== "string") {
            URL.revokeObjectURL(imageUrl);
          }
        }

        if (!isMounted) {
          return;
        }

        canvas.on("selection:created", () => {
          setHasSelection(true);
        });

        canvas.on("selection:cleared", () => {
          setHasSelection(false);
        });

        canvas.on("object:modified", () => {
          onStateChangeRef.current?.();
        });

        canvas.on("object:added", () => {
          onStateChangeRef.current?.();
        });
      } catch (err) {
        console.error("Canvas initialization error:", err);

        if (isMounted) {
          setError("Failed to load image onto canvas.");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void init();

    return () => {
      isMounted = false;

      if (fabricRef.current) {
        fabricRef.current.dispose();
        fabricRef.current = null;
      }

      originalImageRef.current = null;
      drawingRef.current = null;
    };
  }, [imageSource, canvasElementRef, containerRef]);

  // Handle Tool Changes & Mouse Events
  useEffect(() => {
    const canvas = fabricRef.current;

    if (!canvas) {
      return;
    }

    // Freehand Brush Mode
    if (activeTool === "freehand") {
      canvas.isDrawingMode = true;

      void import("fabric").then(({ PencilBrush }) => {
        if (!canvas.freeDrawingBrush) {
          canvas.freeDrawingBrush = new PencilBrush(canvas);
        }

        canvas.freeDrawingBrush.color = strokeColor;
        canvas.freeDrawingBrush.width = strokeWidth;
      });
    } else {
      canvas.isDrawingMode = false;
    }

    canvas.selection = activeTool === "select";

    const handleDown = (
      opt: TPointerEventInfo<TPointerEvent>
    ) => {
      const tool = activeToolRef.current;

      if (tool === "select" || tool === "freehand") {
        return;
      }

      const point = canvas.getScenePoint(opt.e);

      if (tool === "pan") {
        canvas.isDragging = true;

        const event = opt.e;

        if ("clientX" in event) {
          canvas.lastPosX = event.clientX;
          canvas.lastPosY = event.clientY;
        } else {
          const touch = event.touches[0];

          if (touch) {
            canvas.lastPosX = touch.clientX;
            canvas.lastPosY = touch.clientY;
          }
        }

        return;
      }

      if (
        tool === "arrow" ||
        tool === "rectangle" ||
        tool === "circle"
      ) {
        drawingRef.current = {
          startX: point.x,
          startY: point.y,
          activeObj: null,
        };
      } else if (tool === "text") {
        void import("fabric").then(({ IText }) => {
          const text = new IText("Type text...", {
            left: point.x,
            top: point.y,
            fill: strokeColorRef.current,
            fontSize: Math.max(
              18,
              strokeWidthRef.current * 4
            ),
            fontFamily: "sans-serif",
          });

          canvas.add(text);
          canvas.setActiveObject(text);
          text.enterEditing();
          canvas.renderAll();

          setActiveTool("select");
        });
      }
    };

    const handleMove = (
      opt: TPointerEventInfo<TPointerEvent>
    ) => {
      if (
        canvas.isDragging &&
        activeToolRef.current === "pan"
      ) {
        const event = opt.e;

        let x: number;
        let y: number;

        if ("clientX" in event) {
          x = event.clientX;
          y = event.clientY;
        } else {
          const touch = event.touches[0];

          if (!touch) {
            return;
          }

          x = touch.clientX;
          y = touch.clientY;
        }

        const vpt = canvas.viewportTransform;

        if (!vpt) {
          return;
        }

        vpt[4] += x - (canvas.lastPosX ?? x);
        vpt[5] += y - (canvas.lastPosY ?? y);

        canvas.requestRenderAll();

        canvas.lastPosX = x;
        canvas.lastPosY = y;

        return;
      }

      if (!drawingRef.current) {
        return;
      }

      const point = canvas.getScenePoint(opt.e);

      const {
        startX,
        startY,
        activeObj,
      } = drawingRef.current;

      void import("fabric").then(({ Rect, Circle }) => {
        if (activeObj) {
          canvas.remove(activeObj);
        }

        let newObj: FabricObject | null = null;

        const tool = activeToolRef.current;
        const color = strokeColorRef.current;
        const width = strokeWidthRef.current;

        if (tool === "rectangle") {
          newObj = new Rect({
            left: Math.min(startX, point.x),
            top: Math.min(startY, point.y),
            width: Math.abs(point.x - startX),
            height: Math.abs(point.y - startY),
            fill: "transparent",
            stroke: color,
            strokeWidth: width,
            selectable: true,
          });
        } else if (tool === "circle") {
          newObj = new Circle({
            left: Math.min(startX, point.x),
            top: Math.min(startY, point.y),
            radius:
              Math.hypot(
                point.x - startX,
                point.y - startY
              ) / 2,
            fill: "transparent",
            stroke: color,
            strokeWidth: width,
            selectable: true,
          });
        } else if (tool === "arrow") {
          newObj = createArrowGroup(
            [startX, startY, point.x, point.y],
            color,
            width
          );
        }

        if (newObj) {
          canvas.add(newObj);

          drawingRef.current!.activeObj = newObj;

          canvas.renderAll();
        }
      });
    };

    const handleUp = () => {
      if (canvas.isDragging) {
        canvas.isDragging = false;
      }

      if (drawingRef.current?.activeObj) {
        canvas.setActiveObject(
          drawingRef.current.activeObj
        );

        drawingRef.current = null;
        setActiveTool("select");
      } else {
        drawingRef.current = null;
      }
    };

    canvas.on("mouse:down", handleDown);
    canvas.on("mouse:move", handleMove);
    canvas.on("mouse:up", handleUp);

    return () => {
      canvas.off("mouse:down", handleDown);
      canvas.off("mouse:move", handleMove);
      canvas.off("mouse:up", handleUp);
    };
  }, [activeTool, strokeColor, strokeWidth]);

  const deleteSelected = useCallback(() => {
    const canvas = fabricRef.current;

    if (!canvas) {
      return;
    }

    canvas.getActiveObjects().forEach((obj) => {
      canvas.remove(obj);
    });

    canvas.discardActiveObject();
    canvas.renderAll();
    setHasSelection(false);
  }, []);

  const resetCanvas = useCallback(() => {
    const canvas = fabricRef.current;

    if (!canvas) {
      return;
    }

    canvas.getObjects().forEach((obj) => {
      canvas.remove(obj);
    });

    canvas.discardActiveObject();
    canvas.viewportTransform = [1, 0, 0, 1, 0, 0];
    canvas.renderAll();
    setHasSelection(false);
  }, []);

  const zoom = useCallback((factor: number) => {
    const canvas = fabricRef.current;

    if (!canvas) {
      return;
    }

    let newZoom = canvas.getZoom() * factor;

    newZoom = Math.min(
      Math.max(0.5, newZoom),
      5
    );

    canvas.zoomToPoint(
      canvas.getCenterPoint(),
      newZoom
    );
  }, []);

  return {
    fabricCanvas: fabricRef.current,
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
  };
}
