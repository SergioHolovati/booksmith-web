import type { Node as PMNode } from '@tiptap/pm/model';
import { Plugin, PluginKey, type EditorState } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { Extension, type Editor } from '@tiptap/core';

import type { MentionTarget } from '../schema/mention';

/**
 * Nomes do universo escritos à mão (22–23/12/2026): "Lia" digitado como texto, quando existe a ficha da Lia, ganha um
 * sublinhado discreto; tocar oferece ligar à ficha (vira menção, como o "@"). Só decoração: o texto salvo não muda
 * até o autor escolher.
 */

/** Um nome que dá para procurar no texto e as fichas a que ele pode se ligar (duas "Ana" = duas opções). */
interface NameEntry {
  folded: string;
  /** A ficha e como a menção vai se chamar (o nome ou o apelido, como está na ficha). */
  options: NameOption[];
}

export interface NameOption {
  target: MentionTarget;
  label: string;
  /** Pelo primeiro nome do personagem: a menção guarda isso para acompanhar se a ficha mudar de nome. */
  first?: boolean;
}

/** Um nome achado no texto. */
export interface NameHit {
  from: number;
  to: number;
  text: string;
  folded: string;
  options: NameOption[];
}

const LETTER = /[\p{L}\p{N}]/u;
/** Caractere que ocupa o lugar de uma menção ou quebra de linha: não é letra, então separa palavras. */
const OBJECT = '\uFFFC';

/** Sem acento e minúsculo, letra por letra (o tamanho não muda: a posição no texto continua valendo). */
export function fold(text: string): string {
  let out = '';
  for (const ch of text) {
    const base = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    out += base.length === ch.length ? base : ch.toLowerCase().length === ch.length ? ch.toLowerCase() : ch;
  }
  return out;
}

/**
 * Os nomes a procurar: o nome inteiro e os apelidos de cada ficha e, nos personagens, o primeiro nome (3+ letras)
 * quando só um personagem tem esse primeiro nome. Nomes ignorados pelo autor ficam de fora.
 */
export function nameEntries(targets: MentionTarget[], ignored: ReadonlySet<string> = new Set()): NameEntry[] {
  const byName = new Map<string, NameOption[]>();
  const add = (name: string, option: NameOption) => {
    const folded = fold(name.trim());
    if (folded.length < 2 || ignored.has(folded)) {
      return;
    }
    const list = byName.get(folded) ?? [];
    if (!list.some((o) => o.target.id === option.target.id)) {
      list.push(option);
    }
    byName.set(folded, list);
  };
  for (const target of targets) {
    add(target.label, { target, label: target.label });
    for (const alias of target.aliases ?? []) {
      add(alias, { target, label: alias });
    }
  }
  // Primeiro nome do personagem ("Lia" de "Lia Moreira"), só se não for de mais ninguém
  const firsts = new Map<string, MentionTarget[]>();
  for (const target of targets.filter((t) => t.kind === 'character')) {
    const first = firstName(target.label);
    if (first && first !== target.label.trim() && first.length >= 3) {
      const key = fold(first);
      firsts.set(key, [...(firsts.get(key) ?? []), target]);
    }
  }
  for (const [key, owners] of firsts) {
    if (owners.length === 1 && !byName.has(key)) {
      const target = owners[0];
      // A menção fica com o que o autor escreveu ("Lia"), sem virar o nome inteiro
      const first = firstName(target.label);
      add(first, { target, label: first, first: true });
    }
  }
  return [...byName.entries()].map(([folded, options]) => ({ folded, options }));
}

/** "Lia" de "Lia Moreira". */
export function firstName(label: string): string {
  return label.trim().split(/\s+/)[0] ?? '';
}

/** O texto de um bloco com o mesmo tamanho do conteúdo (menção e quebra viram um caractere de objeto). */
function blockString(node: PMNode): string {
  let text = '';
  node.forEach((child) => {
    text += child.isText ? (child.text ?? '') : OBJECT.repeat(child.nodeSize);
  });
  return text;
}

/**
 * Os nomes escritos como texto no documento. Precisa começar com maiúscula no texto ("Rosa", não "rosa") e ser a
 * palavra inteira; o nome mais comprido ganha ("Maria Clara" antes de "Maria").
 */
