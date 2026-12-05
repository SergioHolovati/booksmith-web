import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';

import { ImageJob, ImageJobs, NovelaApi } from '../../core/api/novela.api';
import { NovelaImageJobs } from './novela-jobs';

const job = (id: string, status: ImageJob['status'], extra: Partial<ImageJob> = {}): ImageJob => ({
  id, kind: 'sheet', targetId: 'ana', status, error: null, imageId: null, inReview: false,
  createdAt: '2026-12-05T12:00:00Z', finishedAt: status === 'running' ? null : '2026-12-05T12:01:00Z', ...extra,
});

describe('fila das imagens da novela', () => {
  let status: ImageJobs;
  let toasts: { severity?: string; summary?: string; detail?: string }[];
  let jobs: NovelaImageJobs;

  beforeEach(() => {
    status = { jobs: [], inReview: [] };
    toasts = [];
    TestBed.configureTestingModule({
      providers: [
        { provide: NovelaApi, useValue: { jobs: () => of(status) } },
        { provide: MessageService, useValue: { add: (m: (typeof toasts)[number]) => toasts.push(m) } },
      ],
    });
    jobs = TestBed.inject(NovelaImageJobs);
  });

  it('ao abrir o livro, o que já tinha terminado não é avisado de novo', async () => {
    status = { jobs: [job('velha', 'done')], inReview: ['img-1'] };
    jobs.watch('livro');
    await jobs.refresh(true);
    expect(toasts).toEqual([]);
    expect(jobs.finished()).toBe(0);
    expect(jobs.reviewing('img-1')).toBe(true);
  });

  it('pedir põe na fila e marca o item como gerando', async () => {
    jobs.watch('livro');
    await jobs.start('livro', of(job('nova', 'running')));
    expect(jobs.running('sheet', 'ana')).toBe(true);
    expect(jobs.runningOf('sheet')).toBe(1);
    expect(jobs.running('faces', 'ana')).toBe(false);
  });

  it('avisa quando sai, quando vai para a revisão e quando é recusada, uma vez só', async () => {
    jobs.watch('livro');
    status = {
      jobs: [job('a', 'done'), job('b', 'done', { inReview: true }), job('c', 'failed', { error: 'Cota da semana acabou.' })],
      inReview: [],
    };
    await jobs.refresh();
    expect(toasts.map((t) => t.severity)).toEqual(['success', 'warn', 'error']);
    expect(toasts[2].detail).toBe('Cota da semana acabou.');
    expect(jobs.finished()).toBe(1);
    await jobs.refresh();
    expect(toasts.length).toBe(3);
    expect(jobs.finished()).toBe(1);
  });
});
