import { translate } from '../../core/i18n/i18n';
import { SeriesGenre } from '../../core/models/universe.models';

/** "Religiosa (cristã)", "Espiritualidade", "Autoajuda", "Educativa" ou "Outra". */
export function seriesGenreLabel(genre: SeriesGenre | null): string {
  switch (genre) {
    case 'CHRISTIAN': return translate('universe.series.generoCHRISTIAN');
    case 'SPIRITUAL': return translate('universe.series.generoSPIRITUAL');
    case 'SELF_HELP': return translate('universe.series.generoSELF_HELP');
    case 'EDUCATIONAL': return translate('universe.series.generoEDUCATIONAL');
    default: return translate('universe.series.generoOTHER');
  }
}
