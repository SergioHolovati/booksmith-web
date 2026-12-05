import { WalletEntry } from '../../core/api/wallet.api';
import { brl } from '../../core/util/money';
import { draftCents, walletCost } from '../novela/novela-script';
import { NovelaScript } from '../../core/api/novela.api';
import { entryAmount, entryLabel } from './wallet-page';

const entry = (kind: WalletEntry['kind'], status: WalletEntry['status'], amountCents: number, reason = 'pix'): WalletEntry => ({
  id: kind + status, kind, status, amountCents, reason, refId: null, note: null, createdAt: '2026-12-05T12:00:00Z',
});

describe('saldo', () => {
  it('mostra reais no formato brasileiro', () => {
    expect(brl(123456)).toBe('R$ 1.234,56');
    expect(brl(0)).toBe('R$ 0,00');
  });

  it('o vídeo custa segundos × preço e o ajuste conta em dobro', () => {
    expect(walletCost(390, 5, false)).toBe(1950);
    expect(walletCost(390, 5, true)).toBe(3900);
  });

  it('o rascunho em 480p tem o preço do gerador escolhido', () => {
    const script = { higgsfieldDraftCentsPerSecond: 190, videoDraftCentsPerSecond: 300 } as NovelaScript;
    expect(draftCents(script, 'higgsfield')).toBe(190);
    expect(draftCents(script, 'fal')).toBe(300);
    expect(draftCents({} as NovelaScript, 'fal')).toBe(0);
  });

  it('o extrato diz o que foi cada linha', () => {
    expect(entryLabel(entry('topup', 'posted', 3000))).toBe('Recarga por Pix');
    expect(entryLabel(entry('grant', 'posted', 300, 'bonus'))).toBe('Bônus da recarga');
    expect(entryLabel(entry('hold', 'held', -1950))).toBe('Vídeo da novela (fazendo)');
    expect(entryLabel(entry('hold', 'captured', -1950))).toBe('Vídeo da novela');
    expect(entryLabel(entry('hold', 'released', -1950))).toBe('Vídeo da novela (devolvido)');
  });

  it('entrada com mais, saída com menos e a devolvida sem sinal', () => {
    expect(entryAmount(entry('topup', 'posted', 3000))).toBe('+ R$ 30,00');
    expect(entryAmount(entry('hold', 'captured', -1950))).toBe('− R$ 19,50');
    expect(entryAmount(entry('hold', 'released', -1950))).toBe('R$ 19,50');
  });
});
