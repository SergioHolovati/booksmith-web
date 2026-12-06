import { approvedCount, NOVELA_STYLES, pendingSheets } from './novela-page';

describe('novela', () => {
  it('conta só as folhas aprovadas e tem os 5 estilos do servidor', () => {
    const member = (approved: boolean) => ({ characterId: 'x', name: 'Lia', missing: [], sheetImageId: null,
      sheetUrl: null, approved, exampleImageId: null, exampleUrl: null, faces: [] });
    expect(approvedCount([member(true), member(false), member(true)])).toBe(2);
    expect(NOVELA_STYLES.map((s) => s.value)).toEqual(['anime', 'realistic', 'render3d', 'watercolor', 'comic']);
  });

  it('gerar tudo desenha quem ainda não tem folha, mesmo com a ficha incompleta', () => {
    const member = (id: string, missing: string[], sheetUrl: string | null) => ({ characterId: id, name: id, missing,
      sheetImageId: null, sheetUrl, approved: false, exampleImageId: null, exampleUrl: null, faces: [] });
    const cast = [member('a', [], null), member('b', ['Altura'], null), member('c', [], '/f.png')];
    expect(pendingSheets({ bookId: 'l', title: 'L', style: 'realistic', cast, kids: false }).map((m) => m.characterId)).toEqual(['a', 'b']);
    expect(pendingSheets({ bookId: 'l', title: 'L', style: null, cast, kids: false })).toEqual([]);
  });
});
