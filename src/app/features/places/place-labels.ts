import { PlaceSheet, PlaceSummary, PlaceType } from '../../core/models/api.models';
import { appLocale, translate } from '../../core/i18n/i18n';

export const PLACE_TYPE_LABEL: Record<PlaceType, string> = {
  city: translate('universe.placeLabels.cidade'),
  town: translate('universe.placeLabels.vilaPovoado'),
  neighborhood: translate('universe.placeLabels.bairro'),
  building: translate('universe.placeLabels.construcao'),
  home: translate('universe.placeLabels.casa'),
  school: translate('universe.placeLabels.escola'),
  workplace: translate('universe.placeLabels.trabalho'),
  shop: translate('universe.placeLabels.comercio'),
  nature: translate('universe.placeLabels.natureza'),
  water: translate('universe.placeLabels.marRioLago'),
  mountain: translate('universe.placeLabels.montanha'),
  realm: translate('universe.placeLabels.reinoPais'),
  region: translate('universe.placeLabels.regiao'),
  planet: translate('universe.placeLabels.planetaMundo'),
  vehicle: translate('universe.placeLabels.veiculoNave'),
  other: translate('universe.placeLabels.outro'),
};

export const PLACE_TYPE_OPTIONS = (Object.keys(PLACE_TYPE_LABEL) as PlaceType[]).map((value) => ({
  value,
  label: PLACE_TYPE_LABEL[value],
}));

export const PLACE_ICON: Partial<Record<PlaceType, string>> = {
  city: 'pi-building',
  town: 'pi-home',
  neighborhood: 'pi-map',
  building: 'pi-building',
  home: 'pi-home',
  school: 'pi-book',
  workplace: 'pi-briefcase',
  shop: 'pi-shop',
  nature: 'pi-sun',
  water: 'pi-cloud',
  mountain: 'pi-chevron-up',
  realm: 'pi-flag',
  region: 'pi-map',
  planet: 'pi-globe',
  vehicle: 'pi-car',
};

/** Campos de texto da ficha, na ordem da tela. */
export const PLACE_FIELDS: { key: keyof PlaceSheet; label: string; placeholder: string; long: boolean }[] = [
  { key: 'location', label: translate('universe.placeLabels.ondeFica'), placeholder: translate('universe.placeLabels.exNaEsquinaDa'), long: false },
  { key: 'description', label: translate('universe.placeLabels.descricao'), placeholder: translate('universe.placeLabels.comoEOLugar'), long: true },
  { key: 'atmosphere', label: translate('universe.placeLabels.climaESensacoes'), placeholder: translate('universe.placeLabels.sonsCheirosLuzTemperatura'), long: true },
  { key: 'rules', label: translate('universe.placeLabels.regrasDoLugar'), placeholder: translate('universe.placeLabels.oQuePodeOu'), long: true },
  { key: 'history', label: translate('universe.placeLabels.historia'), placeholder: translate('universe.placeLabels.oQueAconteceuAqui'), long: true },
  { key: 'notes', label: translate('universe.placeLabels.anotacoes'), placeholder: translate('universe.placeLabels.qualquerOutraCoisa'), long: true },
];

export interface PlaceNode {
  place: PlaceSummary;
  depth: number;
}

/**
 * Lugares em árvore, achatada para a lista: cada lugar seguido do que está dentro dele, em ordem
 * alfabética. Lugares cujo "dentro de" sumiu aparecem na raiz.
 */
export function placeTree(places: PlaceSummary[]): PlaceNode[] {
  const ids = new Set(places.map((p) => p.id));
  const children = new Map<string | null, PlaceSummary[]>();
  for (const place of places) {
    const parent = place.parentId && ids.has(place.parentId) ? place.parentId : null;
    children.set(parent, [...(children.get(parent) ?? []), place]);
  }
  const result: PlaceNode[] = [];
  const visit = (parent: string | null, depth: number, seen: Set<string>) => {
    const list = [...(children.get(parent) ?? [])].sort((a, b) => a.name.localeCompare(b.name, appLocale()));
    for (const place of list) {
      if (seen.has(place.id)) {
        continue;
      }
      seen.add(place.id);
      result.push({ place, depth });
      visit(place.id, depth + 1, seen);
    }
  };
  visit(null, 0, new Set());
  return result;
}

/** Ids do lugar e de tudo o que está dentro dele: não podem ser escolhidos como "dentro de". */
export function selfAndDescendants(places: PlaceSummary[], id: string): Set<string> {
  const result = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const place of places) {
      if (place.parentId && result.has(place.parentId) && !result.has(place.id)) {
        result.add(place.id);
        grew = true;
      }
    }
  }
  return result;
}
