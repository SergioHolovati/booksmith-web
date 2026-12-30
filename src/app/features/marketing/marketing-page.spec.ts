import { describe, expect, it } from 'vitest';

import { EMPTY_KIT, pageUrl, postText } from '../../core/api/marketing.api';
import { accentOf } from './book-landing';
import { formToKit, formToLaunch, kitToForm, launchToForm } from './marketing-page';

describe('marketing do livro', () => {
  it('o formulário edita as listas como uma por linha e volta limpo', () => {
    const form = kitToForm({ ...EMPTY_KIT, logline: 'Lia', hooks: ['a', 'b'], comparables: ['Coraline'] });
    expect(form.hooks).toBe('a\nb');
    const kit = formToKit({
      ...form,
      logline: '  Lia acende o farol. ',
      hooks: 'um\n\n dois \ntrês\nquatro\ncinco\nseis',
      palette: ['#1a2b3c', 'azul'],
    });
    expect(kit.logline).toBe('Lia acende o farol.');
    expect(kit.hooks).toEqual(['um', 'dois', 'três', 'quatro', 'cinco']);
    expect(kit.palette).toEqual(['#1a2b3c']);
  });

  it('a legenda sai com as hashtags no fim', () => {
    expect(postText({ caption: 'Leia!', hashtags: ['livros', 'fantasia'] })).toBe('Leia!\n\n#livros #fantasia');
    expect(postText({ caption: 'Só texto', hashtags: [] })).toBe('Só texto');
  });

  it('o endereço da página e a cor de destaque', () => {
    expect(pageUrl('https://booksmith.com.br', 'o-farol')).toBe('https://booksmith.com.br/l/o-farol');
    expect(accentOf(['azul', '#AABBCC'])).toBe('#AABBCC');
    expect(accentOf([])).toBeNull();
  });

  it('os textos do lançamento editam as listas uma por linha, nos limites da loja', () => {
    const form = launchToForm({
      storeDescription: ' Descrição ',
      keywords: ['a', 'b'],
      categories: ['Livros > Fantasia'],
      pressRelease: 'R',
      influencerMessage: 'I',
      readerMessage: 'L',
    });
    expect(form.keywords).toBe('a\nb');
    const texts = formToLaunch({ ...form, keywords: 'k1\n\nk2\nk3\nk4\nk5\nk6\nk7\nk8', categories: ' c1 \nc2\nc3\nc4' });
    expect(texts.storeDescription).toBe('Descrição');
    expect(texts.keywords).toHaveLength(7);
    expect(texts.categories).toEqual(['c1', 'c2', 'c3']);
  });
});
