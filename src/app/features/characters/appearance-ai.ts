import { AppearanceField, AppearanceFormDefinition, AppearanceValue, AppearanceValues } from '../../core/models/api.models';
import { parseMeters } from '../../shared/builder/field-values';
import { withValue } from './appearance-values';
import { translate } from '../../core/i18n/i18n';

/**
 * Preencher a ficha com outra IA (ChatGPT, Gemini…): o app monta um texto com todos os campos e as opções, a pessoa
 * cola na IA junto com a descrição do personagem e cola de volta a resposta ("Campo: valor", uma linha por campo).
 * Só entra o que bate com o formulário; o resto é listado como ignorado, para a pessoa conferir.
 */

const MAX_CUSTOM = 80;
const MAX_TEXT = 200;
const MAX_LONGTEXT = 2000;

/** Nome de cada campo na lista: o rótulo, ou "Aba › Rótulo" quando o mesmo rótulo aparece em duas abas. */
export function fieldNames(form: AppearanceFormDefinition): Map<string, AppearanceField> {
  const count = new Map<string, number>();
  for (const tab of form.tabs) {
    for (const field of tab.fields) {
      count.set(field.label, (count.get(field.label) ?? 0) + 1);
    }
  }
  const names = new Map<string, AppearanceField>();
  for (const tab of form.tabs) {
    for (const field of tab.fields) {
      names.set((count.get(field.label) ?? 0) > 1 ? `${tab.label} › ${field.label}` : field.label, field);
    }
  }
  return names;
}

function hint(field: AppearanceField): string {
  const options = (field.options ?? []).map((o) => o.label).join(' | ');
  const free = field.allowCustom ? translate('universe.appearanceAi.ouEscrevaComSuas') : '';
  switch (field.type) {
    case 'choice':
    case 'color':
      return translate('universe.appearanceAi.umaDestas', { p0: options, p1: free });
    case 'multi':
      return translate('universe.appearanceAi.umaOuMaisSeparadas', { p0: options, p1: free });
    case 'scale': {
      const min = field.min ?? 1;
      const max = field.max ?? 5;
      const poles = field.poles ? ` (${min} = ${field.poles[0]}, ${max} = ${field.poles[1]})` : '';
      const labels = field.labels?.length ? ` (${field.labels.map((l, i) => `${min + i} = ${l}`).join(', ')})` : '';
      return translate('universe.appearanceAi.umNumeroDeA', { p0: min, p1: max, p2: poles || labels });
    }
    case 'meters':
      return translate('universe.appearanceAi.emMetrosEx1');
    case 'longtext':
      return translate('universe.appearanceAi.textoLivreAteAlguns');
    default:
      return translate('universe.appearanceAi.textoLivreCurto');
  }
}

/** O texto para colar na outra IA. */
export function aiPrompt(form: AppearanceFormDefinition, characterName: string): string {
  const names = fieldNames(form);
  const byField = new Map([...names].map(([name, field]) => [field, name]));
  const lines = [
    translate('universe.appearanceAi.preenchaAFichaDo', { p0: characterName || translate('universe.appearanceAi.semNome') }),
    translate('universe.appearanceAi.respondaSomenteComAs'),
    translate('universe.appearanceAi.quandoHouverOpcoesUse'),
    translate('universe.appearanceAi.naoDescrevaNudezNem'),
    '',
  ];
  for (const tab of form.tabs) {
    lines.push(`# ${tab.group === 'personality' ? 'Personalidade' : 'Aparência'} — ${tab.label}`);
    for (const field of tab.fields) {
      lines.push(`${byField.get(field)}: [${hint(field)}]`);
    }
    lines.push('');
  }
  lines.push(translate('universe.appearanceAi.descricaoDoPersonagemCole'), '');
  return lines.join('\n');
}

