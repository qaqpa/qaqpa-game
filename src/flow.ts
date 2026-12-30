// Маршрутизатор игры: меню → (калибровка) → Зал славы → глава выбранной статуи → результаты → Зал славы.
// Сценарии самих глав лежат в src/flows/.
import type { DungeonScene } from './game/DungeonScene';
import type { HallScene } from './game/HallScene';
import type { HerdScene } from './game/HerdScene';
import type { DuelScene } from './game/DuelScene';
import type { PressScene } from './game/PressScene';
import { Cutscene } from './cutscene/Cutscene';
import { chapters } from './content';
import { setMusic } from './audio/music';
import { usesCamera } from './save/state';
import { tracker } from './face/FaceTracker';
import { setPointerUI } from './ui/dwell';
import { hideScreens, showCalibration, showMenu, showResults, showShal } from './ui/screens';
import { SHAL_CHOICE } from './game/HallScene';
import { showScene, sleepStage } from './game/stage';
import { hud } from './ui/hud';
import { t } from './i18n';
import { playOrbulak } from './flows/orbulak';
import { playAbylai } from './flows/abylai';
import { playBokeikhan } from './flows/bokeikhan';
import type { ChapterResult, FlowCtx } from './flows/types';

export interface Scenes {
  dungeon: DungeonScene;
  hall: HallScene;
  herd: HerdScene;
  duel: DuelScene;
  press: PressScene;
}

const PLAY: Record<string, (ctx: FlowCtx) => Promise<ChapterResult>> = {
  orbulak: playOrbulak,
  abylai: playAbylai,
  bokeikhan: playBokeikhan,
};

let scenes: Scenes;
let ctx: FlowCtx;
let busy = false;

export function initFlow(s: Scenes, ui: HTMLElement) {
  scenes = s;
  ctx = { dungeon: s.dungeon, herd: s.herd, duel: s.duel, press: s.press, cutscene: new Cutscene(ui), overlay: ui };
  toMenu();
}

/** 3D-режим «Рух сынағы»: грузится отдельным файлом, 2D-игра на это время спит */
async function toSouls(at: 'hub' | 'world' = 'hub') {
  if (busy) return;
  busy = true;
  if (usesCamera() && tracker.state !== 'ready') await showCalibration();
  hideScreens();
  sleepStage(true);
  const back = () => {
    sleepStage(false);
    toMenu();
  };
  try {
    const { playSouls } = await import('./souls');
    await playSouls(back, at);
  } catch (e) {
    // нет WebGL2 или файл не загрузился — возвращаемся в меню, классическая игра работает
    console.error(e);
    document.querySelector('.souls-host')?.remove();
    back();
    hud.toast(t('souls_err'));
  }
}

function toMenu() {
  busy = false;
  showScene('dungeon');
  scenes.dungeon.showAttract();
  showMenu({ play: () => void toHall(), souls: () => void toSouls(), world: () => void toSouls('world') });
}

async function toHall() {
  if (busy) return;
  busy = true;
  if (usesCamera() && tracker.state !== 'ready') await showCalibration();
  hideScreens();
  setMusic('calm');
  setPointerUI(false); // в зале голова управляет ходьбой
  showScene('hall');
  const choice = await scenes.hall.enter();
  busy = false;
  if (choice === SHAL_CHOICE) return toShal();
  if (choice === 'menu' || !PLAY[choice]) return toMenu();
  await playChapter(choice);
}

/** Разговор с Шал Шежіреші (NPC в Зале славы); «Назад» возвращает в зал */
function toShal() {
  showScene('dungeon');
  scenes.dungeon.showAttract();
  showShal(() => void toHall());
}

async function playChapter(id: string) {
  if (busy) return;
  busy = true;
  hideScreens();
  const result = await PLAY[id](ctx);
  showScene('dungeon');
  scenes.dungeon.showAttract();
  busy = false;
  showResults(chapters[id], result, {
    again: () => void playChapter(id),
    hall: () => void toHall(),
  });
}
