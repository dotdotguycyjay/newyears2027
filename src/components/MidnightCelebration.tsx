import React, { useEffect, useRef } from 'react';

interface MidnightCelebrationProps {
  visible: boolean;
  onContinue: () => void;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  hue: 'gold' | 'champagne' | 'white';
  twinkleOffset: number;
}

export const MidnightCelebration: React.FC<MidnightCelebrationProps> = ({
  visible,
  onContinue,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!visible) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const sparks: Spark[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const spawnSpark = (burst = false) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const roll = Math.random();
      const hue: Spark['hue'] = roll > 0.45 ? 'gold' : roll > 0.16 ? 'champagne' : 'white';

      if (burst) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.2 + Math.random() * 4.5;
        sparks.push({
          x: w * 0.5 + (Math.random() - 0.5) * 40,
          y: h * 0.48 + (Math.random() - 0.5) * 20,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.2,
          life: 0,
          maxLife: 1.8 + Math.random() * 2.4,
          size: 0.9 + Math.random() * 2.1,
          hue,
          twinkleOffset: Math.random() * Math.PI * 2,
        });
      } else {
        sparks.push({
          x: Math.random() * w,
          y: h + 10 + Math.random() * 40,
          vx: (Math.random() - 0.5) * 0.7,
          vy: -(0.7 + Math.random() * 1.9),
          life: 0,
          maxLife: 3.5 + Math.random() * 4.5,
          size: 0.8 + Math.random() * 2.2,
          hue,
          twinkleOffset: Math.random() * Math.PI * 2,
        });
      }
    };

    resize();
    window.addEventListener('resize', resize);

    // Subtle initial champagne-gold spark bloom
    for (let i = 0; i < 85; i++) spawnSpark(true);
    for (let i = 0; i < 45; i++) {
      spawnSpark(false);
      sparks[sparks.length - 1].y = Math.random() * window.innerHeight;
    }

    let lastTime = performance.now();
    const render = (now: number) => {
      const dt = Math.min((now - lastTime) * 0.001, 0.05);
      lastTime = now;
      const w = window.innerWidth;
      const h = window.innerHeight;

      ctx.clearRect(0, 0, w, h);

      // Gentle ambient golden core bloom behind typography
      const bloom = ctx.createRadialGradient(w * 0.5, h * 0.48, 10, w * 0.5, h * 0.48, Math.max(w, h) * 0.46);
      bloom.addColorStop(0, 'rgba(245, 158, 11, 0.16)');
      bloom.addColorStop(0.45, 'rgba(217, 119, 6, 0.06)');
      bloom.addColorStop(1, 'rgba(8, 8, 9, 0)');
      ctx.fillStyle = bloom;
      ctx.fillRect(0, 0, w, h);

      if (sparks.length < 130 && Math.random() < 0.7) {
        spawnSpark(false);
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        s.x += s.vx + Math.sin(now * 0.0015 + s.twinkleOffset) * 0.16;
        s.y += s.vy;
        s.vx *= 0.988;
        // Very light upward buoyancy for floating embers
        s.vy -= 0.004;

        const progress = s.life / s.maxLife;
        const fade = progress < 0.15 ? progress / 0.15 : 1 - (progress - 0.15) / 0.85;
        const twinkle = 0.72 + 0.28 * Math.sin(now * 0.008 + s.twinkleOffset);
        const alpha = fade * twinkle * 0.9;

        const color =
          s.hue === 'gold' ? `rgba(245, 158, 11, ${alpha})` :
          s.hue === 'champagne' ? `rgba(253, 230, 138, ${alpha})` :
          `rgba(255, 255, 255, ${alpha * 0.85})`;

        // Subtle ember trail
        ctx.strokeStyle = color;
        ctx.lineWidth = s.size * 0.7;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - s.vx * 2.2, s.y - s.vy * 2.2);
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#080809]/88 backdrop-blur-[2px] cursor-pointer"
      onClick={onContinue}
      role="dialog"
      aria-label="Happy New Year 2027"
    >
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true" />

      <div className="relative z-10 flex flex-col items-center text-center px-8 max-w-5xl animate-midnight-rise">
        <div className="w-20 h-px bg-[#F59E0B] mb-10" aria-hidden="true" />

        <p className="font-sans text-xs md:text-sm tracking-[0.42em] text-[#F59E0B] uppercase mb-5">
          January 1, 2027 · 00:00:00
        </p>

        <h1 className="font-display text-5xl sm:text-7xl lg:text-[7.2rem] font-medium leading-[0.95] tracking-[-0.02em] text-[#F8F7F4] tv-clock-shadow text-balance">
          Happy New Year
        </h1>

        <p className="font-mono text-6xl sm:text-8xl lg:text-[8.5rem] font-light tracking-[0.14em] text-[#F59E0B] mt-3 tabular-nums tv-clock-shadow">
          2027
        </p>

        <div className="w-20 h-px bg-white/25 my-9" aria-hidden="true" />

        <p className="font-sans text-sm md:text-base tracking-[0.22em] text-white/75 uppercase">
          Transitioning to 2027 Preview
        </p>

        <p className="font-sans text-xs text-white/45 tracking-widest mt-6">
          Press Space or click anywhere to continue
        </p>
      </div>
    </div>
  );
};
