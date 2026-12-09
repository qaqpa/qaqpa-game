// Регулируемая скорость игры (доступность): 50–100%. Одна функция для всех сцен.
import Phaser from 'phaser';
import { settings } from '../save/state';

export function applyGameSpeed(scene: Phaser.Scene) {
  const s = settings.speed;
  if (scene.physics?.world) scene.physics.world.timeScale = 1 / s;
  scene.time.timeScale = s;
  scene.tweens.timeScale = s;
  scene.anims.globalTimeScale = s;
}
