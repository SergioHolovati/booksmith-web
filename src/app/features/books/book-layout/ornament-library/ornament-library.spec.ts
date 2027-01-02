import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AssistApi } from '../../../../core/api/assist.api';
import { OrnamentLibraryComponent } from './ornament-library';

const MINE = { id: '11111111-1111-4111-8111-111111111111', name: 'Farol', motif: 'a luz do farol', house: false, mine: true, createdAt: '' };
const HOUSE = { id: '22222222-2222-4222-8222-222222222222', name: 'Ondas', motif: '', house: true, mine: false, createdAt: '' };

async function setup(writerTools: boolean) {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  const assist = TestBed.inject(AssistApi);
  const status = { enabled: true, provider: 'claude', model: '', local: false, dailyLimit: 30, remaining: 12, windowHours: 24, writerTools };
  assist.status.set(status);
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(OrnamentLibraryComponent);
  fixture.componentRef.setInput('bookId', 'b1');
  fixture.componentRef.setInput('selected', `custom:${MINE.id}`);
  fixture.detectChanges();
  await Promise.resolve();
  http.match('/api/v1/assist/status').forEach((r) => r.flush(status));
  http.expectOne('/api/v1/ornaments').flush({ mine: [MINE], house: [HOUSE] });
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, http, el: fixture.nativeElement as HTMLElement };
}

describe('biblioteca de ornamentos', () => {
  it('mostra os meus e os da casa, marca o escolhido e escolher manda custom:<id>', async () => {
    const { fixture, el } = await setup(true);
    expect(el.querySelectorAll('[data-ornaments-mine] [data-ornament-id]').length).toBe(1);
    expect(el.querySelectorAll('[data-ornaments-house] [data-ornament-id]').length).toBe(1);
    const mine = el.querySelector(`[data-ornament-id="${MINE.id}"]`)!;
    expect(mine.getAttribute('aria-checked')).toBe('true');
    expect(mine.querySelector('img')!.getAttribute('src')).toBe(`/api/v1/ornaments/${MINE.id}/image.png`);
    const picked: string[] = [];
    fixture.componentInstance.picked.subscribe((v) => picked.push(v));
    (el.querySelector(`[data-ornament-id="${HOUSE.id}"]`) as HTMLButtonElement).click();
    expect(picked).toEqual([`custom:${HOUSE.id}`]);
    expect(el.querySelector('[data-ornament-generate]')).not.toBeNull();
  });

  it('criar com IA manda o livro, recarrega a biblioteca e já escolhe o primeiro', async () => {
    const { fixture, http, el } = await setup(true);
    const picked: string[] = [];
    fixture.componentInstance.picked.subscribe((v) => picked.push(v));
    const done = fixture.componentInstance.generate();
    const req = http.expectOne('/api/v1/assist/ornaments');
    expect(req.request.body).toEqual({ bookId: 'b1' });
    req.flush({ designs: [{ id: 'novo', name: 'Maré', motif: '' }], remaining: 11 });
    await Promise.resolve();
    http.expectOne('/api/v1/ornaments').flush({ mine: [MINE], house: [] });
    await done;
    fixture.detectChanges();
    expect(picked).toEqual(['custom:novo']);
    expect(el.querySelector('[data-ornament-created]')?.textContent).toContain('Maré');
    expect(TestBed.inject(AssistApi).status()?.remaining).toBe(11);
  });

  it('no Grátis, o aviso do plano no lugar da biblioteca', async () => {
    const { el } = await setup(false);
    expect(el.querySelector('[data-paid-feature]')).not.toBeNull();
    expect(el.querySelector('[data-ornament-generate]')).toBeNull();
    expect(el.querySelector('[data-ornaments-mine]')).toBeNull();
  });
});
