// Ввод для 3D-режима: клавиатура + мышь, геймпад, сенсорный экран и камера дают одни и те же команды.
// Часть слоя InputManager: 3D-сцена ничего не читает напрямую.
import { SOULS } from '../config';
import { tracker } from '../face/FaceTracker';
import { input } from './InputManager';

export type Action = 'light' | 'heavy' | 'roll' | 'parry' | 'heal' | 'art' | 'lock' | 'interact' | 'pause';

const KEY: Record<string, Action> = {
  KeyJ: 'light', KeyK: 'heavy', Space: 'roll', KeyF: 'parry', KeyR: 'heal', KeyX: 'art', KeyL: 'art', KeyQ: 'lock', Tab: 'lock', KeyE: 'interact', Enter: 'interact', Escape: 'pause',
};
/** кнопка геймпада → команда (раскладка Xbox) */
const PAD: Record<number, Action> = { 5: 'light', 7: 'heavy', 1: 'roll', 6: 'parry', 2: 'heal', 3: 'art', 11: 'lock', 0: 'interact', 9: 'pause' };

class SoulsInput {
  private queue = new Map<Action, number>();
  private codes = new Set<string>();
  private pad: boolean[] = [];
  private lookX = 0;
  private lookY = 0;
  private buttons = new Set<number>();
  private touchHold = new Set<Action | 'block' | 'sprint'>();
  private padMove = { x: 0, y: 0 };
  private canvas: HTMLElement | null = null;
  private off: (() => void)[] = [];
  /** захват мыши недоступен (например, игра во фрейме): камеру крутим с зажатой кнопкой */
  private lockFailed = false;
  /** захват мыши хоть раз удался: тогда отказ временный (браузер не даёт захват сразу после Esc) */
  private lockWorks = false;
  /** мышь сейчас захвачена игрой, и отпускали её не мы */
  private held = false;
  active = false;
  /** когда управление включили: более ранние нажатия (например, Esc, закрывший паузу) не считаются */
  private since = 0;
  /** последнее устройство — для подсказок на экране */
  device: 'keys' | 'pad' | 'touch' | 'face' = 'keys';

