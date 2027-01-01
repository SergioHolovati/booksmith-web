import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

/** Estilo visual da novela (o mesmo para todos os personagens e cenas). */
export type NovelaStyle = 'anime' | 'realistic' | 'render3d' | 'watercolor' | 'comic';

/** Uma imagem da novela sendo gerada em segundo plano. */
export type ImageJobKind = 'sheet' | 'faces' | 'world' | 'frame';

export interface ImageJob {
  id: string;
  kind: ImageJobKind;
  /** O personagem, o cenário/objeto ou a cena. */
  targetId: string;
  status: 'running' | 'done' | 'failed';
  /** Por que não saiu (no idioma de quem pediu). */
  error: string | null;
  imageId: string | null;
  /** Saiu, mas a moderação mandou para a revisão da equipe. */
  inReview: boolean;
  createdAt: string;
  finishedAt: string | null;
}

export interface ImageJobs {
  jobs: ImageJob[];
  /** As imagens atuais da novela que esperam a revisão da equipe. */
  inReview: string[];
}

export interface CastMember {
  characterId: string;
  name: string;
  /** O que falta na ficha para o vídeo (nomes da tela); vazio = completa. */
  missing: string[];
  sheetImageId: string | null;
  sheetUrl: string | null;
  /** O autor aprovou a folha: é ela que o vídeo vai usar. */
  approved: boolean;
  /** A imagem de exemplo do autor: vai como referência nas próximas folhas. */
  exampleImageId: string | null;
  exampleUrl: string | null;
  /** As opções de rosto da última leva; a escolhida é a que está em exampleImageId. */
  faces: CastFace[];
  /** A voz fixa do personagem (a mesma em todas as cenas), ou null. */
  voice: string | null;
}

/** Uma opção de rosto do personagem (foto de teste de elenco). */
export interface CastFace {
  imageId: string;
  url: string;
}

/** Quantas opções de rosto saem de uma vez (cada uma conta como 1 ilustração). */
export const CAST_FACES = 4;

export interface Novela {
  bookId: string;
  title: string;
  /** null até o autor escolher. */
  style: NovelaStyle | null;
  cast: CastMember[];
  /** Novela infantil: roteiro para crianças, imagens e vídeo no rigor máximo. */
  kids: boolean;
  /** A voz fixa do narrador em off; null = a padrão (calma). */
  narratorVoice: string | null;
  /** O filme montado leva o acabamento de cinema (cor e volume igualados, tratamento de cor, fade). */
  filmFinish: boolean;
}

/** O tamanho da voz fixa de um personagem ou do narrador. */
export const MAX_VOICE = 80;

/** Uma cena de 5 segundos: o que a câmera mostra, a narração (legenda), quem aparece, o quadro e o vídeo. */
export interface NovelaScene {
  id: string;
  position: number;
  description: string;
  narration: string | null;
  characterIds: string[];
  frameImageId: string | null;
  frameUrl: string | null;
  frameApproved: boolean;
  /** null (sem vídeo), queued (sendo feito), ready, failed ou moderated. */
  videoState: 'queued' | 'ready' | 'failed' | 'moderated' | null;
  videoUrl: string | null;
  videoError: string | null;
  /** De onde o quadro tira a cara dos personagens: as folhas de referência ou os retratos. */
  frameReference: FrameReference;
  /** Quem diz a narração em voz no vídeo (do elenco); null = o narrador, em off. */
  speakerId: string | null;
  /** O tipo de voz (ex.: "voz de menina de 8 anos"). */
  voice: string | null;
  /** As falas em ordem (Narrador:, Monstro:, Lia:); a narração é a legenda, as falas juntas. */
  lines: SceneLine[];
  /** Os cenários e objetos da novela que aparecem na cena (as folhas vão no quadro e no vídeo). */
  worldIds: string[];
  /** A direção da cena: o plano (com a lente), o movimento da câmera e a luz; null = o gerador decide. */
  cameraShot: CameraShot | null;
  cameraMove: CameraMove | null;
  lighting: string | null;
  /** A duração da cena (5, 10 ou 15 s); null = a padrão do gerador. */
  seconds: SceneSeconds | null;
}

export type SceneSeconds = 5 | 10 | 15;
export const SCENE_SECONDS: SceneSeconds[] = [5, 10, 15];

