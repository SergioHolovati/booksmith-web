import { CharacterSummary, Relation, RelationKind } from '../../core/models/api.models';
import { appLocale, translate } from '../../core/i18n/i18n';

/**
 * Tipos de relação. `forward` é como se lê de quem a relação parte ("Ana é mãe de Lia"); `backward`, do outro
 * lado ("Lia é filha de Ana"). Nos tipos sem direção, os dois textos são iguais. `group` dá a cor no mapa.
 */
export const RELATION_KINDS: {
  value: RelationKind;
  label: string;
  forward: string;
  backward: string;
  group: 'family' | 'love' | 'bond' | 'conflict' | 'duty' | 'other';
}[] = [
  { value: 'parent', label: translate('universe.relationKinds.paiOuMae'), forward: translate('universe.relationKinds.paiOuMaeDe'), backward: translate('universe.relationKinds.filhoOuFilhaDe'), group: 'family' },
  { value: 'sibling', label: translate('universe.relationKinds.irmaos'), forward: translate('universe.relationKinds.irmaoOuIrmaDe'), backward: translate('universe.relationKinds.irmaoOuIrmaDe'), group: 'family' },
  { value: 'spouse', label: translate('universe.relationKinds.casados'), forward: translate('universe.relationKinds.casadoACom'), backward: translate('universe.relationKinds.casadoACom'), group: 'love' },
  { value: 'romance', label: translate('universe.relationKinds.romance'), forward: translate('universe.relationKinds.romanceCom'), backward: translate('universe.relationKinds.romanceCom'), group: 'love' },
  { value: 'friend', label: translate('universe.relationKinds.amizade'), forward: translate('universe.relationKinds.amigoADe'), backward: translate('universe.relationKinds.amigoADe'), group: 'bond' },
  { value: 'ally', label: translate('universe.relationKinds.aliados'), forward: translate('universe.relationKinds.aliadoADe'), backward: translate('universe.relationKinds.aliadoADe'), group: 'bond' },
  { value: 'mentor', label: translate('universe.relationKinds.mentor'), forward: translate('universe.relationKinds.mentorADe'), backward: translate('universe.relationKinds.aprendizDe'), group: 'duty' },
  { value: 'serves', label: translate('universe.relationKinds.serveA'), forward: translate('universe.relationKinds.serveA2'), backward: translate('universe.relationKinds.servidoAPor'), group: 'duty' },
  { value: 'rival', label: translate('universe.relationKinds.rivais'), forward: translate('universe.relationKinds.rivalDe'), backward: translate('universe.relationKinds.rivalDe'), group: 'conflict' },
  { value: 'enemy', label: translate('universe.relationKinds.inimigos'), forward: translate('universe.relationKinds.inimigoADe'), backward: translate('universe.relationKinds.inimigoADe'), group: 'conflict' },
  { value: 'other', label: translate('universe.relationKinds.outra'), forward: translate('universe.relationKinds.ligadoAA'), backward: translate('universe.relationKinds.ligadoAA'), group: 'other' },
];

export const GROUP_COLOR: Record<(typeof RELATION_KINDS)[number]['group'], string> = {
  family: '#d6a06a',
  love: '#e0789a',
  bond: '#6aa35a',
  conflict: '#d0583c',
  duty: '#4a7fc2',
  other: '#8a8a8a',
};

export function kindInfo(kind: RelationKind): (typeof RELATION_KINDS)[number] {
  return RELATION_KINDS.find((k) => k.value === kind) ?? RELATION_KINDS[RELATION_KINDS.length - 1];
}

/** Como a relação se lê do ponto de vista de um personagem: "mãe de Lia", "filha de Ana". */
export function describeFor(relation: Relation, characterId: string): { text: string; other: string; otherId: string } {
  const info = kindInfo(relation.kind);
  const outgoing = relation.from.id === characterId;
  const other = outgoing ? relation.to : relation.from;
  return { text: outgoing ? info.forward : info.backward, other: other.name, otherId: other.id };
}

/**
 * Posições do mapa de relações: personagens com relação num círculo (os mais ligados primeiro, para o desenho
 * ficar equilibrado), os sem relação de fora. Coordenadas num quadro de 0 a 100.
 */
export function relationLayout(
  characters: CharacterSummary[],
  relations: Relation[],
): { id: string; name: string; x: number; y: number; links: number }[] {
  const links = new Map<string, number>();
  for (const r of relations) {
    links.set(r.from.id, (links.get(r.from.id) ?? 0) + 1);
    links.set(r.to.id, (links.get(r.to.id) ?? 0) + 1);
  }
  const linked = characters
    .filter((c) => links.has(c.id))
    .sort((a, b) => (links.get(b.id) ?? 0) - (links.get(a.id) ?? 0) || a.name.localeCompare(b.name, appLocale()));
  const radius = linked.length <= 2 ? 25 : 38;
  return linked.map((c, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / linked.length;
    return {
      id: c.id,
      name: c.name,
      x: Math.round((50 + radius * Math.cos(angle)) * 10) / 10,
      y: Math.round((50 + radius * Math.sin(angle)) * 10) / 10,
      links: links.get(c.id) ?? 0,
    };
  });
}
