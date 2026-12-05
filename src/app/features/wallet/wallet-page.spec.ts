import { WalletEntry } from '../../core/api/wallet.api';
import { brl, count } from '../../core/util/money';
import { walletCost } from '../novela/novela-script';
import { entryAmount, entryLabel } from './wallet-page';

const entry = (kind: WalletEntry['kind'], status: WalletEntry['status'], credits: number, reason = 'pix'): WalletEntry => ({
  id: kind + status, kind, status, credits, reason, refId: null, note: null, createdAt: '2026-12-05T12:00:00Z',
});

describe('créditos', () => {
  it('preço do pacote em reais; créditos só com o número', () => {
    expect(brl(3000)).toBe('R$ 30,00');
    expect(count(1250)).toBe('1.250');
  });

  it('o vídeo usa segundos × créditos e o ajuste conta em dobro', () => {
    expect(walletCost(60, 5, false)).toBe(300);
    expect(walletCost(60, 5, true)).toBe(600);
  });

  it('o extrato diz o que foi cada linha', () => {
    expect(entryLabel(entry('topup', 'posted', 300))).toBe('Créditos comprados');
    expect(entryLabel(entry('grant', 'posted', 30, 'bonus'))).toBe('Bônus do pacote');
    expect(entryLabel(entry('grant', 'posted', 50, 'cortesia'))).toBe('Créditos da equipe');
    expect(entryLabel(entry('hold', 'held', -300))).toBe('Vídeo da novela (fazendo)');
    expect(entryLabel(entry('hold', 'captured', -300))).toBe('Vídeo da novela');
    expect(entryLabel(entry('hold', 'released', -300))).toBe('Vídeo da novela (devolvido)');
  });

  it('entrada com mais, saída com menos e a devolvida sem sinal, sempre em créditos', () => {
    expect(entryAmount(entry('topup', 'posted', 1500))).toBe('+ 1.500');
    expect(entryAmount(entry('hold', 'captured', -300))).toBe('− 300');
    expect(entryAmount(entry('hold', 'released', -300))).toBe('300');
  });
});
