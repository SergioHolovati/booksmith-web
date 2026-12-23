import { HttpErrorResponse } from '@angular/common/http';
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, input, model, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Editor } from '@tiptap/core';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DrawerModule } from 'primeng/drawer';
import { ProgressBarModule } from 'primeng/progressbar';
import { firstValueFrom } from 'rxjs';

import { AssistApi } from '../../../core/api/assist.api';
import { BookNotesApi } from '../../../core/api/book-notes.api';
import { problemMessage } from '../../../core/api/problem';
import { ReviewAllowance, ReviewCheck, ReviewItem, ReviewResult } from '../../../core/models/api.models';
import { addForeignWords, grownWords } from '../../../core/util/foreign-words';
import { ChapterRewriteComponent } from '../chapter-rewrite/chapter-rewrite';
import { ManuscriptApi } from '../../../core/api/manuscript.api';
import { blockTexts } from '../proofread/proofread';
import { chunks } from '../proofread/proofreader';
import { applyFix, DiffPart, plainBlock, wordDiff } from './apply-fix';
import { proofreadItems } from './proofread-items';
import { findQuote } from './find-quote';
import { AiWindowPipe } from '../../../shared/assist/ai-window.pipe';
import { translate } from '../../../core/i18n/i18n';
import { TPipe } from '../../../core/i18n/t.pipe';
import { BookTypesApi, localized } from '../../../core/api/book-types.api';
import type { BookGenre } from '../../../core/models/book.models';

/**
 * As revisões, na ordem em que rodam: a formatação primeiro (regras, sem IA, instantânea), depois ortografia e
 * frases, que se corrigem na hora, e por fim a história.
 */
export const REVIEW_CHECKS: { value: ReviewCheck; label: string; ai: boolean }[] = [
  { value: 'format', label: translate('editor.chapterReview.formatacao'), ai: false },
  { value: 'proofread', label: translate('editor.chapterReview.ortografia'), ai: false },
  { value: 'spelling', label: translate('editor.chapterReview.ortografiaEGramaticaRevisao'), ai: true },
  { value: 'style', label: translate('editor.chapterReview.frasesEEstilo'), ai: true },
  { value: 'holes', label: translate('editor.chapterReview.furosDeRoteiro'), ai: true },
  { value: 'continuity', label: translate('editor.chapterReview.continuidade'), ai: true },
  { value: 'improvements', label: translate('editor.chapterReview.melhoriasNoEnredo'), ai: true },
  { value: 'rewrite', label: translate('editor.chapterReview.paragrafosParaAprovar'), ai: true },
];

/** "Melhorar o capítulo": a IA reescreve os parágrafos e o autor aprova. Roda sozinho, com a própria rodada. */
export const REWRITE: ReviewCheck = 'rewrite';

/** As revisões com IA: rodam juntas e gastam um uso da cota. */
export const AI_CHECKS = REVIEW_CHECKS.filter((c) => c.ai && c.value !== REWRITE).map((c) => c.value);

/**
 * As revisões que apontam pontas soltas e contradições da história: furos, continuidade e as próprias do tipo de livro
 * (cronologia, por exemplo). Nelas o autor pode dizer "é plot em aberto", e a IA não aponta mais.
 */
const NOT_PLOT_CHECKS: ReadonlySet<string> = new Set(['format', 'proofread', 'spelling', 'style', 'improvements', 'rewrite']);

export function canBeOpenPlot(item: { check: string; fix: boolean; diff?: unknown }): boolean {
  return !item.fix && !item.diff && !NOT_PLOT_CHECKS.has(item.check);
}

/** O texto da nota de plot em aberto: o apontamento e, se houver, o trecho citado. */
export function openPlotNote(item: { quote: string | null; problem: string }): string {
  const quote = item.quote?.trim();
  return quote ? `${item.problem.trim()}\n\n“${quote}”` : item.problem.trim();
}

