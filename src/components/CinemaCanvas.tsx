import React, { useEffect, useRef, useState } from 'react';
import { CinemaSceneId } from '../data/facts';

interface CinemaCanvasProps {
  sceneId: CinemaSceneId;
  active: boolean;
}

interface Particle {
  x: number;
  y: number;
  size: number;
  speedX: number;
  speedY: number;
  alpha: number;
  phase: number;
  layer: number;
  colorType: number;
}

interface Building {
  x: number;
  w: number;
  h: number;
  layer: number;
  hasSpire: boolean;
  spireH: number;
  stepped: boolean;
  beacon: boolean;
  windows: Array<{ rx: number; ry: number; rw: number; rh: number; warm: number; phase: number; on: boolean }>;
}

interface LightningBolt {
  points: Array<{ x: number; y: number }>;
  branches: Array<Array<{ x: number; y: number }>>;
  life: number;
  maxLife: number;
  intensity: number;
}

// Deterministic seeded PRNG for consistent architectural silhouettes
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createSceneData(sceneId: CinemaSceneId) {
  const rand = mulberry32(
    sceneId === 'doomsday' ? 101 :
    sceneId === 'spiderman' ? 202 :
    sceneId === 'mario' ? 303 :
    sceneId === 'dune' ? 404 : 505
  );

  const particles: Particle[] = [];
  const count =
    sceneId === 'mario' ? 260 :
    sceneId === 'spiderman' ? 165 :
    sceneId === 'doomsday' ? 120 :
    sceneId === 'dune' ? 140 : 110;

  for (let i = 0; i < count; i++) {
    particles.push({
      x: rand(),
      y: rand(),
      size: 0.6 + rand() * 2.4,
      speedX: (rand() - 0.5) * 0.02,
      speedY: (rand() - 0.5) * 0.02,
      alpha: 0.15 + rand() * 0.75,
      phase: rand() * Math.PI * 2,
      layer: Math.floor(rand() * 3),
      colorType: rand(),
    });
  }

  const buildings: Building[] = [];
  if (sceneId === 'spiderman') {
    const layers = [
      { count: 28, minH: 0.24, maxH: 0.56, minW: 0.032, maxW: 0.068, layer: 0 },
      { count: 20, minH: 0.18, maxH: 0.68, minW: 0.042, maxW: 0.082, layer: 1 },
      { count: 12, minH: 0.15, maxH: 0.46, minW: 0.055, maxW: 0.115, layer: 2 },
    ];
    for (const cfg of layers) {
      let cx = -0.04;
      while (cx < 1.06) {
        const w = cfg.minW + rand() * (cfg.maxW - cfg.minW);
        const h = cfg.minH + rand() * (cfg.maxH - cfg.minH);
        const hasSpire = rand() > 0.62 && h > 0.36;
        const spireH = hasSpire ? 0.05 + rand() * 0.11 : 0;
        const stepped = rand() > 0.48;
        const beacon = hasSpire && rand() > 0.3;
        const windows: Building['windows'] = [];
        const cols = Math.max(3, Math.floor((w * 100) / (cfg.layer === 0 ? 1.1 : 1.3)));
        const rows = Math.max(6, Math.floor((h * 100) / (cfg.layer === 0 ? 2.1 : 2.5)));
        for (let r = 1; r < rows - 1; r++) {
          const litRowBias = rand() > 0.35;
          for (let c = 0; c < cols; c++) {
            if (rand() < (litRowBias ? 0.26 : 0.09)) {
              windows.push({
                rx: (c + 0.25) / cols,
                ry: (r + 0.22) / rows,
                rw: 0.48 / cols,
                rh: 0.38 / rows,
                warm: rand(),
                phase: rand() * Math.PI * 2,
                on: true,
              });
            }
          }
        }
        buildings.push({ x: cx, w, h, layer: cfg.layer, hasSpire, spireH, stepped, beacon, windows });
        cx += w * (0.72 + rand() * 0.36);
      }
    }
  }

  return {
    particles,
    buildings,
    bolts: [] as LightningBolt[],
    nextBoltTime: 0.6,
    odysseyFlash: 0,
    odysseyFlashX: 0.5,
    nextOdysseyFlash: 2.2,
    rand,
  };
}

