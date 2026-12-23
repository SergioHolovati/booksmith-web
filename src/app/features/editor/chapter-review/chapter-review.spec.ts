import { provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Editor } from '@tiptap/core';
import { MessageService } from 'primeng/api';
import { Observable, of, throwError } from 'rxjs';

import { AssistApi } from '../../../core/api/assist.api';
import { ManuscriptApi } from '../../../core/api/manuscript.api';
import { BookNotesApi } from '../../../core/api/book-notes.api';
import { ReviewCheck, ReviewItem, ReviewRequest, ReviewResult } from '../../../core/models/api.models';
import { manuscriptExtensions } from '../schema/manuscript-extensions';
import { alreadyFixed, canBeOpenPlot, ChapterReviewComponent, openPlotNote } from './chapter-review';

function result(check: ReviewCheck | 'chapter', nextBlock: string | null = null, part = 1, parts = 1): ReviewResult {
  return {
    findings: [{ blockId: 'b1', quote: `trecho ${check} ${part}`, problem: 'p', suggestion: 's', fix: false }],
    nextBlock,
    part,
    parts,
    remaining: 100,
    provider: 'anthropic',
    model: 'claude-haiku-5-5',
    local: false,
  };
}

function setup(answer: (request: ReviewRequest) => Observable<ReviewResult>) {
  const calls: ReviewRequest[] = [];
  const starts: string[] = [];
  const api = {
    status: signal(null),
    ensureStatus: () => Promise.resolve(),
    startReview: (_book: string, _chapter: string, kind: string | null = null) => {
      starts.push(kind ?? 'start');
      return of({ runId: 'r1', remaining: 2, precise: kind === null, preciseRemaining: 2 });
    },
    reviewAllowance: () => of({ preciseRemaining: 3, preciseLimit: 3, chapterRemaining: 5, chapterLimit: 5,
      ownWords: 1200, minOwnWords: 1000 }),
    review: (request: ReviewRequest) => {
      calls.push(request);
      return answer(request);
    },
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AssistApi, useValue: api },
      { provide: ManuscriptApi, useValue: noIssues },
      { provide: BookNotesApi, useValue: notesApi },
      { provide: MessageService, useValue: { add: () => undefined } },
    ],
  });
  const fixture = TestBed.createComponent(ChapterReviewComponent);
  fixture.componentRef.setInput('chapterId', 'c1');
  fixture.componentRef.setInput('bookId', 'l1');
  fixture.componentRef.setInput('editor', editorWith('Texto do capítulo.'));
  return { component: fixture.componentInstance, fixture, calls, starts };
}

/** As notas do livro: guarda o que virou plot em aberto. */
const createdNotes: unknown[][] = [];
const notesApi = {
  create: (...args: unknown[]) => {
    createdNotes.push(args);
    return of({ id: 'n1' });
  },
};

/** O corretor sem IA (LanguageTool) devolve sem erros, a não ser que o teste diga outra coisa. */
const noIssues = {
  proofread: (_chapterId: string, blocks: { id: string }[]) => of({ blocks: blocks.map((b) => ({ id: b.id, issues: [] })) }),
};

function editorWith(...texts: string[]): Editor {
  return new Editor({
    extensions: manuscriptExtensions(''),
    content: {
      type: 'doc',
      content: texts.map((text, i) => ({ type: 'paragraph', attrs: { id: `b${i + 1}` }, content: [{ type: 'text', text }] })),
    },
  });
}

/** As duas ações, na ordem em que o autor costuma usar. */
async function runBoth(component: ChapterReviewComponent): Promise<void> {
  await component.runFree();
  await component.runAi();
}

