// What the update window says for each state sent by src-tauri/src/updates.rs.

export type UpdateState =
  | { status: 'idle' | 'checking' }
  | { status: 'current'; version: string }
  | { status: 'downloading'; version: string; received: number; total: number }
  | { status: 'ready'; version: string; opened: boolean; mac: boolean }
  | { status: 'error'; message: string };

export type UpdateAction = 'close' | 'retry' | 'quit';

export interface UpdateText {
  title: string;
  text: string;
  button: string;
  action: UpdateAction;
  /** The second button, which closes the window. */
  later?: string;
}

const mb = (bytes: number) => Math.round(bytes / 1e6);

export function describeUpdate(s: UpdateState): UpdateText {
  switch (s.status) {
    case 'checking':
      return { title: 'Checking for updates…', text: '', button: 'Cancel', action: 'close' };
    case 'current':
      return { title: "You're up to date", text: `NexaJot ${s.version} is the newest version.`, button: 'OK', action: 'close' };
    case 'downloading':
      return { title: 'A new version is available', text: `Downloading NexaJot ${s.version}: ${mb(s.received)} of ${mb(s.total)} MB`, button: 'Cancel', action: 'close' };
    case 'ready': {
      const how = !s.opened
        ? "It's in your Downloads folder. Quit NexaJot, then open it from there."
        : s.mac
          ? 'Quit NexaJot, then drag the new one into Applications and choose Replace.'
          : 'Quit NexaJot, then follow the installer.';
      return { title: `NexaJot ${s.version} is ready to install`, text: `NexaJot ${s.version} is downloaded. ${how}`, button: 'Quit NexaJot', action: 'quit', later: 'Later' };
    }
    case 'error':
      return { title: "The update didn't finish", text: s.message, button: 'Try Again', action: 'retry', later: 'Close' };
    default:
      return { title: 'Check for Updates', text: '', button: 'OK', action: 'close' };
  }
}
