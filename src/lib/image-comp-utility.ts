export interface CompressOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number; // 0.0 to 1.0
  type?: string;
}

export interface CompressResult {
  blob: Blob;
  dataUrl?: string;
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

  let canvas: HTMLCanvasElement;

  if (source instanceof HTMLCanvasElement) {
    canvas = scaleCanvas(source, maxWidth, maxHeight);
  } else {
    let img: HTMLImageElement | ImageBitmap;
    if (source instanceof HTMLImageElement) {
      img = source;
    } else {
      img = await loadImageSource(source);
    }

    let width = img.width;
    let height = img.height;

    if (width > maxWidth || height > maxHeight) {
      const ratio = Math.min(maxWidth / width, maxHeight / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Failed to get 2D canvas context');

    ctx.drawImage(img, 0, 0, width, height);

    // Clean up ImageBitmap if created dynamically
    if ('close' in img && typeof img.close === 'function') {
      img.close();
    }
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to compress image into Blob.'));
          return;
        }
        resolve({ blob });
      },
      type,
      quality
    );
  });
}

function scaleCanvas(
  sourceCanvas: HTMLCanvasElement,
  maxWidth: number,
  maxHeight: number
): HTMLCanvasElement {
  if (sourceCanvas.width <= maxWidth && sourceCanvas.height <= maxHeight) {
    return sourceCanvas;
  }

  const ratio = Math.min(maxWidth / sourceCanvas.width, maxHeight / sourceCanvas.height);
  const scaledWidth = Math.round(sourceCanvas.width * ratio);
  const scaledHeight = Math.round(sourceCanvas.height * ratio);

  const scaledCanvas = document.createElement('canvas');
  scaledCanvas.width = scaledWidth;
  scaledCanvas.height = scaledHeight;

  const ctx = scaledCanvas.getContext('2d');
  if (ctx) {
    ctx.drawImage(sourceCanvas, 0, 0, scaledWidth, scaledHeight);
  }

  return scaledCanvas;
}

async function loadImageSource(file: Blob | File): Promise<HTMLImageElement | ImageBitmap> {
  let targetFile: Blob = file;

  // Detect HEIC/HEIF files (iOS photo library)
  const isHeic =
    file.type === 'image/heic' ||
    file.type === 'image/heif' ||
    (file instanceof File && /\.(heic|heif)$/i.test(file.name));

  if (isHeic) {
    try {
      const heic2any = (await import('heic2any')).default;
      const converted = await heic2any({
        blob: file,
        toType: 'image/jpeg',
        quality: 0.9,
      });

      const resultBlob = Array.isArray(converted) ? converted[0] : converted;
      if (!resultBlob) throw new Error('HEIC conversion returned empty output.');
      targetFile = resultBlob;
    } catch (err) {
      console.error('HEIC conversion failed:', err);
      throw new Error('Failed to convert iPhone HEIC photo. Please upload a JPEG or PNG.');
    }
  }

  // Use createImageBitmap when supported to automatically preserve EXIF orientation
  if (typeof createImageBitmap !== 'undefined') {
    try {
      return await createImageBitmap(targetFile, { imageOrientation: 'from-image' });
    } catch {
      // Fall back to Image element if createImageBitmap fails on specific formats
    }
  }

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
      console.error('Image loading failed:', err);
      reject(new Error('Invalid image file or unsupported format.'));
    };

    img.src = url;
  });
}
