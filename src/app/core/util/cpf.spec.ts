import { formatCpf, validCpf } from './cpf';

describe('CPF', () => {
  it('formata enquanto a pessoa digita e confere os dígitos', () => {
    expect(formatCpf('4044282')).toBe('404.428.2');
    expect(formatCpf('40442820135')).toBe('404.428.201-35');
    expect(validCpf('404.428.201-35')).toBe(true);
    expect(validCpf('40442820136')).toBe(false);
    expect(validCpf('111.111.111-11')).toBe(false);
  });
});
