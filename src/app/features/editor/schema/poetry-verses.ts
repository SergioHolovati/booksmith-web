import { Extension } from '@tiptap/core';

export interface PoetryVersesOptions {
  /** O livro é de poesia (lido na hora: o mesmo editor serve a qualquer livro). */
  active: () => boolean;
}

/**
 * Livro de poesia: Enter muda de verso (quebra de linha dentro da estrofe) e Enter numa linha vazia começa outra
 * estrofe (outro parágrafo), como num caderno. Assim a estrofe é um parágrafo e o verso, uma quebra de linha, que é
 * o que a exportação (PDF, ePub, Word) e a Estante esperam. Em lista, título ou parágrafo vazio, o Enter é o de
 * sempre; Shift+Enter continua sendo a quebra de linha.
 */
export const PoetryVerses = Extension.create<PoetryVersesOptions>({
  name: 'poetryVerses',
  // Antes do Enter do parágrafo e das listas
  priority: 1000,

  addOptions() {
    return { active: () => false };
  },

  addKeyboardShortcuts() {
    return {
      Enter: () => {
        if (!this.options.active() || this.editor.isActive('listItem')) {
          return false;
        }
        const { selection } = this.editor.state;
        const { $from, empty } = selection;
        if (!empty || $from.parent.type.name !== 'paragraph' || $from.parentOffset === 0) {
          return false;
        }
        const before = $from.nodeBefore;
        if (before?.type.name === 'hardBreak') {
          // Linha vazia: a quebra sai e começa uma estrofe nova
          const from = $from.pos - before.nodeSize;
          return this.editor
            .chain()
            .command(({ tr }) => {
              tr.delete(from, $from.pos);
              return true;
            })
            .splitBlock()
            .run();
        }
        return this.editor.commands.setHardBreak();
      },
    };
  },
});
