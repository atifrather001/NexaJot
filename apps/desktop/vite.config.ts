import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import solidPlugin from 'vite-plugin-solid';

const here = dirname(fileURLToPath(import.meta.url));

/**
 * The business-card scanner reads text with Tesseract (WebAssembly), fully
 * offline: its worker, engine and English model are copied into public/ocr
 * (git-ignored) so they ship inside the app and nothing is fetched from the web.
 */
function copyOcrAssets() {
  const nm = join(here, 'node_modules');
  const out = join(here, 'public', 'ocr');
  const files: [string, string][] = [
    ['tesseract.js/dist/worker.min.js', 'worker.min.js'],
    ['tesseract.js-core/tesseract-core-lstm.wasm.js', 'core/tesseract-core-lstm.wasm.js'],
    ['tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'core/tesseract-core-simd-lstm.wasm.js'],
    ['tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js', 'core/tesseract-core-relaxedsimd-lstm.wasm.js'],
    ['@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'lang/eng.traineddata.gz'],
  ];
  for (const [from, to] of files) {
    const src = join(nm, from);
    const dst = join(out, to);
    if (!existsSync(src)) throw new Error(`OCR asset missing: ${from} (run npm ci)`);
    mkdirSync(dirname(dst), { recursive: true });
    cpSync(src, dst);
  }
}

export default defineConfig(() => {
  copyOcrAssets();
  return {
    plugins: [solidPlugin()],
    build: {
      target: 'esnext',
      modulePreload: { polyfill: false },
      outDir: 'dist',
      emptyOutDir: true,
      // The app, and the small Check for Updates window.
      rollupOptions: { input: [join(here, 'index.html'), join(here, 'updates.html')] },
    },
    resolve: {
      conditions: ['browser'],
    },
    server: {
      port: 5173,
      strictPort: true,
      fs: {
        allow: ['..', '../..'],
      },
    },
  };
});