function generateRiftBolt(w: number, h: number, rand: () => number): LightningBolt {
  // Diagonal incursion seam from (0.18w, 0.92h) to (0.86w, 0.08h)
  const startT = 0.08 + rand() * 0.25;
  const endT = startT + 0.38 + rand() * 0.32;
  const sx = w * (0.15 + startT * 0.72);
  const sy = h * (0.94 - startT * 0.86);
  const ex = w * (0.15 + endT * 0.72);
  const ey = h * (0.94 - endT * 0.86);

  const segments = 14;
  const points: Array<{ x: number; y: number }> = [];
  const branches: Array<Array<{ x: number; y: number }>> = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const jitter = i === 0 || i === segments ? 0 : (rand() - 0.5) * Math.min(w, h) * 0.085;
    points.push({
      x: sx + (ex - sx) * t + jitter,
      y: sy + (ey - sy) * t + jitter * 0.75,
    });
    if (i > 2 && i < segments - 2 && rand() > 0.68) {
      const bLen = 3 + Math.floor(rand() * 4);
      const branch: Array<{ x: number; y: number }> = [{ ...points[i] }];
      let bx = points[i].x;
      let by = points[i].y;
      const angle = (rand() > 0.5 ? -1 : 1) * (0.5 + rand() * 1.1) - Math.PI * 0.25;
      for (let b = 1; b <= bLen; b++) {
        const step = Math.min(w, h) * (0.02 + rand() * 0.032);
        bx += Math.cos(angle + (rand() - 0.5) * 0.9) * step;
        by += Math.sin(angle + (rand() - 0.5) * 0.9) * step;
        branch.push({ x: bx, y: by });
      }
      branches.push(branch);
    }
  }

  return {
    points,
    branches,
    life: 0,
    maxLife: 0.25 + rand() * 0.45,
    intensity: 0.55 + rand() * 0.45,
  };
}

