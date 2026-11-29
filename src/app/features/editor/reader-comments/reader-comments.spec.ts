import { Editor } from '@tiptap/core';

import { manuscriptExtensions } from '../schema/manuscript-extensions';
import { blockPosition } from './reader-comments';

describe('comentários dos leitores no editor', () => {
  it('acha o parágrafo comentado pelo id do bloco, e diz quando ele saiu do texto', () => {
    const editor = new Editor({
      element: document.createElement('div'),
      extensions: manuscriptExtensions(''),
      content: {
        type: 'doc',
        content: [
          { type: 'paragraph', attrs: { id: 'b_um' }, content: [{ type: 'text', text: 'Primeiro.' }] },
          { type: 'paragraph', attrs: { id: 'b_dois' }, content: [{ type: 'text', text: 'Segundo.' }] },
        ],
      },
    });
    const pos = blockPosition(editor, 'b_dois');
    expect(pos).not.toBeNull();
    expect(editor.state.doc.resolve(pos!).parent.textContent).toBe('Segundo.');
    expect(blockPosition(editor, 'b_sumiu')).toBeNull();
    editor.destroy();
  });
});