describe('ChapterReviewComponent', () => {
  it('formatação sem IA e sem abrir revisão; a revisão com IA abre uma vez e manda o id em cada chamada', async () => {
    const { component, calls, starts } = setup((r) =>
      of(r.check === 'spelling' && !r.fromBlock ? result('spelling', 'b9', 1, 2) : result(r.check, null, r.fromBlock ? 2 : 1, r.fromBlock ? 2 : 1)),
    );

    await component.runFree();
    expect(starts).toHaveLength(0);
    expect(calls[0].runId).toBeNull();
    expect(component.aiGroups()).toHaveLength(0);

    await component.runAi();
    expect(starts).toHaveLength(1);
    expect(calls.slice(1).every((c) => c.runId === 'r1')).toBe(true);

    expect(calls.map((c) => `${c.check}:${c.fromBlock ?? '-'}`)).toEqual([
      'format:-',
      'spelling:-',
      'spelling:b9',
      'style:-',
      'holes:-',
      'continuity:-',
      'improvements:-',
    ]);
    expect(component.groups().map((g) => [g.value, g.state, g.items.length])).toEqual([
      ['format', 'done', 1],
      ['proofread', 'done', 0],
      ['spelling', 'done', 2],
      ['style', 'done', 1],
      ['holes', 'done', 1],
      ['continuity', 'done', 1],
      ['improvements', 'done', 1],
    ]);
    expect(component.running()).toBe(false);
  });

  it('uma revisão que falha não impede as outras', async () => {
    const { component, calls } = setup((r) =>
      r.check === 'holes' ? throwError(() => new HttpErrorResponse({ status: 502 })) : of(result(r.check)),
    );

    await component.runAi();

    expect(calls).toHaveLength(5);
    const holes = component.groups().find((g) => g.value === 'holes');
    expect(holes?.state).toBe('error');
    expect(holes?.error).toBeTruthy();
    expect(component.groups().find((g) => g.value === 'improvements')?.state).toBe('done');
  });

  it('cota esgotada para tudo: não adianta tentar as próximas', async () => {
    const { component, calls } = setup((r) =>
      r.check === 'holes' ? throwError(() => new HttpErrorResponse({ status: 429 })) : of(result(r.check)),
    );

    await runBoth(component);

    expect(calls.map((c) => c.check)).toEqual(['format', 'spelling', 'style', 'holes']);
    expect(component.groups().map((g) => g.state)).toEqual(['done', 'done', 'done', 'done', 'error', 'stopped', 'stopped']);
  });

  it('dispensar tira o apontamento só do seu grupo', async () => {
    const { component } = setup((r) => of(result(r.check)));
    await runBoth(component);

    const first = component.groups()[0].items[0];
    component.dismiss(first);

    expect(component.groups()[0].items).toHaveLength(0);
    expect(component.groups()[2].items).toHaveLength(1);
    expect(component.pendingCount()).toBe(5);
  });

  it('furo vira plot em aberto nas notas do livro e sai da lista; ortografia e melhorias não oferecem isso', async () => {
    createdNotes.length = 0;
    const { component } = setup((r) => of(result(r.check)));
    await runBoth(component);

    const holes = component.groups().find((g) => g.value === 'holes')!;
    const improvements = component.groups().find((g) => g.value === 'improvements')!;
    expect(canBeOpenPlot(holes.items[0])).toBe(true);
    expect(canBeOpenPlot(improvements.items[0])).toBe(false);
    expect(canBeOpenPlot({ check: 'spelling', fix: true })).toBe(false);
    expect(canBeOpenPlot({ check: 'chronology', fix: false })).toBe(true);

    await component.markOpenPlot(holes.items[0]);

    expect(createdNotes).toEqual([['l1', 'Plot em aberto', 'p\n\n“trecho holes 1”', 'c1', 'open']]);
    expect(component.groups().find((g) => g.value === 'holes')!.items).toHaveLength(0);
    expect(openPlotNote({ quote: null, problem: ' Sem trecho ' })).toBe('Sem trecho');
  });

  it('não repete uma correção que outra revisão já ofereceu no mesmo trecho', () => {
    const format = { blockId: 'b1', quote: '"próxima', problem: 'minúscula', suggestion: '"Próxima', fix: true };
    const spelling = { blockId: 'b1', quote: 'próxima pergunta', problem: 'm', suggestion: 'Próxima pergunta', fix: true };
    expect(alreadyFixed([format], spelling)).toBe(true);
    expect(alreadyFixed([format], { ...spelling, quote: 'pergunta, como' })).toBe(false);
    // outro parágrafo, ou um apontamento sem correção direta: fica
    expect(alreadyFixed([format], { ...spelling, quote: '"próxima pergunta', blockId: 'b2' })).toBe(false);
    expect(alreadyFixed([{ ...format, fix: false }], { ...spelling, quote: '"próxima pergunta' })).toBe(false);
  });

  it('formatação vem marcada; corrigir marcados aplica todos no editor de uma vez', async () => {
    const dialogue = (blockId: string, quote: string, suggestion: string): ReviewItem =>
      ({ blockId, quote, problem: 'aspas', suggestion, fix: true, kind: 'dialogue' });
    const { component, toasts } = setupWithEditor((r) => of({
      ...result(r.check),
      findings: r.check === 'format'
        ? [
            dialogue('b1', '"Oi" disse Ana.', '— Oi — disse Ana.'),
            dialogue('b2', '"duvido" respondi.', '— Duvido — respondi.'),
            { blockId: 'b2', quote: 'respondi', problem: 'tag', suggestion: 'corte', fix: false, kind: 'tag' },
          ]
        : r.check === 'spelling'
          ? [{ blockId: 'b1', quote: 'Ana', problem: 'p', suggestion: 'Ana.', fix: true }]
          : [],
    }));

    await component.runFree();
    await component.runAi();
    const format = component.groups().find((g) => g.value === 'format')!;
    const spelling = component.groups().find((g) => g.value === 'spelling')!;
    expect(format.fixable).toHaveLength(2);
    expect(format.marked).toHaveLength(2);
    // a IA não vem marcada: o autor escolhe
    expect(spelling.marked).toHaveLength(0);

    component.toggleAll(format.items);
    expect(component.groups().find((g) => g.value === 'format')!.marked).toHaveLength(0);
    component.toggleAll(format.items);
    component.fixMarked(format.items);

    expect(component.editor()!.state.doc.textContent).toBe('— Oi — disse Ana.— Duvido — respondi.');
    // o aviso sem correção continua na lista; os corrigidos saem
    expect(component.groups().find((g) => g.value === 'format')!.items.map((i) => i.kind)).toEqual(['tag']);
    expect(toasts.at(-1)).toContain('2 correções aplicadas');
  });

  it('melhorar o capítulo roda sozinho, com a própria rodada e o pedido; aceitar troca só as palavras que mudaram', async () => {
    const { component, fixture, calls, starts } = setup(() => of({
      ...result('rewrite'),
      findings: [{ blockId: 'b1', quote: 'Ela olhou e olhou para o mar.', problem: 'Tira a repetição.',
        suggestion: 'Ela olhou demoradamente para o mar.', fix: true }],
    }));
    const editor = editorWith('Ela olhou e olhou para o mar.', 'Choveu.');
    fixture.componentRef.setInput('editor', editor);
    component.rewriteRequest.set('  mais enxuto  ');

    await component.runRewrite();

    expect(starts).toEqual(['rewrite']);
    expect(calls.map((c) => [c.check, c.runId, c.request])).toEqual([['rewrite', 'r1', 'mais enxuto']]);
    // As cinco revisões não rodam junto, e a reescrita não aparece entre elas
    expect(component.aiGroups()).toHaveLength(0);
    const [group] = component.rewriteGroups();
    const [item] = group.items;
    expect(item.diff?.filter((d) => d.kind !== 'same').map((d) => `${d.kind}:${d.text}`))
      .toEqual(['removed:e olhou', 'added:demoradamente']);
    expect(item.manual).toBe(false);

    component.fix(item);
    expect(editor.state.doc.child(0).textContent).toBe('Ela olhou demoradamente para o mar.');
    expect(editor.state.doc.child(1).textContent).toBe('Choveu.');
    expect(component.rewriteGroups()[0].items).toHaveLength(0);
  });

  it('parágrafo com nota de rodapé ou menção não se troca sozinho: fica para copiar', async () => {
    const { component, fixture } = setup(() => of({
      ...result('rewrite'),
      findings: [{ blockId: 'b1', quote: 'Lia chegou.', problem: 'Mais vivo.', suggestion: 'Lia chegou correndo.', fix: true }],
    }));
    const editor = new Editor({
      extensions: manuscriptExtensions(''),
      content: { type: 'doc', content: [{ type: 'paragraph', attrs: { id: 'b1' }, content: [
        { type: 'text', text: 'Lia chegou.' }, { type: 'hardBreak' }] }] },
    });
    fixture.componentRef.setInput('editor', editor);

    await component.runRewrite();

    const [item] = component.rewriteGroups()[0].items;
    expect(item.manual).toBe(true);
    expect(item.fix).toBe(false);
    expect(component.rewriteGroups()[0].fixable).toHaveLength(0);
  });
});

