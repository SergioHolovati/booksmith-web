import { exampleReference } from './illustration-studio';

describe('estúdio visual', () => {
  it('manda a imagem de exemplo só no retrato e só quando o autor enviou uma', () => {
    expect(exampleReference('portrait', { id: 'img-1' })).toEqual(['img-1']);
    expect(exampleReference('portrait', null)).toBeNull();
    expect(exampleReference('scene', { id: 'img-1' })).toBeNull();
    expect(exampleReference('cover', { id: 'img-1' })).toBeNull();
  });
});
