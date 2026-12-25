import type { JSONContent } from '@tiptap/core';

/** Blocos que viram um trecho de leitura cada (o resto, como listas e citações, é percorrido por dentro). */
const BLOCKS = new Set(['paragraph', 'heading']);
/** Frase mais longa que isso é partida nas vírgulas: o Chrome corta a fala de trechos muito longos. */
const MAX_PIECE = 200;

/** O texto de um bloco: menções pelo nome; notas de rodapé e ilustrações ficam de fora da leitura. */
function inlineText(node: JSONContent): string {
  if (node.type === 'text') {
    return node.text ?? '';
  }
  if (node.type === 'mention') {
    return String(node.attrs?.['label'] ?? '');
  }
  if (node.type === 'hardBreak') {
    return ' ';
  }
  if (node.type === 'footnote') {
    return '';
  }
  return (node.content ?? []).map(inlineText).join('');
}

/** Os parágrafos do capítulo, na ordem, só com texto (vazios saem). */
export function chapterParagraphs(content: JSONContent | null | undefined): string[] {
  const out: string[] = [];
  const walk = (node: JSONContent): void => {
    if (node.type && BLOCKS.has(node.type)) {
      const text = inlineText(node).replace(/\s+/g, ' ').trim();
      if (text) {
        out.push(text);
      }
      return;
    }
    if (node.type === 'sceneBreak') {
      return;
    }
    (node.content ?? []).forEach(walk);
  };
  if (content) {
    walk(content);
  }
  return out;
}

/**
 * Parte o parágrafo nas frases, uma fala cada (e a frase longa demais nas vírgulas), sem perder texto. Frase por
 * frase porque a voz do aparelho mal pausa no ponto dentro de uma fala; entre duas falas a pausa é certa.
 */
export function speechPieces(paragraph: string, max = MAX_PIECE): string[] {
  const sentences = paragraph.match(/[^.!?…]+[.!?…]+["'”»)]*\s*|[^.!?…]+$/gu) ?? [paragraph];
  const pieces: string[] = [];
  let current = '';
  const flush = (): void => {
    if (current.trim()) {
      pieces.push(current.trim());
    }
    current = '';
  };
  for (const sentence of sentences) {
    flush();
    if (sentence.length <= max) {
      current = sentence;
      continue;
    }
    for (const part of sentence.split(/(?<=[,;:])\s+/u)) {
      if ((current + ' ' + part).length > max) {
        flush();
      }
      current = current ? `${current} ${part}` : part;
    }
  }
  flush();
  return pieces;
}

/**
 * O trecho como a voz do aparelho lê melhor (a tela mostra o original). O travessão do diálogo vira pausa (as vozes
 * leem "travessão" ou emendam as falas), reticências viram pausa, e aspas e asteriscos saem.
 */
export function speakable(text: string): string {
  return text
    .replace(/^\s*[—–-]\s*/u, '')
    .replace(/\s*[—–]\s*/gu, ', ')
    .replace(/(?:\.{3}|…)(?=\s*$|\s+[A-ZÀ-Ý])/gu, '.')
    .replace(/\.{3}|…/gu, ',')
    .replace(/[«»“”"*_]/gu, '')
    .replace(/\s+([,.;:!?])/gu, '$1')
    .replace(/,([.!?;:])/gu, '$1')
    .replace(/^[,\s]+|,\s*$/gu, '')
    .replace(/\s{2,}/gu, ' ')
    .trim();
}