function setupWithEditor(answer: (request: ReviewRequest) => Observable<ReviewResult>) {
  const toasts: string[] = [];
  TestBed.configureTestingModule({
    providers: [
      {
        provide: AssistApi,
        useValue: {
          status: signal(null),
          ensureStatus: () => Promise.resolve(),
          startReview: () => of({ runId: 'r1', remaining: 2 }),
          review: answer,
        },
      },
      { provide: ManuscriptApi, useValue: noIssues },
      { provide: BookNotesApi, useValue: notesApi },
      { provide: MessageService, useValue: { add: (m: { summary: string }) => toasts.push(m.summary) } },
    ],
  });
  const editor = editorWith('"Oi" disse Ana.', '"duvido" respondi.');
  const fixture = TestBed.createComponent(ChapterReviewComponent);
  fixture.componentRef.setInput('chapterId', 'c1');
  fixture.componentRef.setInput('bookId', 'l1');
  fixture.componentRef.setInput('editor', editor);
  return { component: fixture.componentInstance, toasts };
}

describe('ChapterReviewComponent: IA mais precisa', () => {
  it('ao abrir, mostra a IA mais precisa da semana; a revisão com IA desconta uma', async () => {
    const { component, fixture } = setup(() => of(result('spelling')));
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    await fixture.whenStable();
    await component.loadAllowance();
    expect(component.allowance()?.preciseRemaining).toBe(3);
    expect(component.preciseLimited()).toBe(true);

    await component.runAi();

    expect(component.preciseRun()).toBe(true);
    expect(component.allowance()?.preciseRemaining).toBe(2);
  });
});