export function findNames(doc: PMNode, entries: NameEntry[]): NameHit[] {
  if (!entries.length) {
    return [];
  }
  const sorted = [...entries].sort((a, b) => b.folded.length - a.folded.length);
  const index = new Map(sorted.map((e) => [e.folded, e]));
  const escaped = sorted.map((e) => e.folded.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(?:${escaped.join('|')})(?![\\p{L}\\p{N}])`, 'gu');
  const hits: NameHit[] = [];
  doc.descendants((node, pos) => {
    if (!node.isTextblock) {
      return true;
    }
    const original = blockString(node);
    const folded = fold(original);
    if (folded.length !== original.length) {
      return false;
    }
    for (const match of folded.matchAll(pattern)) {
      const start = match.index ?? 0;
      const text = original.slice(start, start + match[0].length);
      const first = text.charAt(0);
      if (!LETTER.test(first) || first === first.toLowerCase()) {
        continue;
      }
      const entry = index.get(match[0]);
      if (entry) {
        hits.push({ from: pos + 1 + start, to: pos + 1 + start + text.length, text, folded: match[0], options: entry.options });
      }
    }
    return false;
  });
  return hits;
}

// ===== Plugin =====

export const nameLinksKey = new PluginKey<NameState>('nameLinks');

interface NameState {
  hits: NameHit[];
  decorations: DecorationSet;
}

function decorate(doc: PMNode, hits: NameHit[]): DecorationSet {
  return DecorationSet.create(doc, hits.map((h) => Decoration.inline(h.from, h.to, { class: 'name-hint' })));
}

/** O nome sob o toque. */
export function nameAt(state: EditorState, pos: number): NameHit | null {
  return nameLinksKey.getState(state)?.hits.find((h) => pos >= h.from && pos <= h.to) ?? null;
}

/** Todos os nomes do capítulo que se ligariam à mesma ficha com o mesmo texto. */
export function sameNameHits(state: EditorState, hit: NameHit): NameHit[] {
  return (nameLinksKey.getState(state)?.hits ?? []).filter((h) => h.folded === hit.folded);
}

/** Procura de novo (texto mudou, fichas carregadas ou nome ignorado). */
export function scanNames(editor: Editor, entries: NameEntry[]): void {
  const hits = findNames(editor.state.doc, entries);
  editor.view.dispatch(editor.state.tr.setMeta(nameLinksKey, hits).setMeta('addToHistory', false));
}

/**
 * Liga os trechos à ficha: cada um vira uma menção (id, tipo e o nome como está na ficha). De trás para a frente,
 * para as posições não andarem.
 */
export function linkNames(editor: Editor, hits: NameHit[], option: NameOption): number {
  const type = editor.schema.nodes['mention'];
  if (!type || !hits.length) {
    return 0;
  }
  const tr = editor.state.tr;
  const ordered = [...hits].sort((a, b) => b.from - a.from);
  for (const hit of ordered) {
    if (editor.state.doc.textBetween(hit.from, hit.to) !== hit.text) {
      continue;
    }
    tr.replaceWith(hit.from, hit.to, type.create({ id: option.target.id, kind: option.target.kind, label: option.label, first: option.first === true }));
  }
  editor.view.dispatch(tr);
  return ordered.length;
}

export const NameLinks = Extension.create({
  name: 'nameLinks',
  addProseMirrorPlugins() {
    return [
      new Plugin<NameState>({
        key: nameLinksKey,
        state: {
          init: () => ({ hits: [], decorations: DecorationSet.empty }),
          apply: (tr, value, _old, state) => {
            const next = tr.getMeta(nameLinksKey) as NameHit[] | undefined;
            if (next) {
              return { hits: next, decorations: decorate(state.doc, next) };
            }
            if (!tr.docChanged) {
              return value;
            }
            // Acompanha a digitação até a próxima procura; nome mexido some
            const hits = value.hits
              .map((h) => ({ ...h, from: tr.mapping.map(h.from, 1), to: tr.mapping.map(h.to, -1) }))
              .filter((h) => h.to - h.from === h.text.length && state.doc.textBetween(h.from, h.to) === h.text);
            return { hits, decorations: decorate(state.doc, hits) };
          },
        },
        props: {
          decorations: (state) => nameLinksKey.getState(state)?.decorations,
        },
      }),
    ];
  },
});

/** Nomes que o autor disse que não são da ficha ("Rosa" a flor), por livro. */
export function ignoredNames(bookId: string): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(`bs-name-ignore:${bookId}`) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

export function ignoreName(bookId: string, folded: string): void {
  const names = ignoredNames(bookId);
  names.add(folded);
  try {
    localStorage.setItem(`bs-name-ignore:${bookId}`, JSON.stringify([...names].slice(-300)));
  } catch {
    // sem espaço: vale só nesta sessão
  }
}
