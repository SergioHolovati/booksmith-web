import { translate } from '../../../core/i18n/i18n';

/**
 * Os modelos das páginas do livro (os mesmos do servidor, Manuscripts.BookPages.TEMPLATE): o que fica entre colchetes
 * é para completar. Linha com colchete não sai no livro, e a conferência para a gráfica avisa.
 */
export const CREDIT_ROLES = [
  { role: translate('books.pageTemplates.edicao'), hint: translate('books.pageTemplates.editoraOuEdicaoIndependente') },
  { role: translate('books.pageTemplates.revisao'), hint: translate('books.pageTemplates.nomeDeQuemRevisou') },
  { role: translate('books.pageTemplates.ilustracao'), hint: translate('books.pageTemplates.nomeDeQuemIlustrou') },
  { role: translate('books.pageTemplates.capa'), hint: translate('books.pageTemplates.nomeDeQuemFez') },
  { role: translate('books.pageTemplates.projetoGraficoEDiagramacao'), hint: 'nome' },
] as const;

export const ABOUT_TEMPLATE =
  translate('books.pageTemplates.conteEmPoucasLinhas');

export const DEDICATION_TEMPLATE = translate('books.pageTemplates.paraQuemEEste');
export const EPIGRAPH_TEMPLATE = translate('books.pageTemplates.umaFraseQueAbre');
export const EPIGRAPH_SOURCE_TEMPLATE = translate('books.pageTemplates.deQuemEA');
export const ACKNOWLEDGMENTS_TEMPLATE = translate('books.pageTemplates.aQuemVoceQuer');

export const COLOPHON_TEMPLATE =
  translate('books.pageTemplates.esteLivroFoiComposto');

const PLACEHOLDER = /\[[^\]\n]{1,120}\]/;

/** As linhas que ainda têm campo do modelo para completar. */
export function pendingLines(text: string | null | undefined): string[] {
  return (text ?? '').split('\n').map((l) => l.trim()).filter((l) => PLACEHOLDER.test(l));
}

export type PageStatus = 'ok' | 'pending' | 'empty';

/** Pronta (tem texto e nada por completar), por completar (tem colchete) ou vazia. */
export function pageStatus(text: string | null | undefined): PageStatus {
  if (pendingLines(text).length) {
    return 'pending';
  }
  return (text ?? '').trim() ? 'ok' : 'empty';
}

/** O valor de uma função nos créditos ("Revisão: Ana" → "Ana"); campo do modelo ainda por completar = vazio. */
export function creditValue(credits: string, role: string): string {
  const line = credits.split('\n').find((l) => l.trim().toLowerCase().startsWith(role.toLowerCase() + ':'));
  if (!line) {
    return '';
  }
  const value = line.slice(line.indexOf(':') + 1).trim();
  return PLACEHOLDER.test(value) ? '' : value;
}

/**
 * Os créditos com a função preenchida: troca a linha dela (ou acrescenta no fim). Valor vazio volta ao campo do
 * modelo, que não sai no livro.
 */
export function withCredit(credits: string, role: string, value: string, hint: string): string {
  const text = value.trim() ? `${role}: ${value.trim()}` : `${role}: [${hint}]`;
  const lines = credits ? credits.split('\n') : [];
  const index = lines.findIndex((l) => l.trim().toLowerCase().startsWith(role.toLowerCase() + ':'));
  if (index >= 0) {
    lines[index] = text;
  } else {
    lines.push(text);
  }
  return lines.join('\n');
}
