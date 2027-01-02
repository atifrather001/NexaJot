import { createResource, createSignal, Show } from 'solid-js';
import type { App } from '../stores/app';
import { asset, isTauri } from '../lib/api';
import { IconCopy, IconX } from './Icons';

const REPO = 'https://github.com/atifrather001/jotly';

const IconGlobe = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18" />
  </svg>
);
const IconBug = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="8" y="7" width="8" height="12" rx="4" /><path d="M9.5 7a2.5 2.5 0 015 0M4 11h4M16 11h4M4 17h4M16 17h4M5 6l3 2M19 6l-3 2M12 11v8" />
  </svg>
);
const IconFile = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5M9 13h7M9 17h5" />
  </svg>
);

/** "About NexaJot" window, opened from Settings or by clicking the logo. */
export function AboutDialog(props: { app: App }) {
  const app = props.app;
  const [info] = createResource(() => app.aboutOpen() || undefined, () => app.appInfo());
  const [licenses, setLicenses] = createSignal<string | null>(null);
  const [copied, setCopied] = createSignal(false);

  const versionText = () => {
    const i = info();
    if (!i) return '';
    const arch = i.arch === 'x86_64' ? 'x64' : i.arch === 'aarch64' ? 'arm64' : i.arch;
    return [
      `NexaJot ${i.version}`,
      ...(i.tauri ? [`Tauri ${i.tauri}${i.webview ? ` · WebView ${i.webview}` : ''}`] : []),
      `${i.os}${arch ? ` (${arch})` : ''}`,
    ].join('\n');
  };

  async function copyInfo() {
    try {
      await navigator.clipboard.writeText(versionText());
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      app.toast('Could not copy', 'error');
    }
  }

  async function showLicenses() {
    setLicenses(await app.thirdPartyLicenses());
  }

  const close = () => {
    setLicenses(null);
    app.closeAbout();
  };

  return (
    <Show when={app.aboutOpen()}>
      <div class="dialog-overlay about-overlay" onMouseDown={(e) => e.target === e.currentTarget && close()} onKeyDown={(e) => e.key === 'Escape' && close()}>
        <div class="about" role="dialog" aria-modal="true" aria-labelledby="about-title" tabIndex={-1} ref={(el) => setTimeout(() => el.focus())}>
          <div class="about-titlebar">
            <Show when={licenses() !== null}><span>Third-party licenses</span></Show>
            <button class="icon-btn" aria-label="Close" onClick={close}><IconX /></button>
          </div>
          <Show
            when={licenses() === null}
            fallback={
              <div class="about-body">
                <pre class="about-licenses">{licenses()}</pre>
                <button class="btn btn-sm btn-ghost mt-3" onClick={() => setLicenses(null)}>Back</button>
              </div>
            }
          >
            <div class="about-body">
              <img class="about-logo" src={asset('jotly-logo.png')} alt="NexaJot logo" width="128" height="128" />
              <h2 id="about-title" class="about-name">NexaJot</h2>
              <div class="about-version">Version {info()?.version ?? '…'}</div>
              <div class="about-by">An App by NexaSecure Cloud and AI</div>
              <p class="about-desc">
                <Show
                  when={isTauri()}
                  fallback="A private notes app. This is the web version: your notes are stored in this browser only and are never uploaded. The Mac and Windows apps add cloud backup, shared notebooks and the web clipper."
                >
                  A private, local-first notes app for Windows and macOS. Write rich notes with checklists, tables and
                  Markdown, organize them in notebooks and #tags, lock sensitive notes with encryption, and back up to
                  OneDrive, iCloud Drive, Google Drive or Dropbox.
                </Show>
              </p>
              <div class="about-actions">
                <button class="btn btn-ghost about-btn" onClick={() => app.openProjectUrl(REPO)}><IconGlobe /> GitHub</button>
                <button class="btn btn-ghost about-btn" onClick={() => app.openProjectUrl(`${REPO}/issues/new`)}><IconBug /> Report issue</button>
                <button class="btn btn-ghost about-btn" onClick={showLicenses}><IconFile /> Licenses</button>
              </div>
              <button class="btn btn-ghost about-btn about-update" onClick={() => app.checkForUpdates()}>Check for Updates</button>
              <pre class="about-info">{versionText()}</pre>
              <button class="about-copy" onClick={copyInfo}><IconCopy /> {copied() ? 'Copied' : 'Copy version info'}</button>
              <div class="about-footer">
                <div>© 2026 NexaSecure Cloud and AI</div>
                <div>
                  Free and open source under the MIT License.{' '}
                  <a href="#" onClick={(e) => { e.preventDefault(); app.openProjectUrl(REPO); }}>Source ↗</a>
                </div>
                <div>Includes {isTauri() ? 'Tauri, SolidJS, Tiptap, SQLite' : 'SolidJS, Tiptap'} and other open-source software.</div>
              </div>
            </div>
          </Show>
        </div>
      </div>
    </Show>
  );
}
