import type { LegalDocument, LegalText } from './legal-documents';

/**
 * Terms of use and privacy policy in English: a translation of the Portuguese draft (same sections). The Portuguese
 * version prevails; adapting the texts for users outside Brazil (GDPR, COPPA) is for the lawyer.
 */
export const LEGAL_TEXTS_EN: Record<LegalDocument, LegalText> = {
  terms: {
    title: 'Terms of use and statement of responsibility',
    intro:
      'These terms apply to anyone who creates a Booksmith account. By checking "I have read and accept" when signing up, you ' +
      'agree to them and to the Privacy policy. We write in plain language on purpose: what is here is what applies. This is a ' +
      'translation of the Portuguese version, which prevails in case of conflict.',
    sections: [
      {
        title: '1. What Booksmith is and who is responsible for it',
        paragraphs: [
          'Booksmith is an app for writing, organizing and preparing books (originals and fanfics) for publication, ' +
            'with universe, review and export tools.',
          'It is offered by BGS SYSTEMS LTDA, Brazilian company registration (CNPJ) 69.355.291/0001-37, based in Indaiatuba/SP, Brazil, referred to here as "we". ' +
            'Contact: contact@booksmith.com.br.',
        ],
      },
      {
        title: '2. Account and minimum age',
        paragraphs: [
          'To create an account you must be at least 13 years old and give your real date of birth. ' +
            'Those between 13 and 17 declare that a parent or legal guardian has authorized the use. Accounts with a false age may be closed.',
          'Paid plans can only be purchased by people aged 18 or over.',
          'The account is yours and can\'t be lent or sold. You are responsible for what is done with it.',
        ],
      },
      {
        title: '3. Account security',
        paragraphs: [
          'Two-step verification is optional and recommended: turn it on in Profile whenever you like. If you do, keep the ' +
            'recovery codes somewhere safe: without them and without your phone, recovery depends on us confirming your ' +
            'identity through support.',
          'Tell support if you notice access you don\'t recognize. You can disconnect your devices at any time in Profile.',
        ],
      },
      {
        title: '4. Your content is yours',
        paragraphs: [
          'Everything you write and upload (texts, characters, worlds, images, covers) remains yours. ' +
            'We claim no rights over your work.',
          'For the app to work, you authorize us to store, process, back up, display to you ' +
            'and transform your content (for example, creating a PDF or an ePub) only to provide the service. ' +
            'This authorization ends when the content is deleted.',
          'We don\'t read your text. The team only accesses a passage with your permission, for a limited time, to solve a problem you asked about.',
        ],
      },
      {
        title: '5. Author\'s statement of responsibility',
        paragraphs: ['By using Booksmith, you declare and take responsibility for the following:'],
        items: [
          'The content you upload is your own work or you have the right to use it (including images and covers).',
          'Fanfics are fan works: you know that other authors\' characters and worlds have owners, you don\'t use Booksmith to sell them ' +
            'and you keep the fan-work notice in exports.',
          'You don\'t upload illegal content: sexual material involving minors, incitement to violence or hatred, threats, ' +
            'exposure of other people\'s data, plagiarism or infringement of third-party rights.',
          'What you publish outside Booksmith (stores, printers, social media) is your responsibility, including registrations, taxes and contracts.',
          'You don\'t try to get around limits, access other people\'s accounts, overload the service or copy the app.',
        ],
      },
      {
        title: '6. Artificial intelligence',
        paragraphs: [
          'Some tools (review, ideas, "ask your book") use an artificial intelligence model from an external provider ' +
            '(Anthropic, through the Claude API). The necessary passage is sent only when you use the tool, and the provider, ' +
            'under the API terms, doesn\'t use the text to train models.',
          'The AI\'s suggestions are suggestions: you decide what goes into the book and are responsible for the result. Each plan has a number of AI uses per period, shown in My plan.',
        ],
      },
      {
        title: '7. Google: sign-in and backup',
        paragraphs: [
          'Signing in with Google and the Google Drive backup are optional and also follow Google\'s terms. In the backup, Booksmith ' +
            'only sees the files it creates in your "Booksmith" folder; the folder\'s content is yours and stays in your Google account.',
        ],
      },
      {
        title: '8. Plans, payment and cancellation',
        paragraphs: [
          'Booksmith has a Free plan and paid plans. What each plan includes and the current price are in My plan. ' +
            'Payment is handled by Asaas, a partner payment institution; we don\'t store your card details.',
          'If you change your mind within 7 days of purchase, we refund what you paid: ask support. To cancel, use Cancel subscription ' +
            'in My plan, inside the app, or ask support. There is no fee, and the plan stays active until the end of the period you already paid for.',
          'When a paid plan ends, the account goes back to Free and nothing you created is deleted: you just can\'t create new ' +
            'things beyond the Free limits.',
          'Features may change over time and there may be interruptions for maintenance. We make backups, but we recommend you ' +
            'also export your book from time to time ("Download everything" and the Drive backup).',
        ],
      },
      {
        title: '9. Suspension and closure',
        paragraphs: [
          'We may suspend or close an account that breaches these terms, with notice by email whenever possible. ' +
            'You can close your account whenever you want and take everything with "Download everything" first.',
          'After closure, the data is deleted within the periods in the Privacy policy.',
        ],
      },
      {
        title: '10. Changes to these terms',
        paragraphs: [
          'When the text changes, we publish the new version with the date and ask you to accept again when you sign in. ' +
            'If you don\'t agree, you can export your content and close the account.',
        ],
      },
      {
        title: '11. Governing law and jurisdiction',
        paragraphs: ['The laws of Brazil apply. The courts of Indaiatuba/SP, Brazil, are chosen, without prejudice to the consumer\'s right to use the courts of their own domicile.'],
      },
    ],
  },
  privacy: {
    title: 'Privacy policy',
    intro:
      'This policy explains which personal data Booksmith stores, what for, with whom it is shared and what your rights are, ' +
      'under the Brazilian General Data Protection Law (LGPD, Law 13.709/2018). This is a translation of the Portuguese version, ' +
      'which prevails in case of conflict.',
    sections: [
      {
        title: '1. What data we store',
        paragraphs: ['Only what is needed for the app to work and to keep your account secure:'],
        items: [
          'Sign-up: name, email, date of birth (for the minimum age), CPF (Brazilian taxpayer number, optional, for accounts in Brazil), username and, ' +
            'if you fill them in, phone and author profile.',
          'CPF (optional): without it, the Shelf shows only works rated for all ages; it is required to subscribe, buy credits or read works rated above that. If you provide it, to confirm your age we check the CPF against your date of birth with the Brazilian Federal Revenue (through Serpro). ' +
            'We keep the number, the name the Revenue returns and the date of the check. Other users never see your CPF.',
          'Content: the books, chapters, universes, images and everything you create in the app.',
          'Security and usage: IP address, device and browser type, access times, sign-in records and security actions ' +
            '(lockouts, recovery codes, new devices).',
          'Google (if you link it): your Google account\'s identifier and email; for the backup, a key to write to your "Booksmith" folder in Drive.',
          'Invite: which invite code created your account.',
          'Sign-up source: if you arrived through a link with campaign tags (for example, an invite sent on WhatsApp), we keep where ' +
            'the link came from (utm_source, utm_campaign and utm_content).',
          'Writing pace: how many words you wrote each day and when you wrote or imported your first chapter. We keep only the ' +
            'numbers, never excerpts of your text.',
        ],
      },
      {
        title: '2. What we use it for',
        paragraphs: [
          'To provide the service (performance of the contract): store and display your content, export, back up, send account emails.',
          'For your security (legitimate interest and legal obligation): confirm your email, block intrusion attempts, alert you to new access, record your acceptance of the terms.',
          'To comply with the law: minimum age and age check through the CPF, keeping access records for the legal period (Brazilian Civil ' +
            'Rights Framework for the Internet).',
          'To improve the product (legitimate interest): counting, in aggregate, how many people arrive through each link, write their ' +
            'first chapter and come back to write, so we know what works. This measurement stays in our own database and is never sent to ' +
            'any advertising platform.',
          'At your request (consent): sending passages of the text to the artificial intelligence when you use the tool; linking Google.',
          'We don\'t use your data for advertising and we don\'t sell data to anyone.',
        ],
      },
      {
        title: '3. Who we share it with',
        paragraphs: ['With providers that operate the service on our behalf (processors), only as necessary:'],
        items: [
          'Hosting: Hostinger, servers in Brazil (São Paulo).',
          'CPF and age check: Serpro (Brazilian Federal Revenue).',
          'Payments: Asaas, a payment institution, when you buy a plan or credits.',
          'Image storage and backups: Cloudflare (R2).',
          'Site visit counts: Cloudflare Web Analytics, with no cookie and no data that identifies you.',
          'Sending emails: Resend.',
          'Artificial intelligence: Anthropic (Claude API), only the passage of the tool you used.',
          'Google: sign-in and Google Drive, if you link them.',
          'Authorities, when the law requires.',
        ],
      },
      {
        title: '4. For how long',
        paragraphs: [
          'As long as your account exists. When you close the account, we delete the data within 30 days; backups are replaced within 30 days after that.',
          'Access records are kept for 6 months (as Brazilian law requires) and the record of known devices for up to 400 days. ' +
            'The history of acceptance of the terms is kept while the account exists, as proof of acceptance. The CPF, the sign-up source ' +
            'and the daily word counts are also kept while the account exists.',
        ],
      },
      {
        title: '5. Your rights',
        paragraphs: [
          'You can confirm which data we have, access it, correct it, ask for deletion, ask for portability ("Download everything" already delivers ' +
            'your content in open formats), withdraw consent and find out who we share it with.',
          'To ask, use support inside the app with the topic "Privacy and data" or write to contact@booksmith.com.br. ' +
            'We reply within 15 days. Data protection officer (DPO): Sérgio Henrique Freire Holovati.',
        ],
      },
      {
        title: '6. Cookies and storage on the device',
        paragraphs: [
          'We use a single session cookie, which keeps you signed in and which no script can read. On the device, the app stores ' +
            'preferences (theme, font size, language) and the draft of what you are writing, so the text isn\'t lost without internet. ' +
            'To know how many people visit the site and which pages they open most, we use Cloudflare Web Analytics: it counts visits ' +
            'in aggregate, with no cookie, without storing your IP address and without following you on other sites. ' +
            'There are no advertising cookies or ad trackers.',
        ],
      },
      {
        title: '7. Children and teenagers',
        paragraphs: [
          'Booksmith is not for children under 13. From 13 to 17, use depends on a parent or guardian\'s authorization, and we treat that data ' +
            'with extra care, with no advertising and no behavioral profiles.',
        ],
      },
      {
        title: '8. How we protect it',
        paragraphs: [
          'Encrypted connection (HTTPS), passwords stored with a strong hash, two-step verification (optional, recommended), secrets encrypted in the database, ' +
            'frequent off-server backups, and security analysis of the code with every change.',
          'If an incident affects your data, we\'ll notify you and the Brazilian National Data Protection Authority within the legal deadlines.',
        ],
      },
      {
        title: '9. Changes to this policy',
        paragraphs: ['When it changes, we publish the new version with the date and ask you to accept again when you sign in.'],
      },
    ],
  },
};
