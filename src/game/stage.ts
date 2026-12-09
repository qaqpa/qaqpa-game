// Переключение Phaser-сцен: активна одна, остальные «спят» (не обновляются и не рисуются).
import Phaser from 'phaser';

export type SceneKey = 'dungeon' | 'hall' | 'herd' | 'duel' | 'press';
const KEYS: SceneKey[] = ['dungeon', 'hall', 'herd', 'duel', 'press'];
let game: Phaser.Game;

export function initStage(g: Phaser.Game) {
  game = g;
}

export function showScene(key: SceneKey) {
  for (const k of KEYS) {
    if (k === key) {
      if (game.scene.isSleeping(k)) game.scene.wake(k);
    } else if (game.scene.isActive(k)) {
      game.scene.sleep(k);
    }
  }
}
