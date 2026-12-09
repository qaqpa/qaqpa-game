// Пиксельные частицы поверх фона катсцены: угольки (ущелье) и пылинки (степь, юрта).
// Рисуются на маленьком холсте (как фон, 384×216) и растягиваются без сглаживания — дёшево и в стиле пиксель-арта.
type Mode = 'embers' | 'dust';

interface P {
  x: number; y: number; vx: number; vy: number; life: number; max: number; big: boolean;
}

const W = 384, H = 216;

export class Particles {
  private ctx: CanvasRenderingContext2D;
  private ps: P[] = [];
  private mode: Mode | null = null;
  private raf = 0;
  private last = performance.now();

  constructor(canvas: HTMLCanvasElement) {
    canvas.width = W;
    canvas.height = H;
    this.ctx = canvas.getContext('2d')!;
  }

  start(mode: Mode) {
    this.mode = mode;
    this.ps = [];
    if (!this.raf) this.raf = requestAnimationFrame(this.tick);
  }

  stop() {
    this.mode = null;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.ctx.clearRect(0, 0, W, H);
  }

  private spawn(): P {
    if (this.mode === 'embers')
      return { x: Math.random() * W, y: H + 2, vx: (Math.random() - 0.5) * 8, vy: -10 - Math.random() * 18, life: 0, max: 4 + Math.random() * 4, big: Math.random() < 0.3 };
    return { x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 3, vy: -1 + Math.random() * 2.5, life: 0, max: 6 + Math.random() * 6, big: Math.random() < 0.2 };
  }

  private tick = () => {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, W, H);
    const target = this.mode === 'embers' ? 40 : 34;
    while (this.mode && this.ps.length < target) this.ps.push(this.spawn());
    this.ps = this.ps.filter((p) => {
      p.life += dt;
      p.x += (p.vx + Math.sin(p.life * 2) * 3) * dt;
      p.y += p.vy * dt;
      const k = Math.sin((p.life / p.max) * Math.PI);
      ctx.globalAlpha = Math.max(0, k);
      ctx.fillStyle = this.mode === 'embers' ? (p.big ? '#ffb347' : '#ff7a2a') : '#fff2c8';
      const s = p.big ? 2 : 1;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), s, s);
      return p.life < p.max && p.y > -4;
    });
    ctx.globalAlpha = 1;
    this.raf = requestAnimationFrame(this.tick);
  };
}
