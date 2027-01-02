// Offline text recognition for card photos (Tesseract compiled to WebAssembly).
// The worker, engine and English model ship inside the app under /ocr (see
// vite.config.ts), so nothing is downloaded and no photo leaves the computer.

import type { Worker as TessWorker } from 'tesseract.js';
import { asset } from './api';

let workerPromise: Promise<TessWorker> | null = null;
let onProgress: ((p: number, status: string) => void) | null = null;

function abs(path: string): string {
  return new URL(asset(path), window.location.href).href;
}

async function getWorker(): Promise<TessWorker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker, OEM, PSM } = await import('tesseract.js');
      const w = await createWorker('eng', OEM.LSTM_ONLY, {
        workerPath: abs('ocr/worker.min.js'),
        corePath: abs('ocr/core'),
        langPath: abs('ocr/lang'),
        workerBlobURL: false,
        gzip: true,
        cacheMethod: 'none',
        logger: (m: { status: string; progress: number }) => onProgress?.(m.progress, m.status),
      });
      // Cards are short blocks of text scattered around: "sparse text" finds them all.
      await w.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT, preserve_interword_spaces: '1' });
      return w;
    })();
    workerPromise.catch(() => { workerPromise = null; });
  }
  return workerPromise;
}

/** Scale a photo so its long side is at most `max` px. */
export async function scaledCanvas(src: Blob | HTMLCanvasElement, max: number): Promise<HTMLCanvasElement> {
  let w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void;
  if (src instanceof HTMLCanvasElement) {
    w = src.width; h = src.height;
    draw = (c, cw, ch) => c.drawImage(src, 0, 0, cw, ch);
  } else {
    const bmp = await createImageBitmap(src);
    w = bmp.width; h = bmp.height;
    draw = (c, cw, ch) => c.drawImage(bmp, 0, 0, cw, ch);
  }
  const k = Math.min(1, max / Math.max(w, h));
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(w * k));
  out.height = Math.max(1, Math.round(h * k));
  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('Could not prepare the photo');
  ctx.imageSmoothingQuality = 'high';
  draw(ctx, out.width, out.height);
  return out;
}

/** Read the text on a card photo. `progress` gets 0..1 while it works. */
export async function readCardText(image: HTMLCanvasElement, progress?: (p: number, status: string) => void): Promise<string> {
  onProgress = progress ?? null;
  try {
    const w = await getWorker();
    const { data } = await w.recognize(image);
    return data.text ?? '';
  } finally {
    onProgress = null;
  }
}
