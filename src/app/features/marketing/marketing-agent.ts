import { Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TextareaModule } from 'primeng/textarea';
import { firstValueFrom } from 'rxjs';

import {
  AGENT_MAX_TEXT,
  AgentAction,
  AgentLimits,
  AgentMessage,
  CONTACT_STATUSES,
  ContactStatus,
  MarketingAgentApi,
  MarketingContact,
  brDate,
  safeUrl,
} from '../../core/api/marketing-agent.api';
import { problemMessage } from '../../core/api/problem';
import { translate } from '../../core/i18n/i18n';
import { TPipe } from '../../core/i18n/t.pipe';

const SUGGESTIONS = ['plano', 'locais', 'convite', 'numeros'] as const;
const KIT_FIELDS = ['logline', 'shortSynopsis', 'longSynopsis', 'slogan', 'audience', 'tone', 'hooks', 'comparables'];

/** O resumo de uma proposta, para o cartão: o título e as linhas do que vai mudar. */
export function actionSummary(action: AgentAction): { title: string; lines: string[] } {
  const p = action.payload;
  switch (action.kind) {
    case 'posts':
      return {
        title: translate('marketing.agente.propostaPosts', { n: p.posts?.length ?? 0 }),
        lines: (p.posts ?? []).map(
          (post) => `${translate('marketing.agente.dia', { n: post.day })}: ${post.caption.slice(0, 140)}`,
        ),
      };
    case 'kit':
      return {
        title: translate('marketing.agente.propostaKit'),
        lines: KIT_FIELDS.filter((f) => p.kit && f in p.kit).map((f) => {
          const value = p.kit![f];
          return `${translate(`marketing.agente.campos.${f}` as never)}: ${Array.isArray(value) ? value.join(' · ') : value}`;
        }),
      };
    case 'contacts':
      return {
        title: translate('marketing.agente.propostaContatos', { n: p.contacts?.length ?? 0 }),
        lines: (p.contacts ?? []).map(
          (c) =>
            `${c.name} (${translate(`marketing.agente.tipos.${c.kind}` as never)}${c.city ? `, ${c.city}` : ''})` +
            (c.note ? `: ${c.note}` : ''),
        ),
      };
    case 'launch_date':
      return { title: translate('marketing.agente.propostaData', { data: brDate(p.date) }), lines: [] };
  }
}

/** O texto que sobra de um limite: "-1" é sem limite. */
export function limitsText(limits: AgentLimits): string {
  return limits.messagesLeft < 0
    ? translate('marketing.agente.semLimite')
    : translate('marketing.agente.restam', { m: limits.messagesLeft, b: limits.searchesLeft });
}

/**
 * O agente de marketing na aba Divulgar: a conversa, as propostas com "Aceitar" e "Dispensar", as fontes da busca e
 * a lista de contatos. O texto do agente aparece como texto puro (sem HTML). Quando uma proposta é aceita, avisa a
 * página ({@code changed}) para ela recarregar o kit, os posts e o lançamento.
 */
