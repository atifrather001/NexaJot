import { describe, expect, it } from 'vitest';
import { dataUrlBytes, imageName, isInlineImage, pastedImages } from './images';

function clip(text: string, files: { name: string; type: string }[]) {
  return {
    getData: (t: string) => (t === 'text/plain' ? text : ''),
    files: Object.assign(files, { item: (i: number) => files[i] }),
    items: [],
  } as unknown as DataTransfer;
}

describe('pastedImages', () => {
  it('takes a clipboard screenshot', () => {
    expect(pastedImages(clip('', [{ name: 'image.png', type: 'image/png' }]))).toHaveLength(1);
  });
  it('leaves Excel/PowerPoint copies (text plus a picture) as text', () => {
    expect(pastedImages(clip('a\tb', [{ name: 'image.png', type: 'image/png' }]))).toHaveLength(0);
  });
  it('ignores non-image files', () => {
    expect(pastedImages(clip('', [{ name: 'a.pdf', type: 'application/pdf' }]))).toHaveLength(0);
  });
});

describe('helpers', () => {
  it('knows which images show inline', () => {
    expect(isInlineImage({ type: 'image/jpeg' })).toBe(true);
    expect(isInlineImage({ type: 'image/heic' })).toBe(false);
  });
  it('names unnamed screenshots by time', () => {
    const d = new Date(2026, 11, 12, 9, 5, 7);
    expect(imageName({ name: 'image.png', type: 'image/png' }, d)).toBe('Screenshot 2026-12-12 09.05.07.png');
    expect(imageName({ name: 'cat.jpg', type: 'image/jpeg' }, d)).toBe('cat.jpg');
  });
  it('estimates decoded data URL size', () => {
    expect(dataUrlBytes('data:image/png;base64,' + 'A'.repeat(400))).toBe(300);
  });
});
