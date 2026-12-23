import { ChapterStat } from '../../core/api/shelf.api';
import { biggestDrop, fillDays } from './work-stats';

function chapter(number: number, readers: number, reached = 0): ChapterStat {
  return { number, sourceChapterId: `c${number}`, title: `Cap ${number}`, readers, readers7d: 0, reached, stopped: 0, likes: 0, comments: 0 };
}

describe('work-stats', () => {
  it('fills the last days with zero, oldest first, ending today', () => {
    const days = fillDays([{ day: '2026-12-23', readers: 4 }, { day: '2026-12-20', readers: 2 }], new Date(2026, 11, 23), 5);
    expect(days).toEqual([
      { day: '2026-12-19', readers: 0 },
      { day: '2026-12-20', readers: 2 },
      { day: '2026-12-21', readers: 0 },
      { day: '2026-12-22', readers: 0 },
      { day: '2026-12-23', readers: 4 },
    ]);
  });

  it('crosses month boundaries', () => {
    const days = fillDays([], new Date(2027, 0, 2), 3);
    expect(days.map((d) => d.day)).toEqual(['2026-12-31', '2027-01-01', '2027-01-02']);
  });

  it('points the biggest drop of 30% or more', () => {
    expect(biggestDrop([chapter(1, 40), chapter(2, 35), chapter(3, 12), chapter(4, 10)])).toEqual({ from: 2, to: 3 });
  });

  it('ignores small numbers and gentle declines', () => {
    expect(biggestDrop([chapter(1, 4), chapter(2, 0)])).toBeNull();
    expect(biggestDrop([chapter(1, 20), chapter(2, 16), chapter(3, 13)])).toBeNull();
    expect(biggestDrop([])).toBeNull();
  });

  it('prefers readers with an account when there are enough of them', () => {
    // Aberturas caem de 1 para 2, mas quem tem conta cai de 2 para 3
    const chapters = [chapter(1, 50, 10), chapter(2, 20, 9), chapter(3, 18, 3)];
    expect(biggestDrop(chapters)).toEqual({ from: 2, to: 3 });
  });
});