@Component({
  selector: 'app-marketing-agent',
  imports: [TPipe, FormsModule, ButtonModule, TextareaModule, ConfirmDialogModule],
  providers: [ConfirmationService],
  template: `
    <section class="glass-card section agent" data-marketing-agent>
      <p class="muted small">{{ 'marketing.agente.explica' | t }}</p>
      @if (loading()) {
        <p class="muted"><i class="pi pi-spin pi-spinner"></i></p>
      } @else if (!enabled()) {
        <p class="muted" data-agent-off>{{ 'marketing.agente.desligado' | t }}</p>
      } @else {
        <p class="muted small" data-agent-limits>{{ limitsLabel() }}</p>

        <div class="chat" #chat data-agent-chat>
          @if (messages().length === 0) {
            <p class="muted small">{{ 'marketing.agente.vazio' | t }}</p>
            <div class="chips">
              @for (s of suggestions; track s) {
                <button type="button" class="chip" [attr.data-agent-suggestion]="s" [disabled]="sending()"
                  (click)="useSuggestion(s)">{{ suggestionLabel(s) }}</button>
              }
            </div>
          }
          @for (m of messages(); track m.id) {
            <article class="msg" [class.mine]="m.role === 'author'" [class.digest]="m.role === 'digest'"
              [attr.data-agent-message]="m.role">
              <header class="who small">
                {{ (m.role === 'author' ? 'marketing.agente.voce' : m.role === 'digest' ? 'marketing.agente.resumo' : 'marketing.agente.agente') | t }}
                @if (m.role !== 'author') {
                  <button type="button" class="link-btn" (click)="copy(m.text)" data-agent-copy>
                    <i class="pi pi-copy"></i> {{ 'marketing.agente.copiar' | t }}
                  </button>
                }
              </header>
              <p class="text">{{ m.text }}</p>
              @if (m.sources.length) {
                <details class="sources small" data-agent-sources>
                  <summary>{{ 'marketing.agente.fontes' | t }} ({{ m.sources.length }})</summary>
                  <ul>
                    @for (s of m.sources; track s.url) {
                      @if (safe(s.url); as url) {
                        <li><a [href]="url" target="_blank" rel="noopener noreferrer nofollow">{{ s.title || url }}</a></li>
                      }
                    }
                  </ul>
                </details>
              }
              @for (a of m.actions; track a.id) {
                <div class="action" [attr.data-agent-action]="a.kind" [attr.data-status]="a.status">
                  <strong class="small">{{ summary(a).title }}</strong>
                  @if (summary(a).lines.length) {
                    <ul class="small">
                      @for (line of summary(a).lines; track $index) {
                        <li>{{ line }}</li>
                      }
                    </ul>
                  }
                  @if (a.status === 'proposed') {
                    <div class="row">
                      <p-button [label]="'marketing.agente.aceitar' | t" icon="pi pi-check" size="small"
                        [loading]="deciding() === a.id" [disabled]="deciding() !== null" (onClick)="decide(a, true)"
                        data-agent-apply />
                      <p-button [label]="'marketing.agente.dispensar' | t" size="small" severity="secondary" [text]="true"
                        [disabled]="deciding() !== null" (onClick)="decide(a, false)" data-agent-dismiss />
                    </div>
                  } @else {
                    <span class="tag small" [class.ok]="a.status === 'applied'">
                      {{ (a.status === 'applied' ? 'marketing.agente.aceita' : 'marketing.agente.dispensada') | t }}
                    </span>
                  }
                </div>
              }
            </article>
          }
          @if (sending()) {
            <p class="muted small" data-agent-thinking><i class="pi pi-spin pi-spinner"></i> {{ 'marketing.agente.pensando' | t }}</p>
          }
        </div>

        <form class="compose" (ngSubmit)="send()">
          <textarea pTextarea [ngModel]="draft()" (ngModelChange)="draft.set($event)" name="draft" rows="3"
            [maxlength]="maxText" [placeholder]="'marketing.agente.escreva' | t" [disabled]="sending()"
            (keydown.control.enter)="send()" data-agent-input></textarea>
          <div class="row">
            <p-button type="submit" [label]="'marketing.agente.enviar' | t" icon="pi pi-send" [loading]="sending()"
              [disabled]="!draft().trim() || sending() || limits().messagesLeft === 0" data-agent-send />
            @if (messages().length) {
              <p-button [label]="'marketing.agente.apagar' | t" severity="secondary" [text]="true" size="small"
                [disabled]="sending()" (onClick)="confirmClear()" data-agent-clear />
            }
          </div>
        </form>
      }
    </section>

    <section class="glass-card section" data-agent-contacts>
      <h3>{{ 'marketing.agente.contatos' | t }}</h3>
      @if (contacts().length === 0) {
        <p class="muted small">{{ 'marketing.agente.contatosVazio' | t }}</p>
      }
      @for (c of contacts(); track c.id) {
        <div class="contact" [attr.data-agent-contact]="c.status">
          <div>
            <strong>{{ c.name }}</strong>
            <span class="muted small"> · {{ kindLabel(c) }}{{ c.city ? ' · ' + c.city : '' }}</span>
            @if (c.note) {
              <p class="muted small">{{ c.note }}</p>
            }
            @if (safe(c.url); as url) {
              <a class="small" [href]="url" target="_blank" rel="noopener noreferrer nofollow">{{ 'marketing.agente.abrirSite' | t }}</a>
            }
          </div>
          <div class="row">
            <select class="status" [ngModel]="c.status" (ngModelChange)="setStatus(c, $event)" [name]="'status-' + c.id"
              [attr.aria-label]="c.name" data-agent-contact-status>
              @for (s of statuses; track s) {
                <option [value]="s">{{ statusLabel(s) }}</option>
              }
            </select>
            <p-button icon="pi pi-trash" severity="secondary" [text]="true" size="small"
              [attr.aria-label]="'marketing.agente.tirar' | t" (onClick)="removeContact(c)" data-agent-contact-remove />
          </div>
        </div>
      }
    </section>

    <p-confirmdialog key="marketing-agent" [style]="{ width: 'min(420px, calc(100vw - 32px))' }" />
  `,
  styles: `
    .agent { display: flex; flex-direction: column; gap: 0.75rem; }
    .chat { display: flex; flex-direction: column; gap: 0.75rem; max-height: 60vh; overflow-y: auto; }
    .chips { display: flex; flex-wrap: wrap; gap: 0.5rem; }
    .chip {
      border: 1px solid var(--border-color, rgba(255, 255, 255, 0.15)); background: transparent; color: inherit;
      border-radius: 999px; padding: 0.45rem 0.8rem; font: inherit; font-size: 0.875rem; text-align: left; cursor: pointer;
    }
    .msg { border-radius: 12px; padding: 0.6rem 0.8rem; background: rgba(255, 255, 255, 0.04); max-width: 92%; }
    .msg.mine { align-self: flex-end; background: rgba(234, 152, 70, 0.14); }
    .msg.digest { border: 1px solid rgba(234, 152, 70, 0.45); }
    .who { display: flex; justify-content: space-between; gap: 0.5rem; opacity: 0.75; margin-bottom: 0.25rem; }
    .text { white-space: pre-wrap; overflow-wrap: anywhere; margin: 0; line-height: 1.5; }
    .link-btn { background: none; border: 0; color: inherit; font: inherit; cursor: pointer; padding: 0; }
    .sources { margin-top: 0.5rem; }
    .sources ul, .action ul { margin: 0.35rem 0 0; padding-left: 1.1rem; }
    .sources a { overflow-wrap: anywhere; }
    .action { margin-top: 0.6rem; padding: 0.6rem; border-radius: 10px; border: 1px dashed rgba(255, 255, 255, 0.2); }
    .row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; margin-top: 0.5rem; }
    .tag { display: inline-block; margin-top: 0.4rem; opacity: 0.7; }
    .tag.ok { color: var(--green-400, #4ade80); opacity: 1; }
    .compose textarea { width: 100%; }
    .contact {
      display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.5rem; padding: 0.6rem 0;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
    }
    .contact p { margin: 0.2rem 0; }
    .status { background: transparent; color: inherit; border: 1px solid rgba(255, 255, 255, 0.2); border-radius: 8px; padding: 0.35rem; }
    .status option { color: #111; }
  `,
})
export class MarketingAgentComponent {
  private readonly api = inject(MarketingAgentApi);
  private readonly toast = inject(MessageService);
  private readonly confirm = inject(ConfirmationService);

