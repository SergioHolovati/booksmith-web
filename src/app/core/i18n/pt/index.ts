import { auth } from './auth';
import { common } from './common';
import { home } from './home';
import { primeng } from './primeng';
import { books } from './books';
import { editor } from './editor';
import { universe } from './universe';
import { shelf } from './shelf';
import { ai } from './ai';
import { account } from './account';
import { help } from './help';
import { marketing } from './marketing';

/**
 * Os textos do app em português do Brasil: a fonte. Toda chave nova entra aqui e no inglês (`../en`), que tem a
 * mesma forma (o build confere).
 */
export const pt = { common, auth, home, books, editor, universe, shelf, ai, account, help, marketing, primeng };
