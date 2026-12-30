// Звуки 3D-режима: всё синтезируется. Шум заранее готовится один раз, чтобы не создавать буферы в бою.
import { audio, sfxBus } from '../audio/engine';
import { sfx } from '../audio/sfx';

let noiseBuf: AudioBuffer | null = null;
function noise(ac: AudioContext) {
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

/** Шум с фильтром, частота которого скользит от f0 к f1 */
function hiss(dur: number, vol: number, f0: number, f1: number, q = 1, type: BiquadFilterType = 'bandpass', attack = 0.01, delay = 0) {
  const ac = audio(), t = ac.currentTime + delay;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise(ac);
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(sfxBus!);
  s.start(t, Math.random());
  s.stop(t + dur + 0.05);
}

function tone(f0: number, f1: number, dur: number, vol: number, type: OscillatorType = 'sine', delay = 0, attack = 0.004) {
  const ac = audio(), t = ac.currentTime + delay;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(sfxBus!);
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** Звон стали: несколько негармоничных обертонов */
function clang(base: number, vol: number, dur: number) {
  const k = 0.94 + Math.random() * 0.12;
  [1, 1.53, 2.27, 2.91, 4.13].forEach((m, i) => tone(base * m * k, base * m * k * 0.985, dur / (1 + i * 0.35), vol / (1 + i * 0.7), i % 2 ? 'triangle' : 'sine'));
  hiss(0.05, vol * 1.4, 5200, 3000, 0.8, 'highpass', 0.002);
}

const near = (d: number) => Math.max(0, 1 - d / 22);

export const snd = {
  swing(k = 1, dist = 0) {
    hiss(0.26 / k ** 0.5, 0.34 * near(dist), 500 * k, 2100 * k, 1.4, 'bandpass', 0.07);
  },
  hit() {
    tone(150, 48, 0.16, 0.5);
    hiss(0.11, 0.5, 1500, 380, 0.7, 'lowpass', 0.002);
    clang(1250, 0.05, 0.22);
  },
  crit() {
    tone(105, 34, 0.5, 0.75);
    hiss(0.35, 0.6, 2300, 200, 0.6, 'lowpass', 0.002);
    clang(880, 0.14, 0.7);
  },
  block() {
    clang(690, 0.13, 0.35);
    tone(170, 70, 0.14, 0.4, 'triangle');
  },
  parry() {
    clang(1480, 0.2, 1.1);
    tone(80, 40, 0.3, 0.5);
  },
  guardBreak() {
    clang(420, 0.2, 0.8);
    tone(90, 35, 0.5, 0.6);
  },
  hurt() {
    tone(190, 95, 0.22, 0.22, 'sawtooth');
    hiss(0.2, 0.2, 900, 400, 1.5);
  },
  roll() {
    hiss(0.42, 0.26, 420, 180, 0.7, 'lowpass', 0.08);
    hiss(0.12, 0.12, 2400, 1500, 0.6, 'bandpass', 0.02, 0.2);
  },
  step(heavy: boolean, k = 1) {
    hiss(0.09, heavy ? 0.13 : 0.08, 700 * k, 240 * k, 0.8, 'lowpass', 0.004);
    if (k < 1) tone(70, 36, 0.16, 0.35);
  },
  slam() {
    tone(82, 26, 0.75, 0.95);
    hiss(0.6, 0.6, 900, 90, 0.5, 'lowpass', 0.003);
  },
  glint(danger = false) {
    tone(danger ? 520 : 1900, danger ? 330 : 2500, 0.24, danger ? 0.12 : 0.05, danger ? 'sawtooth' : 'sine');
  },
  bow() {
    tone(240, 90, 0.13, 0.22, 'triangle');
    hiss(0.3, 0.18, 2800, 900, 1.2, 'bandpass', 0.01, 0.03);
  },
  heal() {
    [392, 523, 659].forEach((f, i) => tone(f, f * 1.003, 0.8, 0.07, 'sine', i * 0.09, 0.05));
  },
  alert() {
    tone(210, 165, 0.2, 0.09, 'sawtooth');
  },
  effort(k = 1) {
    tone(140 * k, 90 * k, 0.24, 0.13, 'sawtooth');
    hiss(0.24, 0.1, 700 * k, 420 * k, 2);
  },
  roar() {
    tone(105, 52, 1.5, 0.3, 'sawtooth', 0, 0.12);
    tone(111, 50, 1.5, 0.22, 'sawtooth', 0, 0.15);
    hiss(1.5, 0.35, 420, 200, 1.6, 'bandpass', 0.15);
  },
  /** Боевой рог */
  horn() {
    tone(147, 146, 1.5, 0.12, 'sawtooth', 0, 0.22);
    tone(220, 219, 1.5, 0.08, 'sawtooth', 0, 0.26);
  },
  fall() {
    tone(95, 40, 0.3, 0.4, 'sine', 0.35);
    hiss(0.3, 0.3, 520, 150, 0.6, 'lowpass', 0.01, 0.34);
  },
  /** Костёр зажжён, эпоха открыта */
  bell() {
    [220, 330, 440, 554, 660].forEach((f, i) => tone(f, f, 2.6 - i * 0.3, 0.11 / (1 + i * 0.4), 'sine', i * 0.05, 0.02));
  },
  death() {
    [196, 147, 98].forEach((f, i) => tone(f, f * 0.97, 2.6, 0.2, 'triangle', i * 0.32, 0.12));
  },
  ruh() {
    tone(740, 990, 0.35, 0.05);
  },
  ui: () => sfx.ui(),
};

/** Фон местности: ветер и огонь. Возвращает «выключатель» */
export function ambience(o: { wind: number; fire: number; pitch: number; rain?: number }) {
  const ac = audio();
  const out = ac.createGain();
  out.gain.value = 0;
  out.gain.linearRampToValueAtTime(1, ac.currentTime + 2);
  out.connect(sfxBus!);
  const loop = (freq: number, q: number, vol: number, lfo: number, depth: number) => {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
    s.buffer = noise(ac);
    s.loop = true;
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    g.gain.value = vol;
    l.frequency.value = lfo;
    lg.gain.value = freq * depth;
    l.connect(lg).connect(f.frequency);
    s.connect(f).connect(g).connect(out);
    s.start();
    l.start();
    return () => {
      s.stop();
      l.stop();
    };
  };
  const stops = [loop(330 * o.pitch, 1.1, 0.16 * o.wind, 0.09, 0.45), loop(900 * o.pitch, 3.5, 0.035 * o.wind, 0.13, 0.4)];
  if (o.rain) stops.push(loop(2600, 0.5, 0.075 * o.rain, 0.21, 0.08), loop(5200, 0.7, 0.03 * o.rain, 0.37, 0.05));
  if (o.fire) stops.push(loop(170, 0.8, 0.14 * o.fire, 0.7, 0.2));
  const crackle = window.setInterval(() => {
    if (o.fire && Math.random() < 0.55 * o.fire && ac.state === 'running') hiss(0.03, 0.05 + Math.random() * 0.07, 2500 + Math.random() * 3000, 1800, 2, 'bandpass', 0.001);
  }, 130);
  return () => {
    clearInterval(crackle);
    out.gain.cancelScheduledValues(ac.currentTime);
    out.gain.linearRampToValueAtTime(0, ac.currentTime + 0.6);
    setTimeout(() => {
      stops.forEach((s) => s());
      out.disconnect();
    }, 800);
  };
}
