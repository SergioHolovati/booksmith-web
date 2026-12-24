/**
 * Comando por voz, primeira etapa: as frases comuns ("leia o capítulo 3", "leia os dois últimos capítulos", "pare")
 * são entendidas aqui, sem IA e sem custo. O que não casar com nenhuma volta null e vai para a IA (frase livre).
 */
export type VoiceAction = 'read' | 'stop' | 'pause' | 'resume' | 'next' | 'previous' | 'open' | 'unknown';

export interface VoiceCommand {
  action: VoiceAction;
  /** Primeiro capítulo (1 = o primeiro do livro); null quando a ação não usa capítulo. */
  from: number | null;
  /** Último capítulo, inclusive. */
  to: number | null;
}

export interface VoiceContext {
  /** Quantos capítulos o livro tem. */
  chapters: number;
  /** O capítulo aberto ou em leitura (1 = o primeiro), ou null. */
  current: number | null;
}

const NUMBERS: Record<string, number> = {
  um: 1, uma: 1, primeiro: 1, primeira: 1, dois: 2, duas: 2, segundo: 2, segunda: 2, tres: 3, terceiro: 3,
  terceira: 3, quatro: 4, quarto: 4, quarta: 4, cinco: 5, quinto: 5, quinta: 5, seis: 6, sexto: 6, sexta: 6,
  sete: 7, setimo: 7, setima: 7, oito: 8, oitavo: 8, oitava: 8, nove: 9, nono: 9, nona: 9, dez: 10, decimo: 10,
  decima: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quatorze: 14, quinze: 15, dezesseis: 16, dezessete: 17,
  dezoito: 18, dezenove: 19, vinte: 20,
  one: 1, first: 1, two: 2, second: 2, three: 3, third: 3, four: 4, fourth: 4, five: 5, fifth: 5, six: 6,
  sixth: 6, seven: 7, seventh: 7, eight: 8, eighth: 8, nine: 9, ninth: 9, ten: 10, tenth: 10, eleven: 11,
  twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20,
};

/** Minúsculas, sem acento nem pontuação, números por extenso viram algarismos ("três" → "3", "2º" → "2"). */
export function normalizeSpoken(spoken: string): string {
  return spoken
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/(\d+)(?:º|ª|o|a|st|nd|rd|th)(?![\p{L}\p{N}])/gu, '$1')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => (word in NUMBERS ? String(NUMBERS[word]) : word))
    .join(' ');
}

interface Rules {
  stop: RegExp;
  pause: RegExp;
  resume: RegExp;
  next: RegExp;
  previous: RegExp;
  open: RegExp;
  read: RegExp;
  lastN: RegExp;
  last: RegExp;
  firstN: RegExp;
  range: RegExp;
  onward: RegExp;
  single: RegExp;
  ordinal: RegExp;
  current: RegExp;
  whole: RegExp;
  bare: RegExp;
}

const PT: Rules = {
  stop: /^(pare|para|parar|chega|cancela|cancelar|silencio|fim)( de ler| a leitura| leitura)?$/,
  pause: /^(pausa|pausar|pause|espera|espere)( a leitura| leitura)?$/,
  resume: /^(continua|continuar|continue|retoma|retomar|retome|segue|seguir|siga)( a leitura| lendo| leitura)?$/,
  next: /^(proximo|pula|pular|avanca|avancar)( capitulo)?$/,
  previous: /^(anterior|volta|voltar|volte)( 1| o)?( capitulo)?( anterior)?$/,
  open: /^(abre|abra|abrir|vai para|va para|ir para|editar|edita|edite)( o)? capitulo (\d+)$/,
  read: /^(me )?(pode )?(le|leia|ler)\b/,
  lastN: /\b(os )?(\d+) ultimos( capitulos)?\b/,
  last: /\b(o )?ultimo capitulo\b/,
  firstN: /\b(os )?(\d+) primeiros( capitulos)?\b/,
  range: /\bcapitulos? (\d+) (a|ate|e|ao) (o )?(\d+)\b/,
  onward: /\b(a partir do capitulo (\d+)|do capitulo (\d+) (em diante|pra frente|para frente|ate o fim))\b/,
  single: /\bcapitulo (\d+)\b/,
  ordinal: /\b(\d+) capitulo\b/,
  current: /\b(este|esse|o atual|daqui|deste|desse) ?(capitulo)?\b/,
  whole: /\b(o livro|livro todo|livro inteiro|tudo)\b/,
  bare: /^(me )?(pode )?(le|leia|ler)( pra mim| para mim)?$/,
};

