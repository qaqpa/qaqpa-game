// Глава «Орбұлақ» (1643): интро → авангард (2 зала) → совет с вопросами → оборона ущелья → Жалаңтөс → финал.
import { orbulak } from '../content';
import { emptyStats } from '../cutscene/Cutscene';
import { titleCard } from '../cutscene/titleCard';
import { L, t } from '../i18n';
import { setMusic } from '../audio/music';
import { setPointerUI } from '../ui/dwell';
import { ROOMS } from '../game/DungeonScene';
import { showScene } from '../game/stage';
import type { ChapterResult, FlowCtx } from './types';

export async function playOrbulak(ctx: FlowCtx): Promise<ChapterResult> {
  const { cutscene, overlay, dungeon } = ctx;
  const stats = emptyStats();
  showScene('dungeon');

  setMusic('calm');
  await cutscene.play(orbulak, 'intro', stats);
  await titleCard(overlay, { kicker: `I · ${orbulak.year}`, title: L(orbulak.title), sub: t('vanguard') });

  setMusic('battle');
  setPointerUI(false);
  for (let i = 0; i < ROOMS.length; i++) await dungeon.runRoom(i);

  setMusic('calm');
  await cutscene.play(orbulak, 'council', stats);
  const rukh = Math.max(0, stats.firstTry + stats.rukhDelta);

  await titleCard(overlay, { kicker: '⚔', title: t('defense_title'), sub: `${t('rukh')} ×${rukh}`, boss: true });
  setMusic('boss');
  setPointerUI(false);
  await dungeon.runDefense(rukh);

  setMusic('calm');
  await cutscene.play(orbulak, 'relief', stats);
  await cutscene.play(orbulak, 'outro', stats);
  return { stats, rukh };
}
