import { describe, expect, it } from 'vitest';

import {
  MAX_FILM_SCENES, NovelaEpisode, NovelaFilm, NovelaMoment, NovelaScene, NovelaScript,
} from '../../core/api/novela.api';
import {
  anyRunning, episodeCost, episodePlan, filmSeconds, isOpen, keepSpeakers, linesOf, momentsByChapter, moveLine, playlist, sameLines, sceneStatus,
  togglePick, directionOf, secondsOf, totalSeconds, screenplayChanged,
} from './novela-script';

function scene(position: number, videoState: NovelaScene['videoState'], videoUrl: string | null = null): NovelaScene {
  return {
    id: 's' + position, position, description: 'cena', narration: null, characterIds: [], frameImageId: null,
    frameUrl: null, frameApproved: false, videoState, videoUrl, videoError: null, frameReference: 'sheets', speakerId: null, voice: null, lines: [], worldIds: [], cameraShot: null, cameraMove: null, lighting: null, seconds: null,
  };
}

function film(status: NovelaFilm['status']): NovelaFilm {
  return { id: 'f1', title: 'Filme', sceneIds: ['s1'], status, url: null, error: null, seconds: 5, createdAt: '' };
}

describe('episódio da novela', () => {
  const episode: NovelaEpisode = {
    id: 'e1', number: 1, title: 'O começo', synopsis: null, approved: false, chapterId: null, chapterTitle: null,
    scenes: [scene(1, 'ready', '/v/1.mp4'), scene(2, 'queued'), scene(3, 'ready', '/v/3.mp4'), scene(4, null)],
    filmWanted: false, screenplay: null,
  };
  const script = (episodes: NovelaEpisode[], films: NovelaFilm[] = []): NovelaScript =>
    ({ episodes, films, moments: [], videoEnabled: true, sceneSeconds: 5, videoPaused: false, videoCredit: 'house',
      videoUsdPerSecond: 0.48 });

  it('toca só as cenas com vídeo pronto, na ordem', () => {
    expect(playlist(episode).map((s) => s.position)).toEqual([1, 3]);
  });

  it('continua consultando enquanto algum vídeo ou filme está sendo feito', () => {
    const done = { ...episode, scenes: [scene(1, 'ready', '/v')] };
    expect(anyRunning(script([episode]))).toBe(true);
    expect(anyRunning(script([done]))).toBe(false);
    expect(anyRunning(script([done], [film('rendering')]))).toBe(true);
    expect(anyRunning(script([done], [film('ready')]))).toBe(false);
    expect(anyRunning(null)).toBe(false);
  });
});

describe('cenas do filme', () => {
  it('ficam na ordem em que foram marcadas e saem ao desmarcar', () => {
    let picked = togglePick([], 's3');
    picked = togglePick(picked, 's1');
    expect(picked).toEqual(['s3', 's1']);
    expect(togglePick(picked, 's3')).toEqual(['s1']);
  });

  it('param no máximo de cenas', () => {
    const full = Array.from({ length: MAX_FILM_SCENES }, (_, i) => 's' + i);
    expect(togglePick(full, 'outra')).toEqual(full);
    expect(filmSeconds(full, 5)).toBe(MAX_FILM_SCENES * 5);
  });
});

describe('momentos do livro', () => {
  const moment = (id: string, chapter: number | null): NovelaMoment => ({
    id, chapterId: chapter ? 'c' + chapter : null, chapterPosition: chapter, chapterTitle: chapter ? 'Título ' + chapter : null,
    position: 1, title: 'Momento ' + id, summary: '', excerpt: null, characterIds: [], used: false,
  });

  it('agrupa por capítulo, na ordem em que vieram', () => {
    const groups = momentsByChapter([moment('a', 1), moment('b', 1), moment('c', 3)]);
    expect(groups.map((g) => g.title)).toEqual(['Capítulo 1: Título 1', 'Capítulo 3: Título 3']);
    expect(groups[0].moments.map((m) => m.id)).toEqual(['a', 'b']);
  });
});

describe('cards que abrem e fecham', () => {
  it('episódio começa aberto e cena começa fechada, até o autor mudar', () => {
    expect(isOpen({}, 'e1', 'episode')).toBe(true);
    expect(isOpen({}, 's1', 'scene')).toBe(false);
    expect(isOpen({ e1: false, s1: true }, 'e1', 'episode')).toBe(false);
    expect(isOpen({ e1: false, s1: true }, 's1', 'scene')).toBe(true);
  });

  it('a cena fechada mostra em que pé está', () => {
    expect(sceneStatus(scene(1, 'ready', 'v.mp4'))).toBe('vídeo pronto');
    expect(sceneStatus(scene(1, 'queued'))).toBe('fazendo o vídeo');
    expect(sceneStatus({ ...scene(1, null), frameUrl: 'q.png', frameApproved: true })).toBe('quadro aprovado');
    expect(sceneStatus(scene(1, null))).toBe('');
  });
});

describe('crédito de vídeo', () => {
  it('mostra o saldo como no painel da fal.ai', async () => {
    const { money } = await import('./novela-video-key');
    expect(money(8.56)).toBe('US$ 8,56');
    expect(money(-2)).toBe('US$ -2,00');
    expect(money(null)).toBe('');
  });
});

