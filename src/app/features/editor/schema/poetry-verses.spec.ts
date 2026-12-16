import { Editor } from '@tiptap/core';

import { manuscriptExtensions } from './manuscript-extensions';
import { PoetryVerses } from './poetry-verses';

function editorWith(active: boolean): Editor {
  const editor = new Editor({
    element: document.createElement('div'),
    extensions: [...manuscriptExtensions(''), PoetryVerses.configure({ active: () => active })],
  });
  editor.commands.setContent({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Mar de dentro' }] }],
  });
  editor.commands.focus('end');
  return editor;
}

function types(editor: Editor): string[] {
  return (editor.getJSON().content ?? []).map((block) =>
    (block.content ?? [])
      .map((inline: { type?: string; text?: string }) =>
        inline.type === 'hardBreak' ? '/' : inline.text,
      )
      .join(''),
  );
}

describe('versos no livro de poesia', () => {
  it('Enter muda de verso e Enter na linha vazia começa outra estrofe', () => {
    const editor = editorWith(true);

    editor.commands.keyboardShortcut('Enter');
    editor.commands.insertContent('seu barco');
    expect(types(editor)).toEqual(['Mar de dentro/seu barco']);

    editor.commands.keyboardShortcut('Enter');
    editor.commands.keyboardShortcut('Enter');
    editor.commands.insertContent('e o farol');
    expect(types(editor)).toEqual(['Mar de dentro/seu barco', 'e o farol']);
    editor.destroy();
  });

  it('fora da poesia, Enter é o de sempre (novo parágrafo)', () => {
    const editor = editorWith(false);

    editor.commands.keyboardShortcut('Enter');
    editor.commands.insertContent('seu barco');

    expect(types(editor)).toEqual(['Mar de dentro', 'seu barco']);
    editor.destroy();
  });
});
