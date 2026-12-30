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

/** 3D-режим «Рух сынағы» (src/souls): скорости в м/с, время в секундах */
export const SOULS = {
  player: {
    walk: 1.7,
    run: 4.3,
    sprint: 6.3,
    guardSpeed: 1.9,
    radius: 0.38,
    hp: 100,
    stamina: 100,
    staminaRegen: 42,
    staminaDelay: 0.45,
    damage: 22,
    cost: { light: 16, heavy: 30, roll: 20, backstep: 12, parry: 12, sprint: 11 },
    rollTime: 0.64,
    rollDist: 4.1,
    /** неуязвимость в кувырке (доли длительности) */
    rollSafe: [0.04, 0.62] as [number, number],
    /** окно парирования после нажатия */
    parryWindow: [0.05, 0.26] as [number, number],
    /** доля урона, проходящая через щит */
    blockLeak: 0.12,
    flasks: 4,
    healPart: 0.5,
  },
  /** прибавка за уровень: здоровье, выносливость, урон */
  level: { hp: 14, stamina: 9, damage: 0.12, baseCost: 120, costGrowth: 1.22 },
  /** за каждый верный ответ у врат босса */
  quizDamage: 0.12,
  /** сила «Аруах»: сколько даёт каждое действие (1 — полная шкала), с какой дистанции применять в режиме камеры */
  art: { hit: 0.05, crit: 0.1, parry: 0.14, dodge: 0.12, kill: 0.08, autoRange: 3.6 },
  /** идеальный кувырок: на сколько секунд и во сколько раз замедляется время, сколько возвращает выносливости */
  dodge: { time: 0.55, slow: 0.38, stamina: 22 },
  /** удар в спину и ответный тяжёлый удар после щита */
  backstab: 1.45,
  /** подкрасться к часовому: слышит в hear метрах через delay с, бег быстрее loud м/с — сразу; damage — урон внезапного удара */
  stealth: { hear: 3.4, delay: 1.1, loud: 5.2, damage: 3 },
  counter: { window: 1.1, damage: 1.35 },
  /** поддержка аруахов: каждая гибель у босса уменьшает получаемый от него урон, но не больше max */
  mercy: { step: 0.12, max: 0.48 },
  enemy: {
    aggro: 13,
    leash: 34,
    attackers: 2, // сколько врагов нападают одновременно
    attackPause: [1.1, 2.3] as [number, number],
  },
  /** упрощения для управления лицом: удары, щит и захват цели автоматические, урон меньше, нападают по одному */
  assist: { damageTaken: 0.3, attackers: 1, guardRange: 5, attackRange: 2.3, healBelow: 0.4, interactHold: 1.2 },
  lockRange: 17,
  camera: { dist: 4.3, height: 1.62, side: 0.42, fov: 56, mouse: 0.0024, pad: 2.6, touch: 0.006 },
};
