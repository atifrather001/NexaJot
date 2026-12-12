/** Inline images in notes are stored as data URLs; keep each one at or under this size. */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

/** Image formats a webview can show inline. Others (HEIC, TIFF on Windows…) go to attachments. */
const INLINE_TYPES = /^image\/(png|jpe?g|gif|webp|bmp|svg\+xml|avif)$/i;

export function isInlineImage(file: { type: string }): boolean {
  return INLINE_TYPES.test(file.type);
}

/**
 * Files on a paste or drop. Screenshots on macOS (Cmd+Ctrl+Shift+4) and Windows
 * (Win+Shift+S, PrtScn) arrive as a single image/png item with no name.
 */
export function filesFrom(dt: DataTransfer | null): File[] {
  if (!dt) return [];
  const out: File[] = [];
  if (dt.files && dt.files.length) out.push(...Array.from(dt.files));
  else if (dt.items) {
    for (const item of Array.from(dt.items)) {
      if (item.kind !== 'file') continue;
      const f = item.getAsFile();
      if (f) out.push(f);
    }
  }
  return out;
}

/**
 * Should a paste be treated as images? Only when the clipboard holds image files
 * and no plain text: copying cells from Excel or a slide from PowerPoint also puts
 * a picture on the clipboard, and those should still paste as text/tables.
 */
export function pastedImages(dt: DataTransfer | null): File[] {
  if (!dt) return [];
  if ((dt.getData('text/plain') ?? '').trim()) return [];
  return filesFrom(dt).filter(isInlineImage);
}

/** Name for an image that came without one (clipboard screenshots). */
export function imageName(file: { name: string; type: string }, now = new Date()): string {
  if (file.name && file.name !== 'image.png') return file.name;
  const pad = (n: number) => String(n).padStart(2, '0');
  const ext = (file.type.split('/')[1] || 'png').replace('jpeg', 'jpg').replace('svg+xml', 'svg');
  return `Screenshot ${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}.${pad(now.getMinutes())}.${pad(now.getSeconds())}.${ext}`;
}

export function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error ?? new Error('Could not read the image'));
    r.readAsDataURL(blob);
  });
}

/** Bytes a data URL decodes to (close enough for the size check). */
export function dataUrlBytes(url: string): number {
  const i = url.indexOf(',');
  return Math.floor(((url.length - i - 1) * 3) / 4);
}

/**
 * Re-encode a large image (typically a Retina / 4K PNG screenshot) as JPEG so it fits
 * under MAX_IMAGE_BYTES, stepping quality and then size down. Null if it can't be made to fit.
 */
async function shrink(file: File): Promise<string | null> {
  if (/svg|gif/i.test(file.type)) return null; // vector / animated: re-encoding would ruin them
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return null;
  }
  try {
    let w = bitmap.width;
    let h = bitmap.height;
    for (let pass = 0; pass < 6; pass++) {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.fillStyle = '#fff'; // JPEG has no transparency
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(bitmap, 0, 0, w, h);
      for (const q of [0.9, 0.8]) {
        const url = canvas.toDataURL('image/jpeg', q);
        if (dataUrlBytes(url) <= MAX_IMAGE_BYTES) return url;
      }
      w = Math.round(w * 0.75);
      h = Math.round(h * 0.75);
    }
    return null;
  } finally {
    bitmap.close();
  }
}

export type PreparedImage =
  | { kind: 'inline'; src: string; alt: string; shrunk: boolean }
  | { kind: 'attach' };

/** Turn a pasted/dropped/picked image into a data URL for the note, or say it must be an attachment. */
export async function prepareImage(file: File): Promise<PreparedImage> {
  if (!isInlineImage(file)) return { kind: 'attach' };
  const alt = imageName(file);
  if (file.size <= MAX_IMAGE_BYTES) return { kind: 'inline', src: await readAsDataUrl(file), alt, shrunk: false };
  const src = await shrink(file);
  return src ? { kind: 'inline', src, alt, shrunk: true } : { kind: 'attach' };
}