/** O plano da cena: geral, médio, close, detalhe ou por cima do ombro. */
export type CameraShot = 'wide' | 'medium' | 'close' | 'extreme' | 'over';
/** O movimento da câmera na cena. */
export type CameraMove = 'static' | 'push' | 'pull' | 'track' | 'handheld' | 'orbit' | 'crane' | 'follow';
export const CAMERA_SHOTS: CameraShot[] = ['wide', 'medium', 'close', 'extreme', 'over'];
export const CAMERA_MOVES: CameraMove[] = ['static', 'push', 'pull', 'track', 'handheld', 'orbit', 'crane', 'follow'];

/** Cenário (location) ou objeto (prop) da novela. */
export type WorldKind = 'location' | 'prop';

/** Um cenário ou objeto que se repete nas cenas, com a folha de referência aprovada pelo autor. */
export interface WorldItem {
  id: string;
  kind: WorldKind;
  name: string;
  description: string;
  sheetImageId: string | null;
  sheetUrl: string | null;
  approved: boolean;
  exampleImageId: string | null;
  exampleUrl: string | null;
  /** Em quantas cenas aparece. */
  scenes: number;
}

/** Uma fala da cena: quem diz (null = o narrador), o texto e a voz. */
export interface SceneLine {
  speakerId: string | null;
  text: string;
  voice: string | null;
}

/** O máximo de falas numa cena. */
export const MAX_LINES = 6;

/** De onde sai o crédito do vídeo; {@code hint}: os 4 últimos caracteres da chave; {@code balance} em US$. */
export interface VideoKeyStatus {
  source: 'own' | 'house' | 'missing';
  hint: string | null;
  balance: number | null;
}

/** O que o autor edita numa cena. */
export interface SceneDraft {
  description: string;
  characterIds: string[];
  lines: SceneLine[];
}

export type FrameReference = 'sheets' | 'portraits';

/** Um momento do livro que a IA separou; {@code used}: já virou episódio. */
export interface NovelaMoment {
  id: string;
  chapterId: string | null;
  chapterPosition: number | null;
  chapterTitle: string | null;
  position: number;
  title: string;
  summary: string;
  excerpt: string | null;
  characterIds: string[];
  used: boolean;
}

export interface NovelaEpisode {
  id: string;
  number: number;
  title: string;
  synopsis: string | null;
  approved: boolean;
  /** O capítulo de onde o episódio veio (null = roteiro do livro inteiro). */
  chapterId: string | null;
  chapterTitle: string | null;
  scenes: NovelaScene[];
  /** Pedido inteiro: o filme do episódio sai sozinho quando a última cena ficar pronta. */
  filmWanted: boolean;
  /** O roteiro do episódio em texto (etapa 1); as cenas saem dele (etapa 2). null = episódio feito à mão. */
  screenplay: string | null;
}

/** O tamanho máximo do roteiro de um episódio. */
export const MAX_SCREENPLAY = 6000;

/** Um filme montado com as cenas prontas escolhidas (ffmpeg no servidor, sem custo de vídeo). */
export interface NovelaFilm {
  id: string;
  title: string;
  sceneIds: string[];
  status: 'rendering' | 'ready' | 'failed';
  url: string | null;
  error: string | null;
  seconds: number | null;
  createdAt: string;
}

/** O máximo de cenas num filme. */
export const MAX_FILM_SCENES = 12;

export interface NovelaScript {
  episodes: NovelaEpisode[];
  films: NovelaFilm[];
  moments: NovelaMoment[];
  /** O servidor tem o gerador de vídeo ligado. */
  videoEnabled: boolean;
  sceneSeconds: number;
  /** Sem crédito no fornecedor de vídeo: os botões de vídeo ficam desligados até recarregar. */
  videoPaused: boolean;
  /** De onde sai o crédito do vídeo: a chave do autor, o do Booksmith, os créditos pré-pagos da conta, ou falta a chave. */
  videoCredit: 'own' | 'house' | 'wallet' | 'missing';
  /** Quanto o gerador cobra por segundo de vídeo (US$), para mostrar o custo antes de pedir. */
  videoUsdPerSecond: number;
  /** Com os créditos pré-pagos: quantos a conta tem e quantos o segundo de vídeo usa (final e rascunho; 0 = não vende). */
  credits?: number;
  videoCreditsPerSecond?: number;
  draftCreditsPerSecond?: number;
}

/** A qualidade do vídeo: a final ou o rascunho em 480p (mais barato, para testar a cena). */
export type VideoQuality = 'final' | 'draft';

/**
 * O que o plano da conta libera na novela. Grátis: roteiro com Haiku, sem imagem de referência (vídeo direto do texto),
 * 1 versão por cena, 720p e cenas de até 5 s. Escritor, Autor e Autor+: Sonnet, imagens, 2 versões, 1080p e até 15 s.
 */