function renderDoomsday(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  data: ReturnType<typeof createSceneData>
) {
  // Deep smoky obsidian void
  const sky = ctx.createRadialGradient(w * 0.52, h * 0.48, 0, w * 0.52, h * 0.48, Math.max(w, h) * 0.85);
  sky.addColorStop(0, '#2a120a');
  sky.addColorStop(0.32, '#140c0b');
  sky.addColorStop(0.68, '#0a090c');
  sky.addColorStop(1, '#060608');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle distant stars
  for (let i = 0; i < 65; i++) {
    const p = data.particles[i % data.particles.length];
    const twinkle = 0.25 + 0.35 * Math.sin(t * 0.7 + p.phase);
    ctx.fillStyle = `rgba(255, 240, 215, ${twinkle * 0.35})`;
    ctx.fillRect(p.x * w, p.y * h * 0.75, 1.3, 1.3);
  }

  // Slow ominous approach drift
  const drift = Math.sin(t * 0.14) * Math.min(w, h) * 0.012;

  // Atmospheric rift bloom behind the planets
  ctx.save();
  ctx.translate(w * 0.51, h * 0.51);
  ctx.rotate(-0.68);
  const pulse = 0.92 + Math.sin(t * 1.15) * 0.08;
  const riftGlow = ctx.createRadialGradient(0, 0, 4, 0, 0, w * 0.48 * pulse);
  riftGlow.addColorStop(0, 'rgba(254, 215, 110, 0.55)');
  riftGlow.addColorStop(0.18, 'rgba(245, 158, 11, 0.34)');
  riftGlow.addColorStop(0.45, 'rgba(153, 27, 27, 0.22)');
  riftGlow.addColorStop(1, 'rgba(8, 8, 9, 0)');
  ctx.scale(1.6, 0.36);
  ctx.fillStyle = riftGlow;
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.48 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Upper-left colliding planet
  const r1 = Math.max(w, h) * 0.54;
  const c1x = w * 0.16 + drift;
  const c1y = h * 0.14 + drift * 0.5;
  ctx.save();
  const p1Grad = ctx.createRadialGradient(
    c1x + r1 * 0.58,
    c1y + r1 * 0.55,
    r1 * 0.08,
    c1x,
    c1y,
    r1 * 1.08
  );
  p1Grad.addColorStop(0, '#4f2c14');
  p1Grad.addColorStop(0.28, '#1b1414');
  p1Grad.addColorStop(0.75, '#0b0b0e');
  p1Grad.addColorStop(1, '#060608');
  ctx.beginPath();
  ctx.arc(c1x, c1y, r1, 0, Math.PI * 2);
  ctx.fillStyle = p1Grad;
  ctx.fill();

  // Upper planet molten rim
  ctx.lineWidth = Math.max(3, w * 0.005);
  const rim1 = ctx.createRadialGradient(c1x + r1 * 0.65, c1y + r1 * 0.65, r1 * 0.05, c1x + r1 * 0.65, c1y + r1 * 0.65, r1 * 0.9);
  rim1.addColorStop(0, 'rgba(252, 211, 77, 0.95)');
  rim1.addColorStop(0.35, 'rgba(245, 158, 11, 0.55)');
  rim1.addColorStop(0.7, 'rgba(185, 28, 28, 0.18)');
  rim1.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.strokeStyle = rim1;
  ctx.stroke();

  // Subtle shadowed continent bands inside upper planet
  ctx.clip();
  for (let i = 0; i < 6; i++) {
    const bx = c1x - r1 * 0.3 + i * r1 * 0.22;
    const by = c1y + r1 * 0.35 + Math.sin(i * 1.9 + t * 0.06) * r1 * 0.08;
    const fog = ctx.createRadialGradient(bx, by, 10, bx, by, r1 * 0.42);
    fog.addColorStop(0, 'rgba(217, 119, 6, 0.08)');
    fog.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = fog;
    ctx.beginPath();
    ctx.arc(bx, by, r1 * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Lower-right colliding planet
  const r2 = Math.max(w, h) * 0.58;
  const c2x = w * 0.87 - drift;
  const c2y = h * 0.92 - drift * 0.5;
  ctx.save();
  const p2Grad = ctx.createRadialGradient(
    c2x - r2 * 0.55,
    c2y - r2 * 0.58,
    r2 * 0.06,
    c2x,
    c2y,
    r2 * 1.05
  );
  p2Grad.addColorStop(0, '#691b14');
  p2Grad.addColorStop(0.24, '#241010');
  p2Grad.addColorStop(0.68, '#0c090b');
  p2Grad.addColorStop(1, '#060608');
  ctx.beginPath();
  ctx.arc(c2x, c2y, r2, 0, Math.PI * 2);
  ctx.fillStyle = p2Grad;
  ctx.fill();

  // Lower planet crimson-gold atmospheric rim
  ctx.lineWidth = Math.max(3, w * 0.0055);
  const rim2 = ctx.createRadialGradient(c2x - r2 * 0.65, c2y - r2 * 0.65, r2 * 0.04, c2x - r2 * 0.65, c2y - r2 * 0.65, r2 * 0.92);
  rim2.addColorStop(0, 'rgba(255, 226, 138, 0.95)');
  rim2.addColorStop(0.32, 'rgba(220, 38, 38, 0.58)');
  rim2.addColorStop(0.7, 'rgba(127, 29, 29, 0.2)');
  rim2.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.strokeStyle = rim2;
  ctx.stroke();
  ctx.restore();

  // Core incandescent incursion fracture line
  ctx.save();
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.35)';
  ctx.lineWidth = 2;
  ctx.shadowColor = '#F59E0B';
  ctx.shadowBlur = 24;
  ctx.beginPath();
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const x = w * (0.14 + f * 0.74);
    const y = h * (0.94 - f * 0.88) + Math.sin(f * 14 + t * 2.2) * 8;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();

  // Procedural rift lightning arcs
  if (t > data.nextBoltTime) {
    data.bolts.push(generateRiftBolt(w, h, data.rand));
    data.nextBoltTime = t + 0.35 + data.rand() * 1.4;
  }

  for (let i = data.bolts.length - 1; i >= 0; i--) {
    const bolt = data.bolts[i];
    bolt.life += 0.016;
    if (bolt.life >= bolt.maxLife) {
      data.bolts.splice(i, 1);
      continue;
    }
    const lifeRatio = 1 - bolt.life / bolt.maxLife;
    const flicker = 0.65 + 0.35 * Math.sin(bolt.life * 75);
    const a = lifeRatio * flicker * bolt.intensity;

    const strokePoly = (pts: Array<{ x: number; y: number }>, lw: number, color: string) => {
      if (pts.length < 2) return;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let j = 1; j < pts.length; j++) ctx.lineTo(pts[j].x, pts[j].y);
      ctx.lineWidth = lw;
      ctx.strokeStyle = color;
      ctx.stroke();
    };

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    strokePoly(bolt.points, 8, `rgba(185, 28, 28, ${a * 0.25})`);
    strokePoly(bolt.points, 3.8, `rgba(245, 158, 11, ${a * 0.6})`);
    strokePoly(bolt.points, 1.4, `rgba(255, 250, 224, ${a * 0.95})`);
    for (const branch of bolt.branches) {
      strokePoly(branch, 2.2, `rgba(245, 158, 11, ${a * 0.38})`);
      strokePoly(branch, 0.9, `rgba(254, 243, 199, ${a * 0.72})`);
    }
    ctx.restore();
  }

  // Drifting golden ash and ember motes
  for (const p of data.particles) {
    const speed = 0.014 + p.layer * 0.012;
    const px = ((p.x + t * speed * 0.28 + Math.sin(t * 0.5 + p.phase) * 0.015) % 1.1 + 1.1) % 1.1 - 0.05;
    const py = ((p.y - t * speed) % 1.1 + 1.1) % 1.1 - 0.05;
    const alpha = p.alpha * (0.35 + 0.45 * Math.sin(t * 1.4 + p.phase));
    if (p.colorType > 0.32) {
      ctx.fillStyle = `rgba(245, 178, 60, ${alpha * 0.72})`;
    } else {
      ctx.fillStyle = `rgba(220, 90, 58, ${alpha * 0.58})`;
    }
    ctx.beginPath();
    ctx.arc(px * w, py * h, p.size * (0.65 + p.layer * 0.35), 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderSpiderman(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  data: ReturnType<typeof createSceneData>
) {
  // Rainy nocturnal Manhattan atmosphere — slate, charcoal, warm sodium-amber street glow
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#07080d');
  sky.addColorStop(0.45, '#0f121a');
  sky.addColorStop(0.76, '#1e1b18');
  sky.addColorStop(1, '#261b12');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle city ambient sodium glow pooling along the skyline horizon
  const haze = ctx.createRadialGradient(w * 0.5, h * 0.88, 20, w * 0.5, h * 0.85, w * 0.7);
  haze.addColorStop(0, 'rgba(245, 158, 11, 0.22)');
  haze.addColorStop(0.45, 'rgba(180, 110, 40, 0.09)');
  haze.addColorStop(1, 'rgba(8, 8, 9, 0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, w, h);

  // High hazy moon glow veiled behind clouds
  const moonGlow = ctx.createRadialGradient(w * 0.74, h * 0.22, 2, w * 0.74, h * 0.22, Math.min(w, h) * 0.3);
  moonGlow.addColorStop(0, 'rgba(240, 236, 224, 0.16)');
  moonGlow.addColorStop(0.4, 'rgba(160, 165, 180, 0.05)');
  moonGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = moonGlow;
  ctx.fillRect(0, 0, w, h);

  // Draw 3 skyscraper depth layers
  const layerColors = ['#101218', '#0b0c10', '#070709'];
  for (let layer = 0; layer < 3; layer++) {
    const parallax = Math.sin(t * 0.08) * (layer + 1) * 4;
    const baseY = h + 2;
    const layerBuildings = data.buildings.filter((b) => b.layer === layer);

    for (const b of layerBuildings) {
      const bx = b.x * w + parallax;
      const bw = b.w * w;
      const bh = b.h * h;
      const by = baseY - bh;

      ctx.fillStyle = layerColors[layer];
      ctx.fillRect(bx, by, bw, bh);

      // Subtle architectural rim light on one edge
      ctx.fillStyle = `rgba(245, 190, 110, ${layer === 0 ? 0.05 : 0.035})`;
      ctx.fillRect(bx, by, 1.2, bh);

      if (b.stepped) {
        ctx.fillStyle = layerColors[layer];
        ctx.fillRect(bx + bw * 0.14, by - bh * 0.08, bw * 0.72, bh * 0.08 + 2);
      }

      if (b.hasSpire) {
        const spTop = by - (b.stepped ? bh * 0.08 : 0) - b.spireH * h;
        ctx.strokeStyle = layerColors[layer];
        ctx.lineWidth = layer === 0 ? 2 : 3;
        ctx.beginPath();
        ctx.moveTo(bx + bw * 0.5, by);
        ctx.lineTo(bx + bw * 0.5, spTop);
        ctx.stroke();

        if (b.beacon) {
          const blink = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(t * 1.8 + b.x * 19)), 6);
          ctx.fillStyle = `rgba(239, 68, 68, ${blink * 0.8})`;
          ctx.beginPath();
          ctx.arc(bx + bw * 0.5, spTop, layer === 0 ? 1.8 : 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Warm lit office/apartment windows
      const alphaScale = layer === 0 ? 0.34 : layer === 1 ? 0.56 : 0.42;
      for (const win of b.windows) {
        const flicker = 0.78 + 0.22 * Math.sin(t * 0.4 + win.phase);
        const alpha = alphaScale * flicker;
        if (win.warm > 0.38) {
          ctx.fillStyle = `rgba(251, 191, 90, ${alpha})`;
        } else if (win.warm > 0.12) {
          ctx.fillStyle = `rgba(248, 240, 222, ${alpha * 0.75})`;
        } else {
          ctx.fillStyle = `rgba(205, 165, 115, ${alpha * 0.6})`;
        }
        ctx.fillRect(
          bx + win.rx * bw,
          by + win.ry * bh,
          Math.max(1.5, win.rw * bw),
          Math.max(1.2, win.rh * bh)
        );
      }
    }

    // Subtle rain mist between layers
    if (layer === 0) {
      const mist = ctx.createLinearGradient(0, h * 0.55, 0, h);
      mist.addColorStop(0, 'rgba(18, 20, 26, 0)');
      mist.addColorStop(1, 'rgba(38, 29, 20, 0.26)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, h * 0.55, w, h * 0.45);
    }
  }

  // Soft out-of-focus warm amber street bokeh
  for (let i = 0; i < 26; i++) {
    const p = data.particles[i];
    const bx = ((p.x + Math.sin(t * 0.08 + p.phase) * 0.015) % 1) * w;
    const by = (0.68 + p.y * 0.3 + Math.cos(t * 0.11 + p.phase) * 0.01) * h;
    const radius = 14 + p.size * 22;
    const pulse = 0.05 + 0.04 * Math.sin(t * 0.65 + p.phase);
    const orb = ctx.createRadialGradient(bx, by, 1, bx, by, radius);
    if (p.colorType > 0.3) {
      orb.addColorStop(0, `rgba(245, 168, 52, ${pulse * 1.4})`);
      orb.addColorStop(0.55, `rgba(245, 158, 11, ${pulse * 0.45})`);
      orb.addColorStop(1, 'rgba(245, 158, 11, 0)');
    } else {
      orb.addColorStop(0, `rgba(255, 244, 214, ${pulse * 1.15})`);
      orb.addColorStop(1, 'rgba(255, 244, 214, 0)');
    }
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(bx, by, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Slanted shimmering rainfall
  ctx.save();
  ctx.lineWidth = 1;
  for (let i = 26; i < data.particles.length; i++) {
    const p = data.particles[i];
    const speed = 0.62 + p.layer * 0.32;
    const ry = ((p.y + t * speed) % 1.18) - 0.09;
    const rx = ((p.x - t * speed * 0.18) % 1.2 + 1.2) % 1.2 - 0.1;
    const len = (18 + p.layer * 14) * (0.7 + p.size * 0.25);
    ctx.strokeStyle = `rgba(225, 224, 220, ${0.06 + p.layer * 0.055})`;
    ctx.beginPath();
    ctx.moveTo(rx * w, ry * h);
    ctx.lineTo(rx * w - len * 0.19, ry * h + len);
    ctx.stroke();
  }
  ctx.restore();
}

function renderMarioCosmos(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  data: ReturnType<typeof createSceneData>
) {
  // Deep refined matte cosmos (no neon purple/cyan — obsidian, deep slate, bronze-gold dust)
  const bg = ctx.createRadialGradient(w * 0.62, h * 0.42, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.88);
  bg.addColorStop(0, '#17161e');
  bg.addColorStop(0.38, '#0c0d14');
  bg.addColorStop(0.75, '#07080c');
  bg.addColorStop(1, '#050507');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle sweeping golden-slate nebula band
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.rotate(-0.32);
  for (let i = 0; i < 6; i++) {
    const nx = (i - 2.5) * w * 0.19 + Math.sin(t * 0.05 + i) * 18;
    const ny = Math.cos(i * 1.4 + t * 0.04) * h * 0.08;
    const nr = Math.max(w, h) * (0.24 + (i % 2) * 0.08);
    const neb = ctx.createRadialGradient(nx, ny, 4, nx, ny, nr);
    if (i % 2 === 0) {
      neb.addColorStop(0, 'rgba(217, 148, 52, 0.11)');
      neb.addColorStop(0.45, 'rgba(130, 88, 36, 0.04)');
      neb.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else {
      neb.addColorStop(0, 'rgba(148, 163, 184, 0.09)');
      neb.addColorStop(0.5, 'rgba(51, 65, 85, 0.04)');
      neb.addColorStop(1, 'rgba(0, 0, 0, 0)');
    }
    ctx.fillStyle = neb;
    ctx.beginPath();
    ctx.arc(nx, ny, nr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Deep parallax starfield
  for (const p of data.particles) {
    const drift = (p.layer + 1) * 0.0022;
    const sx = (((p.x - t * drift) % 1) + 1) % 1;
    const sy = p.y;
    const twinkle = 0.45 + 0.55 * Math.sin(t * (0.9 + p.layer * 0.5) + p.phase);
    const r = p.size * (p.layer === 2 ? 0.85 : 0.45);
    const alpha = p.alpha * twinkle * (p.layer === 2 ? 0.92 : 0.58);

    const col =
      p.colorType > 0.65 ? `rgba(255, 224, 160, ${alpha})` :
      p.colorType > 0.25 ? `rgba(248, 247, 244, ${alpha})` :
      `rgba(203, 213, 225, ${alpha})`;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(sx * w, sy * h, r, 0, Math.PI * 2);
    ctx.fill();

    // Subtle 4-point flare on brightest hero stars
    if (p.layer === 2 && p.size > 2.65) {
      const fl = 6 + twinkle * 6;
      ctx.strokeStyle = `rgba(255, 244, 218, ${alpha * 0.45})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(sx * w - fl, sy * h);
      ctx.lineTo(sx * w + fl, sy * h);
      ctx.moveTo(sx * w, sy * h - fl);
      ctx.lineTo(sx * w, sy * h + fl);
      ctx.stroke();
    }
  }

  // Distant ringed planet with crescent solar rim-lighting
  const px = w * 0.72 + Math.sin(t * 0.06) * 14;
  const py = h * 0.38 + Math.cos(t * 0.05) * 8;
  const pr = Math.min(w, h) * 0.165;
  const ringTilt = -0.34;

  // Back half of planetary rings
  const drawRings = (front: boolean) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ringTilt);
    ctx.scale(1, 0.28);
    ctx.beginPath();
    if (front) {
      ctx.arc(0, 0, pr * 2.15, 0, Math.PI, false);
      ctx.arc(0, 0, pr * 1.42, Math.PI, 0, true);
    } else {
      ctx.arc(0, 0, pr * 2.15, Math.PI, Math.PI * 2, false);
      ctx.arc(0, 0, pr * 1.42, Math.PI * 2, Math.PI, true);
    }
    ctx.closePath();
    const rg = ctx.createRadialGradient(0, 0, pr * 1.38, 0, 0, pr * 2.2);
    rg.addColorStop(0, 'rgba(245, 208, 128, 0.04)');
    rg.addColorStop(0.25, 'rgba(245, 208, 128, 0.28)');
    rg.addColorStop(0.45, 'rgba(180, 155, 118, 0.09)');
    rg.addColorStop(0.65, 'rgba(248, 240, 214, 0.34)');
    rg.addColorStop(0.88, 'rgba(217, 155, 65, 0.16)');
    rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rg;
    ctx.fill();
    ctx.restore();
  };

  drawRings(false);

  // Planet body
  ctx.save();
  ctx.beginPath();
  ctx.arc(px, py, pr, 0, Math.PI * 2);
  const pg = ctx.createRadialGradient(px - pr * 0.55, py - pr * 0.38, pr * 0.06, px + pr * 0.12, py + pr * 0.1, pr * 1.15);
  pg.addColorStop(0, '#ebd3a7');
  pg.addColorStop(0.24, '#a67b45');
  pg.addColorStop(0.55, '#3b302a');
  pg.addColorStop(0.84, '#111014');
  pg.addColorStop(1, '#08080b');
  ctx.fillStyle = pg;
  ctx.fill();

  // Subtle horizontal atmospheric bands clipped to sphere
  ctx.clip();
  for (let i = -3; i <= 3; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 226, 175, 0.055)' : 'rgba(20, 16, 18, 0.14)';
    ctx.fillRect(px - pr, py + i * pr * 0.22, pr * 2, pr * 0.11);
  }
  ctx.restore();

  // Warm rim halo
  const halo = ctx.createRadialGradient(px - pr * 0.45, py - pr * 0.3, pr * 0.55, px, py, pr * 1.38);
  halo.addColorStop(0, 'rgba(252, 211, 77, 0.14)');
  halo.addColorStop(0.65, 'rgba(245, 158, 11, 0.06)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(px, py, pr * 1.38, 0, Math.PI * 2);
  ctx.fill();

  drawRings(true);

  // Small distant orbiting moon
  const moonAngle = t * 0.09 + 1.4;
  const mx = w * 0.22 + Math.cos(moonAngle) * 16;
  const my = h * 0.26 + Math.sin(moonAngle) * 8;
  const mr = Math.min(w, h) * 0.028;
  const mg = ctx.createRadialGradient(mx - mr * 0.45, my - mr * 0.35, 1, mx, my, mr);
  mg.addColorStop(0, '#f5ebda');
  mg.addColorStop(0.45, '#7c746a');
  mg.addColorStop(1, '#121216');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fill();
}

function renderDune(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  data: ReturnType<typeof createSceneData>
) {
  // Deep Arrakis twilight sky — burnt umber & antique amber horizon
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.78);
  sky.addColorStop(0, '#0a0807');
  sky.addColorStop(0.32, '#1d140c');
  sky.addColorStop(0.66, '#4a2f15');
  sky.addColorStop(0.88, '#966126');
  sky.addColorStop(1, '#c78a3d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Broad atmospheric desert sun-afterglow at horizon
  const glow = ctx.createRadialGradient(w * 0.56, h * 0.64, 20, w * 0.56, h * 0.64, w * 0.62);
  glow.addColorStop(0, 'rgba(252, 211, 77, 0.34)');
  glow.addColorStop(0.35, 'rgba(217, 119, 6, 0.2)');
  glow.addColorStop(1, 'rgba(10, 8, 7, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Twin Moons of Arrakis
  const drawMoon = (cx: number, cy: number, r: number, phaseOffset: number, opacity: number) => {
    ctx.save();
    ctx.globalAlpha = opacity;
    const mh = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r * 2.2);
    mh.addColorStop(0, 'rgba(252, 220, 150, 0.22)');
    mh.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = mh;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    const mg = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
    mg.addColorStop(0, '#f7e5be');
    mg.addColorStop(0.62, '#c89b5e');
    mg.addColorStop(1, '#5a3a1a');
    ctx.fillStyle = mg;
    ctx.fill();

    // Soft terminator shadow for dramatic crescent/gibbous depth
    ctx.clip();
    ctx.fillStyle = 'rgba(22, 14, 9, 0.78)';
    ctx.beginPath();
    ctx.arc(cx + r * phaseOffset, cy - r * 0.14, r * 0.96, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawMoon(w * 0.68, h * 0.27, Math.min(w, h) * 0.088, 0.66, 0.88);
  drawMoon(w * 0.79, h * 0.36, Math.min(w, h) * 0.036, 0.54, 0.72);

  // Subtle layered drifting spice mist bands along horizon
  const drawMist = (yRatio: number, alpha: number, speed: number) => {
    const my = h * yRatio;
    const mg = ctx.createLinearGradient(0, my - 55, 0, my + 55);
    mg.addColorStop(0, 'rgba(217, 155, 65, 0)');
    mg.addColorStop(0.5, `rgba(228, 172, 92, ${alpha})`);
    mg.addColorStop(1, 'rgba(217, 155, 65, 0)');
    ctx.fillStyle = mg;
    ctx.fillRect(0, my - 55, w, 110);
    // Subtle undulating veil patch
    const px = ((t * speed) % (w * 1.4)) - w * 0.2;
    const pg = ctx.createRadialGradient(px, my, 10, px, my, w * 0.28);
    pg.addColorStop(0, `rgba(252, 211, 130, ${alpha * 1.1})`);
    pg.addColorStop(1, 'rgba(252, 211, 130, 0)');
    ctx.fillStyle = pg;
    ctx.fillRect(0, my - 90, w, 180);
  };

  // Sculpted desert dune layers
  const dunes = [
    { baseY: 0.63, amp: 0.048, freq: 2.3, phase: 0.4, speed: 0.008, top: '#6d471d', bot: '#2b1a0c', rim: 'rgba(252, 211, 120, 0.28)' },
    { baseY: 0.71, amp: 0.062, freq: 1.9, phase: 2.1, speed: 0.012, top: '#533414', bot: '#1e1209', rim: 'rgba(245, 176, 65, 0.32)' },
    { baseY: 0.80, amp: 0.072, freq: 1.6, phase: 4.0, speed: 0.016, top: '#35200e', bot: '#120b06', rim: 'rgba(245, 158, 11, 0.36)' },
    { baseY: 0.90, amp: 0.065, freq: 2.1, phase: 1.1, speed: 0.02, top: '#1a1008', bot: '#080605', rim: 'rgba(217, 135, 38, 0.24)' },
  ];

  dunes.forEach((d, idx) => {
    if (idx === 1) drawMist(0.66, 0.08, 14);
    if (idx === 2) drawMist(0.75, 0.065, 22);

    ctx.beginPath();
    ctx.moveTo(0, h);
    const steps = 64;
    const pts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const x = f * w;
      const wave =
        Math.sin(f * Math.PI * d.freq + d.phase + t * d.speed) * 0.65 +
        Math.sin(f * Math.PI * d.freq * 2.1 - d.phase * 0.7) * 0.35;
      const y = h * d.baseY + wave * h * d.amp;
      pts.push({ x, y });
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, h * (d.baseY - d.amp), 0, h);
    grad.addColorStop(0, d.top);
    grad.addColorStop(1, d.bot);
    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle sunlit ridge line
    ctx.beginPath();
    pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.strokeStyle = d.rim;
    ctx.lineWidth = idx === 2 ? 1.8 : 1.1;
    ctx.stroke();
  });

  // Drifting golden spice dust motes blowing across the dunes
  for (const p of data.particles) {
    const speedX = 0.032 + p.layer * 0.025;
    const px = ((p.x + t * speedX) % 1.1) - 0.05;
    const py = 0.36 + p.y * 0.62 + Math.sin(t * 0.7 + p.phase) * 0.015;
    const alpha = p.alpha * (0.28 + 0.35 * Math.sin(t * 1.1 + p.phase));
    ctx.fillStyle = `rgba(248, 200, 112, ${alpha * 0.55})`;
    ctx.beginPath();
    ctx.arc(px * w, py * h, p.size * (0.45 + p.layer * 0.2), 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderOdyssey(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  data: ReturnType<typeof createSceneData>
) {
  // Distant storm sheet-lightning pulse
  if (t > data.nextOdysseyFlash) {
    data.odysseyFlash = 0.85 + data.rand() * 0.15;
    data.odysseyFlashX = 0.22 + data.rand() * 0.56;
    data.nextOdysseyFlash = t + 3.8 + data.rand() * 5.2;
  }
  data.odysseyFlash *= 0.915;
  const flash = data.odysseyFlash > 0.03 ? data.odysseyFlash : 0;

  // Brooding night Mediterranean storm sky
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.65);
  sky.addColorStop(0, '#07080c');
  sky.addColorStop(0.55, '#11161e');
  sky.addColorStop(1, '#1f262e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Restrained distant storm illumination behind cloud ridges
  if (flash > 0) {
    const fl = ctx.createRadialGradient(
      w * data.odysseyFlashX,
      h * 0.38,
      10,
      w * data.odysseyFlashX,
      h * 0.38,
      w * 0.48
    );
    fl.addColorStop(0, `rgba(255, 244, 214, ${flash * 0.34})`);
    fl.addColorStop(0.45, `rgba(203, 213, 225, ${flash * 0.14})`);
    fl.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = fl;
    ctx.fillRect(0, 0, w, h * 0.72);
  }

  // Rolling heavy storm cloud banks
  for (let i = 0; i < 9; i++) {
    const cx = (((i * 0.18 + t * 0.008 * (i % 2 === 0 ? 1 : 0.65)) % 1.4) - 0.2) * w;
    const cy = h * (0.14 + (i % 3) * 0.11);
    const cr = w * (0.18 + (i % 3) * 0.055);
    const cg = ctx.createRadialGradient(cx, cy + cr * 0.28, cr * 0.1, cx, cy, cr);
    const lit = flash * Math.max(0, 1 - Math.abs(cx / w - data.odysseyFlashX) * 2.2);
    cg.addColorStop(0, `rgba(${28 + lit * 95}, ${32 + lit * 90}, ${40 + lit * 82}, 0.72)`);
    cg.addColorStop(0.6, 'rgba(14, 17, 23, 0.5)');
    cg.addColorStop(1, 'rgba(8, 10, 14, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Storm horizon glow seam
  const hGlow = ctx.createLinearGradient(0, h * 0.52, 0, h * 0.64);
  hGlow.addColorStop(0, 'rgba(203, 213, 225, 0)');
  hGlow.addColorStop(0.5, `rgba(218, 210, 192, ${0.09 + flash * 0.22})`);
  hGlow.addColorStop(1, 'rgba(203, 213, 225, 0)');
  ctx.fillStyle = hGlow;
  ctx.fillRect(0, h * 0.52, w, h * 0.12);

  // Dark sea base below horizon
  const seaBase = ctx.createLinearGradient(0, h * 0.57, 0, h);
  seaBase.addColorStop(0, '#10141a');
  seaBase.addColorStop(0.5, '#090b0f');
  seaBase.addColorStop(1, '#050608');
  ctx.fillStyle = seaBase;
  ctx.fillRect(0, h * 0.57, w, h * 0.43);

  // Layered rolling tempestuous ocean swells
  const waves = [
    { y: 0.60, amp: 9, freq: 0.008, speed: 0.9, fill: '#12171f', crest: 0.22 },
    { y: 0.67, amp: 14, freq: 0.0068, speed: 1.25, fill: '#0e1218', crest: 0.28 },
    { y: 0.75, amp: 20, freq: 0.0055, speed: 1.55, fill: '#0b0e13', crest: 0.34 },
    { y: 0.84, amp: 27, freq: 0.0045, speed: 1.9, fill: '#080a0e', crest: 0.38 },
    { y: 0.94, amp: 34, freq: 0.0038, speed: 2.25, fill: '#060709', crest: 0.26 },
  ];

  waves.forEach((wv, idx) => {
    const pts: Array<{ x: number; y: number }> = [];
    const step = Math.max(18, Math.floor(w / 60));
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + step; x += step) {
      const y =
        h * wv.y +
        Math.sin(x * wv.freq + t * wv.speed + idx * 1.4) * wv.amp +
        Math.sin(x * wv.freq * 2.15 - t * wv.speed * 0.65) * (wv.amp * 0.38) +
        Math.cos(x * wv.freq * 0.5 + t * 0.5) * (wv.amp * 0.22);
      pts.push({ x, y });
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = wv.fill;
    ctx.fill();

    // Crisp moonlight & lightning rim on wave crests
    ctx.beginPath();
    pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    const crestAlpha = wv.crest + flash * 0.36;
    ctx.strokeStyle = `rgba(226, 224, 212, ${crestAlpha * 0.5})`;
    ctx.lineWidth = idx > 2 ? 1.8 : 1.1;
    ctx.stroke();

    // Faint sea spray sheen above crests
    if (idx >= 1) {
      ctx.strokeStyle = `rgba(245, 208, 128, ${0.04 + flash * 0.14})`;
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  });

  // Diagonal nocturnal rain veil across the Mediterranean
  ctx.save();
  ctx.lineWidth = 1;
  for (const p of data.particles) {
    const speed = 0.72 + p.layer * 0.35;
    const ry = ((p.y + t * speed) % 1.2) - 0.1;
    const rx = ((p.x - t * speed * 0.28) % 1.25 + 1.25) % 1.25 - 0.1;
    const len = 20 + p.layer * 14;
    ctx.strokeStyle = `rgba(226, 232, 240, ${0.07 + flash * 0.12 + p.layer * 0.035})`;
    ctx.beginPath();
    ctx.moveTo(rx * w, ry * h);
    ctx.lineTo(rx * w - len * 0.28, ry * h + len);
    ctx.stroke();
  }
  ctx.restore();
}

const SingleSceneCanvas: React.FC<{ sceneId: CinemaSceneId; visible: boolean }> = ({ sceneId, visible }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dataRef = useRef<ReturnType<typeof createSceneData> | null>(null);

  useEffect(() => {
    dataRef.current = createSceneData(sceneId);
  }, [sceneId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const startTime = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = window.innerWidth;
      const height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const draw = (now: number) => {
      const t = (now - startTime) * 0.001;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const data = dataRef.current;
      if (data) {
        if (sceneId === 'doomsday') renderDoomsday(ctx, w, h, t, data);
        else if (sceneId === 'spiderman') renderSpiderman(ctx, w, h, t, data);
        else if (sceneId === 'mario') renderMarioCosmos(ctx, w, h, t, data);
        else if (sceneId === 'dune') renderDune(ctx, w, h, t, data);
        else renderOdyssey(ctx, w, h, t, data);
      }
      if (visible) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [sceneId, visible]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full block"
      aria-hidden="true"
    />
  );
};

export const CinemaCanvas: React.FC<CinemaCanvasProps> = ({ sceneId, active }) => {
  const [slots, setSlots] = useState<Array<{ id: CinemaSceneId; key: number; fadingOut: boolean }>>([
    { id: sceneId, key: 0, fadingOut: false },
  ]);
  const counterRef = useRef(1);

  useEffect(() => {
    setSlots((prev) => {
      const current = prev[prev.length - 1];
      if (current && current.id === sceneId) return prev;
      const nextKey = counterRef.current++;
      return [
        { ...current, fadingOut: true },
        { id: sceneId, key: nextKey, fadingOut: false },
      ];
    });

    const timer = window.setTimeout(() => {
      setSlots((prev) => prev.filter((s) => !s.fadingOut));
    }, 2400);

    return () => window.clearTimeout(timer);
  }, [sceneId]);

  if (!active) return null;

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#080809]">
      {slots.map((slot) => (
        <div
          key={slot.key}
          className={`absolute inset-0 transition-opacity duration-[2200ms] ease-in-out ${
            slot.fadingOut ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <SingleSceneCanvas sceneId={slot.id} visible={active} />
        </div>
      ))}
    </div>
  );
};
