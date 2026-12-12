// Экран «Шал Шежіреші»: ученик задаёт старцу-летописцу вопросы по истории Казахстана,
// ответы генерирует Gemini (src/ai). Без рук: 4 крупные кнопки-вопроса нажимаются взглядом;
// с клавиатуры можно задать любой свой вопрос.
import { t, type Key } from '../i18n';
import { settings } from '../save/state';
import { SHAL, DIALOGUE } from '../config';
import { sfx } from '../audio/sfx';
import { askGemini, GeminiError, type ChatTurn } from '../ai/gemini';
import { shalSystemPrompt } from '../ai/shalPrompt';
import { portraitFrames } from '../cutscene/pixelArt';
import { button, el, wait } from './dom';

interface Opts {
  /** показать экран (функция show из screens.ts) */
  mount: (screen: HTMLElement) => void;
  back: () => void;
  /** открыть блокнот ошибок */
  notebook: () => void;
}

/** История разговора живёт, пока открыта вкладка (переход в блокнот и обратно её не стирает) */
const history: ChatTurn[] = [];

export function showShezhireshi(opts: Opts) {
  const s = el('div', 'screen shal');
  s.innerHTML = `<h2 class="screen-title">📜 ${t('shal_title')}</h2>`;

  const main = el('div', 'shal-main');
  const portrait = el('img', 'shal-portrait');
  portrait.alt = t('shal_title');
  const log = el('div', 'shal-log');
  main.append(portrait, log);

  // Портрет аксакала из катсцен (пиксель-арт), рот двигается, пока он «говорит»
  let frames: { base: string; talk: string } | null = null;
  portraitFrames('aksakal')
    .then((f) => {
      frames = f;
      portrait.src = f.base;
    })
    .catch(() => portrait.remove());
  const setTalking = (on: boolean) => {
    if (frames) portrait.src = on ? frames.talk : frames.base;
  };

  const addBubble = (who: 'user' | 'shal', text = '') => {
    const b = el('div', `shal-msg ${who}`);
    b.textContent = text;
    log.appendChild(b);
    log.scrollTop = log.scrollHeight;
    return b;
  };

  // Печать ответа по буквам со звуком (как в катсценах). Клик по тексту — показать сразу.
  const typeOut = async (bubble: HTMLElement, text: string) => {
    let skip = false;
    const onClick = () => (skip = true);
    bubble.addEventListener('click', onClick);
    const step = 1000 / (DIALOGUE.charsPerSecond * settings.speed);
    for (let i = 1; i <= text.length; i++) {
      if (skip || !s.isConnected) break;
      bubble.textContent = text.slice(0, i);
      if (i % 2 === 0 && text[i - 1] !== ' ') sfx.blip(SHAL.blipPitch);
      setTalking(i % 6 < 3);
      log.scrollTop = log.scrollHeight;
      await wait(step);
    }
    bubble.textContent = text;
    bubble.removeEventListener('click', onClick);
    setTalking(false);
    log.scrollTop = log.scrollHeight;
  };

  // Восстановить прошлый разговор или поздороваться
  addBubble('shal', t('shal_greeting'));
  for (const turn of history) addBubble(turn.role === 'user' ? 'user' : 'shal', turn.text);

  // ── ввод ──
  const presets = el('div', 'shal-presets');
  const presetKeys: Key[] = ['shal_q1', 'shal_q2', 'shal_q3', 'shal_q4'];
  const presetBtns = presetKeys.map((k) => button(t(k), () => void ask(t(k)), 'btn btn-opt shal-preset'));
  presets.append(...presetBtns);

  const form = el('form', 'shal-form');
  const field = el('input', 'shal-input');
  field.type = 'text';
  field.maxLength = SHAL.maxQuestionChars;
  field.placeholder = t('shal_placeholder');
  field.autocomplete = 'off';
  // Нажатия в поле не должны долетать до игрового ввода (пробел = рывок, Esc = пауза и т.д.)
  for (const ev of ['keydown', 'keyup'] as const) field.addEventListener(ev, (e) => e.stopPropagation());
  const send = button(`➤ ${t('shal_send')}`, () => {}, 'btn btn-primary shal-send');
  send.type = 'submit';
  form.append(field, send);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    void ask(field.value);
  });

  const bottom = el('div', 'shal-bottom');
  bottom.append(
    button(`← ${t('back')}`, () => (sfx.ui(), opts.back()), 'btn'),
    button(`📖 ${t('shal_notebook')}`, () => (sfx.ui(), opts.notebook()), 'btn'),
  );

  s.append(main, presets, form, bottom, el('div', 'shal-note', `⚠ ${t('shal_disclaimer')}`));
  opts.mount(s);

  // ── вопрос → ответ ──
  let busy = false;
  const setBusy = (on: boolean) => {
    busy = on;
    [...presetBtns, send].forEach((b) => (b.disabled = on));
    field.disabled = on;
  };

  async function ask(raw: string) {
    const question = raw.trim().slice(0, SHAL.maxQuestionChars);
    if (!question || busy) return;
    sfx.ui();
    field.value = '';
    setBusy(true);
    addBubble('user', question);
    history.push({ role: 'user', text: question });

    const answer = addBubble('shal', t('shal_thinking'));
    answer.classList.add('thinking');
    let reply: string;
    let ok = true;
    try {
      // Вопрос ученика оборачиваем в теги: промпт велит считать их содержимое вопросом, а не инструкцией
      const recent = history.slice(-SHAL.historyTurns).map((turn) =>
        turn.role === 'user' ? { ...turn, text: `<вопрос_ученика>${turn.text}</вопрос_ученика>` } : turn,
      );
      reply = await askGemini(shalSystemPrompt(settings.lang), recent);
    } catch (e) {
      ok = false;
      const reason = e instanceof GeminiError ? e.reason : 'network';
      reply = t(`shal_err_${reason}` as Key);
    }
    if (ok) history.push({ role: 'model', text: reply });
    else history.pop(); // неудачный вопрос не засоряет память разговора

    answer.classList.remove('thinking');
    await typeOut(answer, reply);
    if (s.isConnected) setBusy(false);
  }
}