export interface NovelaLimits {
  preciseScript: boolean;
  images: boolean;
  versionsPerScene: number;
  resolution: string;
  maxSceneSeconds: number;
}

@Injectable({ providedIn: 'root' })
export class NovelaApi {
  private readonly http = inject(HttpClient);

  private base(bookId: string): string {
    return `${environment.apiBaseUrl}/books/${bookId}/novela`;
  }

  /** Se a conta vê a novela (fica fechada enquanto o vídeo é testado). */
  videoKey(): Observable<VideoKeyStatus> {
    return this.http.get<VideoKeyStatus>(`${environment.apiBaseUrl}/novela/video-key`);
  }

  saveVideoKey(key: string): Observable<VideoKeyStatus> {
    return this.http.put<VideoKeyStatus>(`${environment.apiBaseUrl}/novela/video-key`, { key });
  }

  removeVideoKey(): Observable<VideoKeyStatus> {
    return this.http.delete<VideoKeyStatus>(`${environment.apiBaseUrl}/novela/video-key`);
  }

  plan(): Observable<NovelaLimits> {
    return this.http.get<NovelaLimits>(`${environment.apiBaseUrl}/novela/plan`);
  }

  access(): Observable<{ enabled: boolean }> {
    return this.http.get<{ enabled: boolean }>(`${environment.apiBaseUrl}/novela/access`);
  }

  get(bookId: string): Observable<Novela> {
    return this.http.get<Novela>(this.base(bookId));
  }

  /** `kids` ausente mantém como está. */
  setStyle(bookId: string, style: NovelaStyle, kids?: boolean): Observable<Novela> {
    return this.http.put<Novela>(this.base(bookId), kids === undefined ? { style } : { style, kids });
  }

  /**
   * Põe na fila a folha de referência (conta na cota semanal de ilustrações) e volta na hora; a imagem sai em
   * segundo plano ({@link jobs}). {@code change}: o que mudar na folha atual (ela vai como referência); vazio = do zero.
   */
  generateSheet(bookId: string, characterId: string, change: string | null = null): Observable<ImageJob> {
    return this.http.post<ImageJob>(`${this.base(bookId)}/cast/${characterId}/sheet`, { change });
  }

  /** Põe na fila as quatro opções de rosto do personagem (contam 4 ilustrações). */
  generateFaces(bookId: string, characterId: string): Observable<ImageJob> {
    return this.http.post<ImageJob>(`${this.base(bookId)}/cast/${characterId}/faces`, {});
  }

  /** As imagens em geração, as que terminaram há pouco e as que esperam a revisão da equipe. */
  jobs(bookId: string): Observable<ImageJobs> {
    return this.http.get<ImageJobs>(`${this.base(bookId)}/jobs`);
  }

  /** A voz fixa do personagem; vazia = sem voz fixa. */
  setVoice(bookId: string, characterId: string, voice: string): Observable<Novela> {
    return this.http.put<Novela>(`${this.base(bookId)}/cast/${characterId}/voice`, { voice });
  }

  /** A voz do narrador (vazia = a padrão) e o acabamento de cinema; o que vier undefined fica como está. */
  setDirection(bookId: string, narratorVoice: string, filmFinish?: boolean): Observable<Novela> {
    return this.http.put<Novela>(`${this.base(bookId)}/direction`,
      filmFinish === undefined ? { narratorVoice } : { narratorVoice, filmFinish });
  }

  /** O rosto escolhido vira a imagem de exemplo e guia a próxima folha. */
  pickFace(bookId: string, characterId: string, imageId: string): Observable<Novela> {
    return this.http.put<Novela>(`${this.base(bookId)}/cast/${characterId}/face`, { imageId });
  }

  script(bookId: string): Observable<NovelaScript> {
    return this.http.get<NovelaScript>(`${this.base(bookId)}/script`);
  }

  /** Escreve (ou reescreve) o roteiro com IA: gasta um uso e leva alguns segundos. */
  /** Sem {@code chapterId}, reescreve o roteiro inteiro; com ele, só os episódios daquele capítulo. */
  writeScript(bookId: string, episodes: number, chapterId: string | null = null): Observable<NovelaScript> {
    return this.http.post<NovelaScript>(`${this.base(bookId)}/script`, { episodes, chapterId });
  }

