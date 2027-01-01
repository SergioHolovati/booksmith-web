import { appLocale } from '../../core/i18n/i18n';
import { MANUAL_EN } from './manual-content.en';

/**
 * Manual do usuário (`/manual`): o que cada plano tem e cada funcionalidade, por área do app. Ao mudar o que um plano
 * libera (billing/api/Plan.java), mude o `plans` da funcionalidade aqui e no inglês: o teste confere que os dois têm
 * as mesmas funcionalidades com os mesmos planos.
 */
export type PlanTag = 'GRATIS' | 'ESCRITOR' | 'AUTOR' | 'AUTOR_PLUS';

/** Em que plano a funcionalidade começa ("a partir de"); `credits` = qualquer plano, pagando com créditos. */
export type FeatureAccess = PlanTag | 'credits';

export interface ManualFeature {
  id: string;
  name: string;
  /** O que é, em uma ou duas frases. */
  what: string;
  /** Onde fica e como usar. */
  how: string;
  access: FeatureAccess;
  /** Limites por plano, quando mudam de um para outro (ex.: "3 por semana · 3 por dia · 10 por dia"). */
  limits?: string;
  /** Artigo da central de ajuda com o passo a passo. */
  help?: string;
}

export interface ManualSection {
  id: string;
  title: string;
  icon: string;
  intro: string;
  features: ManualFeature[];
}

export interface ManualPlan {
  plan: PlanTag;
  label: string;
  price: string;
  pitch: string;
  highlights: string[];
}

export interface ManualContent {
  title: string;
  subtitle: string;
  searchPlaceholder: string;
  plansTitle: string;
  sectionsTitle: string;
  filterAll: string;
  filterMine: string;
  yourPlan: string;
  fromPlan: Record<FeatureAccess, string>;
  howLabel: string;
  limitsLabel: string;
  helpLink: string;
  tourButton: string;
  toursBack: string;
  back: string;
  indexLabel: string;
  nothingFound: string;
  alwaysFree: { title: string; items: string[] };
  plans: ManualPlan[];
  sections: ManualSection[];
}

