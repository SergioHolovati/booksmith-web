import { NAV_ITEMS } from '../../layout/nav-items';
import { visibleItems } from './shelf-access';

describe('Estante fechada ao público', () => {
  it('some do menu para quem não está liberado e aparece para quem está', () => {
    expect(visibleItems(NAV_ITEMS, false).map((i) => i.link)).not.toContain('/estante');
    expect(visibleItems(NAV_ITEMS, false)).toHaveLength(NAV_ITEMS.length - 1);
    expect(visibleItems(NAV_ITEMS, true)).toEqual(NAV_ITEMS);
  });
});