/** Sem acento, minúsculo e sem espaços nas pontas: para casar o que a IA escreveu com o formulário. */
function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function option(field: AppearanceField, text: string): string | null {
  const wanted = plain(text);
  const found = (field.options ?? []).find((o) => plain(o.label) === wanted || plain(o.value) === wanted);
  if (found) {
    return found.value;
  }
  return field.allowCustom && text.length <= MAX_CUSTOM ? text : null;
}

function parseValue(field: AppearanceField, text: string): AppearanceValue | null {
  switch (field.type) {
    case 'choice':
    case 'color':
      return option(field, text);
    case 'multi': {
      const items = text.split(/[,;]/).map((t) => t.trim()).filter(Boolean);
      const values = items.map((t) => option(field, t));
      return values.includes(null) || values.length === 0 ? null : [...new Set(values as string[])];
    }
    case 'scale': {
      const min = field.min ?? 1;
      const max = field.max ?? 5;
      const number = /^\d+/.exec(text);
      const byNumber = number ? Number(number[0]) : NaN;
      if (byNumber >= min && byNumber <= max) {
        return byNumber;
      }
      const index = (field.labels ?? []).findIndex((l) => plain(l) === plain(text));
      return index >= 0 ? min + index : null;
    }
    case 'meters':
      return parseMeters(text);
    case 'longtext':
      return text.slice(0, MAX_LONGTEXT);
    default:
      return text.length <= MAX_TEXT ? text : null;
  }
}

/** Pares campo → valor (a sugestão de personagens): entra o que bate com o formulário, o resto é ignorado. */
export function applyFieldValues(form: AppearanceFormDefinition, current: AppearanceValues,
  pairs: { field: string; value: string }[]): AppearanceValues {
  const byKey = new Map(form.tabs.flatMap((t) => t.fields).map((f) => [f.key, f]));
  let values = current;
  for (const pair of pairs) {
    const field = byKey.get(pair.field);
    const value = field ? parseValue(field, pair.value.trim()) : null;
    if (field && value !== null) {
      values = withValue(values, field.key, value);
    }
  }
  return values;
}

export interface AiAnswer {
  values: AppearanceValues;
  /** Os campos preenchidos (o nome da lista). */
  filled: string[];
  /** Linhas que não entraram: campo desconhecido ou valor fora das opções. */
  ignored: string[];
}

/**
 * Lê a resposta colada e devolve a ficha com o que entrou (por cima do que já havia). Linhas sem ":" ou com valor
 * vazio, entre colchetes (a IA repetiu a dica) ou "não informado" são puladas sem aviso.
 */
export function applyAiAnswer(form: AppearanceFormDefinition, current: AppearanceValues, answer: string): AiAnswer {
  const names = new Map([...fieldNames(form)].map(([name, field]) => [plain(name), { name, field }]));
  for (const tab of form.tabs) {
    for (const field of tab.fields) {
      const key = plain(field.label);
      if (!names.has(key)) {
        names.set(key, { name: field.label, field });
      }
      names.set(plain(field.key), { name: field.label, field });
    }
  }
  let values = current;
  const filled: string[] = [];
  const ignored: string[] = [];
  for (const raw of answer.split(/\r?\n/)) {
    const line = raw.replace(/\*\*/g, '').replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim();
    const colon = line.indexOf(':');
    if (colon <= 0 || line.startsWith('#')) {
      continue;
    }
    const label = line.slice(0, colon).trim();
    const text = line.slice(colon + 1).trim().replace(/\.$/, '');
    if (!text || /^\[.*\]$/.test(text) || /^(n[aã]o informad[oa]|n\/a|-+|—)$/i.test(text)) {
      continue;
    }
    const match = names.get(plain(label));
    const value = match ? parseValue(match.field, text) : null;
    if (!match || value === null) {
      ignored.push(line.length > 90 ? `${line.slice(0, 90)}…` : line);
      continue;
    }
    values = withValue(values, match.field.key, value);
    if (!filled.includes(match.name)) {
      filled.push(match.name);
    }
  }
  return { values, filled, ignored };
}
