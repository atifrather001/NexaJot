import { isTauri } from '../lib/api';
import { createMemo, createSignal, For, Show, onCleanup, createEffect, batch } from 'solid-js';
import type { App } from '../stores/app';
import { CARD_FIELDS, EMPTY_CARD, parseCard, suggestTags, tagSlug, type CardFields } from '../lib/businessCard';
import { filesFrom } from '../lib/images';
import { readCardText, scaledCanvas } from '../lib/ocr';
import { IconPlus, IconX } from './Icons';

type Step = 'capture' | 'reading' | 'review';

/**
 * "Business card" template: take a photo of a card (camera, file, paste or
 * drop), read it offline, let the user check the fields and tags, then save
 * it as a contact note.
 */
export function BusinessCardScanner(props: { app: App }) {
  return (
    <Show when={props.app.businessCardOpen()}>
      <ScannerInner app={props.app} />
    </Show>
  );
}

function ScannerInner(props: { app: App }) {
  const app = props.app;
  const [step, setStep] = createSignal<Step>('capture');
  const [error, setError] = createSignal('');
  const [progress, setProgress] = createSignal(0);
  const [status, setStatus] = createSignal('');
  const [photo, setPhoto] = createSignal<string | null>(null);
  const [rawText, setRawText] = createSignal('');
  const [fields, setFields] = createSignal<CardFields>({ ...EMPTY_CARD });
  // Tags: suggested from the fields (live), plus any the user adds; `off` holds unticked ones.
  const [customTags, setCustomTags] = createSignal<string[]>([]);
  const [off, setOff] = createSignal<Set<string>>(new Set());
  const tags = createMemo(() => [...new Set([...suggestTags(fields()), ...customTags()])]);
  const [newTag, setNewTag] = createSignal('');
  const [addToContacts, setAddToContacts] = createSignal(false);
  const [busy, setBusy] = createSignal(false);

  // Camera
  const [cameras, setCameras] = createSignal<MediaDeviceInfo[]>([]);
  const [cameraId, setCameraId] = createSignal('');
  const [stream, setStream] = createSignal<MediaStream | null>(null);
  const [cameraError, setCameraError] = createSignal('');
  let video: HTMLVideoElement | undefined;
  let fileInput: HTMLInputElement | undefined;

  function stopCamera() {
    stream()?.getTracks().forEach((t) => t.stop());
    setStream(null);
  }
  onCleanup(stopCamera);

  async function startCamera(deviceId?: string) {
    setCameraError('');
    stopCamera();
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('This computer does not offer a camera here. Choose a photo instead.');
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: deviceId ? { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } } : { width: { ideal: 1920 }, height: { ideal: 1080 }, facingMode: 'environment' },
        audio: false,
      });
      setStream(s);
      const id = s.getVideoTracks()[0]?.getSettings().deviceId ?? '';
      setCameraId(id);
      const all = await navigator.mediaDevices.enumerateDevices();
      setCameras(all.filter((d) => d.kind === 'videoinput'));
    } catch (e) {
      const name = (e as { name?: string })?.name;
      setCameraError(
        name === 'NotAllowedError'
          ? 'NexaJot is not allowed to use the camera. Allow it in your system privacy settings (Camera), or choose a photo instead.'
          : name === 'NotFoundError'
            ? 'No camera was found. On a Mac you can use your iPhone as a camera (Continuity Camera), or choose a photo instead.'
            : 'The camera could not be started. Choose a photo instead.',
      );
    }
  }

  createEffect(() => {
    const s = stream();
    if (video && s) {
      video.srcObject = s;
      void video.play().catch(() => {});
    }
  });

  async function takePhoto() {
    if (!video || !video.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = video.videoWidth;
    c.height = video.videoHeight;
    c.getContext('2d')?.drawImage(video, 0, 0);
    stopCamera();
    await read(c);
  }

  async function useFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('That file is not a photo. Choose a JPEG or PNG picture of the card.');
      return;
    }
    stopCamera();
    try {
      const c = await scaledCanvas(file, 2400);
      await read(c);
    } catch {
      setError("This photo can't be read here (HEIC photos from an iPhone may need to be exported as JPEG). Try another photo.");
      setStep('capture');
    }
  }

  async function read(source: HTMLCanvasElement) {
    batch(() => { setError(''); setStep('reading'); setProgress(0); setStatus('Getting ready…'); });
    try {
      const forOcr = await scaledCanvas(source, 2000);
      const forNote = await scaledCanvas(source, 1400);
      setPhoto(forNote.toDataURL('image/jpeg', 0.85));
      const text = await readCardText(forOcr, (p, s) => {
        setProgress(p);
        setStatus(/recogniz/i.test(s) ? 'Reading the card…' : 'Getting ready…');
      });
      const f = parseCard(text);
      batch(() => {
        setRawText(text.trim());
        setFields(f);
        setStep('review');
      });
      if (!text.trim()) setError('No text was found on the photo. Fill in the fields, or retake it closer and with more light.');
    } catch (e) {
      console.error('business card OCR', e);
      batch(() => {
        setError('The card could not be read. You can still fill in the fields by hand.');
        setStep('review');
      });
    }
  }

  function setField(key: keyof CardFields, v: string) {
    setFields((f) => ({ ...f, [key]: v }));
  }

  function toggleTag(t: string) {
    setOff((s) => {
      const n = new Set(s);
      if (n.has(t)) n.delete(t); else n.add(t);
      return n;
    });
  }

  function addTag(e: Event) {
    e.preventDefault();
    const t = tagSlug(newTag().replace(/^#/, ''));
    if (!t) return;
    batch(() => {
      if (!tags().includes(t)) setCustomTags([...customTags(), t]);
      setOff((s) => { const n = new Set(s); n.delete(t); return n; });
      setNewTag('');
    });
  }

  const close = () => { stopCamera(); app.setBusinessCardOpen(false); };

  async function save() {
    if (busy()) return;
    setBusy(true);
    try {
      const chosen = tags().filter((t) => !off().has(t));
      await app.saveContactNote(fields(), chosen, photo());
      if (addToContacts()) {
        try {
          await app.saveContactVCard(fields(), true);
        } catch (e) {
          app.fail('The contact was saved in NexaJot, but could not be added to Contacts', e);
        }
      }
      app.toast(`Saved ${fields().name || 'contact'}`, 'success');
      close();
    } catch (e) {
      app.fail('Could not save the contact', e);
    } finally {
      setBusy(false);
    }
  }

  async function byHand() {
    close();
    await app.createContactByHand();
  }

  function retake() {
    batch(() => { setPhoto(null); setRawText(''); setError(''); setStep('capture'); });
  }

  function onPaste(e: ClipboardEvent) {
    if (step() !== 'capture') return;
    const f = filesFrom(e.clipboardData).find((x) => x.type.startsWith('image/'));
    if (f) { e.preventDefault(); void useFile(f); }
  }
  document.addEventListener('paste', onPaste);
  onCleanup(() => document.removeEventListener('paste', onPaste));

  return (
    <div
      class="dialog-overlay about-overlay"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}
    >
      <div class="tpl bcard" role="dialog" aria-modal="true" aria-label="Scan a business card">
        <div class="about-titlebar">
          <span>📇 Scan a business card</span>
          <button class="icon-btn" aria-label="Close" onClick={close}><IconX /></button>
        </div>

        <Show when={step() === 'capture'}>
          <div
            class="bcard-capture"
            onDragOver={(e) => { e.preventDefault(); }}
            onDrop={(e) => { e.preventDefault(); void useFile(filesFrom(e.dataTransfer).find((f) => f.type.startsWith('image/'))); }}
          >
            <div class="bcard-camera">
              <Show
                when={stream()}
                fallback={
                  <div class="bcard-camera-empty">
                    <div class="bcard-big">📷</div>
                    <button class="btn btn-primary" onClick={() => void startCamera()}>Use camera</button>
                    <Show when={cameraError()}><div class="bcard-error">{cameraError()}</div></Show>
                  </div>
                }
              >
                <video ref={video} class="bcard-video" autoplay playsinline muted />
                <div class="bcard-guide" aria-hidden="true" />
                <div class="bcard-camera-bar">
                  <Show when={cameras().length > 1}>
                    <select class="input input-sm" value={cameraId()} onChange={(e) => void startCamera(e.currentTarget.value)} aria-label="Camera">
                      <For each={cameras()}>{(c, i) => <option value={c.deviceId}>{c.label || `Camera ${i() + 1}`}</option>}</For>
                    </select>
                  </Show>
                  <span style={{ flex: '1' }} />
                  <button class="btn btn-primary" onClick={() => void takePhoto()}>Take photo</button>
                </div>
              </Show>
            </div>
            <div class="bcard-side">
              <p>Hold the card flat, fill the frame, and use good light. NexaJot reads it on this computer; the photo never leaves it.</p>
              <button class="btn" onClick={() => fileInput?.click()}>Choose a photo…</button>
              <input ref={fileInput} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => { void useFile(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />
              <p class="text-sm text-fg-muted">or drop a photo here, or paste one (Cmd+V / Ctrl+V). Photos from your phone work too: AirDrop or email them to this computer.</p>
              <Show when={error()}><div class="bcard-error">{error()}</div></Show>
              <span style={{ flex: '1' }} />
              <button class="btn btn-ghost btn-sm" onClick={() => void byHand()}>Fill in by hand instead</button>
            </div>
          </div>
        </Show>

        <Show when={step() === 'reading'}>
          <div class="bcard-reading">
            <Show when={photo()}><img class="bcard-photo" src={photo()!} alt="The card" /></Show>
            <div class="bcard-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress() * 100)}>
              <div style={{ width: `${Math.round(progress() * 100)}%` }} />
            </div>
            <div class="text-sm text-fg-muted">{status()} {Math.round(progress() * 100)}%</div>
          </div>
        </Show>

        <Show when={step() === 'review'}>
          <div class="bcard-review">
            <div class="bcard-left">
              <Show when={photo()} fallback={<div class="bcard-camera-empty"><div class="bcard-big">📇</div></div>}>
                <img class="bcard-photo" src={photo()!} alt="The card" />
              </Show>
              <button class="btn btn-sm" onClick={retake}>Retake photo</button>
              <Show when={rawText()}>
                <details class="bcard-raw">
                  <summary>Text found on the card</summary>
                  <pre>{rawText()}</pre>
                </details>
              </Show>
            </div>
            <div class="bcard-form">
              <Show when={error()}><div class="bcard-error">{error()}</div></Show>
              <div class="bcard-grid">
                <For each={CARD_FIELDS}>
                  {(f) => (
                    <label class="bcard-field" classList={{ wide: f.key === 'address' }}>
                      <span>{f.label}</span>
                      <input
                        class="input input-sm"
                        value={fields()[f.key]}
                        onInput={(e) => setField(f.key, e.currentTarget.value)}
                      />
                    </label>
                  )}
                </For>
                <label class="bcard-field wide">
                  <span>Where you met</span>
                  <input class="input input-sm" placeholder="Event, place or who introduced you" value={fields().metAt} onInput={(e) => setField('metAt', e.currentTarget.value)} />
                </label>
                <label class="bcard-field wide">
                  <span>Notes</span>
                  <textarea class="input bcard-notes" rows={2} value={fields().notes} onInput={(e) => setField('notes', e.currentTarget.value)} />
                </label>
              </div>
              <div class="bcard-tags">
                <span class="bcard-tags-label">Tags</span>
                <For each={tags()}>
                  {(t) => (
                    <button type="button" class="bcard-tag" classList={{ on: !off().has(t) }} aria-pressed={!off().has(t)} onClick={() => toggleTag(t)}>
                      #{t}
                    </button>
                  )}
                </For>
                <form class="bcard-addtag" onSubmit={addTag}>
                  <input class="input input-sm" placeholder="Add tag" value={newTag()} onInput={(e) => setNewTag(e.currentTarget.value)} aria-label="Add a tag" />
                  <button class="icon-btn" type="submit" aria-label="Add tag"><IconPlus size={14} /></button>
                </form>
              </div>
              <div class="tpl-actions">
                <label class="bcard-check">
                  <input type="checkbox" checked={addToContacts()} onChange={(e) => setAddToContacts(e.currentTarget.checked)} />
                  {isTauri() ? "Also add to this computer's Contacts" : 'Also download a contact file (.vcf)'}
                </label>
                <span style={{ flex: '1' }} />
                <button class="btn btn-sm btn-ghost" onClick={close}>Cancel</button>
                <button class="btn btn-primary" disabled={busy()} onClick={() => void save()}>Save contact</button>
              </div>
            </div>
          </div>
        </Show>
      </div>
    </div>
  );
}
