/**
 * Escansão do português sem IA: sílabas poéticas, sílaba tônica e rima. É uma aproximação: o poeta lê com elisões,
 * hiatos e sinéreses que a regra não adivinha. O app mostra a contagem como guia ("≈ 10"), nunca como erro de verdade.
 */

const VOWELS = 'aeiouáàâãéêíóôõúüy';
const ACUTE = 'áéíóúâêô';
const TILDE = 'ãõ';
const STRONG = 'aeoáéóâêôãõà';
const WEAK = 'iu';

function isVowel(c: string | undefined): boolean {
  return !!c && VOWELS.includes(c);
}

/** Os núcleos (as vogais de cada sílaba) da palavra: início e fim no texto. */
export function nuclei(word: string): { start: number; end: number }[] {
  const w = word.toLowerCase();
  const out: { start: number; end: number }[] = [];
  let i = 0;
  while (i < w.length) {
    const c = w[i];
    // "qu" e "gu" antes de vogal: o u não é sílaba (quero, guerra, quando, água tem hiato no a-gu-a, raro em verso)
    if ((c === 'u' || c === 'ü') && (w[i - 1] === 'q' || w[i - 1] === 'g') && isVowel(w[i + 1])) {
      i++;
      continue;
    }
    if (!isVowel(c)) {
      i++;
      continue;
    }
    const start = i;
    i++;
    // Ditongo decrescente: vogal + i/u sem acento (pai, céu, muito, partiu), ou nasal (mão, mãe, põe)
    const next = w[i];
    if (next && joins(w, start, i)) {
      i++;
    }
    out.push({ start, end: i });
  }
  return out;
}

function joins(w: string, first: number, second: number): boolean {
  const a = w[first];
  const b = w[second];
  if (TILDE.includes(a)) {
    return b === 'o' || b === 'e' || b === 'i';
  }
  if (!WEAK.includes(b)) {
    return false;
  }
  if (!(STRONG.includes(a) || (WEAK.includes(a) && a !== b))) {
    return false;
  }
  // Hiato: i/u antes de "nh" (rainha) ou de r, l, m, n, z que fecham a sílaba (juiz, ainda, ruim, saindo)
  const after = w.slice(second + 1);
  if (after.startsWith('nh')) {
    return false;
  }
  if (/^[rlmnz]([^aeiouáàâãéêíóôõú]|$)/.test(after)) {
    return false;
  }
  return true;
}

/** O índice do núcleo tônico: acento gráfico, til, ou a regra das paroxítonas. */
export function stressIndex(word: string, parts = nuclei(word)): number {
  const w = word.toLowerCase();
  if (parts.length <= 1) {
    return 0;
  }
  const marked = (set: string) => parts.findIndex((p) => [...w.slice(p.start, p.end)].some((c) => set.includes(c)));
  const accent = marked(ACUTE);
  if (accent >= 0) {
    return accent;
  }
  const tilde = marked(TILDE);
  if (tilde >= 0) {
    return tilde;
  }
  // Terminadas em a, e, o (com s), am, em, ens: paroxítonas; o resto (i, u, r, l, z, im, um…): oxítonas
  return /([aeo]s?|am|em|ens)$/.test(w) ? parts.length - 2 : parts.length - 1;
}

/** As palavras do verso, sem pontuação ("d'água" vira "d" e "água"). */
export function words(line: string): string[] {
  return line.toLowerCase().split(/[^a-záàâãéêíóôõúüçñy]+/).filter(Boolean);
}

const UNSTRESSED = new Set(['a', 'o', 'e', 'de', 'da', 'do', 'que', 'se', 'me', 'te', 'lhe', 'na', 'no', 'em', 'um',
  'as', 'os', 'das', 'dos', 'nas', 'nos', 'por', 'com', 'sem', 'pra', 'pro', 'mas', 'nem', 'ou', 'lhe', 'ao']);

/**
 * Sílabas poéticas do verso: as sílabas de cada palavra, menos as elisões entre vogal átona no fim de uma palavra e
 * vogal (ou h + vogal) no começo da seguinte ("de amor" = "da-mor"), contadas até a última tônica.
 */
export function poeticSyllables(line: string): number {
  const list = words(line);
  if (!list.length) {
    return 0;
  }
  let total = 0;
  list.forEach((word, index) => {
    const parts = nuclei(word);
    total += parts.length;
    const next = list[index + 1];
    if (next && parts.length && endsInVowel(word) && startsWithVowel(next)) {
      const lastStressed = parts.length > 1 ? stressIndex(word, parts) === parts.length - 1 : !UNSTRESSED.has(word);
      // A vogal tônica no fim ("café amargo") costuma não elidir; a átona, sim
      if (!lastStressed || UNSTRESSED.has(word)) {
        total--;
      }
    }
  });
  const last = list[list.length - 1];
  const parts = nuclei(last);
  if (parts.length) {
    total -= parts.length - 1 - stressIndex(last, parts);
  }
  return Math.max(total, 0);
}

function endsInVowel(word: string): boolean {
  const c = word[word.length - 1];
  return 'aeiouáéíóú'.includes(c) && !TILDE.includes(word[word.length - 2] ?? '');
}

function startsWithVowel(word: string): boolean {
  return isVowel(word[0]) || (word[0] === 'h' && isVowel(word[1]));
}

const PLAIN: Record<string, string> = { á: 'a', à: 'a', â: 'a', é: 'e', ê: 'e', í: 'i', ó: 'o', ô: 'o', ú: 'u', ü: 'u' };

