import type { JSONContent } from '@tiptap/core';

/** Blocos que viram um trecho de leitura cada (o resto, como listas e citações, é percorrido por dentro). */
const BLOCKS = new Set(['paragraph', 'heading']);
/** Trecho mais longo que isso é partido nas frases: o Chrome corta a fala de trechos muito longos. */
const MAX_PIECE = 180;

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

/** Parte o parágrafo longo nas frases (e a frase longa demais nas vírgulas), sem perder texto. */
export function speechPieces(paragraph: string, max = MAX_PIECE): string[] {
  if (paragraph.length <= max) {
    return [paragraph];
  }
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
    if ((current + sentence).length <= max) {
      current += sentence;
      continue;
    }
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