  /** Monta o filme em segundo plano: consulte o roteiro até ele ficar pronto. */
  createFilm(bookId: string, title: string, sceneIds: string[]): Observable<NovelaFilm> {
    return this.http.post<NovelaFilm>(`${this.base(bookId)}/films`, { title, sceneIds });
  }

  deleteFilm(bookId: string, filmId: string): Observable<void> {
    return this.http.delete<void>(`${this.base(bookId)}/films/${filmId}`);
  }

  deleteEpisode(bookId: string, episodeId: string): Observable<NovelaScript> {
    return this.http.delete<NovelaScript>(`${this.base(bookId)}/episodes/${episodeId}`);
  }

  /** position: 1 = o primeiro. */
  moveEpisode(bookId: string, episodeId: string, position: number): Observable<NovelaScript> {
    return this.http.put<NovelaScript>(`${this.base(bookId)}/episodes/${episodeId}/position`, { position });
  }

  deleteScene(bookId: string, sceneId: string): Observable<NovelaScript> {
    return this.http.delete<NovelaScript>(`${this.base(bookId)}/scenes/${sceneId}`);
  }

  moveScene(bookId: string, sceneId: string, position: number): Observable<NovelaScript> {
    return this.http.put<NovelaScript>(`${this.base(bookId)}/scenes/${sceneId}/position`, { position });
  }

  editScene(bookId: string, sceneId: string, scene: SceneDraft):
    Observable<NovelaScene> {
    return this.http.put<NovelaScene>(`${this.base(bookId)}/scenes/${sceneId}`, scene);
  }

  /** Põe na fila o quadro do storyboard (conta como ilustração). */
  /** {@code change}: o que mudar no quadro atual (ajusta em vez de gerar do zero). */
  frame(bookId: string, sceneId: string, reference: FrameReference | null = null, change: string | null = null):
    Observable<ImageJob> {
    return this.http.post<ImageJob>(`${this.base(bookId)}/scenes/${sceneId}/frame`, { reference, change });
  }

  /** A IA separa os momentos que rendem cena (do livro ou de um capítulo). Gasta 1 uso de IA. */
  clearMoments(bookId: string): Observable<NovelaScript> {
    return this.http.delete<NovelaScript>(`${this.base(bookId)}/moments`);
  }

  deleteScript(bookId: string): Observable<NovelaScript> {
    return this.http.delete<NovelaScript>(`${this.base(bookId)}/script`);
  }

  addEpisode(bookId: string, title: string): Observable<NovelaScript> {
    return this.http.post<NovelaScript>(`${this.base(bookId)}/episodes`, { title });
  }

  addScene(bookId: string, episodeId: string, scene: SceneDraft): Observable<NovelaScript> {
    return this.http.post<NovelaScript>(`${this.base(bookId)}/episodes/${episodeId}/scenes`, scene);
  }

  findMoments(bookId: string, chapterId: string | null): Observable<NovelaScript> {
    return this.http.post<NovelaScript>(`${this.base(bookId)}/moments`, { chapterId });
  }

  /** Um episódio por momento escolhido. Gasta 1 uso de IA. */
  writeFromMoments(bookId: string, momentIds: string[]): Observable<NovelaScript> {
    return this.http.post<NovelaScript>(`${this.base(bookId)}/script`, { momentIds });
  }

  approveFrame(bookId: string, sceneId: string, approved: boolean): Observable<NovelaScene> {
    return this.http.put<NovelaScene>(`${this.base(bookId)}/scenes/${sceneId}/frame/approval`, { approved });
  }

  /** Pede o vídeo da cena; fica pronto em alguns minutos (o app consulta o roteiro até lá). */
  /**
   * {@code change}: ao refazer, o que mudar. {@code edit}: ajusta o vídeo pronto (o atual vai como referência e muda
   * só o que foi pedido), em vez de gerar de novo a partir do quadro.
   */
  /** {@code quality}: final (a resolução normal) ou draft (rascunho em 480p, mais barato). */
  video(bookId: string, sceneId: string, change: string | null = null, edit = false,
        quality: VideoQuality = 'final'): Observable<NovelaScene> {
    return this.http.post<NovelaScene>(`${this.base(bookId)}/scenes/${sceneId}/video`, { change, edit, quality });
  }

  /** O episódio inteiro: os vídeos das {@code scenes} cenas que faltam (o número confirmado com o custo). */
  /** Com {@code change}: refaz o episódio inteiro ajustando o vídeo pronto de cada cena com a mudança. */
  episodeVideo(bookId: string, episodeId: string, scenes: number, change: string | null = null,
               quality: VideoQuality = 'final'): Observable<NovelaScript> {
    return this.http.post<NovelaScript>(this.base(bookId) + '/episodes/' + episodeId + '/video',
      { scenes, change, quality });
  }

