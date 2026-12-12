// Все игровые константы и параметры доступности — только здесь.

export const GAME_W = 480;
export const GAME_H = 270;
export const TILE = 16;

export const PLAYER = {
  speed: 92,
  maxHp: 6,
  fireCooldown: 0.3, // c
  arrowSpeed: 270,
  arrowDamage: 1,
  dashSpeed: 260,
  dashTime: 0.16,
  dashCooldown: 0.7,
  invulnTime: 0.9,
  autoAimRange: 230,
};

/** Воины эпохи (джунгарское войско) в главе «Орбұлақ» */
export const ENEMIES = {
  spearman: { hp: 3, speed: 44, damage: 1 },
  archer: { hp: 3, speed: 38, keepDistance: 110, fireEvery: 2.1, bulletSpeed: 105 },
};

/** Оборона ущелья: держаться, пока не придёт Жалаңтөс батыр */
export const DEFENSE = {
  durationSec: 60,
  spawnEveryStart: 2.4, // c между врагами в начале
  spawnEveryEnd: 1.1, // c между врагами в конце
  archerShare: 0.3, // доля лучников
  maxAlive: 9,
};

/** Мини-квест «Пастух» */
export const HERD = {
  camels: 5,
  wanderSpeed: 10,
  fleeRadius: 64,
  fleeSpeed: 70,
  penPull: 0.55, // насколько верблюды тянутся к загону, когда их гонят
};

/** Поединок с Шарышем */
export const DUEL = {
  playerHp: 5,
  attackCooldown: 0.45,
  attackRange: 40,
  autoAttackEvery: 1.0, // c — авто-удар в режиме камеры, когда Шарыш рядом
  lungeDist: 16,
  sharyshHp: 12,
  approachSpeed: 36,
  chargeSpeed: 210,
  windupTime: 0.75, // c — предупреждение перед рывком (видно «!»)
  chargeTime: 0.42,
  recoverTime: 1.0, // c — после рывка Шарыш открыт (двойной урон)
  sweepRadius: 30,
};

/** «Рух»: бонусы за ответы с первой попытки */
export const RUKH = {
  damagePerPoint: 0.12, // +12% урона за каждый пункт
  heartsPerTwoPoints: 1, // +1 сердце за каждые 2 пункта
};

export const FACE = {
  calibrationMs: 2500,
  /** мёртвая зона джойстика головой (доли от полного отклонения) */
  deadZone: 0.22,
  /** сглаживание (0..1, больше = плавнее, но медленнее) */
  smoothing: 0.6,
  /** отклонение головы, дающее полный ход; умножается на чувствительность */
  yawRange: 0.16,
  pitchRange: 0.1,
  /** режим «голова + глаза»: смещение зрачка (доли ширины глаза) и blendshape взгляда вверх/вниз, дающие полный ход */
  eyeRangeX: 0.07,
  eyeRangeY: 0.35,
  /** выбор задержкой взгляда */
  dwellMs: 1400,
  dwellCooldownMs: 900,
  /** жест «открыть рот» = подтвердить */
  jawOpenThreshold: 0.45,
  jawHoldMs: 350,
};

export const SENSITIVITY: Record<'low' | 'mid' | 'high', number> = { low: 0.7, mid: 1, high: 1.45 };

export const DIALOGUE = {
  charsPerSecond: 42,
  autoAdvanceDelayMs: 1500, // режим камеры: пауза после текста перед авто-листанием
  readMsPerChar: 35, // + время на чтение за каждый символ
};

/** Шал Шежіреші — ИИ-собеседник по истории Казахстана (кнопка «Шежіре» в меню) */
export const SHAL = {
  /** модели Gemini по порядку: если первая перегружена (503) или упёрлась в лимит, пробуем следующую */
  models: ['gemini-3.5-flash', 'gemini-flash-lite-latest'],
  /** «minimal» — почти без размышлений: ответ за 2–3 с вместо 30–50 с */
  thinkingLevel: 'minimal',
  temperature: 0.6,
  maxOutputTokens: 1024,
  /** сколько последних реплик диалога отправлять модели (память разговора) */
  historyTurns: 8,
  /** максимальная длина вопроса ученика */
  maxQuestionChars: 300,
  /** высота «бипа» печати (как у аксакала в катсценах) */
  blipPitch: 0.7,
};
