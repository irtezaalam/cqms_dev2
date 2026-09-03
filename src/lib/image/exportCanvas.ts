import type { Canvas as FabricCanvas } from 'fabric';

export interface CanvasExportOptions {
  format?: 'png' | 'jpeg';
  quality?: number;
  filename?: string;
}

export async function exportCanvasToFile(
  fabricCanvas: FabricCanvas,
  options: CanvasExportOptions = {}
): Promise<File> {
  const { format = 'jpeg', quality = 0.95, filename = 'annotated-image.jpg' } = options;

  fabricCanvas.discardActiveObject();
  fabricCanvas.renderAll();

  const dataUrl = fabricCanvas.toDataURL({format, quality, multiplier: 1});
  const response = await fetch(dataUrl);
  const blob = await response.blob();

  return new File([blob], filename, {
    type: format === 'png' ? 'image/png' : 'image/jpeg',
    lastModified: Date.now(),
  });
}
