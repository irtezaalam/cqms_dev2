import type { Canvas as FabricCanvas, FabricObject } from 'fabric';

export type ToolType =
  | 'select'
  | 'freehand'
  | 'arrow'
  | 'rectangle'
  | 'circle'
  | 'text'
  | 'pan';

export interface ImageEditorProps {
  imageSource: File | Blob | string;
  filename?: string;
  onSave: (editedFile: File) => Promise<void> | void;
  onCancel: () => void;
  maxOutputDimension?: number;
  compressionQuality?: number;
}

export interface CustomFabricCanvas extends FabricCanvas {
  isDragging?: boolean;
  lastPosX?: number;
  lastPosY?: number;
}
