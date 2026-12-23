import { Editor } from '@tiptap/core';

import { manuscriptExtensions } from '../schema/manuscript-extensions';
import type { MentionTarget } from '../schema/mention';
import { refreshMentionLabels } from '../schema/mention';
import { NameLinks, findNames, fold, linkNames, nameAt, nameEntries, sameNameHits, scanNames } from './name-links';

const LIA: MentionTarget = { id: 'lia', kind: 'character', label: 'Lia Moreira', hint: 'Personagem', aliases: ['Li'] };
const JOSE: MentionTarget = { id: 'jose', kind: 'character', label: 'José', hint: 'Personagem', aliases: ['Zé'] };
const ROSA: MentionTarget = { id: 'rosa', kind: 'place', label: 'Rosa', hint: 'Lugar' };
const MARIA: MentionTarget = { id: 'maria', kind: 'character', label: 'Maria', hint: 'Personagem' };
const MARIA_CLARA: MentionTarget = { id: 'mc', kind: 'character', label: 'Maria Clara', hint: 'Personagem' };

function editorWith(text: string | object[]): Editor {
  const editor = new Editor({ element: document.createElement('div'), extensions: [...manuscriptExtensions(''), NameLinks] });
  const content = typeof text === 'string' ? [{ type: 'text', text }] : text;
  editor.commands.setContent({ type: 'doc', content: [{ type: 'paragraph', attrs: { id: 'b_p1' }, content }] });
  return editor;
}

function found(editor: Editor, targets: MentionTarget[]): string[] {
  return findNames(editor.state.doc, nameEntries(targets)).map((h) => h.text);
}

describe('nomes do universo no editor', () => {
  it('tira acento sem mudar o tamanho', () => {
    expect(fold('José Ávila')).toBe('jose avila');
    expect(fold('José Ávila').length).toBe('José Ávila'.length);
  });

  it('acha o nome, o apelido e o primeiro nome, sem acento, só com maiúscula e palavra inteira', () => {
    const editor = editorWith('Lia e Jose viram o Zé. A rosa da Rosa. Liana não. Li chegou.');
    expect(found(editor, [LIA, JOSE, ROSA])).toEqual(['Lia', 'Jose', 'Zé', 'Rosa', 'Li']);
  });

  it('o nome mais comprido ganha', () => {
    const editor = editorWith('Maria Clara falou com Maria.');
    const hits = findNames(editor.state.doc, nameEntries([MARIA, MARIA_CLARA]));
    expect(hits.map((h) => [h.text, h.options[0].target.id])).toEqual([['Maria Clara', 'mc'], ['Maria', 'maria']]);
  });

  it('primeiro nome de dois personagens não é marcado; nome ignorado também não', () => {
    const outraLia: MentionTarget = { id: 'lia2', kind: 'character', label: 'Lia Souza', hint: 'Personagem' };
    const editor = editorWith('Lia chegou com o Zé.');
    expect(found(editor, [LIA, outraLia, JOSE])).toEqual(['Zé']);
    expect(findNames(editor.state.doc, nameEntries([JOSE], new Set(['ze'])))).toEqual([]);
  });

  it('menção que já existe não é marcada de novo', () => {
    const editor = editorWith([
      { type: 'mention', attrs: { id: 'jose', kind: 'character', label: 'José' } },
      { type: 'text', text: ' e José.' },
    ]);
    const hits = findNames(editor.state.doc, nameEntries([JOSE]));
    expect(hits.length).toBe(1);
    expect(editor.state.doc.textBetween(hits[0].from, hits[0].to)).toBe('José');
  });

  it('ligar todos troca o texto por menções e acaba com o sublinhado', () => {
    const editor = editorWith('Jose saiu. Depois Jose voltou.');
    scanNames(editor, nameEntries([JOSE]));
    const hit = nameAt(editor.state, 2)!;
    expect(hit.text).toBe('Jose');
    expect(sameNameHits(editor.state, hit).length).toBe(2);
    linkNames(editor, sameNameHits(editor.state, hit), hit.options[0]);
    const mentions: string[] = [];
    editor.state.doc.descendants((node) => {
      if (node.type.name === 'mention') {
        mentions.push(`${node.attrs['id']}:${node.attrs['label']}`);
      }
    });
    expect(mentions).toEqual(['jose:José', 'jose:José']);
    expect(editor.getText()).toBe('José saiu. Depois José voltou.');
    expect(nameAt(editor.state, 2)).toBeNull();
  });

  it('pelo primeiro nome, a menção fica com o que o autor escreveu e não vira o nome inteiro ao reabrir', () => {
    const editor = editorWith('Lia sorriu.');
    scanNames(editor, nameEntries([LIA]));
    const hit = nameAt(editor.state, 1)!;
    expect(hit.options[0].label).toBe('Lia');
    linkNames(editor, [hit], hit.options[0]);
    expect(editor.getText()).toBe('Lia sorriu.');
    expect(refreshMentionLabels(editor, [LIA])).toBe(0);
    // A ficha muda de nome: a menção vira o primeiro nome novo
    expect(refreshMentionLabels(editor, [{ ...LIA, label: 'Ana Moreira' }])).toBe(1);
    expect(editor.getText()).toBe('Ana sorriu.');
  });
});
