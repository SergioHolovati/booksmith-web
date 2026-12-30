import type { Dictionary } from '../types';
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

/** The app in English. Same shape as the Portuguese source (`../pt`): a missing key breaks the build. */
export const en: Dictionary = { common, auth, home, books, editor, universe, shelf, ai, account, help, marketing, primeng };
