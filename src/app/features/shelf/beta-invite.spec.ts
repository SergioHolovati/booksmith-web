import { betaInviteUrl } from './beta-readers';
import { savePendingInvite, takePendingInvite } from './beta-invite-pending';

describe('beta reading invite', () => {
  const token = 'aaaaaaaaaaaaaaaaaaaaaaaa'; // formato do convite, não é segredo

  beforeEach(() => localStorage.clear());

  it('builds the invite address from the site origin', () => {
    expect(betaInviteUrl('https://booksmith.com.br', token)).toBe(`https://booksmith.com.br/estante/convite/${token}`);
    expect(betaInviteUrl('https://booksmith.com.br/', token)).toBe(`https://booksmith.com.br/estante/convite/${token}`);
  });

  it('keeps the invite until the person signs in, only once', () => {
    savePendingInvite(token);
    expect(takePendingInvite()).toBe(token);
    expect(takePendingInvite()).toBeNull();
  });

  it('ignores anything that is not a token', () => {
    savePendingInvite('../../admin');
    expect(takePendingInvite()).toBeNull();
    localStorage.setItem('bs-beta-invite', '<script>');
    expect(takePendingInvite()).toBeNull();
  });
});
