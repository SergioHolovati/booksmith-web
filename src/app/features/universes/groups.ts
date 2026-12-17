import { translate } from '../../core/i18n/i18n';
import { GroupKind, UniverseKind } from '../../core/models/universe.models';

/** É um agrupamento (universo, série ou coleção), e não o caderno de um livro avulso. */
export function isGroup(kind: UniverseKind | null | undefined): kind is GroupKind {
  return kind === 'universe' || kind === 'series' || kind === 'collection';
}

/** "Universo", "Série" ou "Coleção". */
export function groupLabel(kind: UniverseKind | null | undefined): string {
  switch (kind) {
    case 'series': return translate('universe.series.serie');
    case 'collection': return translate('universe.series.colecao');
    default: return translate('universe.series.universo');
  }
}

/** Uma frase do que é cada jeito de agrupar. */
export function groupExplain(kind: GroupKind): string {
  switch (kind) {
    case 'series': return translate('universe.series.serieExplica');
    case 'collection': return translate('universe.series.colecaoExplica');
    default: return translate('universe.series.universoExplica');
  }
}

/** Ícone do PrimeIcons de cada jeito. */
export function groupIcon(kind: UniverseKind | null | undefined): string {
  switch (kind) {
    case 'series': return 'pi-users';
    case 'collection': return 'pi-th-large';
    case 'book': return 'pi-book';
    default: return 'pi-globe';
  }
}

/** Personagens (pessoas), lugares e linha do tempo compartilhados: universo e série. A coleção não tem enredo. */
export function groupHasCast(kind: UniverseKind | null | undefined): boolean {
  return kind !== 'collection';
}

/** O construtor do mundo (magia, leis, mapa): só no universo. */
export function groupHasWorld(kind: UniverseKind | null | undefined): boolean {
  return kind === 'universe';
}