const EN: Rules = {
  stop: /^(stop|cancel|enough|quiet|stop reading)$/,
  pause: /^(pause|wait|hold on)( reading)?$/,
  resume: /^(resume|continue|go on|keep reading|keep going)( reading)?$/,
  next: /^(next|skip)( chapter)?$/,
  previous: /^(previous|back|go back)( chapter| a chapter)?$/,
  open: /^(open|go to|edit)( the)? chapter (\d+)$/,
  read: /^(please )?(can you )?(read)\b/,
  lastN: /\b(the )?last (\d+)( chapters)?\b/,
  last: /\b(the )?last chapter\b/,
  firstN: /\b(the )?first (\d+)( chapters)?\b/,
  range: /\bchapters? (\d+) (to|through|and) (\d+)\b/,
  onward: /\bfrom chapter (\d+)( on| onwards| to the end)?\b/,
  single: /\bchapter (\d+)\b/,
  ordinal: /\b(\d+) chapter\b/,
  current: /\b(this|current)( chapter)?\b/,
  whole: /\b(the (whole |entire )?book|everything)\b/,
  bare: /^(please )?(read)( to me| it| aloud)?$/,
};

/** O primeiro grupo da busca que é um número. */
function firstNumber(match: RegExpExecArray): number {
  return Number(match.slice(1).find((group) => group !== undefined && /^\d+$/.test(group)));
}

const simple = (action: VoiceAction): VoiceCommand => ({ action, from: null, to: null });

/** O comando entendido sem IA, ou null quando a frase não é uma das comuns (ou cita capítulo que não existe). */
export function parseVoiceCommand(spoken: string, lang: 'pt' | 'en', context: VoiceContext): VoiceCommand | null {
  const text = normalizeSpoken(spoken);
  const rules = lang === 'en' ? EN : PT;
  if (!text) {
    return null;
  }
  for (const action of ['stop', 'pause', 'resume', 'next', 'previous'] as const) {
    if (rules[action].test(text)) {
      return simple(action);
    }
  }
  const total = context.chapters;
  const range = (from: number, to: number, action: VoiceAction = 'read'): VoiceCommand | null =>
    from >= 1 && to >= from && to <= total ? { action, from, to } : null;
  const open = rules.open.exec(text);
  if (open) {
    const n = Number(open.at(-1));
    return range(n, n, 'open');
  }
  if (!rules.read.test(text) || total === 0) {
    return null;
  }
  return readRange(text, rules, total, context.current ?? 1, range);
}

/** Os capítulos de um pedido de leitura ("os dois últimos", "do 3 em diante", "o livro todo"…). */
function readRange(text: string, rules: Rules, total: number, at: number,
  range: (from: number, to: number) => VoiceCommand | null): VoiceCommand | null {
  if (rules.bare.test(text)) {
    return range(at, at);
  }
  let m = rules.lastN.exec(text);
  if (m) {
    return range(Math.max(1, total - Number(m[2]) + 1), total);
  }
  if (rules.last.test(text)) {
    return range(total, total);
  }
  m = rules.firstN.exec(text);
  if (m) {
    return range(1, Math.min(total, Number(m[2])));
  }
  m = rules.range.exec(text);
  if (m) {
    return range(Number(m[1]), Number(m.at(-1)));
  }
  m = rules.onward.exec(text);
  if (m) {
    return range(firstNumber(m), total);
  }
  m = rules.single.exec(text) ?? rules.ordinal.exec(text);
  if (m) {
    const n = Number(m[1]);
    return range(n, n);
  }
  if (rules.whole.test(text)) {
    return range(1, total);
  }
  if (rules.current.test(text)) {
    return range(at, at);
  }
  return null;
}