describe('falas da cena', () => {
  const narrador = { speakerId: null, text: 'Eu não estava sozinho.', voice: 'grave' };
  const monstro = { speakerId: 'w', text: 'Te achei.', voice: 'voz doce de menina de 8 anos' };

  it('a cena antiga vira uma fala; a nova traz a lista', () => {
    expect(linesOf({ ...scene(1, null), narration: 'Oi', speakerId: 'w', voice: 'rouca' }))
      .toEqual([{ speakerId: 'w', text: 'Oi', voice: 'rouca' }]);
    expect(linesOf(scene(1, null))).toEqual([]);
    expect(linesOf({ ...scene(1, null), narration: 'x', lines: [narrador, monstro] })).toEqual([narrador, monstro]);
  });

  it('sobe e desce as falas, sem passar das pontas', () => {
    expect(moveLine([narrador, monstro], 1, -1)).toEqual([monstro, narrador]);
    expect(moveLine([narrador, monstro], 0, -1)).toEqual([narrador, monstro]);
  });

  it('quem sai da cena volta a ser o narrador, e espaços não contam como mudança', () => {
    expect(keepSpeakers([monstro], [])[0].speakerId).toBeNull();
    expect(sameLines([{ ...monstro, text: ' Te achei. ' }, { speakerId: null, text: ' ', voice: null }], [monstro])).toBe(true);
    expect(sameLines([monstro, narrador], [narrador, monstro])).toBe(false);
  });
});

describe('episódio inteiro', () => {
  const withFrame = (s: NovelaScene, approved: boolean): NovelaScene => ({ ...s, frameUrl: '/f.jpg', frameApproved: approved });
  const ep = (scenes: NovelaScene[], filmWanted = false): NovelaEpisode => ({
    id: 'e1', number: 1, title: 'O começo', synopsis: null, approved: false, chapterId: null, chapterTitle: null,
    scenes, filmWanted, screenplay: null,
  });

  it('separa quadros a gerar, a aprovar e as cenas que ainda pedem vídeo', () => {
    const plan = episodePlan(ep([
      scene(1, 'ready', '/v/1.mp4'), scene(2, 'queued'), scene(3, null), withFrame(scene(4, null), false),
      withFrame(scene(5, 'failed'), true),
    ]));
    expect(plan.noFrame.map((s) => s.position)).toEqual([3]);
    expect(plan.unapproved.map((s) => s.position)).toEqual([4]);
    expect(plan.toVideo.map((s) => s.position)).toEqual([3, 4, 5]);
    expect(plan.allReady).toBe(false);
    expect(episodePlan(ep([scene(1, 'ready', '/v')])).allReady).toBe(true);
    expect(episodePlan(ep([])).allReady).toBe(false);
  });

  it('no plano sem imagens (Grátis) não há quadro a gerar nem a aprovar: o vídeo sai do texto', () => {
    const plan = episodePlan(ep([scene(1, null), withFrame(scene(2, null), false), scene(3, 'ready', '/v')]), false);
    expect(plan.noFrame).toEqual([]);
    expect(plan.unapproved).toEqual([]);
    expect(plan.toVideo.map((s) => s.position)).toEqual([1, 2]);
  });

  it('estima o custo pelas cenas, segundos e preço por segundo', () => {
    expect(episodeCost(6, 5, 0.48)).toBe(14.4);
    expect(episodeCost(3, 5, 0)).toBe(0);
  });

  it('continua consultando até o filme automático começar', () => {
    const base = { films: [], moments: [], videoEnabled: true, sceneSeconds: 5, videoPaused: false,
      videoCredit: 'house' as const, videoUsdPerSecond: 0.48 };
    expect(anyRunning({ ...base, episodes: [ep([scene(1, 'ready', '/v')], true)] })).toBe(true);
    expect(anyRunning({ ...base, episodes: [ep([scene(1, 'ready', '/v')], false)] })).toBe(false);
    expect(anyRunning({ ...base, episodes: [ep([scene(1, 'failed')], true)] })).toBe(false);
  });
});

describe('direção da cena', () => {
  it('muda só o que veio e a luz em branco volta a ser do gerador', () => {
    const scene = { cameraShot: 'wide' as const, cameraMove: 'push' as const, lighting: 'noite', seconds: 10 as const };
    expect(directionOf(scene, { cameraShot: 'close' })).toEqual({ cameraShot: 'close', cameraMove: 'push', lighting: 'noite', seconds: 10 });
    expect(directionOf(scene, { cameraMove: null })).toEqual({ cameraShot: 'wide', cameraMove: null, lighting: 'noite', seconds: 10 });
    expect(directionOf(scene, { lighting: '  ' })).toEqual({ cameraShot: 'wide', cameraMove: 'push', lighting: null, seconds: 10 });
    expect(directionOf(scene, { seconds: null }).seconds).toBeNull();
    expect(directionOf(scene, { lighting: ' fim de tarde ' }).lighting).toBe('fim de tarde');
  });
});

describe('roteiro e duração das cenas', () => {
  it('cada cena conta a sua duração; sem duração própria, a padrão', () => {
    expect(secondsOf({ seconds: 15 }, 5)).toBe(15);
    expect(secondsOf({ seconds: null }, 5)).toBe(5);
    expect(totalSeconds([{ seconds: 10 }, { seconds: null }, { seconds: 15 }], 5)).toBe(30);
  });

  it('o roteiro só muda quando o texto muda, não os espaços', () => {
    expect(screenplayChanged(undefined, 'CASA - MANHÃ')).toBe(false);
    expect(screenplayChanged(' CASA - MANHÃ ', 'CASA - MANHÃ')).toBe(false);
    expect(screenplayChanged('CASA - NOITE', 'CASA - MANHÃ')).toBe(true);
    expect(screenplayChanged('Novo', null)).toBe(true);
  });
});
