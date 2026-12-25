import { describe, expect, it } from 'vitest';
import { describeUpdate } from './updates';

describe('describeUpdate', () => {
  it('tells Mac and Windows users how to finish', () => {
    const ready = { status: 'ready', version: '0.41.0', opened: true } as const;
    expect(describeUpdate({ ...ready, mac: true }).text).toContain('drag the new one into Applications');
    expect(describeUpdate({ ...ready, mac: false }).text).toContain('follow the installer');
    expect(describeUpdate({ ...ready, opened: false, mac: true }).text).toContain('Downloads folder');
    expect(describeUpdate({ ...ready, mac: true })).toMatchObject({ action: 'quit', later: 'Later' });
  });

  it('shows progress in MB and lets the user cancel', () => {
    const d = describeUpdate({ status: 'downloading', version: '0.41.0', received: 12_400_000, total: 38_012_193 });
    expect(d.text).toBe('Downloading NexaJot 0.41.0: 12 of 38 MB');
    expect(d).toMatchObject({ button: 'Cancel', action: 'close' });
  });

  it('offers another try after a problem', () => {
    expect(describeUpdate({ status: 'error', message: 'No internet.' })).toMatchObject({ text: 'No internet.', action: 'retry', later: 'Close' });
  });
});
