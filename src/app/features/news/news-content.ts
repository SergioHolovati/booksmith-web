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

/**
 * As novidades de uma versão: o id é a data do deploy (aaaa-mm-dd), a mais nova primeiro na lista. Segundo deploy
 * no mesmo dia: a data com uma letra no fim ("2026-12-24b"), que vem depois na comparação de texto.
 */
export interface Release {
  id: string;
  items: NewsItem[];
}

const ALL: PlanName[] = ['GRATIS', 'ESCRITOR', 'AUTOR', 'AUTOR_PLUS'];
const PAID: PlanName[] = ['ESCRITOR', 'AUTOR', 'AUTOR_PLUS'];

/**
 * As novidades de cada versão (a cada deploy com algo novo para quem escreve, entra uma no topo). O popup mostra a
 * mais nova uma vez, separando o que é do plano da pessoa e o que é dos outros planos.
 */
export const RELEASES_PT: Release[] = [
  {
    id: '2027-01-01d',
    items: [
      {
        title: 'Ornamentos criados com IA no tema do seu livro',
        text: 'Na Diagramação, abaixo dos ornamentos de canto, toque em "Criar com IA pelo livro": a IA lê o começo do livro e a sinopse e desenha até três ornamentos no tema dele. Eles ficam em "Meus ornamentos" para usar em qualquer livro, no PDF e na Estante. Há também a biblioteca da casa, com desenhos escolhidos pela equipe.',
        plans: PAID,
        help: 'diagramacao',
      },
    ],
  },
  {
    id: '2027-01-01c',
    items: [
      {
        title: 'Ornamentos de canto em traço fino',
        text: 'Na Diagramação, em "Ornamento nos cantos das páginas", há três desenhos novos, delicados: Filigrana, Ramo fino e Arabesco. Saem no PDF do livro e na página da obra na Estante.',
        plans: ALL,
        help: 'diagramacao',
      },
    ],
  },
  {
    id: '2027-01-01b',
    items: [
      {
        title: 'Você sabia? Dicas ao abrir o app',
        text: 'Ao abrir o Booksmith, uma dica curta do que dá para fazer: comando de voz, ditado, menções, versões e muito mais. Toque em "Próxima dica" para ver outras ou em "Não mostrar mais" para desligar (religa no Perfil).',
        plans: ALL,
      },
      {
        title: 'Newsletter a cada 15 dias',
        text: 'Se quiser, receba as dicas, as novidades e o desafio do mês por e-mail, a cada 15 dias. Ligue no Perfil, em Dicas e newsletter; dá para sair pelo próprio e-mail.',
        plans: ALL,
      },
    ],
  },
  {
    id: '2027-01-01',
    items: [
      {
        title: 'Novo plano Autor+: divulgue o livro com um agente de marketing',
        text: 'Tudo do Autor, mais o Divulgar (marca, página do livro, posts com imagem e lançamento) e um agente que conversa com você, pesquisa clubes de leitura, podcasts, eventos e livrarias e propõe posts, ajustes no kit e contatos. Nada muda sem você aceitar. Toda segunda, um resumo da semana.',
        plans: ['AUTOR_PLUS'],
        help: 'divulgar',
      },
    ],
  },
  {
    id: '2026-12-31',
    items: [
      {
        title: 'Mudou de ideia? Reembolso em 7 dias',
        text: 'Até 7 dias depois do primeiro pagamento da assinatura, em Meu plano, o botão "Cancelar e receber o dinheiro de volta" devolve o valor pago e volta a conta ao Grátis, sem perder nada do que você escreveu.',
        plans: PAID,
      },
    ],
  },
  {
    id: '2026-12-24d',
    items: [
      {
        title: 'Leitura em voz alta mais natural',
        text: 'A leitura agora pausa em cada frase e no diálogo com travessão, e na barra de leitura (ícone de ajustes) você escolhe a voz e a velocidade. No celular a voz volta a sair, e a barra ensina a instalar uma voz melhor no Android e no iPhone.',
        plans: ALL,
      },
    ],
  },
  {
    id: '2026-12-24c',
    items: [
      {
        title: 'Comando de voz: o Booksmith lê para você',
        text: 'Na página do livro ou no editor (ícone de alto-falante, ou Alt+V), toque e fale: "leia os dois últimos capítulos", "leia o capítulo 3", "pare", "próximo capítulo". A leitura usa a voz do seu aparelho, com pausar, continuar e avançar na barra de baixo.',
        plans: ALL,
      },
    ],
  },
  {
    id: '2026-12-24b',
    items: [
      {
        title: 'Agende os capítulos na Estante',
        text: 'Em Publicar, escolha o dia e a hora de cada capítulo ainda não publicado (ou monte uma cadência, como "um a cada 7 dias") e o Booksmith solta sozinho. Os leitores veem quando sai o próximo.',
        plans: ALL,
      },
      {
        title: 'Desafio de escrita do mês',
        text: 'No início, entre no desafio do mês com uma meta de 5, 10, 30 ou 50 mil palavras. Conta só o que você escreveu no editor; quem completa ganha um selo no perfil de autor da Estante.',
        plans: ALL,
      },
      {
        title: 'App abrindo mais rápido',
        text: 'O app agora baixa só o idioma que você usa ao abrir.',
        plans: ALL,
      },
    ],
  },
  {
    id: '2026-12-24',
    items: [
      {
        title: 'Esqueleto do livro com IA',
        text: 'No livro, "Esqueleto com IA": conte a ideia, escolha quantos capítulos e a estrutura (três atos, jornada do herói, mistério…). O modelo mais preciso propõe os capítulos com o que acontece em cada um; você edita e cria só os que aprovar.',
        plans: PAID,
      },
      {
        title: 'Plano do capítulo',
        text: 'No topo do editor, anote o que deve acontecer no capítulo. A revisão com IA compara o texto com o plano e diz o que ainda falta entregar.',
        plans: ALL,
      },
      {
        title: 'Estatísticas da obra na Estante',
        text: 'Em Publicar: leitores por dia, quantos chegaram a cada capítulo e onde mais gente parou de ler.',
        plans: ALL,
      },
      {
        title: 'Leitura beta',
        text: 'Publique a obra só para convidados: gere um link, mande para até 50 leitores beta e receba os comentários por parágrafo antes de abrir para todos.',
        plans: ALL,
      },
      {
        title: 'Cards de citação',
        text: 'Lendo na Estante, toque num parágrafo e em "Compartilhar trecho": o Booksmith monta uma imagem bonita para o feed ou os stories, com o link da obra.',
        plans: ALL,
      },
    ],
  },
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
    id: '2027-01-01d',
    items: [
      {
        title: 'AI-made ornaments in the theme of your book',
        text: 'In Layout, below the corner ornaments, tap "Create with AI from the book": the AI reads the start of the book and the synopsis and draws up to three ornaments in its theme. They stay in "My ornaments" for any book, in the PDF and on the Shelf. There is also the house library, with drawings picked by the team.',
        plans: PAID,
        help: 'diagramacao',
      },
    ],
  },
  {
    id: '2027-01-01c',
    items: [
      {
        title: 'Fine-line corner ornaments',
        text: 'In Layout, under "Page corner ornaments", there are three new delicate drawings: Filigree, Fine vine and Arabesque. They show up in the book PDF and on the work page in the Shelf.',
        plans: ALL,
        help: 'diagramacao',
      },
    ],
  },
  {
    id: '2027-01-01b',
    items: [
      {
        title: 'Did you know? Tips when you open the app',
        text: 'When you open Booksmith, a short tip on something you can do: voice commands, dictation, mentions, versions and more. Tap "Next tip" to see others or "Don\'t show again" to turn them off (turn them back on in Profile).',
        plans: ALL,
      },
      {
        title: 'A newsletter every 15 days',
        text: 'If you like, get the tips, what\'s new and the monthly challenge by email every 15 days. Turn it on in Profile, under Tips and newsletter; you can leave from the email itself.',
        plans: ALL,
      },
    ],
  },
  {
    id: '2027-01-01',
    items: [
      {
        title: 'New Author+ plan: promote your book with a marketing agent',
        text: 'Everything in Author, plus Promote (brand, book page, posts with images and launch) and an agent that chats with you, researches book clubs, podcasts, events and bookstores and suggests posts, kit changes and contacts. Nothing changes until you accept. Every Monday, a summary of the week.',
        plans: ['AUTOR_PLUS'],
        help: 'divulgar',
      },
    ],
  },
  {
    id: '2026-12-31',
    items: [
      {
        title: 'Changed your mind? Refund within 7 days',
        text: 'Up to 7 days after your first subscription payment, the "Cancel and get a refund" button in My plan gives you your money back and moves the account to Free, keeping everything you wrote.',
        plans: PAID,
      },
    ],
  },
  {
    id: '2026-12-24d',
    items: [
      {
        title: 'More natural reading aloud',
        text: 'Reading now pauses at every sentence and in dialogue dashes, and in the reading bar (settings icon) you choose the voice and the speed. On phones the voice plays again, and the bar shows how to install a better voice on Android and iPhone.',
        plans: ALL,
      },
    ],
  },
  {
    id: '2026-12-24c',
    items: [
      {
        title: 'Voice commands: Booksmith reads to you',
        text: 'On the book page or in the editor (speaker icon, or Alt+V), tap and say: "read the last two chapters", "read chapter 3", "stop", "next chapter". Reading uses your device\'s voice, with pause, resume and skip in the bar at the bottom.',
        plans: ALL,
      },
    ],
  },
  {
    id: '2026-12-24b',
    items: [
      {
        title: 'Schedule chapters on the Shelf',
        text: 'In Publish, pick the day and time for each unpublished chapter (or set a cadence, like "one every 7 days") and Booksmith releases them on its own. Readers see when the next one comes out.',
        plans: ALL,
      },
      {
        title: 'Monthly writing challenge',
        text: 'On the home page, join the month\'s challenge with a goal of 5, 10, 30 or 50 thousand words. Only what you wrote in the editor counts; finishing earns a badge on your Shelf author page.',
        plans: ALL,
      },
      {
        title: 'Faster app start',
        text: 'The app now downloads only the language you use when it opens.',
        plans: ALL,
      },
    ],
  },
  {
    id: '2026-12-24',
    items: [
      {
        title: 'Book skeleton with AI',
        text: 'In the book, "AI outline": tell the idea, pick how many chapters and the structure (three acts, hero\'s journey, mystery…). The most precise model proposes the chapters with what happens in each; you edit and create only the ones you approve.',
        plans: PAID,
      },
      {
        title: 'Chapter plan',
        text: 'At the top of the editor, note what should happen in the chapter. The AI review compares the text with the plan and tells you what is still missing.',
        plans: ALL,
      },
      {
        title: 'Work stats on the Shelf',
        text: 'In Publish: readers per day, how many reached each chapter and where most people stopped reading.',
        plans: ALL,
      },
      {
        title: 'Beta reading',
        text: 'Publish the work to invited readers only: create a link, send it to up to 50 beta readers and get comments per paragraph before opening it to everyone.',
        plans: ALL,
      },
      {
        title: 'Quote cards',
        text: 'Reading on the Shelf, tap a paragraph and "Share excerpt": Booksmith builds a nice image for the feed or stories, with the link to the work.',
        plans: ALL,
      },
    ],
  },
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
