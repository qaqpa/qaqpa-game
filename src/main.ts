import './style.css';
import Phaser from 'phaser';
import { GAME_H, GAME_W } from './config';
import { DungeonScene } from './game/DungeonScene';
import { HallScene } from './game/HallScene';
import { HerdScene } from './game/HerdScene';
import { DuelScene } from './game/DuelScene';
import { PressScene } from './game/PressScene';
import { initStage } from './game/stage';
import { statueCard } from './ui/statueCard';
import { hallPlaques } from './ui/hallPlaques';
import { initFlow } from './flow';
import { hud } from './ui/hud';
import { initDwell } from './ui/dwell';
import { initScreens } from './ui/screens';
import { initCamPreview } from './ui/camPreview';
import { initTouchControls } from './ui/touchControls';
import { initFullscreen, initRotateHint } from './ui/fullscreen';
import { unlockAudioOnGesture } from './audio/engine';
import { settings, onSettingsChange } from './save/state';
import './content'; // проверка контента при старте

// Порядок важен: DungeonScene создаётся первой и рисует общие текстуры
const dungeon = new DungeonScene();
const hall = new HallScene();
const herd = new HerdScene();
const duel = new DuelScene();
const press = new PressScene();
// Только в режиме разработки: доступ к сценам из консоли для отладки и автотестов
if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__qaqpa = { dungeon, hall, herd, duel, press };

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W,
  height: GAME_H,
  pixelArt: true,
  backgroundColor: '#0a0414',
  physics: { default: 'arcade', arcade: { debug: false } },
  audio: { noAudio: true }, // звук — свой (src/audio), Phaser-аудио не нужно
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [dungeon, hall, herd, duel, press],
});
initStage(game);

const ui = document.getElementById('ui')!;
document.documentElement.lang = settings.lang;
onSettingsChange(() => (document.documentElement.lang = settings.lang));

unlockAudioOnGesture();
hud.mount(ui);
statueCard.mount(ui);
hallPlaques.mount(ui);
initScreens(ui);
initCamPreview(ui);
initDwell();
initTouchControls();
initFullscreen();
initRotateHint();

void (async () => {
  await document.fonts.ready.catch(() => undefined);
  await Promise.all([dungeon.ready, hall.ready, herd.ready, duel.ready, press.ready]);
  document.getElementById('boot')?.classList.add('done');
  initFlow({ dungeon, hall, herd, duel, press }, ui);
})();