/** O tamanho do pedido do autor ("mais enxuto", "mais tensão"), como no servidor. */
export const MAX_REWRITE_REQUEST = 300;
/** As revisões sem IA (regras e o corretor do editor): livres e sem limite. */
export const FREE_CHECKS = REVIEW_CHECKS.filter((c) => !c.ai).map((c) => c.value);

interface ReviewView extends ReviewItem {
  /** Identifica o apontamento na marcação para corrigir em lote. */
  id: number;
  check: ReviewCheck;
  /** Ortografia corrigida ou apontamento dispensado: sai da lista. */
  done: boolean;
  /** Na reescrita: o antes e o depois, palavra a palavra. */
  diff?: DiffPart[];
  /** Na reescrita de parágrafo com menção ou nota de rodapé: o autor copia e ajusta à mão. */
  manual?: boolean;
}

/**
 * Uma correção que outra revisão já ofereceu para o mesmo trecho (a formatação e a ortografia apontam a mesma fala
 * em minúscula, por exemplo): fica só a primeira.
 */
export function alreadyFixed(list: ReviewItem[], item: ReviewItem): boolean {
  if (!item.fix || !item.quote) {
    return false;
  }
  const quote = core(item.quote);
  return list.some((other) => {
    const known = other.fix && other.blockId === item.blockId && other.quote ? core(other.quote) : '';
    const shorter = Math.min(known.length, quote.length);
    // Um parágrafo inteiro (fala convertida para travessão) não esconde uma frase apontada dentro dele
    const similar = Math.max(known.length, quote.length) <= shorter * 3;
    return shorter >= 3 && similar && (known.includes(quote) || quote.includes(known));
  });
}

/** O trecho sem maiúsculas e sem a pontuação das pontas ('"Próxima,' → 'próxima'). */
function core(text: string): string {
  return text.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
}

type CheckState = 'waiting' | 'running' | 'done' | 'error' | 'stopped';

/** Erros que valem para todas as revisões (cota, IA desligada, sem conexão): não adianta tentar a próxima. */
function stopsEverything(error: unknown): boolean {
  return error instanceof HttpErrorResponse && [0, 401, 403, 429, 503].includes(error.status);
}

/**
 * "Revisão do capítulo" no editor, em duas ações separadas:
 * <ul>
 *   <li><b>Formatação</b> (regras, sem IA): livre e sem limite, funciona mesmo com a IA desligada;</li>
 *   <li><b>Revisão com IA</b>: ortografia, frases, furos, continuidade e melhorias, de uma vez. Abrir a revisão
 *   gasta um uso da cota (3 a cada 24 horas); as chamadas de dentro dela não gastam mais.</li>
 * </ul>
 * Os apontamentos aparecem agrupados conforme cada revisão termina. O autor decide: tocar no trecho leva ao lugar
 * no texto; "Corrigir" troca só aquele trecho (e dá para desfazer). Capítulos longos vão em partes; o que estiver
 * por salvar é salvo antes, porque a revisão lê o texto do servidor.
 */
@Component({
  selector: 'app-chapter-review',
  imports: [TPipe, RouterLink, AiWindowPipe, NgTemplateOutlet, ButtonModule, DrawerModule, ProgressBarModule,
    ChapterRewriteComponent],
  templateUrl: './chapter-review.html',
  styleUrl: './chapter-review.scss',
})
export class ChapterReviewComponent {
  private readonly api = inject(AssistApi);
  private readonly bookNotes = inject(BookNotesApi);
  private readonly manuscripts = inject(ManuscriptApi);
  private readonly toast = inject(MessageService);

  readonly chapterId = input.required<string>();
  readonly bookId = input<string | null>(null);
  readonly editor = input<Editor | null>(null);
  /** Salva o que estiver pendente no editor antes de revisar. */
  readonly flush = input<() => Promise<void>>(() => Promise.resolve());
  readonly visible = model(false);