  readonly bookId = input.required<string>();
  /** Uma proposta foi aceita: o kit, os posts ou o lançamento mudaram. */
  readonly changed = output<void>();

  private readonly chat = viewChild<ElementRef<HTMLElement>>('chat');

  readonly suggestions = SUGGESTIONS;
  readonly statuses = CONTACT_STATUSES;
  readonly maxText = AGENT_MAX_TEXT;

  readonly loading = signal(true);
  readonly enabled = signal(false);
  readonly messages = signal<AgentMessage[]>([]);
  readonly contacts = signal<MarketingContact[]>([]);
  readonly limits = signal<AgentLimits>({ messagesLeft: 0, searchesLeft: 0 });
  readonly draft = signal('');
  readonly sending = signal(false);
  readonly deciding = signal<string | null>(null);
  readonly limitsLabel = computed(() => limitsText(this.limits()));

  constructor() {
    queueMicrotask(() => void this.load());
  }

  async load(): Promise<void> {
    try {
      const c = await firstValueFrom(this.api.conversation(this.bookId()));
      this.enabled.set(c.enabled);
      this.messages.set(c.messages);
      this.contacts.set(c.contacts);
      this.limits.set(c.limits);
      this.scrollDown();
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error, translate('marketing.agente.erro')) });
    } finally {
      this.loading.set(false);
    }
  }

  suggestionLabel(key: (typeof SUGGESTIONS)[number]): string {
    return translate(`marketing.agente.sugestoes.${key}` as never);
  }

  useSuggestion(key: (typeof SUGGESTIONS)[number]): void {
    this.draft.set(this.suggestionLabel(key));
    void this.send();
  }

  async send(): Promise<void> {
    const text = this.draft().trim();
    if (!text || this.sending()) {
      return;
    }
    this.sending.set(true);
    // A fala aparece já; se o agente falhar, some e o texto volta para a caixa
    const temp: AgentMessage = {
      id: `temp-${Date.now()}`,
      role: 'author',
      text,
      sources: [],
      actions: [],
      createdAt: new Date().toISOString(),
    };
    this.messages.update((list) => [...list, temp]);
    this.draft.set('');
    this.scrollDown();
    try {
      await firstValueFrom(this.api.send(this.bookId(), text));
      await this.load();
    } catch (error) {
      this.messages.update((list) => list.filter((m) => m.id !== temp.id));
      this.draft.set(text);
      this.toast.add({ severity: 'error', summary: problemMessage(error, translate('marketing.agente.erro')) });
    } finally {
      this.sending.set(false);
    }
  }

  async decide(action: AgentAction, accept: boolean): Promise<void> {
    this.deciding.set(action.id);
    try {
      const done = await firstValueFrom(
        accept ? this.api.apply(this.bookId(), action.id) : this.api.dismiss(this.bookId(), action.id),
      );
      this.messages.update((list) =>
        list.map((m) => ({ ...m, actions: m.actions.map((a) => (a.id === done.id ? done : a)) })),
      );
      if (accept) {
        this.toast.add({ severity: 'success', summary: translate('marketing.agente.aplicada') });
        if (action.kind === 'contacts') {
          const c = await firstValueFrom(this.api.conversation(this.bookId()));
          this.contacts.set(c.contacts);
        } else {
          this.changed.emit();
        }
      }
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error) });
    } finally {
      this.deciding.set(null);
    }
  }

  confirmClear(): void {
    this.confirm.confirm({
      key: 'marketing-agent',
      header: translate('marketing.agente.apagar'),
      message: translate('marketing.agente.apagarConfirma'),
      acceptLabel: translate('marketing.agente.apagar'),
      rejectLabel: translate('books.bookDetail.cancelar'),
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-text',
      accept: async () => {
        try {
          await firstValueFrom(this.api.clear(this.bookId()));
          this.messages.set([]);
        } catch (error) {
          this.toast.add({ severity: 'error', summary: problemMessage(error) });
        }
      },
    });
  }

  async setStatus(contact: MarketingContact, status: ContactStatus): Promise<void> {
    try {
      const updated = await firstValueFrom(this.api.contactStatus(this.bookId(), contact.id, status));
      this.contacts.update((list) => list.map((c) => (c.id === updated.id ? updated : c)));
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error) });
    }
  }

  async removeContact(contact: MarketingContact): Promise<void> {
    try {
      await firstValueFrom(this.api.removeContact(this.bookId(), contact.id));
      this.contacts.update((list) => list.filter((c) => c.id !== contact.id));
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error) });
    }
  }

  async copy(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.toast.add({ severity: 'success', summary: translate('marketing.page.copiado') });
    } catch {
      // Sem área de transferência (navegador antigo): nada a fazer
    }
  }

  summary(action: AgentAction): { title: string; lines: string[] } {
    return actionSummary(action);
  }

  safe(url: string | null | undefined): string | null {
    return safeUrl(url);
  }

  kindLabel(contact: MarketingContact): string {
    return translate(`marketing.agente.tipos.${contact.kind}` as never);
  }

  statusLabel(status: ContactStatus): string {
    return translate(`marketing.agente.situacao.${status}` as never);
  }

  private scrollDown(): void {
    setTimeout(() => {
      const el = this.chat()?.nativeElement;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    });
  }
}