export const MANUAL_PT: ManualContent = {
  title: 'Manual do usuário',
  subtitle: 'Tudo o que o Booksmith faz, onde fica e em qual plano.',
  searchPlaceholder: 'Buscar no manual (ex.: ditar, capa, ePub)',
  plansTitle: 'Os planos',
  sectionsTitle: 'Funcionalidades',
  filterAll: 'Tudo',
  filterMine: 'Só o que o meu plano tem',
  yourPlan: 'Seu plano',
  fromPlan: {
    GRATIS: 'Todos os planos',
    ESCRITOR: 'Escritor, Autor e Autor+',
    AUTOR: 'Autor e Autor+',
    AUTOR_PLUS: 'Só Autor+',
    credits: 'Com créditos',
  },
  howLabel: 'Como usar',
  limitsLabel: 'Limites',
  helpLink: 'Passo a passo na ajuda',
  tourButton: 'Mostrar as dicas das telas de novo',
  toursBack: 'Pronto: as dicas voltam a aparecer na próxima vez que você abrir cada tela.',
  back: 'Ajuda',
  indexLabel: 'Seções do manual',
  nothingFound: 'Nada encontrado. Tente outra palavra.',
  alwaysFree: {
    title: 'Em qualquer plano, sempre',
    items: [
      'Seu texto é seu: baixar em Word e a cópia de tudo (Meus dados) nunca dependem de plano.',
      'Cancelar não apaga nada: o que passou do limite do Grátis fica para ler, editar e baixar.',
      'Segurança da conta: verificação em duas etapas, sair dos outros aparelhos e avisos de login.',
      'Ler, comentar e curtir na Estante.',
      'Lixeira por 30 dias e histórico de versões do capítulo.',
    ],
  },
  plans: [
    {
      plan: 'GRATIS',
      label: 'Grátis',
      price: 'R$ 0',
      pitch: 'Para começar a escrever o primeiro livro.',
      highlights: [
        '1 livro, com fichas de até 15 personagens',
        'Editor completo com ditado, funciona sem internet',
        '3 usos de IA por semana',
        'Baixar em Word e PDF de leitura',
        'Publicar na Estante (comissão de 30% nas vendas)',
      ],
    },
    {
      plan: 'ESCRITOR',
      label: 'Escritor',
      price: 'R$ 29,90/mês ou R$ 239/ano',
      pitch: 'Para quem escreve sempre, com vários livros e universos.',
      highlights: [
        'Livros, universos, séries e personagens sem limite',
        '3 usos de IA por dia, 4 ilustrações por semana',
        'Pontuação do ditado com IA, fotos do caderno e linha do tempo com IA',
        'Revisão precisa (3/semana) e reescrita (5/semana)',
        'ePub e backup automático no Google Drive',
        '1 GB de imagens · comissão de 20% nas vendas',
      ],
    },
    {
      plan: 'AUTOR',
      label: 'Autor',
      price: 'R$ 59,90/mês ou R$ 479/ano',
      pitch: 'Para publicar e imprimir de verdade.',
      highlights: [
        'Tudo do Escritor',
        'PDF para gráfica (PDF/X) e capa com lombada e contracapa',
        'Capa com IA a partir de um capítulo',
        '10 usos de IA por dia, 12 ilustrações por semana',
        'Revisão precisa (6/semana) e reescrita (10/semana)',
        '5 GB de imagens · comissão de 12% nas vendas',
      ],
    },
    {
      plan: 'AUTOR_PLUS',
      label: 'Autor+',
      price: 'R$ 99,90/mês ou R$ 799/ano',
      pitch: 'Para escrever, publicar e divulgar o livro.',
      highlights: [
        'Tudo do Autor',
        'Divulgar: marca, página do livro, posts com imagem e plano de lançamento',
        'Agente de marketing: conversa, pesquisa clubes, podcasts, eventos e livrarias e propõe ações',
        '60 mensagens e 30 buscas na internet por mês, mais um resumo toda segunda',
      ],
    },
  ],
  sections: [
    {
      id: 'comecar',
      title: 'Começar',
      icon: 'pi-home',
      intro: 'A tela inicial mostra o livro em que você estava e o quanto escreveu.',
      features: [
        {
          id: 'inicio',
          name: 'Tela inicial',
          what: 'Continua o último livro, mostra totais de livros e capítulos e a sua meta do dia.',
          how: 'Toque em Início na barra de baixo (celular) ou na lateral (computador).',
          access: 'GRATIS',
        },
        {
          id: 'meta',
          name: 'Meta diária e sequência de dias',
          what: 'Quantas palavras quer escrever por dia, com o gráfico dos últimos 14 dias e a sequência de dias seguidos.',
          how: 'No cartão da meta, na tela inicial, toque em definir meta.',
          access: 'GRATIS',
          help: 'meta-diaria',
        },
        {
          id: 'offline',
          name: 'Escrever sem internet',
          what: 'O texto fica salvo no aparelho e sobe sozinho quando a internet volta. Também como app no celular.',
          how: 'Nada a fazer: o aviso "sem internet" aparece no topo enquanto estiver desconectado.',
          access: 'GRATIS',
          help: 'salvamento-e-offline',
        },
      ],
    },
    {
      id: 'livros',
      title: 'Livros',
      icon: 'pi-book',
      intro: 'Cada livro tem um tipo (romance, poesia, biografia, didático…) que ajusta os campos e a IA.',
      features: [
        {
          id: 'criar-livro',
          name: 'Criar um livro',
          what: 'Título, tipo de literatura, classificação indicativa e se é original ou fanfic.',
          how: 'Livros > Novo livro.',
          access: 'GRATIS',
          limits: 'Grátis: 1 livro · Escritor, Autor e Autor+: sem limite',
        },
        {
          id: 'tipos',
          name: 'Tipos de literatura',
          what: '19 tipos (romance, conto, poesia, cordel, biografia, autobiografia, didático, acadêmico, infantil…), cada um com seus campos, unidades (capítulo, poema, lição) e conferências.',
          how: 'Escolha ao criar o livro ou em Editar livro.',
          access: 'GRATIS',
        },
        {
          id: 'importar',
          name: 'Importar do Word, LibreOffice ou Markdown',
          what: 'Traz um livro pronto, separando os capítulos pelos títulos.',
          how: 'Na tela do livro, Importar.',
          access: 'GRATIS',
          help: 'importar',
        },
        {
          id: 'fotos-caderno',
          name: 'Transcrever fotos do caderno',
          what: 'Fotografe páginas escritas à mão e a IA transcreve o texto para o livro (bom para poesias de caderno).',
          how: 'Na tela do livro, Importar > Fotos do caderno.',
          access: 'ESCRITOR',
          limits: 'Gasta usos de IA',
        },
        {
          id: 'sumario',
          name: 'Criar capítulos pelo sumário',
          what: 'Cole ou escreva o sumário e os capítulos são criados de uma vez.',
          how: 'Na tela do livro, Pelo sumário.',
          access: 'GRATIS',
          help: 'criar-pelo-sumario',
        },
        {
          id: 'partes',
          name: 'Partes, capítulos e páginas',
          what: 'Divida o livro em partes, reordene capítulos e, no livro ilustrado, organize as páginas.',
          how: 'Na lista de capítulos da tela do livro.',
          access: 'GRATIS',
          help: 'partes',
        },
        {
          id: 'buscar-trocar',
          name: 'Buscar e trocar no livro todo',
          what: 'Encontra uma palavra ou um nome em todos os capítulos (com ou sem acento), nos títulos, na sinopse e nas notas, e troca de uma vez. Pode ligar cada ocorrência à ficha do personagem.',
          how: 'Na tela do livro ou no editor, ícone da lupa.',
          access: 'GRATIS',
          help: 'trocar-nome',
        },
        {
          id: 'classificacao',
          name: 'Classificação indicativa',
          what: 'De L a 18. Vale para a Estante: a publicação não pode ficar abaixo da classificação do livro.',
          how: 'Editar livro > Classificação.',
          access: 'GRATIS',
          help: 'classificacao-do-livro',
        },
        {
          id: 'lixeira',
          name: 'Lixeira',
          what: 'Livros, capítulos e fichas apagados ficam 30 dias para recuperar.',
          how: 'Perfil > Lixeira (ou o link Lixeira em Livros).',
          access: 'GRATIS',
          help: 'lixeira',
        },
      ],
    },
    {
      id: 'editor',
      title: 'Editor de texto',
      icon: 'pi-pencil',
      intro: 'Onde você escreve. Salva sozinho a cada pausa.',
      features: [
        {
          id: 'formatacao',
          name: 'Formatação',
          what: 'Negrito, itálico, títulos, alinhamento, citações, quadros de destaque, notas de rodapé e subcapítulos com ponto de vista.',
          how: 'Barra de ferramentas acima do texto.',
          access: 'GRATIS',
        },
        {
          id: 'corretor',
          name: 'Corretor de ortografia e gramática',
          what: 'Sublinha erros enquanto você escreve, no idioma do livro.',
          how: 'Toque na palavra sublinhada para ver a sugestão.',
          access: 'GRATIS',
          help: 'corretor',
        },
        {
          id: 'mencoes',
          name: 'Mencionar personagens com @',
          what: 'Digite @ e o nome (ou apelido) para ligar o texto à ficha do personagem ou lugar.',
          how: 'No texto, digite @.',
          access: 'GRATIS',
          help: 'mencoes',
        },
        {
          id: 'notas',
          name: 'Notas ao lado do texto',
          what: 'Lembretes presos a um trecho e notas gerais do livro.',
          how: 'Selecione o trecho e toque em nota; as do livro ficam no ícone de balão.',
          access: 'GRATIS',
          help: 'notas',
        },
        {
          id: 'plot-em-aberto',
          name: 'Plot em aberto',
          what: 'Marque uma ponta solta ou contradição que você deixou de propósito: a revisão da IA não aponta como furo até você marcar como resolvido.',
          how: 'Na revisão do capítulo, É plot em aberto; ou nas notas do livro, a bandeirinha. O visto marca como resolvido.',
          access: 'GRATIS',
          help: 'revisao-da-ia',
        },
        {
          id: 'historico',
          name: 'Histórico de versões',
          what: 'Volte para qualquer versão anterior do capítulo.',
          how: 'No editor, ícone do relógio.',
          access: 'GRATIS',
          help: 'versoes',
        },
        {
          id: 'foco',
          name: 'Modo foco',
          what: 'Esconde tudo menos o texto.',
          how: 'No editor, ícone do olho.',
          access: 'GRATIS',
        },
        {
          id: 'ditar',
          name: 'Ditar o texto',
          what: 'Fale e o editor escreve, com a pontuação falada ("vírgula", "novo parágrafo").',
          how: 'No editor, ícone do microfone (Chrome, Edge e Safari).',
          access: 'GRATIS',
          help: 'ditar-texto',
        },
        {
          id: 'comando-voz',
          name: 'Comando de voz e leitura em voz alta',
          what: 'Peça falando e o Booksmith lê o livro para você: "leia os dois últimos capítulos", "leia o capítulo 3", "pare", "próximo capítulo". Também abre capítulos ("abra o capítulo 5"). Só lê e navega: nunca muda o texto.',
          how: 'Na tela do livro (Comando de voz) ou no editor (ícone do alto-falante), ou Alt+V no computador. A leitura usa a voz do aparelho, com pausar e avançar na barra de baixo (Chrome, Edge e Safari); no ícone de ajustes da barra você escolhe a voz e a velocidade. Voz robótica no celular? A barra mostra como instalar uma voz melhor (Google no Android, voz Aprimorada no iPhone).',
          access: 'GRATIS',
        },
        {
          id: 'pontuar',
          name: 'Pontuar o ditado com IA',
          what: 'Depois de ditar, a IA sugere vírgulas, pontos e parágrafos; você aceita uma a uma.',
          how: 'Aparece sozinho ao parar de ditar um trecho longo.',
          access: 'ESCRITOR',
          limits: 'Gasta usos de IA',
        },
        {
          id: 'poema',
          name: 'Forma do poema e escansão',
          what: 'Soneto, haicai, cordel, verso livre…: conta sílabas poéticas e confere a forma sem IA.',
          how: 'No editor de um livro de poesia ou cordel, ícone de lista.',
          access: 'GRATIS',
        },
        {
          id: 'revisao-formatacao',
          name: 'Revisão do capítulo',
          what: 'Confere repetições, frases longas e formatação sem IA; com IA, aponta clareza e ritmo.',
          how: 'No editor, ícone de visto.',
          access: 'GRATIS',
          help: 'revisao-da-ia',
        },
      ],
    },
    {
      id: 'universo',
      title: 'Universos, séries e personagens',
      icon: 'pi-globe',
      intro: 'O livro avulso tem o seu caderno de fichas. Agrupamentos juntam livros que dividem o mesmo mundo, série ou tema.',
      features: [
        {
          id: 'fichas',
          name: 'Fichas de personagens, lugares e mundo',
          what: 'Aparência, história, relações e campos que você cria; com retrato.',
          how: 'Na tela do livro, Personagens, Lugares ou Bíblia do universo.',
          access: 'GRATIS',
          limits: 'Grátis: 15 personagens · Escritor, Autor e Autor+: sem limite',
          help: 'campos-proprios',
        },
        {
          id: 'agrupamentos',
          name: 'Universos, séries e coleções',
          what: 'Vários livros com as mesmas fichas (universo), em sequência (série) ou por tema (coleção, ex.: Matemática 1, 2 e 3).',
          how: 'Na tela do livro, Faz parte de.',
          access: 'ESCRITOR',
          limits: 'Grátis: só o caderno do próprio livro',
          help: 'universos',
        },
        {
          id: 'relacoes',
          name: 'Mapa de relações',
          what: 'Quem é parente, amigo ou rival de quem, num diagrama.',
          how: 'Personagens > Relações.',
          access: 'GRATIS',
        },
        {
          id: 'linha-tempo',
          name: 'Linha do tempo',
          what: 'Os acontecimentos da história em ordem; a IA pode sugerir eventos a partir dos capítulos.',
          how: 'Na tela do livro, Linha do tempo.',
          access: 'GRATIS',
          limits: 'Sugestões da IA: Escritor, Autor e Autor+ (gastam usos de IA)',
        },
        {
          id: 'continuidade',
          name: 'Continuidade',
          what: 'Compara o texto com as fichas e avisa contradições (cor dos olhos e do cabelo, nomes escritos de jeito diferente). Não usa IA.',
          how: 'Na tela do livro, Continuidade.',
          access: 'GRATIS',
        },
      ],
    },
    {
      id: 'ia',
      title: 'Assistente de IA',
      icon: 'pi-sparkles',
      intro: 'A IA ajuda sem escrever por você. Cada pedido gasta um uso; os usos voltam com o tempo.',
      features: [
        {
          id: 'ideias',
          name: 'Ideias e perguntas ao livro',
          what: 'Peça ideias de cena e nome, ou pergunte "em que capítulo a Lia conheceu o Rui?".',
          how: 'Na tela do livro, nos quadros Perguntar ao livro e Ideias.',
          access: 'GRATIS',
          limits: 'Grátis: 3 por semana · Escritor: 3 por dia · Autor: 10 por dia',
          help: 'ideias-da-ia',
        },
        {
          id: 'textos',
          name: 'Revisar sinopse, sobre o autor e fichas',
          what: 'Sugestões para os textos de apresentação do livro.',
          how: 'Na tela do livro, no quadro dos textos do livro (sinopse, sobre o autor).',
          access: 'GRATIS',
          limits: 'Gasta usos de IA',
          help: 'revisar-textos-do-livro',
        },
        {
          id: 'revisao-precisa',
          name: 'Revisão precisa do capítulo',
          what: 'Uma leitura mais cuidadosa, com o modelo mais forte, de gramática, estilo e coerência.',
          how: 'No editor, Revisão do capítulo > Revisão precisa.',
          access: 'ESCRITOR',
          limits: 'Escritor: 3 por semana · Autor: 6 por semana',
          help: 'revisao-da-ia',
        },
        {
          id: 'reescrever',
          name: 'Reescrever o capítulo',
          what: 'Uma versão revisada do capítulo inteiro, que você compara e aceita ou não.',
          how: 'No editor, Revisão do capítulo > Reescrever.',
          access: 'ESCRITOR',
          limits: 'Escritor: 5 por semana · Autor: 10 por semana',
          help: 'reescrever-capitulo',
        },
      ],
    },
    {
      id: 'imagens',
      title: 'Imagens e ilustrações',
      icon: 'pi-image',
      intro: 'A biblioteca de imagens é sua: serve em qualquer livro seu.',
      features: [
        {
          id: 'biblioteca',
          name: 'Biblioteca de imagens',
          what: 'Envie fotos e desenhos (JPEG, PNG ou WebP) para capas, retratos e páginas.',
          how: 'Na Bíblia do universo do livro, Imagens.',
          access: 'GRATIS',
          limits: 'Grátis: 100 MB · Escritor: 1 GB · Autor: 5 GB',
          help: 'imagens',
        },
        {
          id: 'ilustracoes-ia',
          name: 'Ilustrações com IA',
          what: 'Retratos de personagens e cenas a partir das fichas, no Estúdio Visual.',
          how: 'Na ficha do personagem ou no capítulo, Ilustrar.',
          access: 'ESCRITOR',
          limits: 'Escritor: 4 por semana · Autor: 12 por semana · além disso, com créditos',
          help: 'ilustracoes-com-ia',
        },
        {
          id: 'ilustracao-texto',
          name: 'Ilustrações no meio do texto',
          what: 'Imagens pequenas, de página inteira ou em página dupla dentro do capítulo.',
          how: 'No editor, ícone de imagem.',
          access: 'GRATIS',
          help: 'ilustracoes',
        },
        {
          id: 'infantil',
          name: 'Livro infantil ilustrado',
          what: 'Livro de páginas: a arte ocupa a página e o texto vai por cima, onde você arrastar.',
          how: 'Crie um livro do tipo Infantil ilustrado e use Páginas.',
          access: 'GRATIS',
          help: 'livro-infantil',
        },
      ],
    },
    {
      id: 'publicar',
      title: 'Capa, diagramação e arquivos',
      icon: 'pi-download',
      intro: 'Do texto ao arquivo pronto para loja, leitor ou gráfica.',
      features: [
        {
          id: 'capa',
          name: 'Editor de capa',
          what: 'Monte a capa com imagem, título e autor; a IA pode sugerir temas a partir de um capítulo.',
          how: 'Na tela do livro, Capa.',
          access: 'GRATIS',
          limits: 'Temas pela IA a partir de um capítulo: só Autor',
          help: 'capa',
        },
        {
          id: 'diagramacao',
          name: 'Diagramação',
          what: 'Tamanho da página, fonte, margens (ABNT no acadêmico), dedicatória e outras páginas.',
          how: 'Na tela do livro, Baixar > Diagramação do PDF.',
          access: 'GRATIS',
          help: 'diagramacao',
        },
        {
          id: 'word-pdf',
          name: 'Baixar em Word e PDF de leitura',
          what: 'O livro inteiro, com sumário e capa.',
          how: 'Na tela do livro, Baixar.',
          access: 'GRATIS',
          help: 'exportar',
        },
        {
          id: 'epub',
          name: 'ePub',
          what: 'O formato das lojas digitais (Amazon KDP, Kobo, Google Play Livros) e dos leitores.',
          how: 'Na tela do livro, Baixar > ePub.',
          access: 'ESCRITOR',
          help: 'exportar',
        },
        {
          id: 'grafica',
          name: 'PDF para gráfica e capa com lombada',
          what: 'PDF/X com sangria e a capa inteira (frente, lombada e contracapa) no tamanho que a gráfica pede.',
          how: 'Na tela do livro, Baixar > PDF para gráfica; Capa > Capa para gráfica.',
          access: 'AUTOR',
          help: 'capa-para-grafica',
        },
        {
          id: 'guia-publicar',
          name: 'Guia para publicar',
          what: 'ISBN, ficha catalográfica e o caminho no KDP, Clube de Autores e UICLAP.',
          how: 'Na tela do livro, Publicar.',
          access: 'GRATIS',
          help: 'guia-de-publicacao',
        },
        {
          id: 'divulgar',
          name: 'Divulgar e agente de marketing',
          what: 'A marca do livro, a página para o link da bio, os posts com imagem, o lançamento e um agente que conversa, pesquisa na internet e propõe ações para você aceitar.',
          how: 'Na tela do livro, Divulgar.',
          limits: '60 mensagens e 30 buscas por mês',
          access: 'AUTOR_PLUS',
          help: 'divulgar',
        },
      ],
    },
    {
      id: 'estante',
      title: 'Estante (leitores)',
      icon: 'pi-users',
      intro: 'Onde os leitores leem, comentam e compram as obras publicadas.',
      features: [
        {
          id: 'publicar-estante',
          name: 'Publicar na Estante',
          what: 'Escolha os capítulos, a classificação, os avisos de conteúdo e as etiquetas. A IA confere o texto antes.',
          how: 'Na tela do livro, Na Estante.',
          access: 'GRATIS',
          help: 'estante',
        },
        {
          id: 'ler',
          name: 'Ler, comentar e curtir',
          what: 'Biblioteca pessoal, comentários por trecho e curtidas. Conteúdo 18 só para maiores com idade conferida.',
          how: 'Estante, na barra de navegação.',
          access: 'GRATIS',
        },
        {
          id: 'vender',
          name: 'Vender o livro ou capítulos',
          what: 'Preço do livro e do capítulo, capítulos grátis e acesso antecipado. O leitor paga por Pix.',
          how: 'Na tela do livro, Na Estante > Venda.',
          access: 'GRATIS',
          limits: 'Comissão: Grátis 30% · Escritor 20% · Autor 12%',
        },
        {
          id: 'glossario',
          name: 'Glossário para leitores',
          what: 'Os termos do seu mundo explicados para quem lê, sem revelar o que vem depois.',
          how: 'Na tela do livro, Na Estante > Glossário.',
          access: 'GRATIS',
        },
      ],
    },
    {
      id: 'novela',
      title: 'Novela em vídeo',
      icon: 'pi-video',
      intro: 'Transforma cenas do livro em vídeos curtos com elenco, roteiro e narração.',
      features: [
        {
          id: 'novela',
          name: 'Novela em vídeo',
          what: 'Elenco a partir das fichas, roteiro por cena e geração dos vídeos, com linguagem de cinema: plano e contraplano, voz fixa de cada personagem e do narrador, continuidade entre cenas no mesmo cenário e acabamento de cinema (cor e volume igualados) no filme montado.',
          how: 'Na tela do livro, Novela.',
          access: 'credits',
          limits: 'Paga com créditos pré-pagos (ou chave própria)',
          help: 'novela',
        },
        {
          id: 'creditos',
          name: 'Créditos',
          what: 'Saldo pré-pago por Pix para vídeos e ilustrações além do plano. Pacotes de 300, 630 e 1.650 créditos.',
          how: 'Perfil > Créditos.',
          access: 'credits',
        },
      ],
    },
    {
      id: 'conta',
      title: 'Conta e segurança',
      icon: 'pi-user',
      intro: 'Sua conta, seus aparelhos e seus dados.',
      features: [
        {
          id: 'mfa',
          name: 'Verificação em duas etapas',
          what: 'Código do aplicativo autenticador ou por e-mail ao entrar.',
          how: 'Perfil, no quadro Verificação em duas etapas.',
          access: 'GRATIS',
          help: 'verificacao-em-duas-etapas',
        },
        {
          id: 'aparelhos',
          name: 'Sair de outros aparelhos',
          what: 'Encerra a conta num celular perdido ou emprestado.',
          how: 'Perfil > Aparelhos conectados.',
          access: 'GRATIS',
          help: 'aparelhos',
        },
        {
          id: 'drive',
          name: 'Backup no Google Drive',
          what: 'Uma cópia automática dos seus livros na sua conta do Google.',
          how: 'Perfil, no quadro Backup no Google Drive.',
          access: 'ESCRITOR',
          help: 'backup-google-drive',
        },
        {
          id: 'meus-dados',
          name: 'Cópia de tudo (Meus dados)',
          what: 'Baixa tudo o que você tem no Booksmith, a qualquer momento.',
          how: 'Perfil > Baixar tudo.',
          access: 'GRATIS',
          help: 'baixar-tudo',
        },
        {
          id: 'plano',
          name: 'Plano e assinatura',
          what: 'Veja o que o seu plano libera, assine, troque ou cancele.',
          how: 'Perfil > Meu plano.',
          access: 'GRATIS',
          help: 'planos',
        },
        {
          id: 'suporte',
          name: 'Ajuda e suporte',
          what: 'Artigos curtos, este manual e conversa com o suporte.',
          how: 'Perfil > Ajuda e suporte.',
          access: 'GRATIS',
        },
      ],
    },
  ],
};

export const MANUAL: ManualContent = appLocale() === 'en-US' ? MANUAL_EN : MANUAL_PT;

/** Ordem dos planos: a funcionalidade de um plano vale nos de cima. */
const RANK: Record<PlanTag, number> = { GRATIS: 0, ESCRITOR: 1, AUTOR: 2, AUTOR_PLUS: 3 };

/** A funcionalidade está no plano? Créditos valem em qualquer plano. */
export function includedIn(access: FeatureAccess, plan: PlanTag): boolean {
  return access === 'credits' || RANK[plan] >= RANK[access];
}

/** Busca sem acento e sem maiúscula no nome, descrição, uso e limites. */
export function searchManual(sections: ManualSection[], query: string): ManualSection[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) {
    return sections;
  }
  return sections
    .map((section) => ({
      ...section,
      features: section.features.filter((f) => {
        const text = normalize([section.title, f.name, f.what, f.how, f.limits ?? ''].join(' '));
        return words.every((w) => text.includes(w));
      }),
    }))
    .filter((section) => section.features.length);
}

function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