  /** O tipo do livro: as revisões com IA vêm do catálogo (um poema não tem furos de roteiro). */
  readonly genre = input<BookGenre | null>(null);
  private readonly bookTypes = inject(BookTypesApi);
  /** As revisões com IA do tipo; sem o catálogo (sem rede), as de sempre. */
  readonly aiCheckList = computed(() => {
    const type = this.bookTypes.of(this.genre());
    return type
      ? type.reviews.map((r) => ({ value: r.id as ReviewCheck, label: localized(r.label), ai: true }))
      : REVIEW_CHECKS.filter((c) => c.ai && c.value !== REWRITE);
  });
  readonly aiChecks = computed(() => this.aiCheckList().map((c) => c.value));
  /** Todas, na ordem: as sem IA, as do tipo e o "Melhorar o capítulo". */
  readonly checks = computed(() => [
    ...REVIEW_CHECKS.filter((c) => !c.ai),
    ...this.aiCheckList(),
    ...REVIEW_CHECKS.filter((c) => c.value === REWRITE),
  ]);
  readonly running = signal(false);
  /** As revisões da rodada em andamento (só a formatação, ou as cinco com IA), para a barra de andamento. */
  readonly runningChecks = signal<ReviewCheck[]>([]);
  readonly states = signal<Partial<Record<ReviewCheck, CheckState>>>({});
  readonly errors = signal<Partial<Record<ReviewCheck, string>>>({});
  /** Revisão atual e parte dela, para a barra de andamento. */
  readonly progress = signal<{ step: number; part: number; parts: number } | null>(null);
  readonly error = signal<string | null>(null);
  readonly items = signal<ReviewView[]>([]);
  /** Apontamentos marcados para "Corrigir marcados". A formatação (regras exatas) já vem marcada. */
  readonly selected = signal<ReadonlySet<number>>(new Set());
  private cancelled = false;
  private nextId = 0;

  readonly status = this.api.status;
  readonly aiEnabled = computed(() => this.status()?.enabled === true);
  readonly remaining = computed(() => this.status()?.remaining ?? 0);
  readonly freeStarted = computed(() => FREE_CHECKS.some((c) => this.stateOf(c) !== 'waiting'));
  readonly aiStarted = computed(() => this.aiChecks().some((c) => this.stateOf(c) !== 'waiting'));
  readonly pendingCount = computed(() => this.items().filter((i) => !i.done).length);
  readonly groups = computed(() =>
    this.checks().filter((c) => this.stateOf(c.value) !== 'waiting').map((c) => ({
      ...c,
      state: this.stateOf(c.value),
      error: this.errors()[c.value] ?? null,
      items: this.items().filter((i) => i.check === c.value && !i.done),
      found: this.items().some((i) => i.check === c.value),
    })).map((g) => {
      const fixable = g.items.filter((i) => i.fix && i.quote);
      const marked = fixable.filter((i) => this.selected().has(i.id));
      return { ...g, fixable, marked };
    }),
  );
  readonly freeGroups = computed(() => this.groups().filter((g) => !g.ai));
  readonly aiGroups = computed(() => this.groups().filter((g) => g.ai && g.value !== REWRITE));
  readonly rewriteGroups = computed(() => this.groups().filter((g) => g.value === REWRITE));
  readonly rewriteStarted = computed(() => this.stateOf(REWRITE) !== 'waiting');
  /** Como o autor quer o texto, opcional ("mais enxuto", "mais tensão"). */
  readonly rewriteRequest = signal('');
  readonly maxRewriteRequest = MAX_REWRITE_REQUEST;
  readonly currentLabel = computed(() => {
    const check = this.runningChecks()[this.progress()?.step ?? 0];
    return this.checks().find((c) => c.value === check)?.label ?? '';
  });
  readonly percent = computed(() => {
    const p = this.progress();
    const total = Math.max(1, this.runningChecks().length);
    return p ? Math.round((100 * (p.step + (p.part - 1) / p.parts)) / total) : 0;
  });

