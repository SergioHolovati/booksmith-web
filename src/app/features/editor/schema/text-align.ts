import { Extension } from '@tiptap/core';

export type TextAlign = 'left' | 'center' | 'right';
export const TEXT_ALIGNS: readonly TextAlign[] = ['left', 'center', 'right'];

/** O personagem de quem é o ponto de vista do subcapítulo. */
export interface PointOfView {
  id: string;
  name: string;
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    textAlign: {
      /** null volta ao padrão da diagramação (justificado no corpo do livro). */
      setTextAlign: (align: TextAlign | null) => ReturnType;
    };
    subchapter: {
      /** Insere um subcapítulo (título de seção) com o ponto de vista, e um parágrafo vazio para continuar. */
      insertSubchapter: (title: string, pov: PointOfView | null) => ReturnType;
      /** Troca (ou tira) o ponto de vista do título onde está o cursor. */
      setPointOfView: (pov: PointOfView | null) => ReturnType;
    };
  }
}

function alignOf(value: string | null): TextAlign | null {
  return TEXT_ALIGNS.includes(value as TextAlign) ? (value as TextAlign) : null;
}

/**
 * Alinhamento do parágrafo ou do título (esquerda, centro, direita) e o ponto de vista do subcapítulo. São
 * atributos do bloco, como o recuo: o servidor (DocumentValidator.java) aceita `align` em parágrafos e títulos, e
 * `pov`/`povName` só em títulos. No HTML vira classe (`align-center`): o sanitizador do Angular tira `style`.
 */
export const TextAlignment = Extension.create({
  name: 'textAlign',

  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'heading'],
        attributes: {
          align: {
            default: null,
            keepOnSplit: true,
            parseHTML: (element) => alignOf(element.getAttribute('data-align')),
            renderHTML: (attributes) => {
              const align = alignOf(attributes['align'] as string | null);
              return align ? { 'data-align': align, class: `align-${align}` } : {};
            },
          },
        },
      },
      {
        types: ['heading'],
        attributes: {
          pov: {
            default: null,
            keepOnSplit: false,
            parseHTML: (element) => element.getAttribute('data-pov'),
            renderHTML: (attributes) => (attributes['pov'] ? { 'data-pov': attributes['pov'] } : {}),
          },
          povName: {
            default: null,
            keepOnSplit: false,
            parseHTML: (element) => element.getAttribute('data-pov-name'),
            renderHTML: (attributes) => (attributes['povName'] ? { 'data-pov-name': attributes['povName'] } : {}),
          },
        },
      },
    ];
  },

  /** Como no Word e no Docs: Ctrl+Shift+E centraliza, L à esquerda, R à direita (de novo volta ao padrão). */
  addKeyboardShortcuts() {
    const toggle = (align: TextAlign) => () => {
      const type = this.editor.isActive('heading') ? 'heading' : 'paragraph';
      const current = this.editor.getAttributes(type)['align'] as TextAlign | null;
      return this.editor.commands.setTextAlign(current === align ? null : align);
    };
    return {
      'Mod-Shift-e': toggle('center'),
      'Mod-Shift-l': toggle('left'),
      'Mod-Shift-r': toggle('right'),
    };
  },

  addCommands() {
    return {
      setTextAlign:
        (align: TextAlign | null) =>
        ({ commands }) => {
          const paragraph = commands.updateAttributes('paragraph', { align });
          const heading = commands.updateAttributes('heading', { align });
          return paragraph || heading;
        },
      insertSubchapter:
        (title: string, pov: PointOfView | null) =>
        ({ commands }) => {
          const text = title.trim();
          return commands.insertContent([
            {
              type: 'heading',
              attrs: { level: 2, pov: pov?.id ?? null, povName: pov?.name ?? null },
              content: text ? [{ type: 'text', text }] : [],
            },
            { type: 'paragraph' },
          ]);
        },
      setPointOfView:
        (pov: PointOfView | null) =>
        ({ commands }) =>
          commands.updateAttributes('heading', { pov: pov?.id ?? null, povName: pov?.name ?? null }),
    };
  },
});
