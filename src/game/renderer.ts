import type {
  ActivePowerUps,
  CharacterId,
  EnemyEntity,
  PickupEntity,
  PooledAfterimage,
  PooledBullet,
  PooledFloatingText,
  PooledParticle,
  PooledShockwave,
} from './types';
import { ARENA_HEIGHT, ARENA_PADDING, ARENA_WIDTH, CHARACTERS } from './rules';
import type { ObjectPool } from './pools';

export interface RenderState {
  time: number;
  width: number;
  height: number;
  cameraX: number;
  cameraY: number;
  shakeOffsetX: number;
  shakeOffsetY: number;
  isMenuTour: boolean;
  player: {
    x: number;
    y: number;
    angle: number;
    radius: number;
    hp: number;
    maxHp: number;
    characterId: CharacterId;
    invulnTimer: number;
    hitFlash: number;
    dashCooldownRatio: number;
    recoil: number;
    walkPhase: number;
    alive: boolean;
  };
  aimX: number;
  aimY: number;
  showCrosshair: boolean;
  activePowerUps: ActivePowerUps;
  enemies: EnemyEntity[];
  pickups: PickupEntity[];
  bullets: ObjectPool<PooledBullet>;
  particles: ObjectPool<PooledParticle>;
  floatingTexts: ObjectPool<PooledFloatingText>;
  afterimages: ObjectPool<PooledAfterimage>;
  shockwaves: ObjectPool<PooledShockwave>;
  ambientDrones: Array<{ x: number; y: number; angle: number; color: string; radius: number }>;
  slowMoIntensity: number;
}

/**
 * High-performance Canvas2D cyberpunk renderer.
 * Uses pre-baked offscreen radial glow sprites + additive blending so bloom
 * stays crisp and locked at 60fps without expensive per-draw shadowBlur.
 */
export class ArenaRenderer {
  private glowSprites = new Map<string, HTMLCanvasElement>();
  private cachedBgGrad: CanvasGradient | null = null;
  private cachedBgW = 0;
  private cachedBgH = 0;