/** A rima do verso: da vogal tônica da última palavra até o fim, sem acento ("coração" → "ao" com til, "amor" → "or"). */
export function rhymeKey(line: string): string {
  const list = words(line);
  const last = list[list.length - 1];
  if (!last) {
    return '';
  }
  const parts = nuclei(last);
  if (!parts.length) {
    return last;
  }
  const from = parts[stressIndex(last, parts)].start;
  return [...last.slice(from)].map((c) => PLAIN[c] ?? c).join('');
}

/** A forma do poema como vem do catálogo (GET /book-types). */
export interface PoemFormRules {
  stanzas: number[];
  stanza: number;
  meter: number[];
  rhyme: string[];
}

export interface VerseCheck {
  text: string;
  syllables: number;
  /** As sílabas que a forma pede para este verso (null = livre). */
  expected: number | null;
  /** A letra da rima no poema (A, B, C…), para mostrar o esquema. */
  letter: string;
  /** Rima com os versos que o esquema pede (null = o esquema não cobra este verso). */
  rhymeOk: boolean | null;
}

export interface StanzaCheck {
  verses: VerseCheck[];
  /** Quantos versos a forma pede nesta estrofe (null = livre). */
  expected: number | null;
  /** O esquema de rimas usado na conferência (null = livre ou nenhum do tamanho da estrofe). */
  scheme: string | null;
}

export type PoemIssue =
  | { kind: 'stanzas'; found: number; expected: number }
  | { kind: 'verses'; stanza: number; found: number; expected: number }
  | { kind: 'meter'; stanza: number; verse: number; found: number; expected: number }
  | { kind: 'rhyme'; stanza: number; verse: number; with: number; scheme: string };

export interface PoemCheck {
  stanzas: StanzaCheck[];
  issues: PoemIssue[];
}

/** Confere o poema (estrofes de versos) contra a forma: estrofes, versos, métrica e rimas. */
export function checkPoem(poem: string[][], form: PoemFormRules | null): PoemCheck {
  const issues: PoemIssue[] = [];
  const letters = new Map<string, string>();
  const letterOf = (key: string) => {
    if (!key) {
      return '';
    }
    if (!letters.has(key)) {
      letters.set(key, String.fromCharCode(65 + (letters.size % 26)));
    }
    return letters.get(key)!;
  };
  if (form?.stanzas.length && poem.length !== form.stanzas.length) {
    issues.push({ kind: 'stanzas', found: poem.length, expected: form.stanzas.length });
  }
  const stanzas = poem.map((verses, s): StanzaCheck => {
    const expected = form?.stanzas.length ? (form.stanzas[s] ?? null) : form?.stanza || null;
    if (expected && verses.length !== expected) {
      issues.push({ kind: 'verses', stanza: s + 1, found: verses.length, expected });
    }
    const keys = verses.map(rhymeKey);
    const checks: VerseCheck[] = verses.map((text, v) => {
      const syllables = poeticSyllables(text);
      const meter = form?.meter.length ? form.meter[v % form.meter.length] : null;
      if (meter && syllables !== meter) {
        issues.push({ kind: 'meter', stanza: s + 1, verse: v + 1, found: syllables, expected: meter });
      }
      return { text, syllables, expected: meter, letter: letterOf(keys[v]), rhymeOk: null };
    });
    const scheme = pickScheme(form?.rhyme ?? [], keys);
    if (scheme) {
      for (const [v, firstOf] of schemePairs(scheme)) {
        const ok = !!keys[v] && keys[v] === keys[firstOf];
        checks[v].rhymeOk = ok;
        checks[firstOf].rhymeOk = checks[firstOf].rhymeOk === false ? false : true;
        if (!ok) {
          issues.push({ kind: 'rhyme', stanza: s + 1, verse: v + 1, with: firstOf + 1, scheme });
        }
      }
    }
    return { verses: checks, expected, scheme };
  });
  return { stanzas, issues };
}

/** O esquema do tamanho da estrofe que melhor casa com as rimas (o soneto aceita ABBA ou ABAB nos quartetos). */
function pickScheme(schemes: string[], keys: string[]): string | null {
  const fitting = schemes.filter((s) => s.length === keys.length);
  if (!fitting.length) {
    return null;
  }
  const misses = (scheme: string) => schemePairs(scheme).filter(([v, f]) => !keys[v] || keys[v] !== keys[f]).length;
  return fitting.reduce((best, s) => (misses(s) < misses(best) ? s : best));
}

/** Os pares (verso, primeiro verso da mesma letra) que o esquema pede; "x" não rima com nada. */
function schemePairs(scheme: string): [number, number][] {
  const first = new Map<string, number>();
  const pairs: [number, number][] = [];
  [...scheme].forEach((letter, index) => {
    if (letter === 'x') {
      return;
    }
    if (first.has(letter)) {
      pairs.push([index, first.get(letter)!]);
    } else {
      first.set(letter, index);
    }
  });
  return pairs;
}

/** As estrofes e versos do capítulo no editor: cada parágrafo é uma estrofe e cada quebra de linha, um verso. */
export function poemOf(doc: { content?: { type?: string; content?: { type?: string; text?: string }[] }[] }): string[][] {
  const stanzas: string[][] = [];
  for (const block of doc.content ?? []) {
    if (block.type !== 'paragraph') {
      continue;
    }
    const verses: string[] = [''];
    for (const node of block.content ?? []) {
      if (node.type === 'hardBreak') {
        verses.push('');
      } else if (node.text) {
        verses[verses.length - 1] += node.text;
      }
    }
    const clean = verses.map((v) => v.trim()).filter(Boolean);
    if (clean.length) {
      stanzas.push(clean);
    }
  }
  return stanzas;
}
