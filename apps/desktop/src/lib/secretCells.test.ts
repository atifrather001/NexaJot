import { describe, expect, it } from 'vitest';
import { getSchema } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { TableKit } from '@tiptap/extension-table';
import { DOMParser } from '@tiptap/pm/model';
import { findSecretCells } from './secretCells';

const schema = getSchema([StarterKit, TableKit]);
const values = (rows: string) => {
  const el = document.createElement('div');
  el.innerHTML = `<table><tbody>${rows}</tbody></table>`;
  return findSecretCells(DOMParser.fromSchema(schema).parse(el)).map((c) => c.value);
};

describe('findSecretCells', () => {
  it('returns only the key from the Secret key row', () => {
    expect(values('<tr><td>Key ID / last 4</td><td>a1b2</td></tr><tr><td>Secret key</td><td><p>&nbsp;\u200Bsk-Ab_1--x&nbsp; </p></td></tr>')).toEqual(['sk-Ab_1--x']);
  });
  it('drops the blank line around a key but keeps a multi-line key', () => {
    expect(values('<tr><td>Secret key</td><td><p>abc</p><p></p></td></tr>')).toEqual(['abc']);
    expect(values('<tr><td>Secret key</td><td><p>BEGIN</p><p>abc</p></td></tr>')).toEqual(['BEGIN\nabc']);
  });
  it('ignores an empty key', () => {
    expect(values('<tr><td>Secret key</td><td></td></tr>')).toEqual([]);
  });
});