  /** A IA mais precisa e a reescrita inteira: o que resta na semana e as palavras do autor no capítulo. */
  readonly allowance = signal<ReviewAllowance | null>(null);
  /** Furos e continuidade com a IA mais precisa nesta rodada (plano pago, dentro do limite). */
  readonly preciseRun = signal(false);
  readonly preciseLimited = computed(() => {
    const limit = this.allowance()?.preciseLimit ?? 0;
    return limit > 0 && limit < 999;
  });

  constructor() {
    void this.api.ensureStatus();
    void this.bookTypes.ensure();
    // Ao abrir a gaveta: o que resta da IA mais precisa e as palavras do autor (mudam enquanto ele escreve)
    effect(() => {
      if (this.visible()) {
        void this.loadAllowance();
      }
    });
  }

  async loadAllowance(): Promise<void> {
    const bookId = this.bookId();
    if (!bookId) {
      return;
    }
    try {
      await this.flush()();
      this.allowance.set(await firstValueFrom(this.api.reviewAllowance(bookId, this.chapterId())));
    } catch {
      this.allowance.set(null);
    }
  }

  /** Sem IA: formatação (regras) e ortografia (o corretor do editor). Livre e sem limite. */
  runFree(): Promise<void> {
    return this.runChecks(FREE_CHECKS, false);
  }

  /** Revisão com IA: abre a revisão (gasta um uso) e roda as cinco revisões com o id dela. */
  runAi(): Promise<void> {
    return this.runChecks(this.aiChecks(), true);
  }

  /** "Melhorar o capítulo": abre a própria rodada (gasta um uso) e traz os parágrafos reescritos, parte por parte. */
  async runRewrite(): Promise<void> {
    await this.runChecks([REWRITE], true);
    // No celular os parágrafos ficam abaixo do botão: leva até eles
    setTimeout(() => document.querySelector('.review-drawer [data-check="rewrite"]')?.scrollIntoView({ behavior: 'smooth' }));
  }

  private async runChecks(checks: ReviewCheck[], ai: boolean): Promise<void> {
    const bookId = this.bookId();
    if (this.running() || !bookId) {
      return;
    }
    this.running.set(true);
    this.runningChecks.set(checks);
    this.cancelled = false;
    this.error.set(null);
    this.errors.update((all) =>
      Object.fromEntries(Object.entries(all).filter(([check]) => !checks.includes(check as ReviewCheck))),
    );
    this.items.update((list) => list.filter((i) => !checks.includes(i.check)));
    this.states.update((all) => ({ ...all, ...Object.fromEntries(checks.map((c) => [c, 'waiting'])) }));
    try {
      await this.flush()();
      const kind = checks.includes(REWRITE) ? 'rewrite' : null;
      const runId = ai ? await this.startRun(bookId, kind) : null;
      for (const [step, check] of checks.entries()) {
        if (this.cancelled) {
          this.setState(check, 'stopped');
          continue;
        }
        this.setState(check, 'running');
        this.progress.set({ step, part: 1, parts: 1 });
        try {
          await (check === 'proofread' ? this.proofread() : this.review(bookId, check, step, runId));
          this.setState(check, this.cancelled ? 'stopped' : 'done');
        } catch (error) {
          this.setState(check, 'error');
          this.errors.update((all) => ({ ...all, [check]: problemMessage(error, translate('editor.chapterReview.naoFoiPossivelRevisar')) }));
          if (stopsEverything(error)) {
            this.cancelled = true;
          }
        }
      }
    } catch (error) {
      this.error.set(problemMessage(error, translate('editor.chapterReview.naoFoiPossivelComecar')));
    } finally {
      this.running.set(false);
      this.progress.set(null);
    }
  }

  /** Abre a rodada (gasta um uso); nas cinco revisões, guarda se furos e continuidade vão com a IA mais precisa. */
  private async startRun(bookId: string, kind: 'rewrite' | null): Promise<string> {
    const start = await firstValueFrom(this.api.startReview(bookId, this.chapterId(), kind));
    if (!kind) {
      this.preciseRun.set(!!start.precise);
      this.allowance.update((a) => (a && start.preciseRemaining !== undefined
        ? { ...a, preciseRemaining: start.preciseRemaining } : a));
    }
    return start.runId;
  }

