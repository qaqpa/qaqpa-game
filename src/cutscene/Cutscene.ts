// Движок пиксельных катсцен в стиле визуальной новеллы (DOM поверх игры).
// Озвучки нет: при печати текста звучит «бип» печати, как во многих играх.
import type { BgId, Chapter, Question, SpeakerId, Step } from '../content/types';
import type { Localized } from '../i18n';
import { L, t } from '../i18n';
import { DIALOGUE } from '../config';
import { sfx } from '../audio/sfx';
import { input } from '../input/InputManager';
import { setPointerUI } from '../ui/dwell';
import { recordMistake } from '../save/state';
import { el, escapeHtml, wait } from '../ui/dom';
import { backgroundImage, portraitFrames, type PortraitFrames } from './pixelArt';
import { Particles } from './particles';

export interface QuizStats {
  firstTry: number;
  total: number;
  learned: string[]; // id вопросов, на которые ответили (все — после повтора)
  mistakes: string[];
  /** Изменение Рух вне вопросов (например, −1 за отказ от вызова) */
  rukhDelta: number;
}

export const emptyStats = (): QuizStats => ({ firstTry: 0, total: 0, learned: [], mistakes: [], rukhDelta: 0 });

const BASE = import.meta.env.BASE_URL;
// Картинки-портреты (опционально) вместо SVG: public/assets/portraits/manifest.json,
// формат { "abylai": "abylai.png" } — PNG с прозрачным фоном (старый формат — массив id, файл {id}.png)
let imgList: Promise<Record<string, string>> | null = null;
function portraitFile(id: SpeakerId): Promise<string | null> {
  imgList ??= fetch(`${BASE}assets/portraits/manifest.json`)
    .then((r) => (r.ok ? (r.json() as Promise<string[] | Record<string, string>>) : {}))
    .then((m) => (Array.isArray(m) ? Object.fromEntries(m.map((x) => [x, `${x}.png`])) : m))
    .catch(() => ({}));
  return imgList.then((m) => m[id] ?? null);
}

/** Игроки слева, собеседники справа */
const SIDE: Record<SpeakerId, 'left' | 'right'> = {
  sarbaz: 'left', sabalaq: 'left', narrator: 'left', bokeikhan: 'left', baitursynuly: 'right',
  aksakal: 'right', zhangir: 'right', zhalantos: 'right', tole: 'right', kaldan: 'right', sharysh: 'right', abylai: 'right',
};
const BLIP: Record<SpeakerId, number> = {
  sarbaz: 1.15, sabalaq: 1.25, narrator: 0.8, aksakal: 0.7, zhangir: 0.85, zhalantos: 0.8, tole: 0.72, kaldan: 0.78, sharysh: 0.65, abylai: 0.82, bokeikhan: 0.9, baitursynuly: 0.86,
};

export class Cutscene {
  private root = el('div', 'cutscene');
  private bgWrap = el('div', 'cs-bg');
  private particles: Particles;
  private slots = { left: el('div', 'cs-portrait left'), right: el('div', 'cs-portrait right') };
  private slotSpeaker: Record<'left' | 'right', SpeakerId | null> = { left: null, right: null };
  private speed = el('div', 'cs-speedlines');
  private dialog = el('div', 'cs-dialog');
  private nameEl = el('div', 'cs-name');
  private textEl = el('div', 'cs-text');
  private nextBtn = el('button', 'cs-next', `<span class="btn-label">▶</span><span class="dwell-fill"></span>`);
  private optionsEl = el('div', 'cs-options');
  private flash = el('div', 'cs-flash');
  private verdict = el('div', 'cs-verdict');
  private chip = el('div', 'cs-chip');
  private advanceResolve: (() => void) | null = null;
  private typing: { done: boolean; finish: () => void } | null = null;
  private currentBg: BgId | null = null;
  /** Кадры портрета в каждом слоте (для анимации рта и моргания) */
  private frames: Record<'left' | 'right', PortraitFrames | null> = { left: null, right: null };
  private talkingSide: 'left' | 'right' | null = null;

