import type { Translation } from 'primeng/api';

/** Textos dos componentes da PrimeNG (calendário, listas vazias, confirmações). */
export const primeng: Translation = {
  dayNames: ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'],
  dayNamesShort: ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'],
  dayNamesMin: ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'],
  monthNames: [
    'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
    'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
  ],
  monthNamesShort: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
  today: 'Hoje',
  clear: 'Limpar',
  accept: 'Sim',
  reject: 'Não',
  cancel: 'Cancelar',
  choose: 'Escolher',
  upload: 'Enviar',
  weekHeader: 'Sem',
  firstDayOfWeek: 0,
  dateFormat: 'dd/mm/yy',
  emptyMessage: 'Nada encontrado',
  emptyFilterMessage: 'Nada encontrado',
  searchMessage: '{0} resultados',
  selectionMessage: '{0} selecionados',
  emptySelectionMessage: 'Nada selecionado',
  passwordPrompt: 'Digite uma senha',
  weak: 'Fraca',
  medium: 'Média',
  strong: 'Forte',
};
