import { describe, expect, it } from 'vitest';

import { EMPTY_KIT, pageUrl, postText } from '../../core/api/marketing.api';
import { accentOf } from './book-landing';
import { formToKit, kitToForm } from './marketing-page';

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
});
