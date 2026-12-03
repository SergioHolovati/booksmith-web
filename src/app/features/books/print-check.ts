import { PrintCheckIllustration } from '../../core/models/api.models';
import { appLocale, translate } from '../../core/i18n/i18n';

/** Quantas ilustrações aparecem pelo nome no aviso; o resto vira "e mais N". */
export const LISTED = 3;

/** As que não saem bem na impressão: abaixo de 300 DPI ou fora do PDF (WebP). */
export function blurry(illustrations: PrintCheckIllustration[]): PrintCheckIllustration[] {
  return illustrations.filter((i) => !i.ok);
}

/** "O mapa de Vel" (capítulo O mapa); sem legenda, só o capítulo. */
export function illustrationName(item: PrintCheckIllustration): string {
  return item.caption ? `"${item.caption}" (${item.chapter})` : translate('books.printCheck.aIlustracaoDe', { p0: item.chapter });
}

/** O que fazer com uma ilustração que não sai bem. */
export function illustrationProblem(item: PrintCheckIllustration): string {
  if (!item.printable) {
    return translate('books.printCheck.estaEmWebpE', { p0: illustrationName(item) });
  }
  return translate('books.printCheck.saiComDpiPara', {
    p0: illustrationName(item),
    p1: item.dpi,
    p2: item.minWidthPx.toLocaleString(appLocale()),
  });
}

/** O resumo do aviso: quantas saem borradas, as primeiras pelo nome. null = todas boas (ou nenhuma). */
export function printCheckSummary(illustrations: PrintCheckIllustration[]): string | null {
  const bad = blurry(illustrations);
  if (!bad.length) {
    return null;
  }
  const head = bad.length === 1
    ? translate('books.printCheck.n1IlustracaoPodeSair')
    : translate('books.printCheck.deIlustracoesPodemSair', { p0: bad.length, p1: illustrations.length });
  const listed = bad.slice(0, LISTED).map(illustrationProblem);
  const more = bad.length > LISTED ? [translate('books.printCheck.eMais', { p0: bad.length - LISTED })] : [];
  return [head, ...listed, ...more].join(' ');
}
