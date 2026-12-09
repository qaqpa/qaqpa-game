// Общий контекст для сценариев глав.
import type { Cutscene, QuizStats } from '../cutscene/Cutscene';
import type { DungeonScene } from '../game/DungeonScene';
import type { HerdScene } from '../game/HerdScene';
import type { DuelScene } from '../game/DuelScene';
import type { PressScene } from '../game/PressScene';

export interface FlowCtx {
  dungeon: DungeonScene;
  herd: HerdScene;
  duel: DuelScene;
  press: PressScene;
  cutscene: Cutscene;
  overlay: HTMLElement;
}

/** Итог главы: ответы на вопросы и итоговый Рух */
export interface ChapterResult {
  stats: QuizStats;
  rukh: number;
}
