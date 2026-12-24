import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { Observable, of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';

import { AssistApi, VoiceCommandAnswer } from '../../core/api/assist.api';
import { VoiceCommandComponent } from './voice-command';
import { VoiceReader } from './voice-reader';

function setup(reply: () => Observable<VoiceCommandAnswer> = () => of({ action: 'unknown', from: null, to: null })) {
  const calls: unknown[] = [];
  const reader = {
    supported: () => true,
    chapterNumber: () => null,
    read: vi.fn(() => Promise.resolve()),
    pause: vi.fn(),
    resume: vi.fn(),
    stop: vi.fn(),
    next: vi.fn(() => Promise.resolve()),
    previous: vi.fn(() => Promise.resolve()),
  };
  const toast = { add: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: VoiceReader, useValue: reader },
      { provide: MessageService, useValue: toast },
      { provide: AssistApi, useValue: { voiceCommand: (...args: unknown[]) => (calls.push(args), reply()) } },
    ],
  });
  const fixture = TestBed.createComponent(VoiceCommandComponent);
  fixture.componentRef.setInput('bookId', 'b1');
  fixture.componentRef.setInput('chapterIds', ['c1', 'c2', 'c3', 'c4']);
  fixture.componentRef.setInput('current', 2);
  const router = TestBed.inject(Router);
  const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
  return { component: fixture.componentInstance, reader, toast, calls, navigate };
}

describe('VoiceCommandComponent', () => {
  it('frase comum é entendida no aparelho, sem chamar a IA', async () => {
    const { component, reader, calls } = setup();
    await component.run('leia os dois últimos capítulos');
    expect(reader.read).toHaveBeenCalledWith('b1', ['c1', 'c2', 'c3', 'c4'], 3, 4);
    await component.run('pare');
    expect(reader.stop).toHaveBeenCalled();
    expect(calls).toEqual([]);
  });

  it('frase livre vai para a IA, com o capítulo atual, e a resposta é feita', async () => {
    const { component, navigate, calls } = setup(() => of({ action: 'open', from: 3, to: 3 }));
    await component.run('me leva pro capítulo do farol');
    expect(calls).toEqual([['b1', 'me leva pro capítulo do farol', 2]]);
    expect(navigate).toHaveBeenCalledWith(['/write', 'c3']);
  });

  it('não entendeu ou a IA falhou: avisa com exemplos', async () => {
    const { component, toast, reader } = setup(() => throwError(() => new HttpErrorResponse({ status: 503 })));
    await component.run('faz um café');
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ summary: expect.stringContaining('Não entendi “faz um café”') }));
    expect(reader.read).not.toHaveBeenCalled();
  });

  it('teto do servidor: mostra a mensagem dele', async () => {
    const limited = new HttpErrorResponse({
      status: 429,
      error: { code: 'voice_too_fast', detail: 'Muitos comandos de voz seguidos. Espere um minuto.' },
    });
    const { component, toast } = setup(() => throwError(() => limited));
    await component.run('faz um café');
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ summary: 'Muitos comandos de voz seguidos. Espere um minuto.' }));
  });
});
