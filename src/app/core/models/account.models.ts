/** Conta: sessão, cadastro, perfil, verificação em duas etapas e backup no Drive. */

/** Sessão aberta em um aparelho (§20.6). */
export interface DeviceSession {
  id: string;
  /** Nome legível, ex.: "Chrome no Android". */
  device: string;
  createdAt: string | null;
  /** Atualizado no login e a cada renovação do token (cerca de 1 hora). */
  lastActiveAt: string | null;
  current: boolean;
}

export interface UserSummary {
  id: string;
  username: string;
  displayName: string;
  emailVerified: boolean;
  /** Conta nova do Google que ainda precisa completar o cadastro. */
  profilePending: boolean;
  /** Há uma versão nova dos termos para aceitar. */
  termsPending: boolean;
  /** A verificação em duas etapas é obrigatória e a conta ainda não ativou. */
  mfaPending: boolean;
  /** Idioma da conta (`pt-BR` ou `en`); null = ainda não escolhido. */
  locale: string | null;
}

export interface SessionResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: UserSummary;
}

export interface RegisterRequest {
  /** Precisa ser true: aceite dos termos de uso, do termo de responsabilidade e da política de privacidade. */
  acceptTerms: boolean;
  firstName: string;
  lastName: string | null;
  email: string;
  password: string;
  birthDate: string;
  /** Beta fechado: código de convite. */
  inviteCode?: string | null;
  /** Só os dígitos; conferido na Receita com a data de nascimento (verificação de idade). */
  /** Opcional: sem CPF, a Estante mostra só obras Livre e pagar pede o CPF na hora. */
  cpf: string | null;
  /** De onde veio o cadastro (utm do link), quando veio de um link de convite ou anúncio. */
  utmSource?: string | null;
  utmCampaign?: string | null;
  utmContent?: string | null;
}

/** Convite do beta fechado (tela do administrador). */
export interface InviteView {
  id: string;
  code: string;
  maxUses: number;
  usedCount: number;
  note: string | null;
  expiresAt: string | null;
  createdAt: string;
  active: boolean;
}

export interface AuthorProfile {
  penName: string;
  bio: string;
  avatarUrl: string | null;
  audience: string;
  language: string;
  socialLinks: string[];
  bookGenres: string[];
  writingStyles: string[];
  authorReferences: string[];
}

export interface AuthorProfileRequest extends Omit<AuthorProfile, 'avatarUrl'> {
  /** Data URL de um avatar novo; omitir mantém o atual. */
  avatar?: string | null;
}

export interface Profile {
  user: {
    id: string;
    username: string;
    firstName: string | null;
    lastName: string | null;
    displayName: string;
    email: string;
    emailVerified: boolean;
    birthDate: string | null;
    /** Entra também (ou só) pelo Google. */
    googleLinked: boolean;
    /** A conta Google ligada; null se não está ligada ou foi ligada antes de guardarmos o e-mail. */
    googleEmail: string | null;
    /** Sem senha, a conta só entra pelo Google e não dá para desligar. */
    hasPassword: boolean;
    locale: string | null;
    /** O CPF com o meio escondido ("123.***.***-09"); o número inteiro nunca sai da API. */
    documentMasked: string | null;
  };
  author: AuthorProfile | null;
}

export type MfaMethod = 'totp' | 'email';

/** Verificação em duas etapas da conta. */
export interface MfaStatus {
  enabled: boolean;
  methods: MfaMethod[];
  recoveryCodesLeft: number;
  /** Obrigatória para todas as contas: não dá para desligar (só trocar adicionando o outro método). */
  required: boolean;
}

/** App autenticador: o segredo para digitar e o link otpauth:// (QR code). */
export interface TotpSetup {
  secret: string;
  uri: string;
}

/** O desafio da segunda etapa do login (erro 403 mfa_required). */
export interface MfaChallenge {
  challenge: string;
  methods: MfaMethod[];
}

/** Backup no Google Drive. {@code books}: quantos livros já estão no Drive. */
export interface DriveStatus {
  connected: boolean;
  googleEmail: string | null;
  lastBackupAt: string | null;
  lastError: string | null;
  books: number;
}

export interface DriveBackupResult {
  books: number;
  /** Livros sem capítulos (ainda não há o que guardar). */
  skipped: number;
  at: string;
}

/** Erro RFC 9457 devolvido pela API. */
export interface ProblemDetail {
  status: number;
  title?: string;
  detail?: string;
  code?: string;
  errors?: { field: string; message: string }[];
  currentVersion?: number;
  /** captcha_required: a chave do desafio anti-robô (Cloudflare Turnstile). */
  siteKey?: string;
  /** mfa_required: o desafio da segunda etapa e os métodos da conta. */
  challenge?: string;
  methods?: MfaMethod[];
  /** universe_has_books: os livros vinculados ao universo. */
  books?: { id: string; title: string }[];
}
