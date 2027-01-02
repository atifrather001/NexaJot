import { cpSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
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

const tauriConf = JSON.parse(readFileSync(join(here, 'src-tauri/tauri.conf.json'), 'utf8')) as { version: string };

/**
 * `npm run build:web`: the version that runs in a browser, written to docs/app
 * so GitHub Pages serves it at https://atifrather001.github.io/NexaJot/app/.
 */
function webVersion(): Plugin {
  const csp = [
    "default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'", "worker-src 'self' blob:", "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:", "font-src 'self'", "connect-src 'self' data:", "object-src 'none'", "base-uri 'none'", "form-action 'none'",
  ].join('; ');
  return {
    name: 'nexajot-web',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' }],
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: tauriConf.version }) + '\n' });
      this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: readFileSync(join(here, '../../THIRD_PARTY_LICENSES.md'), 'utf8') });
    },
  };
}

export default defineConfig(({ mode }) => {
  copyOcrAssets();
  const web = mode === 'web';
  return {
    base: web ? './' : '/',
    define: { __APP_VERSION__: JSON.stringify(tauriConf.version) },
    plugins: [solidPlugin(), ...(web ? [webVersion()] : [])],
    build: {
      target: 'esnext',
      modulePreload: { polyfill: false },
      outDir: web ? join(here, '../../docs/app') : 'dist',
      emptyOutDir: true,
      // The app, and the small Check for Updates window.
      rollupOptions: { input: [join(here, 'index.html'), ...(web ? [] : [join(here, 'updates.html')])] },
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
