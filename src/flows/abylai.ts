// Глава «Абылай»: Сабалақ у Төле би → пастух (верблюды) → «несколько лет спустя» →
// вызов (принять / отказаться) → поединок с Шарышем → закадровый текст → вопросы ЕНТ.
import { abylai } from '../content';
import { emptyStats } from '../cutscene/Cutscene';
import { titleCard } from '../cutscene/titleCard';
import { L, t } from '../i18n';
import { setMusic } from '../audio/music';
import { setPointerUI } from '../ui/dwell';
import { showScene } from '../game/stage';
import type { ChapterResult, FlowCtx } from './types';

/** Рух в начале главы и бонус за выполненное задание Төле би */
const START_RUKH = 1;
const HERD_BONUS = 1;

export async function playAbylai(ctx: FlowCtx): Promise<ChapterResult> {
  const { cutscene, overlay, herd, duel } = ctx;
  const stats = emptyStats();

  setMusic('calm');
  await cutscene.play(abylai, 'intro', stats);
  await titleCard(overlay, { kicker: `II · ${abylai.year}`, title: L(abylai.title), sub: L(abylai.speakers.sabalaq!) });

  showScene('herd');
  setPointerUI(false);
  await herd.run();
  await cutscene.play(abylai, 'herdDone', stats);
  stats.rukhDelta += HERD_BONUS;

  await titleCard(overlay, { kicker: '· · ·', title: t('years_later') });
  setMusic('battle');
  await cutscene.play(abylai, 'challenge', stats); // отказ от вызова: rukhDelta − 1
  await cutscene.play(abylai, 'accept', stats);

  const rukh = Math.max(0, START_RUKH + stats.rukhDelta);
  await titleCard(overlay, { kicker: '⚔', title: t('duel_title'), sub: `${t('rukh')} ×${rukh}`, boss: true });
  showScene('duel');
  setMusic('boss');
  setPointerUI(false);
  await duel.run(rukh, L(abylai.speakers.sharysh!));

  setMusic('calm');
  await cutscene.play(abylai, 'after', stats);
  return { stats, rukh: rukh + stats.firstTry };
}