  stop(): void {
    this.cancelled = true;
  }

  /** Seleciona o trecho no texto e fecha a gaveta (no celular ela cobre o texto). */
  goTo(item: ReviewView): void {
    const editor = this.editor();
    const range = editor && item.quote ? findQuote(editor.state.doc, item.quote, item.blockId) : null;
    if (!editor || !range) {
      this.toast.add({ severity: 'warn', summary: translate('editor.chapterReview.esseTrechoMudouOu'), life: 3000 });
      return;
    }
    this.visible.set(false);
    editor.chain().focus().setTextSelection(range).scrollIntoView().run();
  }

  /** O texto novo vai para a área de transferência (parágrafo com menção ou nota, para ajustar à mão). */
  async copySuggestion(item: ReviewView): Promise<void> {
    try {
      await navigator.clipboard.writeText(item.suggestion);
      this.toast.add({ severity: 'success', summary: translate('editor.chapterReview.textoNovoCopiado'), life: 2500 });
    } catch {
      this.toast.add({ severity: 'warn', summary: translate('editor.chapterReview.naoDeuParaCopiar'), life: 3000 });
    }
  }

  /** Troca só o trecho apontado pela sugestão (ortografia, frases, formatação; dá para desfazer no editor). */
  fix(item: ReviewView): void {
    if (!this.applyOne(item)) {
      this.toast.add({ severity: 'warn', summary: translate('editor.chapterReview.esseTrechoMudouOu'), life: 3000 });
    }
    this.dismiss(item);
  }

  /** Corrige de uma vez todos os marcados do grupo, na ordem em que aparecem; um Ctrl+Z por correção. */
  fixMarked(items: ReviewView[]): void {
    const marked = items.filter((i) => i.fix && i.quote && this.selected().has(i.id));
    let applied = 0;
    for (const item of marked) {
      applied += this.applyOne(item) ? 1 : 0;
    }
    this.items.update((list) => list.map((i) => (marked.includes(i) ? { ...i, done: true } : i)));
    const missed = marked.length - applied;
    const summary = applied === 1 ? translate('editor.chapterReview.n1CorrecaoAplicada') : translate('editor.chapterReview.correcoesAplicadas', { p0: applied });
    this.toast.add({
      severity: missed ? 'warn' : 'success',
      summary: missed ? translate('editor.chapterReview.trechoSJaTinham', { p0: summary, p1: missed }) : summary,
      life: 4000,
    });
  }

  toggle(item: ReviewView): void {
    this.selected.update((set) => {
      const next = new Set(set);
      if (next.has(item.id)) {
        next.delete(item.id);
      } else {
        next.add(item.id);
      }
      return next;
    });
  }

  /** Marca todos os corrigíveis do grupo; se já estão todos marcados, desmarca. */
  toggleAll(items: ReviewView[]): void {
    const fixable = items.filter((i) => i.fix && i.quote).map((i) => i.id);
    const all = fixable.every((id) => this.selected().has(id));
    this.selected.update((set) => {
      const next = new Set(set);
      fixable.forEach((id) => (all ? next.delete(id) : next.add(id)));
      return next;
    });
  }

  readonly canBeOpenPlot = canBeOpenPlot;
  /** O apontamento que está virando plot em aberto (id), para o botão girar. */
  readonly savingPlot = signal<number | null>(null);

