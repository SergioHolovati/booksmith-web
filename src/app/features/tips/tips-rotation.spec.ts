import { Tip } from '../../core/api/tips.api';
import { OTHER_PLAN_EVERY, nextTip, readMemory, remember, writeMemory } from './tips-rotation';

const tip = (id: string, mine = true): Tip =>
  ({ id, text: id, help: null, mine, plan: mine ? 'GRATIS' : 'AUTOR_PLUS', planLabel: mine ? 'Grátis' : 'Autor+' });

const TIPS = [tip('a'), tip('b'), tip('c'), tip('x', false)];

describe('rotação das dicas', () => {
  it('mostra primeiro as do plano da pessoa, na ordem, sem repetir', () => {
    let memory = { seen: [] as string[], shows: 0 };
    expect(nextTip(TIPS, memory)?.id).toBe('a');
    memory = remember(memory, 'a');
    expect(nextTip(TIPS, memory)?.id).toBe('b');
  });

  it('de tempos em tempos entra uma de outro plano', () => {
    const memory = { seen: [], shows: OTHER_PLAN_EVERY - 1 };
    expect(nextTip(TIPS, memory)?.id).toBe('x');
  });

  it('vistas todas, volta à que foi vista há mais tempo', () => {
    const memory = { seen: ['b', 'a', 'c'], shows: 1 };
    expect(nextTip(TIPS, memory)?.id).toBe('b');
  });

  it('"Próxima dica" pula as já mostradas nesta abertura', () => {
    const memory = { seen: [], shows: 1 };
    expect(nextTip(TIPS, memory, ['a', 'b'])?.id).toBe('c');
    expect(nextTip(TIPS, memory, ['a', 'b', 'c'])?.id).toBe('x');
    expect(nextTip(TIPS, memory, ['a', 'b', 'c', 'x'])).toBeNull();
  });

  it('guarda a memória por conta no aparelho e ignora lixo', () => {
    writeMemory('u1', { seen: ['a'], shows: 2 });
    expect(readMemory('u1')).toEqual({ seen: ['a'], shows: 2 });
    localStorage.setItem('bs-tips-seen:u2', '{"seen":5}');
    expect(readMemory('u2')).toEqual({ seen: [], shows: 0 });
  });
});
