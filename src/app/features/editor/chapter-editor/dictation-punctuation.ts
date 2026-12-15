import type { Editor } from '@tiptap/core';
import type { Node as PmNode } from '@tiptap/pm/model';

import { applyFix } from '../chapter-review/apply-fix';

/** Um parágrafo que veio do ditado: o id do bloco e o texto como estava ao parar. */
export interface DictatedParagraph {
  id: string;
  text: string;
}

/** O antes e o depois de um parágrafo pontuado pela IA. */
export interface PunctuationFix {
  id: string;
  before: string;
  after: string;
}

/** Quantas palavras o ditado precisa ter para valer pedir a pontuação. */
export const MIN_DICTATED_WORDS = 4;

/**
 * Os parágrafos do ditado, na ordem do capítulo. Só parágrafos de texto puro (com menção ou imagem dentro, a troca
 * do texto inteiro apagaria o que não é texto) e não vazios.
 */
export function dictatedParagraphs(doc: PmNode, ids: ReadonlySet<string>): DictatedParagraph[] {
  const out: DictatedParagraph[] = [];
  doc.descendants((node) => {
    if (node.type.name !== 'paragraph') {
      return true;
    }
    const id = node.attrs['id'] as string | undefined;
    let onlyText = true;
    node.forEach((child) => {
      if (!child.isText) {
        onlyText = false;
      }
    });
    if (id && ids.has(id) && onlyText && node.textContent.trim()) {
      out.push({ id, text: node.textContent });
    }
    return false;
  });
  return out;
}

export function wordCount(paragraphs: DictatedParagraph[]): number {
  return paragraphs.reduce((sum, p) => sum + (p.text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0), 0);
}

/**
 * Aplica os parágrafos aceitos mexendo só no que mudou (vírgulas, pontos, maiúsculas): negrito e itálico do
 * parágrafo ficam. Um parágrafo que o autor mudou depois (texto diferente do "antes") fica como está. Devolve
 * quantos trocou.
 */
export function applyPunctuation(editor: Editor, fixes: PunctuationFix[]): number {
  let changed = 0;
  for (const fix of fixes) {
    if (applyFix(editor, fix.before, fix.after, fix.id)) {
      changed++;
    }
  }
  return changed;
}
