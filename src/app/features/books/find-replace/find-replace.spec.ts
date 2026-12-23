import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';

import { BookSearchHit, BookSearchQuery, ManuscriptApi } from '../../../core/api/manuscript.api';
import { UniverseApi } from '../../../core/api/universe.api';
import { FindReplaceComponent, selectedTotals } from './find-replace';

const HITS: BookSearchHit[] = [
  { chapterId: 'c1', title: 'Capítulo 1', position: 1, count: 3, mentions: 1, snippets: ['Lia subiu…'] },
  { chapterId: 'c2', title: 'Capítulo 2', position: 2, count: 0, mentions: 2, snippets: [] },
  { chapterId: 'c3', title: 'Capítulo 3', position: 3, count: 2, mentions: 0, snippets: ['…Lia desceu'] },
];

function setup(chapterId: string | null = null, beforeReplace: (() => Promise<void>) | null = null, universeId: string | null = null) {
  const searches: BookSearchQuery[] = [];
  const replaces: { query: BookSearchQuery; replacement: string; options: unknown }[] = [];
  const api = {
    searchBook: (_book: string, query: BookSearchQuery) => {
      searches.push(query);
      return of(HITS);
    },
    searchOverview: () => of({
      forms: [{ text: 'Lia', count: 4 }, { text: 'LIA', count: 1 }],
      extras: [{ kind: 'synopsis', id: 'l1', label: 'Lia herda um café.', count: 1 }],
    }),
    replaceInBook: (_book: string, query: BookSearchQuery, replacement: string, options: unknown) => {
      replaces.push({ query, replacement, options });
      return of([{ chapterId: 'c1', title: 'Capítulo 1', count: 3, version: 5 }]);
    },
  };
  const universeApi = { listCharacters: () => of([{ id: 'p1', name: 'Ana' }]) };
  TestBed.configureTestingModule({ providers: [MessageService, { provide: ManuscriptApi, useValue: api },
    { provide: UniverseApi, useValue: universeApi }] });
  const fixture = TestBed.createComponent(FindReplaceComponent);
  fixture.componentRef.setInput('bookId', 'l1');
  fixture.componentRef.setInput('chapterId', chapterId);
  fixture.componentRef.setInput('beforeReplace', beforeReplace);
  fixture.componentRef.setInput('universeId', universeId);
  return { component: fixture.componentInstance, searches, replaces };
}

describe('FindReplaceComponent', () => {
  it('soma só os capítulos marcados que têm o que trocar', () => {
    expect(selectedTotals(HITS, new Set(['c1', 'c2', 'c3']))).toEqual({ count: 5, chapters: 2 });
    expect(selectedTotals(HITS, new Set(['c3']))).toEqual({ count: 2, chapters: 1 });
  });

  it('no livro: procura no livro todo e já marca os capítulos com ocorrências', async () => {
    const { component, searches } = setup();
    component.find.set('Lia');
    await component.search();
    expect(searches[0]).toEqual({ text: 'Lia', matchCase: false, wholeWord: true, ignoreAccents: true });
    expect([...component.chosen()]).toEqual(['c1', 'c3']);
    component.toggle('c3', false);
    expect(component.totals()).toEqual({ count: 3, chapters: 1 });
  });

  it('no editor: começa só no capítulo aberto e salva a tela antes', async () => {
    let flushed = 0;
    const { component, searches } = setup('c1', async () => {
      flushed++;
    });
    component.find.set('Lia');
    await component.search();
    expect(searches[0].chapterIds).toEqual(['c1']);
    expect(flushed).toBe(1);
  });

  it('renomear: mostra as formas, troca também fora do texto e liga à ficha escolhida', async () => {
    const { component, replaces } = setup(null, null, 'u1');
    component.find.set('Lia');
    await component.search();
    expect(component.overview()?.forms.map((f) => f.text)).toEqual(['Lia', 'LIA']);
    expect(component.characters()).toEqual([{ id: 'p1', name: 'Ana' }]);
    component.pickLink('p1');
    expect(component.replacement()).toBe('Ana');
    await (component as unknown as { replace(): Promise<void> }).replace();
    expect(replaces[0].options).toEqual({ extras: true, bookTexts: true, linkId: 'p1' });
  });
});
