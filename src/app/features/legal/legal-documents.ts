import { appLocale } from '../../core/i18n/i18n';
import { LEGAL_TEXTS_EN } from './legal-documents.en';

/**
 * Termos de uso (com o termo de responsabilidade do autor) e política de privacidade, como texto estruturado: o
 * template monta títulos, parágrafos e listas sem `innerHTML`. A versão em vigor vem do servidor
 * (`GET /auth/config`); mudou o texto aqui, mude a versão lá (`TERMS_VERSION`): todo mundo aceita de novo.
 *
 * MINUTA: texto de partida para a revisão do advogado (dados da empresa preenchidos em 11/12/2026).
 */
export type LegalDocument = 'terms' | 'privacy';

export interface LegalSection {
  title: string;
  paragraphs: string[];
  items?: string[];
}

export interface LegalText {
  title: string;
  intro: string;
  sections: LegalSection[];
}

const LEGAL_TEXTS_PT: Record<LegalDocument, LegalText> = {
  terms: {
    title: 'Termos de uso e termo de responsabilidade',
    intro:
      'Estes termos valem para quem cria uma conta no Booksmith. Ao marcar "Li e aceito" no cadastro, você concorda ' +
      'com eles e com a Política de privacidade. Escrevemos em linguagem simples de propósito: o que está aqui é o que vale.',
    sections: [
      {
        title: '1. O que é o Booksmith e quem responde por ele',
        paragraphs: [
          'O Booksmith é um aplicativo para escrever, organizar e preparar livros (originais e fanfics) para publicação, ' +
            'com ferramentas de universo, revisão e exportação.',
          'Ele é oferecido por BGS SYSTEMS LTDA, CNPJ 69.355.291/0001-37, com sede em Indaiatuba/SP, chamada aqui de "nós". ' +
            'Contato: contact@booksmith.com.br.',
        ],
      },
      {
        title: '2. Conta e idade mínima',
        paragraphs: [
          'Para criar uma conta você precisa ter pelo menos 13 anos e informar a data de nascimento verdadeira. ' +
            'Quem tem entre 13 e 17 anos declara que um responsável legal autorizou o uso. Contas com idade falsa podem ser encerradas.',
          'Planos pagos só podem ser contratados por maiores de 18 anos.',
          'A conta é sua e não pode ser emprestada nem vendida. Você responde pelo que é feito com ela.',
        ],
      },
      {
        title: '3. Segurança da conta',
        paragraphs: [
          'A verificação em duas etapas é opcional e recomendada: você liga em Perfil, quando quiser. Se ligar, guarde os ' +
            'códigos de recuperação num lugar seguro: sem eles e sem o celular, a recuperação depende de confirmarmos sua ' +
            'identidade pelo suporte.',
          'Avise o suporte se notar um acesso que não reconhece. Você pode desconectar seus aparelhos a qualquer momento em Perfil.',
        ],
      },
      {
        title: '4. Seu conteúdo é seu',
        paragraphs: [
          'Tudo o que você escreve e envia (textos, personagens, mundos, imagens, capas) continua sendo seu. ' +
            'Não reivindicamos direitos sobre a sua obra.',
          'Para o aplicativo funcionar, você nos autoriza a guardar, processar, fazer cópias de segurança, exibir para você ' +
            'e transformar o seu conteúdo (por exemplo, gerar um PDF ou um ePub) somente para prestar o serviço. ' +
            'Essa autorização acaba quando o conteúdo é apagado.',
          'Nós não lemos o seu texto. A equipe só acessa um trecho com a sua autorização, por tempo limitado, para resolver um problema que você pediu.',
        ],
      },
      {
        title: '5. Termo de responsabilidade do autor',
        paragraphs: ['Ao usar o Booksmith, você declara e se responsabiliza por isto:'],
        items: [
          'O conteúdo que você envia é de sua autoria ou você tem o direito de usá-lo (inclusive imagens e capas).',
          'Fanfics são obras de fã: você sabe que personagens e mundos de outros autores têm donos, não usa o Booksmith para vendê-las ' +
            'e mantém o aviso de obra de fã nas exportações.',
          'Você não envia conteúdo ilegal: material sexual envolvendo menores, incitação à violência ou ao ódio, ameaças, ' +
            'exposição de dados de outras pessoas, plágio ou violação de direitos de terceiros.',
          'O que você publica fora do Booksmith (lojas, gráficas, redes) é responsabilidade sua, inclusive registros, impostos e contratos.',
          'Você não tenta burlar limites, acessar contas de outras pessoas, sobrecarregar o serviço ou copiar o aplicativo.',
        ],
      },
      {
        title: '6. Inteligência artificial',
        paragraphs: [
          'Algumas ferramentas (revisão, ideias, "pergunte ao livro") usam um modelo de inteligência artificial de um fornecedor ' +
            'externo (Anthropic, pela API do Claude). O trecho necessário é enviado só quando você usa a ferramenta, e o fornecedor, ' +
            'pelos termos da API, não usa o texto para treinar modelos.',
          'As sugestões da IA são sugestões: você decide o que entra no livro e responde pelo resultado. Cada plano tem um número de usos de IA por período, mostrado em Meu plano.',
        ],
      },
      {
        title: '7. Google: login e backup',
        paragraphs: [
          'Entrar com o Google e o backup no Google Drive são opcionais e seguem também os termos do Google. No backup, o Booksmith ' +
            'só enxerga os arquivos que ele mesmo cria na sua pasta "Booksmith"; o conteúdo da pasta é seu e fica na sua conta Google.',
        ],
      },
      {
        title: '8. Planos, pagamento e cancelamento',
        paragraphs: [
          'O Booksmith tem um plano Grátis e planos pagos. O que cada plano inclui e o preço em vigor estão em Meu plano. ' +
            'O pagamento é feito pelo Asaas, instituição de pagamento parceira; não guardamos os dados do seu cartão.',
          'Se você se arrepender em até 7 dias da contratação, devolvemos o valor pago: peça pelo suporte. Para cancelar, use Cancelar assinatura ' +
            'em Meu plano, dentro do aplicativo, ou peça pelo suporte. Não há multa, e o plano continua até o fim do período que você já pagou.',
          'Quando um plano pago termina, a conta volta ao Grátis e nada do que você criou é apagado: você só não cria coisas novas ' +
            'acima do limite do Grátis.',
          'Funções podem mudar com o tempo e pode haver interrupções para manutenção. Fazemos cópias de segurança, mas recomendamos ' +
            'que você também exporte o seu livro de vez em quando ("Baixar tudo" e o backup no Drive).',
        ],
      },
      {
        title: '9. Suspensão e encerramento',
        paragraphs: [
          'Podemos suspender ou encerrar uma conta que descumpra estes termos, com aviso por e-mail sempre que possível. ' +
            'Você pode encerrar a sua conta quando quiser e levar tudo com "Baixar tudo" antes.',
          'Depois do encerramento, os dados são apagados nos prazos da Política de privacidade.',
        ],
      },
      {
        title: '10. Mudanças nestes termos',
        paragraphs: [
          'Quando o texto mudar, publicamos a nova versão com a data e pedimos o aceite de novo ao entrar. ' +
            'Se não concordar, você pode exportar o seu conteúdo e encerrar a conta.',
        ],
      },
      {
        title: '11. Lei e foro',
        paragraphs: ['Valem as leis do Brasil. Fica eleito o foro da comarca de Indaiatuba/SP, salvo o direito do consumidor de usar o foro do seu domicílio.'],
      },
    ],
  },
  privacy: {
    title: 'Política de privacidade',
    intro:
      'Esta política explica quais dados pessoais o Booksmith guarda, para quê, com quem compartilha e quais são os seus direitos, ' +
      'conforme a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018).',
    sections: [
      {
        title: '1. Quais dados guardamos',
        paragraphs: ['Só o necessário para o aplicativo funcionar e manter a sua conta segura:'],
        items: [
          'Cadastro: nome, e-mail, data de nascimento (para a idade mínima), CPF (opcional), nome de usuário e, se você preencher, telefone e perfil de autor.',
          'CPF (opcional): sem ele, a Estante mostra só obras de classificação Livre; para assinar, comprar créditos ou ler obras acima de Livre, ele é pedido. Se você informar, para confirmar a sua idade conferimos o CPF com a data de nascimento na Receita Federal (pelo Serpro). Guardamos o número, ' +
            'o nome que a Receita devolve e a data da conferência. O CPF não aparece para outros usuários.',
          'Conteúdo: os livros, capítulos, universos, imagens e tudo o que você cria no aplicativo.',
          'Segurança e uso: endereço IP, tipo de aparelho e navegador, horários de acesso, registros de login e de ações de segurança ' +
            '(bloqueios, códigos de recuperação, aparelhos novos).',
          'Google (se você ligar): o identificador e o e-mail da sua conta Google; no backup, uma chave para gravar na sua pasta "Booksmith" no Drive.',
          'Convite: qual código de convite criou a sua conta.',
          'Origem do cadastro: se você chegou por um link com marcação de campanha (por exemplo, um convite enviado pelo WhatsApp), ' +
            'guardamos de onde veio o link (utm_source, utm_campaign e utm_content).',
          'Ritmo de escrita: quantas palavras você escreveu em cada dia e quando escreveu ou importou o primeiro capítulo. ' +
            'Guardamos só os números, nunca trechos do texto.',
        ],
      },
      {
        title: '2. Para que usamos',
        paragraphs: [
          'Para prestar o serviço (execução do contrato): guardar e exibir o seu conteúdo, exportar, fazer backup, enviar os e-mails da conta.',
          'Para a sua segurança (legítimo interesse e obrigação legal): confirmar o e-mail, bloquear tentativas de invasão, avisar acessos novos, guardar o aceite dos termos.',
          'Para cumprir a lei: idade mínima e conferência da idade pelo CPF, guarda de registros de acesso pelo prazo legal (Marco Civil da Internet).',
          'Para melhorar o produto (legítimo interesse): somar, de forma agregada, quantas pessoas chegam por cada link, escrevem o ' +
            'primeiro capítulo e voltam a escrever, para sabermos o que funciona. Essa medição fica no nosso banco de dados e não vai para ' +
            'nenhuma plataforma de anúncios.',
          'Com o seu pedido (consentimento): enviar trechos do texto à inteligência artificial quando você usa a ferramenta; ligar o Google.',
          'Não usamos seus dados para publicidade e não vendemos dados a ninguém.',
        ],
      },
      {
        title: '3. Com quem compartilhamos',
        paragraphs: ['Com fornecedores que operam o serviço em nosso nome (operadores), apenas no necessário:'],
        items: [
          'Hospedagem: Hostinger, servidores no Brasil (São Paulo).',
          'Conferência do CPF e da idade: Serpro (Receita Federal).',
          'Pagamentos: Asaas, instituição de pagamento, quando você contrata um plano ou compra créditos.',
          'Armazenamento de imagens e cópias de segurança: Cloudflare (R2).',
          'Contagem de visitas ao site: Cloudflare Web Analytics, sem cookie e sem dados que identifiquem você.',
          'Envio de e-mails: Resend.',
          'Inteligência artificial: Anthropic (API do Claude), só o trecho da ferramenta que você usou.',
          'Google: login e Google Drive, se você ligar.',
          'Autoridades, quando a lei exigir.',
        ],
      },
      {
        title: '4. Por quanto tempo',
        paragraphs: [
          'Enquanto a sua conta existir. Ao encerrar a conta, apagamos os dados em até 30 dias; as cópias de segurança são substituídas em até 30 dias depois disso.',
          'Registros de acesso ficam guardados por 6 meses (Marco Civil) e o registro de aparelhos conhecidos por até 400 dias. ' +
            'O histórico de aceite dos termos fica enquanto a conta existir, como prova do aceite. O CPF, a origem do cadastro e a contagem ' +
            'de palavras por dia também ficam enquanto a conta existir.',
        ],
      },
      {
        title: '5. Seus direitos',
        paragraphs: [
          'Você pode confirmar quais dados temos, acessá-los, corrigi-los, pedir a exclusão, pedir a portabilidade (o "Baixar tudo" já entrega ' +
            'o seu conteúdo em formatos abertos), revogar consentimentos e saber com quem compartilhamos.',
          'Para pedir, use o suporte dentro do aplicativo com o assunto "Privacidade e dados" ou escreva para contact@booksmith.com.br. ' +
            'Respondemos em até 15 dias. Encarregado pelo tratamento de dados (DPO): Sérgio Henrique Freire Holovati.',
        ],
      },
      {
        title: '6. Cookies e armazenamento no aparelho',
        paragraphs: [
          'Usamos um único cookie, de sessão, que mantém você conectado e que nenhum script consegue ler. No aparelho, o aplicativo guarda ' +
            'preferências (tema, tamanho da letra) e o rascunho do que você está escrevendo, para o texto não se perder sem internet. ' +
            'Para saber quantas pessoas visitam o site e quais páginas mais abrem, usamos o Cloudflare Web Analytics: ele conta as visitas ' +
            'de forma agregada, sem cookie, sem guardar o seu endereço IP e sem acompanhar você em outros sites. ' +
            'Não há cookies de publicidade nem rastreadores de anúncios.',
        ],
      },
      {
        title: '7. Crianças e adolescentes',
        paragraphs: [
          'O Booksmith não é para menores de 13 anos. Dos 13 aos 17, o uso depende da autorização de um responsável, e tratamos esses dados ' +
            'com cuidado redobrado, sem publicidade e sem perfis de comportamento.',
        ],
      },
      {
        title: '8. Como protegemos',
        paragraphs: [
          'Conexão criptografada (HTTPS), senhas guardadas com hash forte, verificação em duas etapas (opcional, recomendada), segredos criptografados no banco, ' +
            'cópias de segurança frequentes e fora do servidor, e análise de segurança do código a cada mudança.',
          'Se houver um incidente que afete os seus dados, avisaremos você e a Autoridade Nacional de Proteção de Dados nos prazos da lei.',
        ],
      },
      {
        title: '9. Mudanças nesta política',
        paragraphs: ['Quando mudar, publicamos a nova versão com a data e pedimos o aceite de novo ao entrar.'],
      },
    ],
  },
};

/** No idioma do app (o inglês, em `legal-documents.en.ts`, é tradução: vale o português). */
export const LEGAL_TEXTS: Record<LegalDocument, LegalText> = appLocale() === 'en-US' ? LEGAL_TEXTS_EN : LEGAL_TEXTS_PT;
