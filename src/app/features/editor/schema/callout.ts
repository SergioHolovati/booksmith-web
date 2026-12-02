import { Node, mergeAttributes } from '@tiptap/core';
import { translate } from '../../../core/i18n/i18n';

/** Os tipos de destaque (os mesmos do servidor: ManuscriptDocument.CALLOUT_KINDS). */
export const CALLOUT_KINDS = [
  { value: 'verse', label: translate('editor.callout.versiculoChave') },
  { value: 'reflect', label: translate('editor.callout.paraRefletir') },
  { value: 'prayer', label: translate('editor.callout.oracao') },
  { value: 'exercise', label: translate('editor.callout.exercicio') },
  { value: 'summary', label: translate('editor.callout.resumo') },
  { value: 'objectives', label: translate('editor.callout.objetivos') },
  { value: 'important', label: translate('editor.callout.importante') },
  { value: 'quote', label: translate('editor.callout.emDestaque') },
] as const;

export type CalloutKind = (typeof CALLOUT_KINDS)[number]['value'];

export function calloutLabel(kind: string | null | undefined): string {
  return CALLOUT_KINDS.find((k) => k.value === kind)?.label ?? translate('editor.callout.importante');
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    callout: {
      /** Põe os parágrafos selecionados num quadro do tipo dado; dentro de um quadro, troca o tipo. */
      setCallout: (kind: CalloutKind) => ReturnType;
      /** Tira o quadro (os parágrafos voltam ao texto). */
      unsetCallout: () => ReturnType;
    };
  }
}

/**
 * Bloco de destaque (§ tipos de livro): um quadro com o tipo (Versículo-chave, Para refletir, Oração, Exercício,
 * Resumo, Objetivos, Importante, Em destaque) e parágrafos ou listas dentro. No documento guarda só o id e o tipo; o
 * nome do tipo aparece em cima do quadro (no editor, pelo CSS; no livro, escrito pelo exportador).
 */
export const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: '(paragraph | bulletList | orderedList)+',
  defining: true,

  addAttributes() {
    return {
      kind: {
        default: 'important',
        parseHTML: (el) => el.getAttribute('data-callout'),
        renderHTML: (attrs) => ({ 'data-callout': attrs['kind'], 'data-label': calloutLabel(attrs['kind'] as string) }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-callout]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { class: 'callout' }), 0];
  },

  addCommands() {
    return {
      setCallout:
        (kind) =>
        ({ editor, commands }) => {
          if (editor.isActive(this.name)) {
            return commands.updateAttributes(this.name, { kind });
          }
          return commands.wrapIn(this.name, { kind });
        },
      unsetCallout:
        () =>
        ({ commands }) =>
          commands.lift(this.name),
    };
  },
});
