// Единый слой ввода: клавиатура/мышь, сенсорный экран и камера (FaceInput) дают одинаковые игровые команды.
// Сцены не читают клавиатуру или камеру напрямую — только через этот модуль.
import { tracker } from '../face/FaceTracker';
import { settings, usesCamera } from '../save/state';

class InputManager {
  private keys = new Set<string>();
  readonly mouse = { x: 0, y: 0, down: false };
  private dashQueued = false;
  private confirmQueued = false;
  private attackQueued = false;
  private pauseQueued = false;
  /** Клики по игровому полю (не по кнопкам интерфейса) */
  private canvasClick = false;
  /** Вектор экранного джойстика (ui/touchControls.ts), длина ≤ 1 */
  private touchVec = { x: 0, y: 0 };
  /** Игрок управляет касаниями: телефон, планшет или сенсорный ноутбук */
  touchActive = window.matchMedia('(pointer: coarse)').matches;

  constructor() {
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (!e.repeat) {
        if (k === ' ' || k === 'shift') this.dashQueued = true;
        if (k === 'enter' || k === 'e' || k === 'у') this.confirmQueued = true;
        if (k === ' ' || k === 'j' || k === 'о') this.attackQueued = true;
        if (k === 'escape') this.pauseQueued = true;
      }
      this.keys.add(k);
    });
    // Жест «открыть рот»: подтверждение и атака (крик «Абылай!»)
    tracker.onConfirm(() => {
      this.confirmQueued = true;
      this.attackQueued = true;
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
    window.addEventListener('pointermove', (e) => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
    });
    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') this.touchActive = true;
      if (e.button !== 0) return;
      this.mouse.down = true;
      if ((e.target as HTMLElement | null)?.tagName === 'CANVAS') {
        this.canvasClick = true;
        this.attackQueued = true;
      }
    });
    window.addEventListener('pointerup', () => (this.mouse.down = false));
  }

  /** Камера включена и работает */
  get faceActive() {
    return usesCamera() && tracker.state === 'ready';
  }

  /** Авто-прицел и авто-огонь (всегда в режиме камеры) */
  get autoCombat() {
    return this.faceActive || settings.autoAttack || this.touchActive;
  }

  /** Вектор движения, длина ≤ 1 */
  move(): { x: number; y: number } {
    let x = 0, y = 0;
    const k = this.keys;
    if (k.has('a') || k.has('arrowleft') || k.has('ф')) x -= 1;
    if (k.has('d') || k.has('arrowright') || k.has('в')) x += 1;
    if (k.has('w') || k.has('arrowup') || k.has('ц')) y -= 1;
    if (k.has('s') || k.has('arrowdown') || k.has('ы')) y += 1;
    if (x === 0 && y === 0) {
      x = this.touchVec.x;
      y = this.touchVec.y;
    }
    if (x === 0 && y === 0 && this.faceActive) {
      const v = tracker.moveVector;
      x = v.x;
      y = v.y;
    }
    const len = Math.hypot(x, y);
    return len > 1 ? { x: x / len, y: y / len } : { x, y };
  }

  /** Ручная стрельба (мышь / J) */
  get manualFire() {
    return this.mouse.down || this.keys.has('j');
  }

  // ───── сенсорные кнопки (ui/touchControls.ts) ─────
  setTouchMove(x: number, y: number) {
    this.touchVec.x = x;
    this.touchVec.y = y;
  }

  /** Кнопка «удар»: атака в поединке и подтверждение */
  pressAttack() {
    this.attackQueued = true;
    this.confirmQueued = true;
  }

  pressDash() {
    this.dashQueued = true;
  }

  consumeDash() {
    const d = this.dashQueued;
    this.dashQueued = false;
    return d;
  }

  /** Команда confirm: Enter / E или жест «открыть рот» */
  consumeConfirm() {
    const c = this.confirmQueued;
    this.confirmQueued = false;
    return c;
  }

  /** Команда attack (поединок): Пробел / J / клик по полю или жест «открыть рот» */
  consumeAttack() {
    const a = this.attackQueued;
    this.attackQueued = false;
    return a;
  }

  /** Был ли клик по игровому полю (для выбора статуи мышью) */
  consumeCanvasClick() {
    const c = this.canvasClick;
    this.canvasClick = false;
    return c;
  }

  /** Команда pause: Esc */
  consumePause() {
    const p = this.pauseQueued;
    this.pauseQueued = false;
    return p;
  }

  /** Сбросить накопленные команды (при входе в новую сцену) */
  flush() {
    this.dashQueued = this.confirmQueued = this.attackQueued = this.pauseQueued = this.canvasClick = false;
  }
}

export const input = new InputManager();
