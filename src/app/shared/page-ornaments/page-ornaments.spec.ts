import { TestBed } from '@angular/core/testing';

import { PageOrnamentsComponent, shelfOrnament } from './page-ornaments';

describe('ornamentos de canto', () => {
  it('a Estante usa o do autor; sem escolha, o clássico', () => {
    expect(shelfOrnament('floral')).toBe('floral');
    expect(shelfOrnament('vine')).toBe('vine');
    expect(shelfOrnament('arabesque')).toBe('arabesque');
    expect(shelfOrnament('none')).toBe('classic');
    expect(shelfOrnament(null)).toBe('classic');
    expect(shelfOrnament('outro')).toBe('classic');
  });

  it('desenha os quatro cantos com o desenho escolhido; "none" não desenha nada', () => {
    const fixture = TestBed.createComponent(PageOrnamentsComponent);
    fixture.componentRef.setInput('ornament', 'deco');
    fixture.detectChanges();
    const corners = fixture.nativeElement.querySelectorAll('.orn') as NodeListOf<HTMLElement>;
    expect(corners.length).toBe(4);
    expect(corners[0].getAttribute('data-ornament')).toBe('deco');
    expect(fixture.nativeElement.getAttribute('aria-hidden')).toBe('true');
    fixture.componentRef.setInput('ornament', 'none');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.orn').length).toBe(0);
  });
});
