import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { ManuscriptApi } from '../../core/api/manuscript.api';
import { DEFAULT_RATE, VoiceReader, onlyPlainVoices, pickVoice } from './voice-reader';

class FakeUtterance {
  lang = '';
  volume = 1;
  rate = 1;
  voice: unknown = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  constructor(readonly text: string) {}
}

const voices = [
  { lang: 'pt-BR', name: 'Maria', localService: true },
  { lang: 'pt-BR', name: 'Google português do Brasil', localService: false },
];

function setup() {
  localStorage.clear();
  const spoken: FakeUtterance[] = [];
  const synth = {
    speak: (u: FakeUtterance) => spoken.push(u),
    cancel: vi.fn(),
    getVoices: () => voices,
  };
  const g = globalThis as Record<string, unknown>;
  g['speechSynthesis'] = synth;
  g['SpeechSynthesisUtterance'] = FakeUtterance;
  const chapters: Record<string, { title: string; content: unknown }> = {
    c1: { title: 'A chegada', content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Um.' }] }] } },
    c2: { title: '', content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Dois.' }] }] } },
    c3: { title: 'Fim', content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Três.' }] }] } },
  };
  TestBed.configureTestingModule({
    providers: [{ provide: ManuscriptApi, useValue: { getChapter: (id: string) => of(chapters[id]) } }],
  });
  const reader = TestBed.inject(VoiceReader);
  const finish = () => spoken.at(-1)?.onend?.();
  return { reader, spoken, synth, finish };
}

const flush = () => new Promise((resolve) => setTimeout(resolve));

describe('VoiceReader', () => {
  afterEach(() => {
    delete (globalThis as Record<string, unknown>)['speechSynthesis'];
    delete (globalThis as Record<string, unknown>)['SpeechSynthesisUtterance'];
  });

  it('lê os capítulos pedidos em ordem, com o título antes, e para no fim', async () => {
    const { reader, spoken, finish } = setup();
    await reader.read('b1', ['c1', 'c2', 'c3'], 2, 3);
    expect(reader.state()).toBe('playing');
    expect(reader.chapterNumber()).toBe(2);
    expect(spoken.map((u) => u.text)).toEqual(['Capítulo 2.']);
    finish();
    expect(reader.passage()).toBe('Dois.');
    finish();
    await flush();
    expect(reader.chapterNumber()).toBe(3);
    finish();
    finish();
    await flush();
    expect(spoken.map((u) => u.text)).toEqual(['Capítulo 2.', 'Dois.', 'Capítulo 3: Fim.', 'Três.']);
    expect(reader.state()).toBe('idle');
  });

  it('pausar ignora o fim da fala cancelada; continuar repete o trecho', async () => {
    const { reader, spoken, synth } = setup();
    await reader.read('b1', ['c1'], 1, 1);
    const first = spoken[0];
    reader.pause();
    expect(synth.cancel).toHaveBeenCalled();
    first.onend?.();
    expect(reader.state()).toBe('paused');
    expect(spoken).toHaveLength(1);
    reader.resume();
    expect(spoken.map((u) => u.text)).toEqual(['Capítulo 1: A chegada.', 'Capítulo 1: A chegada.']);
  });

  it('próximo, voltar e parar', async () => {
    const { reader, spoken } = setup();
    await reader.read('b1', ['c1', 'c2', 'c3'], 1, 3);
    await reader.next();
    expect(reader.chapterNumber()).toBe(2);
    await reader.previous();
    expect(reader.chapterNumber()).toBe(1);
    reader.stop();
    expect(reader.state()).toBe('idle');
    spoken.at(-1)?.onend?.();
    expect(reader.state()).toBe('idle');
  });

  it('fala o texto preparado (sem travessão), na voz e velocidade escolhidas, guardadas no aparelho', async () => {
    const chapters = setup();
    const { reader, spoken } = chapters;
    expect(reader.rate()).toBe(DEFAULT_RATE);
    await reader.read('b1', ['c1'], 1, 1);
    expect((spoken[0].voice as { name: string }).name).toBe('Google português do Brasil');
    reader.setVoice('Maria');
    reader.setRate(1.25);
    const last = spoken.at(-1)!;
    expect((last.voice as { name: string }).name).toBe('Maria');
    expect(last.rate).toBe(1.25);
    expect(localStorage.getItem('booksmith.reader.voice')).toBe('Maria');
    reader.setRate(7);
    expect(reader.rate()).toBe(DEFAULT_RATE);
    reader.loadVoices();
    expect(reader.voices().map((v) => v.name)).toEqual(['Google português do Brasil', 'Maria']);
  });

  it('unlock fala uma vez, muda, para liberar a voz do celular', () => {
    const { reader, spoken } = setup();
    reader.unlock();
    reader.unlock();
    expect(spoken).toHaveLength(1);
    expect(spoken[0].volume).toBe(0);
  });

  it('se o celular não deixa a fala começar, pausa e pede um toque no play', async () => {
    vi.useFakeTimers();
    try {
      const { reader, spoken } = setup();
      await reader.read('b1', ['c1'], 1, 1);
      vi.advanceTimersByTime(4000);
      expect(reader.state()).toBe('paused');
      expect(reader.needsTap()).toBe(true);
      reader.resume();
      expect(reader.needsTap()).toBe(false);
      spoken.at(-1)?.onstart?.();
      vi.advanceTimersByTime(10000);
      expect(reader.state()).toBe('playing');
    } finally {
      vi.useRealTimers();
    }
  });

  it('o erro not-allowed também pede o toque, sem fechar a leitura', async () => {
    const { reader, spoken } = setup();
    await reader.read('b1', ['c1'], 1, 1);
    spoken.at(-1)?.onerror?.({ error: 'not-allowed' });
    expect(reader.state()).toBe('paused');
    expect(reader.needsTap()).toBe(true);
  });
});

describe('pickVoice', () => {
  it('prefere o português do Brasil e as vozes neurais ou do Google', () => {
    const voices = [
      { lang: 'en-US', name: 'Google US English', localService: false },
      { lang: 'pt-PT', name: 'Joana', localService: true },
      { lang: 'pt-BR', name: 'Maria', localService: true },
      { lang: 'pt-BR', name: 'Google português do Brasil', localService: false },
    ];
    expect(pickVoice(voices, 'pt')?.name).toBe('Google português do Brasil');
    expect(pickVoice(voices, 'en')?.name).toBe('Google US English');
    expect(pickVoice([{ lang: 'fr-FR', name: 'Amélie', localService: true }], 'pt')).toBeNull();
  });
});

describe('onlyPlainVoices', () => {
  it('avisa quando o aparelho só tem vozes fracas', () => {
    expect(onlyPlainVoices([{ lang: 'pt-BR', name: 'Samsung pt-BR', localService: true }])).toBe(true);
    expect(onlyPlainVoices(voices)).toBe(false);
  });
});
