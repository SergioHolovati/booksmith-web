import { batches, fitInside, MAX_SIDE } from './shrink-photo';

describe('fotos para a IA', () => {
  it('reduz pelo lado maior e não amplia foto pequena', () => {
    expect(fitInside(4032, 3024)).toEqual({ width: MAX_SIDE, height: 1176 });
    expect(fitInside(3024, 4032)).toEqual({ width: 1176, height: MAX_SIDE });
    expect(fitInside(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it('manda em lotes de 6, na ordem', () => {
    const fotos = Array.from({ length: 14 }, (_, i) => i + 1);

    expect(batches(fotos).map((b) => b.length)).toEqual([6, 6, 2]);
    expect(batches(fotos)[2]).toEqual([13, 14]);
  });
});