  constructor(parent: HTMLElement) {
    const canvas = el('canvas', 'cs-particles');
    this.particles = new Particles(canvas);
    this.nextBtn.dataset.dwell = '';
    this.dialog.append(this.nameEl, this.textEl, this.nextBtn);
    this.root.append(
      this.bgWrap, canvas, this.slots.left, this.slots.right, this.speed,
      el('div', 'cs-letterbox top'), el('div', 'cs-letterbox bottom'),
      this.dialog, this.optionsEl, this.chip, this.verdict, this.flash,
    );
    parent.appendChild(this.root);
    // моргание: время от времени показываем кадр с закрытыми глазами
    setInterval(() => {
      for (const side of ['left', 'right'] as const) {
        const f = this.frames[side];
        if (!f || this.talkingSide === side || Math.random() < 0.4) continue;
        const img = this.slots[side].querySelector<HTMLImageElement>('img.pp');
        if (!img) continue;
        img.src = f.blink;
        setTimeout(() => {
          if (this.talkingSide !== side) img.src = f.base;
        }, 140);
      }
    }, 1900);

    const advance = () => this.advance();
    this.dialog.addEventListener('click', advance);
    window.addEventListener('keydown', (e) => {
      if (!this.root.classList.contains('active')) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        advance();
      }
    });
  }

  private advance() {
    if (this.typing && !this.typing.done) {
      this.typing.finish();
      return;
    }
    const r = this.advanceResolve;
    this.advanceResolve = null;
    r?.();
  }

  /** Ждать «далее». В режиме камеры реплика листается сама — чем длиннее текст, тем дольше пауза */
  private waitAdvance(textLength = 0): Promise<void> {
    this.nextBtn.classList.add('ready');
    return new Promise<void>((resolve) => {
      this.advanceResolve = resolve;
      if (input.faceActive) {
        void wait(DIALOGUE.autoAdvanceDelayMs + textLength * DIALOGUE.readMsPerChar).then(() => {
          if (this.advanceResolve === resolve) this.advance();
        });
      }
    }).finally(() => this.nextBtn.classList.remove('ready'));
  }

  /** Проиграть сцену главы. stats можно передать, чтобы копить результат по нескольким сценам */
  async play(ch: Chapter, sceneId: string, stats: QuizStats = emptyStats()): Promise<QuizStats> {
    setPointerUI(true);
    this.root.classList.add('active');
    this.root.classList.remove('leaving');
    this.slotSpeaker = { left: null, right: null };
    this.slots.left.innerHTML = this.slots.right.innerHTML = '';
    this.frames = { left: null, right: null };
    // заранее рисуем пиксель-арт всех персонажей главы, чтобы не было пауз
    // (у кого есть готовый арт — просто подгружаем картинку заранее)
    for (const id of Object.keys(ch.speakers) as SpeakerId[]) {
      if (id === 'narrator') continue;
      void portraitFile(id).then((file) => {
        if (file) new Image().src = `${BASE}assets/portraits/${file}`;
        else void portraitFrames(id);
      });
    }
    this.slots.left.className = 'cs-portrait left';
    this.slots.right.className = 'cs-portrait right';
    this.dialog.classList.remove('show');
    await wait(400);

    for (const step of ch.scenes[sceneId]) await this.runStep(ch, step, stats);

    this.root.classList.add('leaving');
    await wait(700);
    this.root.classList.remove('active', 'leaving');
    this.particles.stop();
    this.currentBg = null;
    this.bgWrap.innerHTML = '';
    return stats;
  }

  private async runStep(ch: Chapter, step: Step, stats: QuizStats) {
    switch (step.type) {
      case 'bg':
        await this.setBg(step.bg);
        await wait(400);
        break;
      case 'fx':
        await this.fx(step.fx);
        break;
      case 'narration': {
        this.hidePortraits();
        this.nameEl.textContent = '';
        this.dialog.classList.add('show', 'narration');
        const text = L(step.text);
        await this.type(text, 'narrator');
        await this.waitAdvance(text.length);
        this.dialog.classList.remove('narration');
        break;
      }
      case 'choice':
        await this.choose(ch, step, stats);
        break;
      case 'line': {
        await this.showSpeaker(ch, step.speaker);
        const text = L(step.text);
        await this.type(text, step.speaker);
        await this.waitAdvance(text.length);
        break;
      }
      case 'question':
        await this.ask(ch, step.q, ch.questions[step.q], stats);
        break;
    }
  }

  private async setBg(id: BgId) {
    if (this.currentBg === id) return;
    this.currentBg = id;
    const src = await backgroundImage(id);
    const layer = el('div', 'cs-bg-layer', `<img src="${src}" alt="">`);
    this.bgWrap.appendChild(layer);
    requestAnimationFrame(() => layer.classList.add('in'));
    const old = Array.from(this.bgWrap.children).slice(0, -1);
    setTimeout(() => old.forEach((o) => o.remove()), 1200);
    this.particles.start(id === 'yurt' || id === 'pasture' ? 'dust' : 'embers');
  }

  private async showSpeaker(ch: Chapter, id: SpeakerId) {
    const side = SIDE[id];
    const other = side === 'left' ? 'right' : 'left';
    const slot = this.slots[side];
    if (this.slotSpeaker[side] !== id) {
      this.slotSpeaker[side] = id;
      slot.classList.remove('enter');
      const file = await portraitFile(id);
      if (file) {
        this.frames[side] = null;
        slot.innerHTML = `<img class="cutout" src="${BASE}assets/portraits/${file}" alt="">`;
      } else {
        const f = await portraitFrames(id);
        this.frames[side] = f;
        slot.innerHTML = `<img class="pp" src="${f.base}" alt="">`;
      }
      void slot.offsetWidth;
      slot.classList.add('enter');
      sfx.whoosh();
    }
    slot.classList.add('active');
    slot.classList.remove('dim', 'gone');
    if (this.slotSpeaker[other]) {
      this.slots[other].classList.add('dim');
      this.slots[other].classList.remove('active');
    }
    this.nameEl.textContent = L(ch.speakers[id] ?? { kk: '', ru: '', en: '' });
    this.nameEl.dataset.side = side;
    this.dialog.classList.add('show');
  }

  /** Закадровый текст: портреты уходят в тень */
  private hidePortraits() {
    for (const side of ['left', 'right'] as const) {
      this.slots[side].classList.add('gone');
      this.slots[side].classList.remove('active');
    }
  }

  /** «Принять / отказаться». Отказ: −1 Рух, затем остаётся только «принять» */
  private async choose(ch: Chapter, step: Extract<Step, { type: 'choice' }>, stats: QuizStats) {
    await this.showSpeaker(ch, step.speaker);
    let declined = false;
    for (;;) {
      const prompt = L(step.prompt);
      await this.type(prompt, step.speaker);
      const pick = await this.showButtons([
        { text: step.accept, value: 'accept' },
        { text: step.decline, value: 'decline', disabled: declined },
      ]);
      this.hideOptions();
      if (pick === 'accept') {
        sfx.correct();
        this.flash.className = 'cs-flash gold go';
        await wait(500);
        this.flash.className = 'cs-flash';
        return;
      }
      declined = true;
      stats.rukhDelta--;
      sfx.wrong();
      this.root.classList.add('glitch');
      this.chip.innerHTML = `<span class="chip-rukh bad">−1 ${t('rukh')}</span> ${escapeHtml(t('decline_note'))}`;
      this.chip.classList.add('show', 'bad');
      await this.showVerdict(`−1 ${t('rukh')}`, 'bad');
      this.root.classList.remove('glitch');
      await wait(700);
      this.chip.classList.remove('show', 'bad');
    }
  }

  /** Крупные кнопки выбора (2 штуки) в зоне вариантов ответа */
  private showButtons(items: { text: Localized; value: string; disabled?: boolean }[]): Promise<string> {
    this.optionsEl.innerHTML = '';
    this.optionsEl.className = 'cs-options two';
    return new Promise((resolve) => {
      items.forEach((it, pos) => {
        const b = el('button', 'cs-opt');
        b.style.setProperty('--i', String(pos));
        b.innerHTML = `<span class="cs-opt-text">${escapeHtml(L(it.text))}</span><span class="dwell-fill"></span>`;
        if (it.disabled) {
          b.disabled = true;
          b.classList.add('wrong', 'old');
        } else {
          b.dataset.dwell = '';
          b.addEventListener('click', () => {
            if (this.optionsEl.classList.contains('locked')) return;
            this.optionsEl.classList.add('locked');
            sfx.ui();
            resolve(it.value);
          });
        }
        this.optionsEl.appendChild(b);
      });
      requestAnimationFrame(() => this.optionsEl.classList.add('show'));
    });
  }

  private type(text: string, speaker: SpeakerId): Promise<void> {
    const side = SIDE[speaker];
    const f = speaker === 'narrator' ? null : this.frames[side];
    const img = this.slots[side].querySelector<HTMLImageElement>('img.pp');
    this.talkingSide = f ? side : null;
    // у готовых артов нет кадров рта — портрет слегка покачивается, пока идёт текст
    const bob = speaker !== 'narrator' && !!this.slots[side].querySelector('img.cutout');
    this.slots[side].classList.toggle('talking', bob);
    this.textEl.textContent = '';
    return new Promise((resolve) => {
      let i = 0;
      const state = {
        done: false,
        finish: () => {
          clearInterval(timer);
          this.textEl.textContent = text;
          state.done = true;
          this.talkingSide = null;
          this.slots[side].classList.remove('talking');
          if (f && img) img.src = f.base;
          resolve();
        },
      };
      this.typing = state;
      const timer = setInterval(() => {
        i += 1;
        this.textEl.textContent = text.slice(0, i);
        if (i % 2 === 0 && text[i] !== ' ') sfx.blip(BLIP[speaker]);
        // рот открывается и закрывается в такт печати
        if (f && img && i % 3 === 0) img.src = (i / 3) % 2 ? f.talk : f.base;
        if (i >= text.length) state.finish();
      }, 1000 / DIALOGUE.charsPerSecond);
    });
  }

  private async fx(kind: 'flash' | 'speedlines' | 'shake') {
    if (kind === 'flash') {
      this.flash.className = 'cs-flash white go';
      sfx.impact();
      await wait(500);
      this.flash.className = 'cs-flash';
    } else if (kind === 'speedlines') {
      this.speed.classList.add('go');
      sfx.whoosh();
      await wait(900);
      this.speed.classList.remove('go');
    } else {
      this.root.classList.add('shake');
      await wait(500);
      this.root.classList.remove('shake');
    }
  }

  private async showVerdict(text: string, kind: 'good' | 'bad') {
    this.verdict.textContent = text;
    this.verdict.dataset.text = text;
    this.verdict.className = `cs-verdict ${kind} go`;
    await wait(1300);
    this.verdict.className = 'cs-verdict';
  }

  private async ask(ch: Chapter, qid: string, q: Question, stats: QuizStats) {
    stats.total++;
    const order = shuffle([0, 1, 2, 3]);
    const disabled = new Set<number>();
    let attempts = 0;
    await this.showSpeaker(ch, q.speaker);

    for (;;) {
      const promptText = attempts === 0 ? L(q.prompt) : `${t('try_again')}: ${L(q.prompt)}`;
      await this.type(promptText, q.speaker);
      const choice = await this.showOptions(q, order, disabled);
      attempts++;
      const card = this.optionsEl.querySelector<HTMLElement>(`[data-idx="${choice}"]`)!;

      if (choice === q.correct) {
        card.classList.add('correct');
        this.optionsEl.classList.add('resolved');
        sfx.correct();
        this.flash.className = 'cs-flash gold go';
        this.speed.classList.add('go', 'gold');
        if (attempts === 1) stats.firstTry++;
        stats.learned.push(qid);
        this.chip.innerHTML = `<span class="chip-rukh">${attempts === 1 ? `+1 ${t('rukh')}` : '✓'}</span> ${escapeHtml(L(q.fact))}`;
        this.chip.classList.add('show');
        await this.showVerdict(t('correct'), 'good');
        this.speed.classList.remove('go', 'gold');
        this.flash.className = 'cs-flash';
        await wait(900);
        this.chip.classList.remove('show');
        this.hideOptions();
        return;
      }

      // Ошибка → «искажение времени», объяснение Ақсақала, повтор
      card.classList.add('wrong');
      disabled.add(choice);
      if (attempts === 1) {
        stats.mistakes.push(qid);
        recordMistake(ch.id, qid);
      }
      sfx.wrong();
      this.root.classList.add('glitch');
      await this.showVerdict(t('wrong'), 'bad');
      this.root.classList.remove('glitch');
      this.hideOptions();
      await this.showSpeaker(ch, 'aksakal');
      const expl = L(q.explanation);
      await this.type(expl, 'aksakal');
      await this.waitAdvance(expl.length);
      await this.showSpeaker(ch, q.speaker);
    }
  }

  private showOptions(q: Question, order: number[], disabled: Set<number>): Promise<number> {
    this.optionsEl.innerHTML = '';
    this.optionsEl.className = 'cs-options';
    const letters = ['A', 'B', 'C', 'D'];
    return new Promise((resolve) => {
      order.forEach((idx, pos) => {
        const b = el('button', 'cs-opt');
        b.dataset.idx = String(idx);
        b.style.setProperty('--i', String(pos));
        b.innerHTML = `<span class="cs-opt-letter">${letters[pos]}</span><span class="cs-opt-text">${escapeHtml(L(q.options[idx]))}</span><span class="dwell-fill"></span>`;
        if (disabled.has(idx)) {
          b.disabled = true;
          b.classList.add('wrong', 'old');
        } else {
          b.dataset.dwell = '';
          b.addEventListener('click', () => {
            if (this.optionsEl.classList.contains('locked')) return;
            this.optionsEl.classList.add('locked');
            sfx.ui();
            resolve(idx);
          });
        }
        this.optionsEl.appendChild(b);
      });
      requestAnimationFrame(() => this.optionsEl.classList.add('show'));
    });
  }

  private hideOptions() {
    this.optionsEl.classList.remove('show');
    setTimeout(() => {
      if (!this.optionsEl.classList.contains('show')) this.optionsEl.innerHTML = '';
    }, 400);
  }
}

function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
