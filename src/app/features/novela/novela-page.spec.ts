import { HttpErrorResponse } from '@angular/common/http';

import { approvedCount, NOVELA_STYLES, pendingSheets, startWhenThereIsRoom } from './novela-page';

const busy = () => new HttpErrorResponse({ status: 429, error: { code: 'novela_images_busy' } });

describe('novela', () => {
  it('conta só as folhas aprovadas e tem os 5 estilos do servidor', () => {
    const member = (approved: boolean) => ({ characterId: 'x', name: 'Lia', missing: [], sheetImageId: null,
      sheetUrl: null, approved, exampleImageId: null, exampleUrl: null, faces: [], voice: null });
    expect(approvedCount([member(true), member(false), member(true)])).toBe(2);
    expect(NOVELA_STYLES.map((s) => s.value)).toEqual(['anime', 'realistic', 'render3d', 'watercolor', 'comic']);
  });

  it('gerar tudo desenha quem ainda não tem folha, mesmo com a ficha incompleta', () => {
    const member = (id: string, missing: string[], sheetUrl: string | null) => ({ characterId: id, name: id, missing,
      sheetImageId: null, sheetUrl, approved: false, exampleImageId: null, exampleUrl: null, faces: [], voice: null });
    const cast = [member('a', [], null), member('b', ['Altura'], null), member('c', [], '/f.png')];
    expect(pendingSheets({ bookId: 'l', title: 'L', style: 'realistic', cast, kids: false, narratorVoice: null, filmFinish: true }).map((m) => m.characterId)).toEqual(['a', 'b']);
    expect(pendingSheets({ bookId: 'l', title: 'L', style: null, cast, kids: false, narratorVoice: null, filmFinish: true })).toEqual([]);
  });

  it('com a fila da pessoa cheia, o gerar tudo espera uma vaga e pede de novo', async () => {
    let tries = 0;
    const waits: number[] = [];
    await startWhenThereIsRoom(async () => {
      tries++;
      if (tries < 3) {
        throw busy();
      }
    }, async () => { waits.push(tries); }, () => false);
    expect(tries).toBe(3);
    expect(waits).toEqual([1, 2]);
  });

  it('outro erro (cota da semana) ou a tela fechada param na hora', async () => {
    const quota = new HttpErrorResponse({ status: 429, error: { code: 'illustration_weekly_limit' } });
    await expect(startWhenThereIsRoom(() => Promise.reject(quota), async () => undefined, () => false)).rejects.toBe(quota);
    const full = busy();
    await expect(startWhenThereIsRoom(() => Promise.reject(full), async () => undefined, () => true)).rejects.toBe(full);
  });
});