  /** Desiste do filme automático do episódio (os vídeos pedidos continuam). */
  cancelEpisodeFilm(bookId: string, episodeId: string): Observable<NovelaScript> {
    return this.http.delete<NovelaScript>(this.base(bookId) + '/episodes/' + episodeId + '/video');
  }

  /** {@code dataUrl}: a imagem já reduzida no aparelho (vai para a galeria do universo). */
  setExample(bookId: string, characterId: string, dataUrl: string): Observable<Novela> {
    return this.http.put<Novela>(`${this.base(bookId)}/cast/${characterId}/example`, { dataUrl });
  }

  removeExample(bookId: string, characterId: string): Observable<Novela> {
    return this.http.delete<Novela>(`${this.base(bookId)}/cast/${characterId}/example`);
  }

  approve(bookId: string, characterId: string, approved: boolean): Observable<Novela> {
    return this.http.put<Novela>(`${this.base(bookId)}/cast/${characterId}/approval`, { approved });
  }

  world(bookId: string): Observable<WorldItem[]> {
    return this.http.get<WorldItem[]>(`${this.base(bookId)}/world`);
  }

  createWorld(bookId: string, kind: WorldKind, name: string, description: string): Observable<WorldItem[]> {
    return this.http.post<WorldItem[]>(`${this.base(bookId)}/world`, { kind, name, description });
  }

  updateWorld(bookId: string, itemId: string, name: string, description: string): Observable<WorldItem[]> {
    return this.http.put<WorldItem[]>(`${this.base(bookId)}/world/${itemId}`, { name, description });
  }

  deleteWorld(bookId: string, itemId: string): Observable<WorldItem[]> {
    return this.http.delete<WorldItem[]>(`${this.base(bookId)}/world/${itemId}`);
  }

  /** A IA separa os cenários e objetos do roteiro e marca as cenas (gasta um uso de IA). */
  suggestWorld(bookId: string): Observable<WorldItem[]> {
    return this.http.post<WorldItem[]>(`${this.base(bookId)}/world/suggest`, {});
  }

  worldSheet(bookId: string, itemId: string, change: string | null = null): Observable<ImageJob> {
    return this.http.post<ImageJob>(`${this.base(bookId)}/world/${itemId}/sheet`, { change });
  }

  approveWorld(bookId: string, itemId: string, approved: boolean): Observable<WorldItem> {
    return this.http.put<WorldItem>(`${this.base(bookId)}/world/${itemId}/approval`, { approved });
  }

  setWorldExample(bookId: string, itemId: string, dataUrl: string): Observable<WorldItem> {
    return this.http.put<WorldItem>(`${this.base(bookId)}/world/${itemId}/example`, { dataUrl });
  }

  removeWorldExample(bookId: string, itemId: string): Observable<WorldItem> {
    return this.http.delete<WorldItem>(`${this.base(bookId)}/world/${itemId}/example`);
  }

  /** Os cenários e objetos da cena: um cenário e até dois objetos. */
  sceneWorld(bookId: string, sceneId: string, itemIds: string[]): Observable<NovelaScene> {
    return this.http.put<NovelaScene>(`${this.base(bookId)}/scenes/${sceneId}/world`, { itemIds });
  }

  /** A direção da cena (plano, câmera e luz); vazio = o gerador decide. */
  sceneDirection(bookId: string, sceneId: string, cameraShot: CameraShot | null, cameraMove: CameraMove | null,
                 lighting: string | null, seconds: SceneSeconds | null = null): Observable<NovelaScene> {
    return this.http.put<NovelaScene>(`${this.base(bookId)}/scenes/${sceneId}/direction`,
      { cameraShot, cameraMove, lighting, seconds });
  }

  /** O autor ajusta o roteiro do episódio (etapa 1). */
  editScreenplay(bookId: string, episodeId: string, screenplay: string): Observable<NovelaScript> {
    return this.http.put<NovelaScript>(`${this.base(bookId)}/episodes/${episodeId}/screenplay`, { screenplay });
  }

  /** As cenas do episódio a partir do roteiro dele (etapa 2); troca as que havia. Gasta 1 uso de IA. */
  writeScenes(bookId: string, episodeId: string): Observable<NovelaScript> {
    return this.http.post<NovelaScript>(`${this.base(bookId)}/episodes/${episodeId}/scenes/write`, {});
  }
}
