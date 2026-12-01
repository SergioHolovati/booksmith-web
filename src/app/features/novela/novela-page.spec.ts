import { approvedCount, NOVELA_STYLES } from './novela-page';

describe('novela', () => {
  it('conta só as folhas aprovadas e tem os 5 estilos do servidor', () => {
    const member = (approved: boolean) => ({ characterId: 'x', name: 'Lia', missing: [], sheetImageId: null,
      sheetUrl: null, approved, exampleImageId: null, exampleUrl: null });
    expect(approvedCount([member(true), member(false), member(true)])).toBe(2);
    expect(NOVELA_STYLES.map((s) => s.value)).toEqual(['anime', 'realistic', 'render3d', 'watercolor', 'comic']);
  });
});
