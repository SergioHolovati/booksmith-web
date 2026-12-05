import { WorldItem } from '../../core/api/novela.api';
import { byKind, toggleWorld } from './novela-world';

const item = (id: string, kind: 'location' | 'prop'): WorldItem => ({
  id, kind, name: id, description: 'd', sheetImageId: null, sheetUrl: null, approved: false, exampleImageId: null,
  exampleUrl: null, scenes: 0,
});

describe('mundo da novela', () => {
  const items = [item('farol', 'location'), item('casa', 'location'), item('colar', 'prop'), item('lampiao', 'prop'),
    item('diario', 'prop')];

  it('um cenário por cena: o novo troca o anterior', () => {
    expect(toggleWorld(['farol', 'colar'], 'casa', items)).toEqual(['colar', 'casa']);
  });

  it('até dois objetos: o terceiro tira o mais antigo', () => {
    expect(toggleWorld(['colar', 'lampiao'], 'diario', items)).toEqual(['lampiao', 'diario']);
  });

  it('tocar de novo tira, e id que sumiu do mundo sai', () => {
    expect(toggleWorld(['farol', 'apagado'], 'farol', items)).toEqual([]);
    expect(toggleWorld([], 'nao-existe', items)).toEqual([]);
  });

  it('separa cenários de objetos', () => {
    expect(byKind(items, 'location').map((i) => i.id)).toEqual(['farol', 'casa']);
  });
});
