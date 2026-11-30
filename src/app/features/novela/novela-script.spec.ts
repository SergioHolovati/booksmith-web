import { describe, expect, it } from 'vitest';

import { NovelaEpisode, NovelaScene } from '../../core/api/novela.api';
import { anyRunning, playlist } from './novela-script';

function scene(position: number, videoState: NovelaScene['videoState'], videoUrl: string | null = null): NovelaScene {
  return {
    id: 's' + position, position, description: 'cena', narration: null, characterIds: [], frameImageId: null,
    frameUrl: null, frameApproved: false, videoState, videoUrl, videoError: null,
  };
}

describe('episódio da novela', () => {
  const episode: NovelaEpisode = {
    id: 'e1', number: 1, title: 'O começo', synopsis: null, approved: false,
    scenes: [scene(1, 'ready', '/v/1.mp4'), scene(2, 'queued'), scene(3, 'ready', '/v/3.mp4'), scene(4, null)],
  };

  it('toca só as cenas com vídeo pronto, na ordem', () => {
    expect(playlist(episode).map((s) => s.position)).toEqual([1, 3]);
  });

  it('continua consultando enquanto algum vídeo está sendo feito', () => {
    expect(anyRunning({ episodes: [episode], videoEnabled: true, sceneSeconds: 5 })).toBe(true);
    expect(anyRunning({ episodes: [{ ...episode, scenes: [scene(1, 'ready', '/v')] }], videoEnabled: true, sceneSeconds: 5 }))
      .toBe(false);
    expect(anyRunning(null)).toBe(false);
  });
});
