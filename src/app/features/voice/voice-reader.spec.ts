import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { ManuscriptApi } from '../../core/api/manuscript.api';
import { VoiceReader, pickVoice } from './voice-reader';

class FakeUtterance {
  lang = '';
  voice: unknown = null;
  onend: (() => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  constructor(readonly text: string) {}
}

function setup() {
  const spoken: FakeUtterance[] = [];
  const synth = {
    speak: (u: FakeUtterance) => spoken.push(u),
    cancel: vi.fn(),
    getVoices: () => [],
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