  attach(canvas: HTMLElement) {
    this.canvas = canvas;
    this.active = true;
    const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void, opts?: AddEventListenerOptions) => {
      window.addEventListener(type, fn, opts);
      this.off.push(() => window.removeEventListener(type, fn, opts));
    };
    on('keydown', (e) => {
      if (!this.active || e.timeStamp < this.since) return;
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!e.repeat && KEY[e.code]) this.press(KEY[e.code]);
      this.codes.add(e.code);
      this.device = 'keys';
    });
    on('keyup', (e) => this.codes.delete(e.code));
    on('blur', () => this.release());
    on('mousedown', (e) => {
      if (!this.active || e.target !== canvas || input.touchActive) return;
      this.device = 'keys';
      const locked = document.pointerLockElement === canvas;
      if (!locked && !this.lockFailed) this.grab();
      this.buttons.add(e.button);
      if (locked || this.lockFailed) {
        if (e.button === 0) this.press(e.shiftKey ? 'heavy' : 'light');
        if (e.button === 1) this.press('lock');
      }
    });
    on('mouseup', (e) => this.buttons.delete(e.button));
    on('mousemove', (e) => {
      if (!this.active || input.touchActive) return;
      if (document.pointerLockElement === canvas || (this.lockFailed && this.buttons.size)) {
        this.lookX += e.movementX * SOULS.camera.mouse;
        this.lookY += e.movementY * SOULS.camera.mouse;
      }
    });
    const menu = (e: Event) => e.preventDefault();
    canvas.addEventListener('contextmenu', menu);
    this.off.push(() => canvas.removeEventListener('contextmenu', menu));
    const wasLocked = () => {
      if (document.pointerLockElement) {
        this.held = this.lockWorks = true;
        return;
      }
      // Esc отпускает мышь — ставим паузу (если отпустили сами, held уже снят)
      if (this.held && this.active) this.press('pause');
      this.held = false;
    };
    document.addEventListener('pointerlockchange', wasLocked);
    this.off.push(() => document.removeEventListener('pointerlockchange', wasLocked));
    // открытый рот — действие рядом или кувырок
    let alive = true;
    tracker.onConfirm(() => {
      if (alive && this.active) {
        this.press('interact');
        this.press('roll');
      }
    });
    this.off.push(() => (alive = false));
  }

  detach() {
    this.active = false;
    this.off.forEach((f) => f());
    this.off = [];
    this.release();
    this.free();
  }

  grab() {
    if (!this.canvas || input.touchActive || input.faceActive || this.lockFailed) return;
    try {
      const p = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      p?.catch?.(() => (this.lockFailed = !this.lockWorks));
    } catch {
      this.lockFailed = true;
    }
  }

  free() {
    this.held = false;
    if (document.pointerLockElement) document.exitPointerLock();
  }

  /** Включить/выключить (меню, катсцены). Очередь команд очищается */
  setActive(on: boolean) {
    this.active = on;
    this.since = performance.now();
    this.release();
    if (!on) this.free();
  }

  private release() {
    this.codes.clear();
    this.buttons.clear();
    this.touchHold.clear();
    this.queue.clear();
    this.lookX = this.lookY = 0;
  }

  press(a: Action) {
    this.queue.set(a, performance.now());
  }

  /** Команда нажата недавно? «Буфер» прощает раннее нажатие */
  take(a: Action, bufferMs = 260): boolean {
    const t = this.queue.get(a);
    if (t === undefined) return false;
    if (performance.now() - t > bufferMs) {
      this.queue.delete(a);
      return false;
    }
    this.queue.delete(a);
    return true;
  }

  peek(a: Action, bufferMs = 260) {
    const t = this.queue.get(a);
    return t !== undefined && performance.now() - t <= bufferMs;
  }

  touch(a: Action | 'block' | 'sprint', down: boolean) {
    this.device = 'touch';
    if (down) {
      this.touchHold.add(a);
      if (a !== 'block' && a !== 'sprint') this.press(a);
    } else this.touchHold.delete(a);
  }

  touchLook(dx: number, dy: number) {
    this.lookX += dx * SOULS.camera.touch;
    this.lookY += dy * SOULS.camera.touch;
  }

  move() {
    const m = this.padMove;
    if (m.x || m.y) return m;
    return input.move();
  }

  get block() {
    return this.codes.has('KeyC') || this.buttons.has(2) || this.touchHold.has('block') || !!this.pad[4];
  }

  get sprint() {
    return this.codes.has('ShiftLeft') || this.codes.has('ShiftRight') || this.touchHold.has('sprint') || !!this.pad[10];
  }

  /** Держит ли игрок тяжёлый удар (заряд) */
  get heavyHeld() {
    return this.codes.has('KeyK') || (this.buttons.has(0) && this.codes.has('ShiftLeft')) || this.touchHold.has('heavy') || !!this.pad[7];
  }

  get face() {
    return input.faceActive;
  }

  /** Автобой: камера, касания или настройка «авто-атака» */
  get auto() {
    return input.faceActive;
  }

  /** Опрос геймпада и поворот камеры за кадр */
  look(dt: number): { x: number; y: number } {
    const g = Array.from(navigator.getGamepads?.() ?? []).find((p) => p?.connected);
    this.padMove = { x: 0, y: 0 };
    if (g) {
      const dz = (v: number) => (Math.abs(v) < 0.17 ? 0 : v);
      const mx = dz(g.axes[0] ?? 0), my = dz(g.axes[1] ?? 0);
      const l = Math.max(1, Math.hypot(mx, my));
      this.padMove = { x: mx / l, y: my / l };
      this.lookX += dz(g.axes[2] ?? 0) * SOULS.camera.pad * dt;
      this.lookY += dz(g.axes[3] ?? 0) * SOULS.camera.pad * 0.7 * dt;
      g.buttons.forEach((b, i) => {
        if (b.pressed && !this.pad[i]) {
          this.device = 'pad';
          if (this.active && PAD[i]) this.press(PAD[i]);
        }
        this.pad[i] = b.pressed;
      });
    } else this.pad.length = 0;
    if (input.faceActive) this.device = 'face';
    else if (input.touchActive) this.device = 'touch';
    // стрелки влево/вправо не заняты камерой: они ходят (как в 2D-режиме)
    const r = { x: this.lookX, y: this.lookY };
    this.lookX = this.lookY = 0;
    return r;
  }
}

export const soulsInput = new SoulsInput();
