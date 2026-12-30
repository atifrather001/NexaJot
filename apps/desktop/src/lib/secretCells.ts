import type { Node as PMNode, ResolvedPos } from '@tiptap/pm/model';

export interface SecretCell { from: number; to: number; value: string }

/** Only the key: no spaces around it, no invisible characters picked up from a web page. */
export function cleanSecret(text: string): string {
  return text.replace(/[\u200B-\u200D\u2060\uFEFF\u00AD]/g, '').replace(/\u00A0/g, ' ').trim();
}

const isSecretRow = (row: PMNode) => row.childCount >= 2 && /^secret key:?$/i.test(cleanSecret(row.child(0).textContent));

/** Is this position in the value cell of a "Secret key" row? Text there is kept exactly as typed. */
export function inSecretCell($pos: ResolvedPos): boolean {
  for (let d = $pos.depth; d > 0; d--) {
    if ($pos.node(d).type.name === 'tableRow') return $pos.index(d) === 1 && isSecretRow($pos.node(d));
  }
  return false;
}

/** The filled-in value cells of "Secret key" table rows (the API key template). */
export function findSecretCells(doc: PMNode): SecretCell[] {
  const out: SecretCell[] = [];
  doc.descendants((node, pos) => {
    if (node.isTextblock) return false;
    if (node.type.name !== 'tableRow') return true;
    if (isSecretRow(node)) {
      const cell = node.child(1);
      const value = cleanSecret(cell.textBetween(0, cell.content.size, '\n', (n) => (n.type.name === 'hardBreak' ? '\n' : '')));
      const from = pos + 1 + node.child(0).nodeSize;
      if (value) out.push({ from, to: from + cell.nodeSize, value });
    }
    return false;
  });
  return out;
}
