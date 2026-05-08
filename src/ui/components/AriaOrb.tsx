import { useEffect, useRef } from "react";

export type AriaOrbMode = "idle" | "listening" | "thinking" | "speaking" | "waking";

interface Particle {
  angle: number;
  orbitR: number;
  size: number;
  speed: number;
  phase: number;
}

const COLOR_TARGETS: Record<AriaOrbMode, [number, number, number]> = {
  idle:      [180, 190, 255],
  listening: [  0, 220, 175],
  thinking:  [155, 105, 255],
  speaking:  [255, 170,  50],
  waking:    [255, 255, 255],
};

const PARTICLE_COUNT = 36;

function makeParticles(): Particle[] {
  return Array.from({ length: PARTICLE_COUNT }, () => ({
    angle:  Math.random() * Math.PI * 2,
    orbitR: 1.4 + Math.random() * 1.3,
    size:   0.6 + Math.random() * 2.6,
    speed:  (0.18 + Math.random() * 0.52) * (Math.random() > 0.5 ? 1 : -1),
    phase:  Math.random() * Math.PI * 2,
  }));
}

export function AriaOrb(props: {
  mode: AriaOrbMode;
  listenLevel?: number;
  speakLevel?: number;
}) {
  const modeRef     = useRef<AriaOrbMode>("idle");
  const listenRef   = useRef(0);
  const speakRef    = useRef(0);
  modeRef.current   = props.mode;
  listenRef.current = props.listenLevel ?? 0;
  speakRef.current  = props.speakLevel  ?? 0;

  const canvasRef    = useRef<HTMLCanvasElement | null>(null);
  const rafRef       = useRef<number | null>(null);
  const startRef     = useRef(performance.now());
  const lastRef      = useRef(performance.now());
  const colorRef     = useRef<[number, number, number]>([180, 190, 255]);
  const particlesRef = useRef<Particle[]>(makeParticles());

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
      const nw = Math.floor(canvas.clientWidth  * dpr);
      const nh = Math.floor(canvas.clientHeight * dpr);
      if (canvas.width === nw && canvas.height === nh) return;
      canvas.width  = nw;
      canvas.height = nh;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const draw = () => {
      const now = performance.now();
      const dt  = Math.min((now - lastRef.current) / 1000, 0.05);
      lastRef.current = now;
      const t = (now - startRef.current) / 1000;

      const mode   = modeRef.current;
      const listen = Math.max(0, Math.min(1, listenRef.current));
      const speak  = Math.max(0, Math.min(1, speakRef.current));

      // Smooth colour lerp
      const target = COLOR_TARGETS[mode];
      const c = colorRef.current;
      for (let i = 0; i < 3; i++) c[i] += (target[i] - c[i]) * 0.05;
      const cr = c[0] | 0, cg = c[1] | 0, cb = c[2] | 0;
      const rgb = `${cr},${cg},${cb}`;

      const w  = canvas.clientWidth;
      const h  = canvas.clientHeight;
      const cx = w / 2;
      const cy = h / 2;
      ctx.clearRect(0, 0, w, h);

      const baseR = Math.min(w, h) * 0.22;
      const amp   = mode === "speaking" ? speak : mode === "listening" ? listen : 0.18;
      const pulse = 1 + (0.05 + 0.10 * amp) * (0.5 + 0.5 * Math.sin(t * 2.1));

      // Halo
      const halo = ctx.createRadialGradient(cx, cy, baseR * 0.3, cx, cy, baseR * 3.4);
      halo.addColorStop(0,    `rgba(${rgb},0.14)`);
      halo.addColorStop(0.35, `rgba(${rgb},0.05)`);
      halo.addColorStop(1,    `rgba(${rgb},0)`);
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      // Particles
      const ptAlpha = mode === "idle"      ? 0.08
                    : mode === "listening" ? 0.30 + listen * 0.50
                    : mode === "speaking"  ? 0.25 + speak  * 0.40
                    : mode === "waking"    ? 0.70
                    :                       0.20;
      const ptSpeed = mode === "thinking" ? 2.1 : mode === "waking" ? 3.0 : 1.0;

      for (const p of particlesRef.current) {
        p.angle += p.speed * dt * ptSpeed;
        const wobble = 1 + 0.13 * Math.sin(t * 1.1 + p.phase);
        const r  = p.orbitR * baseR * wobble;
        const px = cx + Math.cos(p.angle) * r;
        const py = cy + Math.sin(p.angle) * r;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb},${(p.size * 0.15 * ptAlpha).toFixed(3)})`;
        ctx.fill();
      }

      // Orb body
      const g = ctx.createRadialGradient(
        cx - baseR * 0.22, cy - baseR * 0.22, baseR * 0.1,
        cx, cy, baseR * 2.1,
      );
      g.addColorStop(0,    `rgba(${rgb},0.96)`);
      g.addColorStop(0.45, `rgba(${rgb},0.42)`);
      g.addColorStop(1,    `rgba(${rgb},0.04)`);

      const deform = mode === "listening" ? 0.20 * (0.22 + 0.78 * listen) : 0.038;
      const N = 160;
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const a  = (i / N) * Math.PI * 2;
        const w1 = Math.sin(a * 3 + t * 3.2);
        const w2 = Math.sin(a * 7 - t * 2.1);
        const r  = baseR * 1.12 * pulse * (1 + deform * (0.6 * w1 + 0.4 * w2));
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();

      // Speaking ripples
      if (mode === "speaking") {
        for (let k = 0; k < 5; k++) {
          const rk    = (k + 1) / 5;
          const r0    = baseR * (1.08 + rk * 0.62) * pulse;
          const alpha = (0.05 + 0.22 * speak) * (1 - rk) + 0.01;
          ctx.beginPath();
          for (let i = 0; i <= N; i++) {
            const a    = (i / N) * Math.PI * 2;
            const wave = Math.sin(a * (6 + k) + t * (5.5 + k * 0.95));
            const r    = r0 * (1 + (0.03 + 0.09 * speak) * wave);
            const px   = cx + Math.cos(a) * r;
            const py   = cy + Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.strokeStyle = `rgba(${rgb},${alpha.toFixed(3)})`;
          ctx.lineWidth = 1.3;
          ctx.stroke();
        }
      }

      // Thinking: scan ring + rotating dots
      if (mode === "thinking") {
        const ringR = baseR * (1.88 + 0.09 * Math.sin(t * 0.85));
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, t * 0.65, t * 0.65 + Math.PI * 1.4);
        ctx.strokeStyle = `rgba(${rgb},0.24)`;
        ctx.lineWidth = 2;
        ctx.stroke();
        for (let i = 0; i < 3; i++) {
          const a  = t * 1.55 + (i / 3) * Math.PI * 2;
          const r2 = baseR * 1.62;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2, 3.5, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${rgb},0.65)`;
          ctx.fill();
        }
      }

      // Waking: expanding ring burst
      if (mode === "waking") {
        for (let k = 0; k < 3; k++) {
          const phase = ((t * 0.8 + k / 3) % 1);
          const rw    = baseR * (1.1 + phase * 2.2);
          const alpha = (1 - phase) * 0.35;
          ctx.beginPath();
          ctx.arc(cx, cy, rw, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${rgb},${alpha.toFixed(3)})`;
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }

      rafRef.current = requestAnimationFrame(draw);
    };

    rafRef.current = requestAnimationFrame(draw);
    return () => {
      ro.disconnect();
      if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
    };
  }, []);

  // Square canvas – no capsule shape possible
  const size = "min(460px, min(88vw, 46vh))";
  return <canvas ref={canvasRef} style={{ width: size, height: size, display: "block" }} />;
}
