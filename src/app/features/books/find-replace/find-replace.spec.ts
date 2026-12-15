import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';

import { BookSearchHit, BookSearchQuery, ManuscriptApi } from '../../../core/api/manuscript.api';
import { FindReplaceComponent, selectedTotals } from './find-replace';

const HITS: BookSearchHit[] = [
  { chapterId: 'c1', title: 'Capítulo 1', position: 1, count: 3, mentions: 1, snippets: ['Lia subiu…'] },
  { chapterId: 'c2', title: 'Capítulo 2', position: 2, count: 0, mentions: 2, snippets: [] },
  { chapterId: 'c3', title: 'Capítulo 3', position: 3, count: 2, mentions: 0, snippets: ['…Lia desceu'] },
];

function setup(chapterId: string | null = null, beforeReplace: (() => Promise<void>) | null = null) {
  const searches: BookSearchQuery[] = [];
  const replaces: { query: BookSearchQuery; replacement: string }[] = [];
  const api = {
    searchBook: (_book: string, query: BookSearchQuery) => {
      searches.push(query);
      return of(HITS);
    },
    replaceInBook: (_book: string, query: BookSearchQuery, replacement: string) => {
      replaces.push({ query, replacement });
      return of([{ chapterId: 'c1', title: 'Capítulo 1', count: 3, version: 5 }]);
    },
  };
  TestBed.configureTestingModule({ providers: [MessageService, { provide: ManuscriptApi, useValue: api }] });
  const fixture = TestBed.createComponent(FindReplaceComponent);
  fixture.componentRef.setInput('bookId', 'l1');
  fixture.componentRef.setInput('chapterId', chapterId);
  fixture.componentRef.setInput('beforeReplace', beforeReplace);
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
    expect(searches[0]).toEqual({ text: 'Lia', matchCase: false, wholeWord: true });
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
});
