// Single entry point for backend calls.
//
// Inside the Tauri shell every call goes to the Rust commands via IPC.
// In a plain browser (the published web version, or `npm run dev` without
// Tauri), calls are answered by ./web/backend, which keeps the notes in this
// browser's own storage.

import { invoke as tauriInvoke } from '@tauri-apps/api/core';

export const isTauri = (): boolean =>
  typeof window !== 'undefined' && !!(window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;

export async function call<T = unknown>(cmd: string, args: Record<string, unknown> = {}): Promise<T> {
  if (isTauri()) return tauriInvoke<T>(cmd, args);
  const { webInvoke } = await import('./web/backend');
  return webInvoke(cmd, args) as Promise<T>;
}

/** Address of a file from public/, wherever the app is served from. */
export const asset = (path: string): string => import.meta.env.BASE_URL + path;

/** Human readable message from a thrown IPC error. */
export function errorMessage(e: unknown): string {
  if (typeof e === 'string') return e;
  if (e instanceof Error) return e.message;
  try {
    return JSON.stringify(e);
  } catch {
    return String(e);
  }
}
