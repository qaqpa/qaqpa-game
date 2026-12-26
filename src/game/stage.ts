// Переключение Phaser-сцен: активна одна, остальные «спят» (не обновляются и не рисуются).
import Phaser from 'phaser';

export type SceneKey = 'dungeon' | 'hall' | 'herd' | 'duel' | 'press';
const KEYS: SceneKey[] = ['dungeon', 'hall', 'herd', 'duel', 'press'];
let game: Phaser.Game;
/** Какая сцена сейчас на экране (по ней сенсорные кнопки решают, что показать) */
export let currentScene: SceneKey | null = null;

export function initStage(g: Phaser.Game) {
  game = g;
}

export function showScene(key: SceneKey) {
  currentScene = key;
  for (const k of KEYS) {
    if (k === key) {
      if (game.scene.isSleeping(k)) game.scene.wake(k);
    } else if (game.scene.isActive(k)) {
      game.scene.sleep(k);
    }
  }
}

/** Усыпить всю 2D-игру (пока открыт 3D-режим) или разбудить */
export function sleepStage(on: boolean) {
  document.getElementById('game')?.classList.toggle('hidden', on);
  if (on) {
    currentScene = null;
    game.loop.sleep();
  } else game.loop.wake();
}
