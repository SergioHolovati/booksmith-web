import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';

import { AssistApi } from '../../core/api/assist.api';
import { UniverseApi } from '../../core/api/universe.api';
import { TimelineEventUpdate, TimelineSuggestion } from '../../core/models/api.models';
import { TimelineSuggestionsComponent, eventUpdateOf } from './timeline-suggestions';

const SUGGESTION: TimelineSuggestion = {
  title: 'Lia encontra a carta',
  whenLabel: '',
  description: 'No farol.',
  chapterId: 'c1',
  chapter: 1,
  chapterTitle: 'A carta',
  characterIds: ['lia'],
  characterNames: ['Lia'],
  placeId: 'farol',
  placeName: 'Farol',
};

function setup() {
  const asked: { bookId: string; characterId: string | null }[] = [];
  const updates: { id: string; update: TimelineEventUpdate }[] = [];
  const assist = {
    status: signal({ enabled: true, remaining: 3 }),
    ensureStatus: () => Promise.resolve(),
    suggestTimeline: (bookId: string, characterId: string | null) => {
      asked.push({ bookId, characterId });
      return of({ universeId: 'u1', suggestions: [SUGGESTION, { ...SUGGESTION, title: 'Tomás parte' }], analyzedChapters: 2, partial: false, remaining: 2 });
    },
  };
  let next = 0;
  const universe = {
    createEvent: (_u: string, title: string) => of({ id: `e${++next}`, title, version: 0 }),
    updateEvent: (id: string, update: TimelineEventUpdate) => {
      updates.push({ id, update });
      return of({ id, version: 1 });
    },
  };
  TestBed.configureTestingModule({
    providers: [MessageService, { provide: AssistApi, useValue: assist }, { provide: UniverseApi, useValue: universe }],
  });
  const fixture = TestBed.createComponent(TimelineSuggestionsComponent);
  fixture.componentRef.setInput('universeId', 'u1');
  fixture.componentRef.setInput('books', [{ id: 'l1', title: 'O Farol' }]);
  fixture.componentRef.setInput('characterId', 'lia');
  fixture.detectChanges();
  return { component: fixture.componentInstance, asked, updates };
}

describe('TimelineSuggestionsComponent', () => {
  it('o evento leva capítulo, lugar e personagens da sugestão', () => {
    expect(eventUpdateOf(SUGGESTION, 4)).toEqual({
      version: 4, title: 'Lia encontra a carta', whenLabel: null, description: 'No farol.', chapterId: 'c1',
      placeId: 'farol', characterIds: ['lia'], kind: null, date: null, loreIds: [],
    });
  });

  it('pede pelo personagem, marca tudo e cria só os escolhidos, em ordem', async () => {
    const { component, asked, updates } = setup();
    expect(component.bookId()).toBe('l1');
    await component.ask();
    expect(asked).toEqual([{ bookId: 'l1', characterId: 'lia' }]);
    expect(component.chosen().size).toBe(2);
    component.toggle(0, false);
    await component.add();
    expect(updates.map((u) => u.update.title)).toEqual(['Tomás parte']);
    expect(component.visible()).toBe(false);
  });
});