  /** "É plot em aberto": vira nota do livro marcada, e a revisão da IA não aponta mais até o autor resolver. */
  async markOpenPlot(item: ReviewView): Promise<void> {
    const bookId = this.bookId();
    if (!bookId || this.savingPlot() !== null) {
      return;
    }
    this.savingPlot.set(item.id);
    try {
      await firstValueFrom(this.bookNotes.create(bookId, translate('books.bookNotes.plotEmAberto'), openPlotNote(item),
        this.chapterId(), 'open'));
      this.dismiss(item);
      this.toast.add({ severity: 'success', summary: translate('editor.chapterReview.plotGuardado'), life: 3000 });
    } catch (error) {
      this.toast.add({ severity: 'error', summary: problemMessage(error) });
    } finally {
      this.savingPlot.set(null);
    }
  }

  dismiss(item: ReviewView): void {
    this.items.update((list) => list.map((i) => (i === item ? { ...i, done: true } : i)));
  }

  private applyOne(item: ReviewView): boolean {
    const editor = this.editor();
    const applied = !!editor && !!item.quote && applyFix(editor, item.quote, item.suggestion, item.blockId);
    if (applied && item.check === REWRITE) {
      // O que a IA acrescentou não conta como escrito pelo autor
      addForeignWords(this.chapterId(), grownWords(item.quote ?? '', item.suggestion));
    }
    return applied;
  }

  /** Ortografia sem IA: o corretor do editor (LanguageTool) no capítulo inteiro, em lotes. */
  private async proofread(): Promise<void> {
    const editor = this.editor();
    if (!editor) {
      throw new Error(translate('editor.chapterReview.oEditorAindaNao'));
    }
    const blocks = blockTexts(editor.state.doc).filter((b) => b.text.trim());
    for (const batch of chunks(blocks)) {
      const result = await firstValueFrom(
        this.manuscripts.proofread(this.chapterId(), batch.map((b) => ({ id: b.id, text: b.text }))),
      );
      const added = proofreadItems(batch, result.blocks)
        .filter((f) => !alreadyFixed(this.items(), f))
        .map((f) => ({ ...f, id: this.nextId++, check: 'proofread' as ReviewCheck, done: false }));
      this.items.update((list) => [...list, ...added]);
    }
  }

  /** Uma revisão, parte por parte, até o fim do capítulo (ou até o autor parar). */
  private async review(bookId: string, check: ReviewCheck, step: number, runId: string | null): Promise<void> {
    let fromBlock: string | null = null;
    do {
      const request = check === REWRITE ? this.rewriteRequest().trim().slice(0, MAX_REWRITE_REQUEST) || null : null;
      const result: ReviewResult = await firstValueFrom(
        this.api.review({ bookId, chapterId: this.chapterId(), check, fromBlock, runId, request }),
      );
      const added = result.findings
        .filter((f) => check === REWRITE || !alreadyFixed(this.items(), f))
        .map((f) => this.view(f, check));
      this.items.update((list) => [...list, ...added]);
      if (check === 'format') {
        this.selected.update((set) => new Set([...set, ...added.filter((i) => i.fix).map((i) => i.id)]));
      }
      fromBlock = result.nextBlock;
      this.progress.set({ step, part: result.part + 1, parts: result.parts });
    } while (fromBlock && !this.cancelled);
  }

  /**
   * O apontamento como o painel mostra. Na reescrita, o antes e o depois palavra a palavra; parágrafo com menção ou
   * nota de rodapé não se troca sozinho (a nota se perderia): fica para copiar.
   */
  private view(item: ReviewItem, check: ReviewCheck): ReviewView {
    const base = { ...item, id: this.nextId++, check, done: false };
    if (check !== REWRITE || !item.quote) {
      return base;
    }
    const editor = this.editor();
    const manual = !editor || !plainBlock(editor.state.doc, item.blockId);
    return { ...base, fix: !manual, manual, diff: wordDiff(item.quote, item.suggestion) };
  }

  private setState(check: ReviewCheck, state: CheckState): void {
    this.states.update((all) => ({ ...all, [check]: state }));
  }

  /** Revisão que ainda não rodou nesta abertura: esperando. */
  private stateOf(check: ReviewCheck): CheckState {
    return this.states()[check] ?? 'waiting';
  }
}
