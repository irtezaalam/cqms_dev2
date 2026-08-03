export interface CompressOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number; // 0.0 to 1.0
  type?: string;
}

export interface CompressResult {
  dataUrl: string;
  blob: Blob;
}

export async function compressImage(
  source: HTMLImageElement | HTMLCanvasElement | Blob | File,
  options: CompressOptions = {}
): Promise<CompressResult> {
  const {
    maxWidth = 1920,
    maxHeight = 1080,
    quality = 0.8,
    type = 'image/jpeg',
  } = options;

  let img: HTMLImageElement;

  if (source instanceof HTMLCanvasElement) {
    return canvasToOutput(source, maxWidth, maxHeight, quality, type);
  } else if (source instanceof HTMLImageElement) {
    img = source;
  } else {
    img = await loadImage(source);
  }

  let { width, height } = img;
  if (width > maxWidth || height > maxHeight) {
    const ratio = Math.min(maxWidth / width, maxHeight / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to get 2D canvas context');

  ctx.drawImage(img, 0, 0, width, height);

  return canvasToOutput(canvas, maxWidth, maxHeight, quality, type);
}

async function loadImage(file: Blob | File): Promise<HTMLImageElement> {
  let targetFile: Blob = file;

  // 1. Detect HEIC/HEIF files (common on iOS)
  const isHeic =
    file.type === 'image/heic' ||
    file.type === 'image/heif' ||
    (file instanceof File && /\.(heic|heif)$/i.test(file.name));

  if (isHeic) {
    try {
      // Dynamic import ensures heic2any only loads on client when a HEIC file is present
      const heic2any = (await import('heic2any')).default;
      const converted = await heic2any({
        blob: file,
        toType: 'image/jpeg',
        quality: 0.9,
      });

      const resultBlob = Array.isArray(converted) ? converted[0] : converted;

      if (!resultBlob) {
        throw new Error('HEIC conversion yielded no output.');
      }

      targetFile = resultBlob;
    } catch (err) {
      console.error('HEIC conversion failed:', err);
      throw new Error('Failed to convert iPhone HEIC image. Please upload a JPEG or PNG.');
    }
  }

  // 2. Load into standard HTMLImageElement
 return new Promise((resolve, reject) => {
  const img = new Image();
  const url = URL.createObjectURL(targetFile);

  const cleanup = () => URL.revokeObjectURL(url);

  img.onload = () => {
    cleanup();
    resolve(img);
  };

  img.onerror = (err) => {
    cleanup();
    console.error("Image loading failed:", err);
    reject(new Error("Invalid image file or unsupported format."));
  };

  img.src = url;
});
}

function canvasToOutput(
  canvas: HTMLCanvasElement,
  maxWidth: number,
  maxHeight: number,
  quality: number,
  type: string
): Promise<CompressResult> {
  let targetCanvas = canvas;

  if (canvas.width > maxWidth || canvas.height > maxHeight) {
    const ratio = Math.min(maxWidth / canvas.width, maxHeight / canvas.height);
    const scaledWidth = Math.round(canvas.width * ratio);
    const scaledHeight = Math.round(canvas.height * ratio);

    targetCanvas = document.createElement('canvas');
    targetCanvas.width = scaledWidth;
    targetCanvas.height = scaledHeight;
    const ctx = targetCanvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(canvas, 0, 0, scaledWidth, scaledHeight);
    }
  }

  const dataUrl = targetCanvas.toDataURL(type, quality);

  return new Promise((resolve, reject) => {
    targetCanvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to create Blob from canvas'));
          return;
        }
        resolve({ dataUrl, blob });
      },
      type,
      quality
    );
  });
}
