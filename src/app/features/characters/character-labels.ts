import { CharacterRole, CharacterSheet } from '../../core/models/api.models';
import { translate } from '../../core/i18n/i18n';

export const ROLE_LABEL: Record<CharacterRole, string> = {
  protagonist: translate('universe.characterLabels.protagonista'),
  antagonist: translate('universe.characterLabels.antagonista'),
  supporting: translate('universe.characterLabels.coadjuvante'),
  minor: translate('universe.characterLabels.secundario'),
};

export const ROLE_OPTIONS = (Object.keys(ROLE_LABEL) as CharacterRole[]).map((value) => ({
  value,
  label: ROLE_LABEL[value],
}));

/** Campos de texto da ficha, na ordem da tela. */
export const SHEET_FIELDS: { key: keyof CharacterSheet; label: string; placeholder: string; long: boolean }[] = [
  { key: 'age', label: translate('universe.characterLabels.idade'), placeholder: translate('universe.characterLabels.ex17OuPor'), long: false },
  { key: 'birthday', label: translate('universe.characterLabels.aniversario'), placeholder: translate('universe.characterLabels.ex3DeMarco'), long: false },
  { key: 'occupation', label: translate('universe.characterLabels.ocupacao'), placeholder: translate('universe.characterLabels.exBaristaEstudanteCacadora'), long: false },
  { key: 'personality', label: translate('universe.characterLabels.personalidade'), placeholder: translate('universe.characterLabels.comoElaETeimosa'), long: true },
  { key: 'voice', label: translate('universe.characterLabels.jeitoDeFalar'), placeholder: translate('universe.characterLabels.giriasSotaqueFrasesTipicas'), long: true },
  { key: 'desires', label: translate('universe.characterLabels.oQueDeseja'), placeholder: translate('universe.characterLabels.oQueMoveO'), long: true },
  { key: 'fears', label: translate('universe.characterLabels.medos'), placeholder: translate('universe.characterLabels.doQueTemMedo'), long: true },
  { key: 'secrets', label: translate('universe.characterLabels.segredos'), placeholder: translate('universe.characterLabels.oQueEscondeDos'), long: true },
  { key: 'backstory', label: translate('universe.characterLabels.historia'), placeholder: translate('universe.characterLabels.oQueAconteceuAntes'), long: true },
  { key: 'notes', label: translate('universe.characterLabels.anotacoes'), placeholder: translate('universe.characterLabels.qualquerOutraCoisa'), long: true },
];
