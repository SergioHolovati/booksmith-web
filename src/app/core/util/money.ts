/** Centavos em reais, no formato brasileiro ("R$ 1.234,56"). */
export function brl(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/ /g, ' ');
}
