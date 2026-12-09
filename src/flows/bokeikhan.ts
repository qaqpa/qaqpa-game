// Глава «Әлихан Бөкейхан»: редакция газеты «Қазақ» → развоз газет по аулам →
// закадровый текст об Алаше (1917) → вопросы ЕНТ.
import { bokeikhan } from '../content';
import { emptyStats } from '../cutscene/Cutscene';
import { titleCard } from '../cutscene/titleCard';
import { L } from '../i18n';
import { setMusic } from '../audio/music';
import { setPointerUI } from '../ui/dwell';
import { showScene } from '../game/stage';
import type { ChapterResult, FlowCtx } from './types';

/** Рух в начале главы и бонус за доставленные газеты */
const START_RUKH = 1;
const PRESS_BONUS = 1;

export async function playBokeikhan(ctx: FlowCtx): Promise<ChapterResult> {
  const { cutscene, overlay, press } = ctx;
  const stats = emptyStats();

  setMusic('calm');
  await titleCard(overlay, { kicker: `III · ${bokeikhan.year}`, title: L(bokeikhan.title), sub: L(bokeikhan.speakers.bokeikhan!) });
  await cutscene.play(bokeikhan, 'intro', stats);

  showScene('press');
  setPointerUI(false);
  await press.run();
  stats.rukhDelta += PRESS_BONUS;

  await cutscene.play(bokeikhan, 'delivered', stats);
  const rukh = Math.max(0, START_RUKH + stats.rukhDelta);
  return { stats, rukh: rukh + stats.firstTry };
}
