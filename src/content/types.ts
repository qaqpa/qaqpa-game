import type { Localized } from '../i18n';

export type SpeakerId =
  | 'aksakal' // Шежіреші-ақсақал, хранитель Зала славы, объясняет ошибки
  | 'narrator' // закадровый голос (без портрета)
  | 'sarbaz' // игрок в главе «Орбұлақ»
  | 'zhangir'
  | 'zhalantos'
  | 'tole'
  | 'sabalaq' // игрок в главе «Абылай» (юный Әбілмансұр)
  | 'kaldan'
  | 'sharysh'
  | 'abylai' // взрослый Абылай хан (финал главы)
  | 'bokeikhan' // Әлихан Бөкейхан (глава «Алаш»)
  | 'baitursynuly'; // Ахмет Байтұрсынұлы, редактор газеты «Қазақ»

export type BgId = 'yurt' | 'gorge' | 'pasture' | 'duel' | 'press';

export type Step =
  | { type: 'line'; id: string; speaker: SpeakerId; text: Localized }
  /** Закадровый текст: портреты гаснут, текст озвучивается */
  | { type: 'narration'; id: string; text: Localized }
  | { type: 'question'; q: string }
  /** Выбор «принять / отказаться». Отказ: −1 Рух, после него остаётся только «принять» */
  | { type: 'choice'; id: string; speaker: SpeakerId; prompt: Localized; accept: Localized; decline: Localized }
  | { type: 'bg'; bg: BgId }
  | { type: 'fx'; fx: 'flash' | 'speedlines' | 'shake' };

export interface Question {
  speaker: SpeakerId;
  entTopic: Localized;
  prompt: Localized;
  options: Localized[]; // ровно 4
  correct: number;
  fact: Localized;
  explanation: Localized;
  source: string;
  verified: boolean;
}

export interface Chapter {
  id: string;
  title: Localized;
  year: string;
  speakers: Partial<Record<SpeakerId, Localized>>;
  scenes: Record<string, Step[]>;
  questions: Record<string, Question>;
}

/** Статуя в Зале славы. chapter: null — глава ещё не готова («скоро») */
export interface Statue {
  id: string;
  figure: 'pair' | 'helmet' | 'scroll' | 'khan' | 'saber' | 'coat';
  name: Localized;
  era: Localized;
  chapter: string | null;
  /** Готовый пиксель-арт статуи в public/assets/statues/ (иначе рисуется процедурно) */
  image?: string;
}