  private getGlowSprite(color: string): HTMLCanvasElement {
    const existing = this.glowSprites.get(color);
    if (existing) return existing;

    const size = 96;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const g = off.getContext('2d');
    if (g) {
      const half = size / 2;
      const grad = g.createRadialGradient(half, half, 2, half, half, half);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.22, color);
      grad.addColorStop(0.55, this.hexToRgba(color, 0.28));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, size, size);
    }
    this.glowSprites.set(color, off);
    return off;
  }

  private hexToRgba(hex: string, alpha: number): string {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return `rgba(0, 240, 255, ${alpha})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  private drawGlowStamp(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    color: string,
    alpha = 0.7
  ): void {
    const sprite = this.getGlowSprite(color);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
  }

  public render(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const { width, height, cameraX, cameraY, shakeOffsetX, shakeOffsetY, time } = state;

    // 1. Deep dark obsidian cyberpunk void
    ctx.fillStyle = '#050711';
    ctx.fillRect(0, 0, width, height);

    // Subtle radial arena vignette illumination (cached per viewport size)
    if (!this.cachedBgGrad || this.cachedBgW !== width || this.cachedBgH !== height) {
      const grad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        40,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.78
      );
      grad.addColorStop(0, 'rgba(12, 24, 52, 0.36)');
      grad.addColorStop(0.65, 'rgba(8, 10, 24, 0.12)');
      grad.addColorStop(1, 'rgba(3, 4, 10, 0.65)');
      this.cachedBgGrad = grad;
      this.cachedBgW = width;
      this.cachedBgH = height;
    }
    ctx.fillStyle = this.cachedBgGrad;
    ctx.fillRect(0, 0, width, height);

    const viewCamX = cameraX + shakeOffsetX;
    const viewCamY = cameraY + shakeOffsetY;

    // 2. Parallax animated grid background (2 depth layers)
    this.drawParallaxGrid(ctx, width, height, viewCamX, viewCamY, time, state.slowMoIntensity);

    // Begin World Space
    ctx.save();
    ctx.translate(width * 0.5 - viewCamX, height * 0.5 - viewCamY);

    // 3. Arena perimeter barrier walls & floor markings
    this.drawArenaBounds(ctx, time);

    // 4. Ambient patrolling drones during menu live world tour
    if (state.isMenuTour) {
      this.drawAmbientDrones(ctx, state.ambientDrones, time);
    }

    // 5. Shockwaves (under entities)
    this.drawShockwaves(ctx, state.shockwaves);

    // 6. Pickups (XP shards + Power-ups)
    this.drawPickups(ctx, state.pickups, time);

    // 7. Dash afterimages
    this.drawAfterimages(ctx, state.afterimages);

    // 8. Enemy telegraphs (laser sightlines / slam rings)
    this.drawEnemyTelegraphs(ctx, state.enemies);

    // 9. Enemies & Boss
    for (let i = 0; i < state.enemies.length; i++) {
      this.drawEnemy(ctx, state.enemies[i], time);
    }

    // 10. Player ship
    if (!state.isMenuTour && state.player.alive) {
      this.drawPlayer(ctx, state.player, state.activePowerUps, time);
    }

    // 11. Pooled bullets with glowing motion trails
    this.drawBullets(ctx, state.bullets);

    // 12. Pooled particles (additive bloom sparks & shards)
    this.drawParticles(ctx, state.particles);

    // 13. Floating damage & pickup numbers
    this.drawFloatingTexts(ctx, state.floatingTexts);

    // 14. Tactical reticle at aim point
    if (!state.isMenuTour && state.showCrosshair && state.player.alive) {
      this.drawCrosshair(ctx, state.aimX, state.aimY, time, state.player.characterId);
    }

    ctx.restore();

    // 15. Screen-space feedback overlays (Slow-Mo rim & Low-HP critical edge vignette)
    if (state.slowMoIntensity > 0.02) {
      ctx.save();
      const slowGrad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        Math.min(width, height) * 0.34,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.72
      );
      slowGrad.addColorStop(0, 'rgba(0, 240, 255, 0)');
      slowGrad.addColorStop(1, `rgba(0, 210, 255, ${0.22 * state.slowMoIntensity})`);
      ctx.fillStyle = slowGrad;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    if (!state.isMenuTour && state.player.alive) {
      const hpRatio = state.player.hp / Math.max(1, state.player.maxHp);
      if (hpRatio <= 0.3) {
        const pulse = 0.55 + 0.45 * Math.sin(time * 7.5);
        const alpha = (1 - hpRatio / 0.3) * 0.32 * pulse;
        const hurtGrad = ctx.createRadialGradient(
          width * 0.5,
          height * 0.5,
          Math.min(width, height) * 0.32,
          width * 0.5,
          height * 0.5,
          Math.max(width, height) * 0.72
        );
        hurtGrad.addColorStop(0, 'rgba(255, 30, 138, 0)');
        hurtGrad.addColorStop(1, `rgba(255, 30, 138, ${alpha.toFixed(3)})`);
        ctx.fillStyle = hurtGrad;
        ctx.fillRect(0, 0, width, height);
      }
    }
  }

  private drawParallaxGrid(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    camX: number,
    camY: number,
    time: number,
    slowMo: number
  ): void {
    // Deep far parallax layer (magenta-tinted macro grid)
    const farStep = 140;
    const farOffsetX = ((-camX * 0.32) % farStep + farStep) % farStep;
    const farOffsetY = ((-camY * 0.32) % farStep + farStep) % farStep;

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 30, 138, 0.065)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = farOffsetX; x < width; x += farStep) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = farOffsetY; y < height; y += farStep) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Midground arena tactical grid (cyan-tinted)
    const nearStep = 70;
    const nearOffsetX = ((-camX * 0.85) % nearStep + nearStep) % nearStep;
    const nearOffsetY = ((-camY * 0.85) % nearStep + nearStep) % nearStep;

    ctx.strokeStyle =
      slowMo > 0.1 ? 'rgba(0, 240, 255, 0.17)' : 'rgba(0, 240, 255, 0.11)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = nearOffsetX; x < width; x += nearStep) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = nearOffsetY; y < height; y += nearStep) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Subtle traveling energy scanline pulse across the grid (allocation-free)
    const pulseY = ((time * 88) % (height + 160)) - 80;
    ctx.fillStyle = 'rgba(0, 240, 255, 0.035)';
    ctx.fillRect(0, pulseY - 26, width, 52);
    ctx.fillStyle = 'rgba(0, 240, 255, 0.12)';
    ctx.fillRect(0, pulseY - 1, width, 2);

    // Subtle intersection nodes on the near grid
    ctx.fillStyle = 'rgba(0, 240, 255, 0.24)';
    for (let x = nearOffsetX; x < width; x += nearStep * 2) {
      for (let y = nearOffsetY; y < height; y += nearStep * 2) {
        ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      }
    }
    ctx.restore();
  }

  private drawArenaBounds(ctx: CanvasRenderingContext2D, time: number): void {
    const pad = ARENA_PADDING;
    const w = ARENA_WIDTH - pad * 2;
    const h = ARENA_HEIGHT - pad * 2;

    // Subtle central arena sector rings
    const cx = ARENA_WIDTH * 0.5;
    const cy = ARENA_HEIGHT * 0.5;
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.12)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 180, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([12, 16]);
    ctx.strokeStyle = 'rgba(255, 30, 138, 0.12)';
    ctx.beginPath();
    ctx.arc(cx, cy, 380, time * 0.12, time * 0.12 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Outer boundary dark danger margin
    ctx.fillStyle = 'rgba(255, 30, 138, 0.04)';
    ctx.fillRect(pad - 60, pad - 60, w + 120, 60);
    ctx.fillRect(pad - 60, pad + h, w + 120, 60);
    ctx.fillRect(pad - 60, pad, 60, h);
    ctx.fillRect(pad + w, pad, 60, h);

    // Glowing arena energy wall
    const wallGlow = 0.65 + 0.25 * Math.sin(time * 3.2);
    ctx.strokeStyle = `rgba(0, 240, 255, ${wallGlow * 0.35})`;
    ctx.lineWidth = 10;
    ctx.strokeRect(pad, pad, w, h);

    ctx.strokeStyle = '#00F0FF';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(pad, pad, w, h);

    // Corner brackets in yellow accent
    const bLen = 46;
    ctx.strokeStyle = '#FFE600';
    ctx.lineWidth = 3.5;
    const corners: Array<[number, number, number, number]> = [
      [pad, pad, 1, 1],
      [pad + w, pad, -1, 1],
      [pad, pad + h, 1, -1],
      [pad + w, pad + h, -1, -1],
    ];
    for (const [x, y, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(x + sx * bLen, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + sy * bLen);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawAmbientDrones(
    ctx: CanvasRenderingContext2D,
    drones: Array<{ x: number; y: number; angle: number; color: string; radius: number }>,
    time: number
  ): void {
    for (const d of drones) {
      this.drawGlowStamp(ctx, d.x, d.y, d.radius * 2.8, d.color, 0.38);
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.angle);
      ctx.strokeStyle = d.color;
      ctx.fillStyle = '#090D1E';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(d.radius * 1.2, 0);
      ctx.lineTo(-d.radius * 0.8, -d.radius * 0.8);
      ctx.lineTo(-d.radius * 0.35, 0);
      ctx.lineTo(-d.radius * 0.8, d.radius * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Engine flicker
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = 0.65 + 0.35 * Math.sin(time * 20 + d.x);
      ctx.beginPath();
      ctx.arc(-d.radius * 0.65, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawShockwaves(
    ctx: CanvasRenderingContext2D,
    pool: ObjectPool<PooledShockwave>
  ): void {
    const items = pool.items;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < items.length; i++) {
      const s = items[i];
      if (!s.active) continue;
      const t = 1 - s.life / s.maxLife;
      const alpha = Math.max(0, 1 - t);
      ctx.strokeStyle = this.hexToRgba(s.color, alpha * 0.85);
      ctx.lineWidth = Math.max(1, s.lineWidth * (1 - t * 0.7));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPickups(
    ctx: CanvasRenderingContext2D,
    pickups: PickupEntity[],
    time: number
  ): void {
    for (let i = 0; i < pickups.length; i++) {
      const p = pickups[i];
      const bob = Math.sin(time * 5.2 + p.bobPhase) * 3;
      const fade = p.life < 2 ? 0.35 + 0.65 * Math.abs(Math.sin(time * 16)) : 1;

      if (p.kind === 'xp') {
        this.drawGlowStamp(ctx, p.x, p.y + bob, 14, '#00F0FF', 0.32 * fade);
        ctx.save();
        ctx.translate(p.x, p.y + bob);
        ctx.rotate(time * 3 + p.bobPhase);
        ctx.globalAlpha = fade;
        ctx.fillStyle = '#00F0FF';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(5, 0);
        ctx.lineTo(0, 6);
        ctx.lineTo(-5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        continue;
      }

      const colorMap: Record<Exclude<PickupEntity['kind'], 'xp'>, string> = {
        shield: '#00F0FF',
        rapidFire: '#FFE600',
        spreadShot: '#FF1E8A',
        slowMo: '#38BDF8',
        bomb: '#FFB800',
      };
      const labelMap: Record<Exclude<PickupEntity['kind'], 'xp'>, string> = {
        shield: 'S',
        rapidFire: 'R',
        spreadShot: 'W',
        slowMo: 'T',
        bomb: 'B',
      };
      const color = colorMap[p.kind];

      this.drawGlowStamp(ctx, p.x, p.y + bob, 32, color, 0.55 * fade);

      ctx.save();
      ctx.translate(p.x, p.y + bob);
      ctx.globalAlpha = fade;

      // Rotating outer hex ring
      ctx.save();
      ctx.rotate(time * 1.8 + p.bobPhase);
      ctx.strokeStyle = color;
      ctx.fillStyle = 'rgba(7, 10, 22, 0.9)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let s = 0; s < 6; s++) {
        const a = (s * Math.PI) / 3;
        const rx = Math.cos(a) * 14;
        const ry = Math.sin(a) * 14;
        if (s === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 11px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelMap[p.kind], 0, 0.5);
      ctx.restore();
    }
  }

  private drawAfterimages(
    ctx: CanvasRenderingContext2D,
    pool: ObjectPool<PooledAfterimage>
  ): void {
    const items = pool.items;
    for (let i = 0; i < items.length; i++) {
      const a = items[i];
      if (!a.active) continue;
      const alpha = (a.life / a.maxLife) * 0.48;
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.angle);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = a.color;
      ctx.fillStyle = this.hexToRgba(a.color, 0.35);
      ctx.lineWidth = 2;
      this.tracePlayerHull(ctx, a.characterId, 17);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawEnemyTelegraphs(ctx: CanvasRenderingContext2D, enemies: EnemyEntity[]): void {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.isDying || e.telegraphRatio <= 0) continue;

      ctx.save();
      if (e.kind === 'dasher' || e.kind === 'shooter') {
        const len = e.kind === 'dasher' ? 380 : 280;
        const color = e.kind === 'dasher' ? '#FFE600' : '#FF1E8A';
        ctx.strokeStyle = this.hexToRgba(color, 0.25 + e.telegraphRatio * 0.65);
        ctx.lineWidth = e.kind === 'dasher' ? 2 + e.telegraphRatio * 3 : 1.5;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(
          e.x + Math.cos(e.telegraphAngle) * len,
          e.y + Math.sin(e.telegraphAngle) * len
        );
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (e.kind === 'brute') {
        const ringR = 128;
        ctx.strokeStyle = this.hexToRgba('#FFE600', 0.35 + e.telegraphRatio * 0.55);
        ctx.fillStyle = this.hexToRgba('#FF1E8A', 0.08 * e.telegraphRatio);
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(e.x, e.y, ringR * e.telegraphRatio, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 230, 0, 0.35)';
        ctx.beginPath();
        ctx.arc(e.x, e.y, ringR, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.kind === 'boss') {
        const ringR = e.radius + 70;
        ctx.strokeStyle = this.hexToRgba('#FFE600', 0.3 + e.telegraphRatio * 0.6);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(e.x, e.y, ringR * (1 - e.telegraphRatio * 0.4), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity, time: number): void {
    const colorMap: Record<EnemyEntity['kind'], string> = {
      chaser: '#FF1E8A',
      shooter: '#D946EF',
      dasher: '#FFE600',
      brute: '#FF5500',
      boss: '#FF1E8A',
    };
    const accent = colorMap[e.kind];
    const isFlashing = e.hitFlash > 0;
    const koScale = e.isDying ? Math.max(0.05, e.koTimer / 0.28) : 1;

    this.drawGlowStamp(
      ctx,
      e.x,
      e.y,
      e.radius * (e.kind === 'boss' ? 2.6 : 2.1),
      isFlashing ? '#FFFFFF' : accent,
      (e.isDying ? 0.35 : 0.45) * koScale
    );

    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.scale(koScale, koScale);
    if (e.isDying) {
      ctx.globalAlpha = koScale;
    }
    ctx.rotate(e.angle);

    const fill = isFlashing ? '#FFFFFF' : '#0B0F22';
    const stroke = isFlashing ? '#FFFFFF' : accent;

    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = e.kind === 'boss' ? 3.5 : 2.4;

    if (e.kind === 'chaser') {
      // Razor diamond arrowhead
      const r = e.radius;
      ctx.beginPath();
      ctx.moveTo(r * 1.25, 0);
      ctx.lineTo(-r * 0.85, -r * 0.88);
      ctx.lineTo(-r * 0.35, 0);
      ctx.lineTo(-r * 0.85, r * 0.88);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isFlashing ? '#FFFFFF' : '#FFE600';
      ctx.beginPath();
      ctx.arc(r * 0.15, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'shooter') {
      // Hexagonal turret drone with forward barrel
      const r = e.radius;
      ctx.beginPath();
      for (let s = 0; s < 6; s++) {
        const a = (s * Math.PI) / 3;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Twin cannon prongs
      ctx.strokeStyle = isFlashing ? '#FFFFFF' : '#00F0FF';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(r * 0.4, -5);
      ctx.lineTo(r * 1.25, -5);
      ctx.moveTo(r * 0.4, 5);
      ctx.lineTo(r * 1.25, 5);
      ctx.stroke();

      ctx.fillStyle = isFlashing ? '#FFFFFF' : '#FF1E8A';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'dasher') {
      // Sleek yellow interceptor needle
      const r = e.radius;
      ctx.beginPath();
      ctx.moveTo(r * 1.55, 0);
      ctx.lineTo(0, -r * 0.72);
      ctx.lineTo(-r * 1.05, -r * 0.35);
      ctx.lineTo(-r * 0.65, 0);
      ctx.lineTo(-r * 1.05, r * 0.35);
      ctx.lineTo(0, r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(r * 1.0, 0);
      ctx.lineTo(-r * 0.35, 0);
      ctx.stroke();
    } else if (e.kind === 'brute') {
      // Heavy armored octagon with glowing inner reactor
      const r = e.radius;
      ctx.beginPath();
      for (let s = 0; s < 8; s++) {
        const a = (s * Math.PI) / 4 + Math.PI / 8;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner armored ring
      ctx.strokeStyle = isFlashing ? '#FFFFFF' : '#FFE600';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = isFlashing ? '#FFFFFF' : '#FF1E8A';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'boss') {
      // Multi-layered cyber dreadnought
      const r = e.radius;
      // Rotating outer weapon ring
      ctx.save();
      ctx.rotate(time * 0.9);
      ctx.strokeStyle = isFlashing ? '#FFFFFF' : '#FFE600';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let s = 0; s < 8; s++) {
        const a = (s * Math.PI) / 4;
        const outer = s % 2 === 0 ? r * 1.16 : r * 0.88;
        const px = Math.cos(a) * outer;
        const py = Math.sin(a) * outer;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Inner hexagonal fortress core
      ctx.save();
      ctx.rotate(-time * 1.3);
      ctx.strokeStyle = isFlashing ? '#FFFFFF' : '#00F0FF';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let s = 0; s < 6; s++) {
        const a = (s * Math.PI) / 3;
        const px = Math.cos(a) * r * 0.64;
        const py = Math.sin(a) * r * 0.64;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // Pulsing core eye
      const corePulse = 0.8 + 0.2 * Math.sin(time * 9);
      ctx.fillStyle = isFlashing ? '#FFFFFF' : '#FF1E8A';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28 * corePulse, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Compact world-space HP bar for damaged non-boss enemies
    if (!e.isDying && e.kind !== 'boss' && e.hp < e.maxHp) {
      const barW = Math.max(24, e.radius * 1.8);
      const barH = 4;
      const bx = e.x - barW * 0.5;
      const by = e.y - e.radius - 11;
      const ratio = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = 'rgba(5, 7, 17, 0.85)';
      ctx.fillRect(bx, by, barW, barH);
      ctx.fillStyle = accent;
      ctx.fillRect(bx, by, barW * ratio, barH);
    }
  }

  private tracePlayerHull(
    ctx: CanvasRenderingContext2D,
    characterId: CharacterId,
    r: number
  ): void {
    ctx.beginPath();
    if (characterId === 'strider') {
      // Sleek forward-swept delta fighter
      ctx.moveTo(r * 1.35, 0);
      ctx.lineTo(-r * 0.2, -r * 0.92);
      ctx.lineTo(-r * 0.95, -r * 0.62);
      ctx.lineTo(-r * 0.5, 0);
      ctx.lineTo(-r * 0.95, r * 0.62);
      ctx.lineTo(-r * 0.2, r * 0.92);
      ctx.closePath();
    } else {
      // Heavy twin-cannon Bastion gunship
      ctx.moveTo(r * 1.15, -r * 0.42);
      ctx.lineTo(r * 1.15, r * 0.42);
      ctx.lineTo(r * 0.2, r * 0.98);
      ctx.lineTo(-r * 0.95, r * 0.78);
      ctx.lineTo(-r * 0.7, 0);
      ctx.lineTo(-r * 0.95, -r * 0.78);
      ctx.lineTo(r * 0.2, -r * 0.98);
      ctx.closePath();
    }
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    player: RenderState['player'],
    powerUps: ActivePowerUps,
    time: number
  ): void {
    const cfg = CHARACTERS[player.characterId];
    const blink = player.invulnTimer > 0 && Math.floor(time * 24) % 2 === 0;
    const isFlash = player.hitFlash > 0;

    // Subtle bloom halo around player
    this.drawGlowStamp(
      ctx,
      player.x,
      player.y,
      player.radius * 2.9,
      isFlash ? '#FFFFFF' : cfg.primaryColor,
      0.52
    );

    // Diegetic subtle dash recharge ring around player when cooling down
    if (player.dashCooldownRatio > 0.01) {
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.38)';
      ctx.lineWidth = 2;
      const start = -Math.PI * 0.5;
      const progress = 1 - player.dashCooldownRatio;
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius + 11, start, start + Math.PI * 2 * progress);
      ctx.stroke();
      ctx.restore();
    }

    // Active Shield hexagonal barrier
    if (powerUps.shield > 0) {
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(time * 1.1);
      ctx.strokeStyle = '#00F0FF';
      ctx.fillStyle = 'rgba(0, 240, 255, 0.1)';
      ctx.lineWidth = 2.2;
      const sr = player.radius + 14;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * sr;
        const py = Math.sin(a) * sr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);
    // Subtle recoil kick + gait pulse
    const recoilOffset = -player.recoil * 4.5;
    const scalePulse = 1 + Math.sin(player.walkPhase) * 0.03;
    ctx.translate(recoilOffset, 0);
    ctx.scale(scalePulse, 2 - scalePulse);

    if (blink) {
      ctx.globalAlpha = 0.55;
    }

    // Thruster flame behind player
    const flameLen = 9 + Math.sin(time * 38) * 3.5;
    ctx.fillStyle = powerUps.rapidFire > 0 ? '#FFE600' : cfg.primaryColor;
    ctx.beginPath();
    ctx.moveTo(-player.radius * 0.65, -4);
    ctx.lineTo(-player.radius * 0.65 - flameLen, 0);
    ctx.lineTo(-player.radius * 0.65, 4);
    ctx.closePath();
    ctx.fill();

    // Ship chassis
    ctx.fillStyle = isFlash ? '#FFFFFF' : '#081022';
    ctx.strokeStyle = isFlash ? '#FFFFFF' : cfg.primaryColor;
    ctx.lineWidth = 2.6;
    this.tracePlayerHull(ctx, player.characterId, player.radius);
    ctx.fill();
    ctx.stroke();

    // Cockpit visor highlight
    ctx.fillStyle = isFlash ? '#FFFFFF' : cfg.secondaryColor;
    ctx.beginPath();
    ctx.moveTo(player.radius * 0.6, 0);
    ctx.lineTo(0, -4.5);
    ctx.lineTo(-3, 0);
    ctx.lineTo(0, 4.5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  private drawBullets(ctx: CanvasRenderingContext2D, pool: ObjectPool<PooledBullet>): void {
    const items = pool.items;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    for (let i = 0; i < items.length; i++) {
      const b = items[i];
      if (!b.active) continue;

      // Glowing trail tail
      const trailX = b.x - b.vx * 0.032;
      const trailY = b.y - b.vy * 0.032;

      ctx.strokeStyle = this.hexToRgba(b.color, 0.45);
      ctx.lineWidth = b.radius * 2.2;
      ctx.beginPath();
      ctx.moveTo(trailX, trailY);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.radius * 1.15;
      ctx.beginPath();
      ctx.moveTo(trailX, trailY);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // Hot white plasma core
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(b.x, b.y, Math.max(2, b.radius * 0.55), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawParticles(
    ctx: CanvasRenderingContext2D,
    pool: ObjectPool<PooledParticle>
  ): void {
    const items = pool.items;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < items.length; i++) {
      const p = items[i];
      if (!p.active) continue;
      const ratio = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = ratio;

      if (p.shape === 'spark') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.2, p.size * 0.65);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        ctx.stroke();
      } else if (p.shape === 'shard') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        const s = p.size * (0.4 + 0.6 * ratio);
        ctx.fillRect(-s, -s * 0.45, s * 2, s * 0.9);
        ctx.restore();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, p.size * ratio), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawFloatingTexts(
    ctx: CanvasRenderingContext2D,
    pool: ObjectPool<PooledFloatingText>
  ): void {
    const items = pool.items;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < items.length; i++) {
      const ft = items[i];
      if (!ft.active) continue;
      const ratio = Math.max(0, ft.life / ft.maxLife);
      const px = Math.round(13 * ft.scale);
      ctx.globalAlpha = Math.min(1, ratio * 1.4);
      ctx.font = `700 ${px}px "JetBrains Mono", monospace`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(5, 7, 17, 0.92)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  private drawCrosshair(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    time: number,
    characterId: CharacterId
  ): void {
    const color = CHARACTERS[characterId].primaryColor;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;

    const r = 11 + Math.sin(time * 8) * 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // 4 tick notches
    const tIn = r - 3;
    const tOut = r + 5;
    ctx.beginPath();
    ctx.moveTo(0, -tOut);
    ctx.lineTo(0, -tIn);
    ctx.moveTo(0, tIn);
    ctx.lineTo(0, tOut);
    ctx.moveTo(-tOut, 0);
    ctx.lineTo(-tIn, 0);
    ctx.moveTo(tIn, 0);
    ctx.lineTo(tOut, 0);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
