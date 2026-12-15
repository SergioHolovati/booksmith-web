import { Editor } from '@tiptap/core';

import { manuscriptExtensions } from '../schema/manuscript-extensions';
import { applyPunctuation, dictatedParagraphs, wordCount } from './dictation-punctuation';

function editorWith(paragraphs: { id: string; content: object[] }[]): Editor {
  return new Editor({
    extensions: manuscriptExtensions(''),
    content: { type: 'doc', content: paragraphs.map((p) => ({ type: 'paragraph', attrs: { id: p.id }, content: p.content })) },
  });
}

describe('pontuação do ditado', () => {
  it('pega só os parágrafos ditados, de texto puro, na ordem do capítulo', () => {
    const editor = editorWith([
      { id: 'b_1', content: [{ type: 'text', text: 'escrito antes' }] },
      { id: 'b_2', content: [{ type: 'text', text: 'lia subiu a escada devagar' }] },
      { id: 'b_3', content: [{ type: 'text', text: 'falou com ' }, { type: 'mention', attrs: { id: 'x', kind: 'character', label: 'Tomás' } }] },
      { id: 'b_4', content: [{ type: 'text', text: 'viu o mar' }] },
    ]);
    const found = dictatedParagraphs(editor.state.doc, new Set(['b_4', 'b_2', 'b_3']));
    expect(found).toEqual([
      { id: 'b_2', text: 'lia subiu a escada devagar' },
      { id: 'b_4', text: 'viu o mar' },
    ]);
    expect(wordCount(found)).toBe(8);
    editor.destroy();
  });

  it('aplica o aceito mantendo o negrito e pula o que o autor mudou depois', () => {
    const editor = editorWith([
      { id: 'b_1', content: [{ type: 'text', text: 'lia subiu ' }, { type: 'text', text: 'devagar', marks: [{ type: 'bold' }] }, { type: 'text', text: ' viu o mar' }] },
      { id: 'b_2', content: [{ type: 'text', text: 'texto mudado pelo autor' }] },
    ]);
    const changed = applyPunctuation(editor, [
      { id: 'b_1', before: 'lia subiu devagar viu o mar', after: 'Lia subiu devagar. Viu o mar.' },
      { id: 'b_2', before: 'texto como estava', after: 'Texto como estava.' },
    ]);
    expect(changed).toBe(1);
    const first = editor.getJSON().content![0];
    expect(editor.state.doc.child(0).textContent).toBe('Lia subiu devagar. Viu o mar.');
    expect(JSON.stringify(first)).toContain('"bold"');
    expect(editor.state.doc.child(1).textContent).toBe('texto mudado pelo autor');
    editor.destroy();
  });
});
