import orbulakRaw from './orbulak.json';
import abylaiRaw from './abylai.json';
import bokeikhanRaw from './bokeikhan.json';
import hallRaw from './hall.json';
import soulsRaw from './souls.json';
import type { Chapter, Question, Statue } from './types';

export const orbulak = orbulakRaw as unknown as Chapter;
export const abylai = abylaiRaw as unknown as Chapter;
export const bokeikhan = bokeikhanRaw as unknown as Chapter;

/** Все главы по id */
export const chapters: Record<string, Chapter> = { orbulak, abylai, bokeikhan };

/** Статуи Зала славы в хронологическом порядке */
export const statues = hallRaw.statues as Statue[];

/** Найти вопрос в любой главе (для блокнота «Шежіре») */
export function findQuestion(id: string): Question | undefined {
  for (const ch of Object.values(chapters)) if (ch.questions[id]) return ch.questions[id];
  // вопросы 3D-режима тоже попадают в блокнот ошибок
  return (soulsRaw.questions as unknown as Record<string, Question>)[id];
}

// Простая проверка контента при запуске: ловим ошибки до того, как их увидит игрок
for (const ch of Object.values(chapters)) {
  for (const [id, q] of Object.entries(ch.questions)) {
    if (q.options.length !== 4) console.error(`[content] ${id}: нужно ровно 4 варианта`);
    if (q.correct < 0 || q.correct > 3) console.error(`[content] ${id}: неверный индекс correct`);
    if (!q.source) console.error(`[content] ${id}: нет source`);
    if (!q.verified) console.warn(`[content] ${id}: не проверен по учебнику (verified:false)`);
    if (!ch.speakers[q.speaker]) console.error(`[content] ${id}: спикер ${q.speaker} не описан в главе ${ch.id}`);
  }
  for (const step of Object.values(ch.scenes).flat()) {
    if (step.type === 'question' && !ch.questions[step.q]) console.error(`[content] ${ch.id}: нет вопроса ${step.q}`);
    if ((step.type === 'line' || step.type === 'choice') && !ch.speakers[step.speaker])
      console.error(`[content] ${ch.id}: спикер ${step.speaker} не описан`);
  }
}
for (const s of statues) if (s.chapter && !chapters[s.chapter]) console.error(`[content] статуя ${s.id}: нет главы ${s.chapter}`);
