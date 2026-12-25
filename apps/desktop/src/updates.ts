// The update window (updates.html): shows what src-tauri/src/updates.rs is doing.
import './index.css';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { describeUpdate, type UpdateAction, type UpdateState } from './lib/updates';

document.documentElement.classList.toggle('theme-light', localStorage.getItem('jotly.theme') === 'light');

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const act = (action: UpdateAction) => void invoke('updates_act', { action });

function show(state: UpdateState) {
  const view = describeUpdate(state);
  byId('title').textContent = view.title;
  byId('text').textContent = view.text;
  document.body.classList.toggle('error', state.status === 'error');

  const bar = byId<HTMLProgressElement>('progress');
  bar.hidden = state.status !== 'checking' && state.status !== 'downloading';
  if (state.status === 'downloading') {
    bar.max = state.total || 1;
    bar.value = state.received;
  } else {
    bar.removeAttribute('value');
  }

  const later = byId<HTMLButtonElement>('later');
  later.hidden = !view.later;
  later.textContent = view.later ?? '';
  later.onclick = () => act('close');
  const button = byId<HTMLButtonElement>('act');
  button.textContent = view.button;
  button.onclick = () => act(view.action);
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') act('close');
});

// Listen first, then ask, so no change is missed in between.
void listen<UpdateState>('updates-state', (e) => show(e.payload))
  .then(() => invoke<UpdateState>('updates_state'))
  .then((state) => {
    show(state);
    byId('act').focus();
  });
