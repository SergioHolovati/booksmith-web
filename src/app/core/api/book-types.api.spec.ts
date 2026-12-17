import { unitPlural } from './book-types.api';

describe('unitPlural', () => {
  it('põe a unidade do tipo no plural em português', () => {
    expect(unitPlural('Poema')).toBe('Poemas');
    expect(unitPlural('Seção')).toBe('Seções');
    expect(unitPlural('Cordel')).toBe('Cordéis');
    expect(unitPlural('Entrada')).toBe('Entradas');
  });
});
