import { PlanName } from '../../core/api/plan.api';
import { appLocale } from '../../core/i18n/i18n';

/**
 * Uma novidade da versão.
 *
 * @param plans os planos que têm a novidade (com GRATIS, todos)
 * @param help  o artigo da ajuda que explica (slug)
 */
export interface NewsItem {
  title: string;
  text: string;
  plans: PlanName[];
  help?: string;
}

/** As novidades de uma versão: o id é a data do deploy (aaaa-mm-dd), a mais nova primeiro na lista. */
export interface Release {
  id: string;
  items: NewsItem[];
}

const ALL: PlanName[] = ['GRATIS', 'ESCRITOR', 'AUTOR'];
const PAID: PlanName[] = ['ESCRITOR', 'AUTOR'];

/**
 * As novidades de cada versão (a cada deploy com algo novo para quem escreve, entra uma no topo). O popup mostra a
 * mais nova uma vez, separando o que é do plano da pessoa e o que é dos outros planos.
 */
export const RELEASES_PT: Release[] = [
  {
    id: '2026-12-23',
    items: [
      {
        title: 'O editor reconhece os nomes do universo',
        text: 'Escreveu "Lia" sem o @ e ela tem ficha? O nome ganha um sublinhado pontilhado. Toque nele para ligar à ficha, ligar todos do capítulo de uma vez ou dizer que não é ela.',
        plans: ALL,
        help: 'mencoes',
      },
    ],
  },
  {
    id: '2026-12-22',
    items: [
      {
        title: 'Trocar o nome de um personagem no livro todo',
        text: 'Na lupa (Buscar e trocar): acha o nome com ou sem acento, mostra cada forma escrita e troca também nos títulos, na sinopse e nas notas. Dá para ligar cada ocorrência à ficha do personagem.',
        plans: ALL,
        help: 'trocar-nome',
      },
      {
        title: 'Plot em aberto',
        text: 'Uma ponta solta que você deixou de propósito vira nota marcada como plot em aberto, e a revisão da IA para de apontar aquilo como furo até você marcar como resolvido.',
        plans: ALL,
        help: 'revisao-da-ia',
      },
      {
        title: 'Revisão da IA com prova',
        text: 'Nos furos e na continuidade, a IA mostra o trecho do livro ou da ficha que prova o apontamento ("No livro: …"). Sem prova conferida, o apontamento nem aparece.',
        plans: ALL,
        help: 'revisao-da-ia',
      },
      {
        title: 'Revisão precisa que pensa antes de apontar',
        text: 'Na revisão com o modelo mais preciso, a IA raciocina antes de responder: menos furo inventado e mais furo de verdade.',
        plans: PAID,
        help: 'revisao-da-ia',
      },
    ],
  },
];

export const RELEASES_EN: Release[] = [
  {
    id: '2026-12-23',
    items: [
      {
        title: 'The editor recognizes names from your universe',
        text: 'Wrote "Lia" without the @ and she has a sheet? The name gets a dotted underline. Tap it to link it to the sheet, link every one in the chapter at once, or say it is not her.',
        plans: ALL,
        help: 'mencoes',
      },
    ],
  },
  {
    id: '2026-12-22',
    items: [
      {
        title: 'Rename a character across the whole book',
        text: 'In the magnifier (Find and replace): finds the name with or without accents, shows each written form and also replaces it in titles, synopsis and notes. You can link each match to the character sheet.',
        plans: ALL,
        help: 'trocar-nome',
      },
      {
        title: 'Open plot',
        text: 'A loose end you left on purpose becomes a note marked as an open plot, and the AI review stops flagging it as a hole until you mark it resolved.',
        plans: ALL,
        help: 'revisao-da-ia',
      },
      {
        title: 'AI review with proof',
        text: 'For plot holes and continuity, the AI shows the passage from the book or the sheet that proves the finding ("In the book: …"). Without checked proof, the finding does not show up.',
        plans: ALL,
        help: 'revisao-da-ia',
      },
      {
        title: 'Precise review that thinks before flagging',
        text: 'In the review with the more precise model, the AI reasons before answering: fewer invented holes and more real ones.',
        plans: PAID,
        help: 'revisao-da-ia',
      },
    ],
  },
];

/** O que entrou no plano da pessoa e o que é dos outros planos. */
export function splitByPlan(release: Release, plan: PlanName): { mine: NewsItem[]; others: NewsItem[] } {
  return {
    mine: release.items.filter((i) => i.plans.includes(plan)),
    others: release.items.filter((i) => !i.plans.includes(plan)),
  };
}

/** A versão a mostrar: a mais nova, se a pessoa ainda não viu (null = nada novo). */
export function unseen(releases: Release[], seenId: string | null): Release | null {
  const latest = releases[0];
  if (!latest || (seenId !== null && seenId >= latest.id)) {
    return null;
  }
  return latest;
}

export const RELEASES = appLocale() === 'en-US' ? RELEASES_EN : RELEASES_PT;

/** Os textos do popup. */
export const NEWS_LABELS = appLocale() === 'en-US'
  ? { title: 'What is new in Booksmith', mine: 'In your plan', others: 'In other plans', seePlans: 'See the plans', more: 'How it works', close: 'Got it' }
  : { title: 'Novidades do Booksmith', mine: 'No seu plano', others: 'Nos outros planos', seePlans: 'Ver os planos', more: 'Como funciona', close: 'Entendi' };
