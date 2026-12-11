import type {
  ActivePowerUps,
  AnnouncerMessage,
  BossHudInfo,
  CharacterId,
  DailyChallengeInfo,
  Difficulty,
  EnemyEntity,
  EnemyKind,
  GameMode,
  GamePhase,
  GameSettings,
  HudSnapshot,
  PickupEntity,
  PowerUpKind,
  RunStats,
  TutorialProgress,
  UpgradeOption,
  WavePlan,
} from './types';
import {
  ARENA_HEIGHT,
  ARENA_PADDING,
  ARENA_WIDTH,
  CHARACTERS,
  COMBO_WINDOW_SEC,
  DIFFICULTY_CONFIG,
  MAX_COMBO,
  buildWavePlan,
  circlesOverlap,
  clampToArena,
  computeAccuracy,
  computeKillScore,
  createFinalRunStats,
  evaluateNewAchievements,
  pickEnemyKind,
  rollPowerUpKind,
  rollUpgradeChoices,
  segmentIntersectsCircle,
  xpForNextLevel,
} from './rules';
import { SeededRNG, getDailyChallengeInfo } from './rng';
import {
  createAfterimagePool,
  createBulletPool,
  createFloatingTextPool,
  createParticlePool,
  createShockwavePool,
} from './pools';
import { SoundEngine } from './audio';
import { InputManager } from './input';
import { ArenaRenderer } from './renderer';
import { fetchWaveCommentary } from './announcer';
import { getBestScore } from './storage';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onPhaseChange: (phase: GamePhase) => void;
  onAchievementsUnlocked: (ids: string[]) => void;
  onSettingsChanged?: (settings: GameSettings) => void;
}

/**
 * Core 60fps simulation engine for NEON SIEGE.
 * Decouples simulation & Canvas2D rendering from React state,
 * emitting throttled snapshots for HUD updates.
 */
export class NeonSiegeEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new ArenaRenderer();
  public readonly audio = new SoundEngine();
  public readonly input: InputManager;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastFrameMs = 0;
  private elapsedTime = 0;
  private hudEmitAccum = 0;
  private resizeObserver: ResizeObserver | null = null;
  private boundVisibilityChange: () => void;

  private viewWidth = 1280;
  private viewHeight = 720;
  private dpr = 1;

  // Game & session state
  private phase: GamePhase = 'splash';
  private settings: GameSettings;
  private characterId: CharacterId = 'strider';
  private mode: GameMode = 'standard';
  private dailyInfo: DailyChallengeInfo = getDailyChallengeInfo();
  private rng = new SeededRNG(Date.now());
  private unlockedAchievementSet = new Set<string>();

  // Camera & Juice
  private cameraX = ARENA_WIDTH * 0.5;
  private cameraY = ARENA_HEIGHT * 0.5;
  private shakeTrauma = 0;
  private hitstopTimer = 0;
  private deathDelayTimer = 0;

  // Player state
  private player = {
    x: ARENA_WIDTH * 0.5,
    y: ARENA_HEIGHT * 0.5,
    vx: 0,
    vy: 0,
    angle: 0,
    radius: 17,
    hp: 100,
    maxHp: 100,
    ghostHp: 100,
    speed: 335,
    fireRate: 6.4,
    damage: 20,
    bulletSpeed: 960,
    pierce: 0,
    critChance: 0.06,
    magnetRadius: 155,
    dashCooldownMax: 1.55,
    dashCooldown: 0,
    dashTimer: 0,
    dashDirX: 1,
    dashDirY: 0,
    fireCooldown: 0,
    invulnTimer: 0,
    hitFlash: 0,
    recoil: 0,
    walkPhase: 0,
    alive: true,
  };

  private activePowerUps: ActivePowerUps = {
    shield: 0,
    rapidFire: 0,
    spreadShot: 0,
    slowMo: 0,
  };

  // Wave, scoring, progression
  private wave = 1;
  private wavePlan: WavePlan = buildWavePlan(1, 'normal');
  private enemiesToSpawn = 0;
  private bossPending = false;
  private spawnTimer = 0;
  private waveBreakTimer = 0;
  private waveBanner: string | null = null;
  private waveBannerTimer = 0;
  private bossAlertTimer = 0;

  private score = 0;
  private bestScore = 0;
  private combo = 1;
  private comboTimer = 0;
  private maxCombo = 1;
  private xp = 0;
  private xpToNext = xpForNextLevel(1);
  private level = 1;
  private levelUpChoices: UpgradeOption[] = [];

  private kills = 0;
  private bossesDefeated = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private damageTaken = 0;
  private waveDamageTaken = 0;
  private waveShotsFired = 0;
  private waveShotsHit = 0;
  private usedBomb = false;
  private runDurationSec = 0;
  private finalStats: RunStats | null = null;

  // Interactive tutorial (Wave 1)
  private tutorial: TutorialProgress = {
    active: false,
    moved: false,
    shot: false,
    dashed: false,
    eliminated: false,
    completed: false,
  };
  private tutorialMoveDist = 0;

  // AI Announcer message
  private announcerMsg: AnnouncerMessage | null = null;
  private announcerSeq = 0;

  // Entities & Zero-GC Pools
  private nextEntityId = 1;
  private enemies: EnemyEntity[] = [];
  private pickups: PickupEntity[] = [];
  private bullets = createBulletPool(340);
  private particles = createParticlePool(540);
  private floatingTexts = createFloatingTextPool(64);
  private afterimages = createAfterimagePool(36);
  private shockwaves = createShockwavePool(24);
  private ambientDrones: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    angle: number;
    color: string;
    radius: number;
  }> = [];

  constructor(
    canvas: HTMLCanvasElement,
    initialSettings: GameSettings,
    unlockedAchievements: string[],
    callbacks: EngineCallbacks
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Canvas 2D context unavailable');
    }
    this.ctx = context;
    this.settings = { ...initialSettings };
    this.callbacks = callbacks;
    this.unlockedAchievementSet = new Set(unlockedAchievements);
    this.audio.applySettings(this.settings);

    this.input = new InputManager({
      onTogglePause: () => {
        if (this.phase === 'playing') this.pause();
        else if (this.phase === 'paused') this.resume();
      },
      onToggleMute: () => {
        this.settings = { ...this.settings, muted: !this.settings.muted };
        this.audio.applySettings(this.settings);
        this.callbacks.onSettingsChanged?.(this.settings);
      },
      onStartShortcut: () => {
        if (this.phase === 'splash') {
          this.setPhase('menu');
        } else if (this.phase === 'menu') {
          this.startRun(this.characterId, this.mode);
        }
      },
      onUpgradeShortcut: (index: number) => {
        if (this.phase === 'levelup' && this.levelUpChoices[index]) {
          this.selectUpgrade(this.levelUpChoices[index].id);
        }
      },
      onUserGesture: () => {
        this.audio.unlock();
      },
    });

    this.input.attach(canvas);
    this.initAmbientDrones();
    this.handleResize();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    if (canvas.parentElement) {
      this.resizeObserver.observe(canvas.parentElement);
    }
    window.addEventListener('resize', this.handleWindowResize);

    // Auto-pause cleanly when the user switches browser tabs
    this.boundVisibilityChange = () => {
      this.input.clearHeldInputs();
      if (document.hidden && this.phase === 'playing') {
        this.pause();
      }
    };
    document.addEventListener('visibilitychange', this.boundVisibilityChange);
  }

  private handleWindowResize = () => {
    this.handleResize();
  };

  private dirtyPausedFrame = true;

  private handleResize(): void {
    const parent = this.canvas.parentElement;
    const width = Math.max(320, parent ? parent.clientWidth : window.innerWidth);
    const height = Math.max(240, parent ? parent.clientHeight : window.innerHeight);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.viewWidth = width;
    this.viewHeight = height;
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.dirtyPausedFrame = true;
  }

  private initAmbientDrones(): void {
    this.ambientDrones = [];
    const colors = ['#00F0FF', '#FF1E8A', '#FFE600'];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const speed = 75 + (i % 4) * 28;
      this.ambientDrones.push({
        x: ARENA_WIDTH * 0.5 + Math.cos(a) * (220 + (i % 5) * 140),
        y: ARENA_HEIGHT * 0.5 + Math.sin(a) * (180 + (i % 4) * 120),
        vx: Math.cos(a + 1.1) * speed,
        vy: Math.sin(a + 1.1) * speed,
        angle: a + 1.1,
        color: colors[i % colors.length],
        radius: 11 + (i % 3) * 3,
      });
    }
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastFrameMs = performance.now();
    const tick = (nowMs: number) => {
      const rawDt = (nowMs - this.lastFrameMs) / 1000;
      this.lastFrameMs = nowMs;
      // Clamp dt to <= 0.05s to prevent tunneling on tab switches or hiccups
      const dt = Math.min(0.05, Math.max(0, rawDt));
      this.update(dt);
      if (this.phase === 'paused' || this.phase === 'levelup' || this.phase === 'gameover') {
        if (this.dirtyPausedFrame) {
          this.render();
          this.dirtyPausedFrame = false;
        }
      } else {
        this.dirtyPausedFrame = true;
        this.render();
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.input.detach();
    this.audio.dispose();
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.handleWindowResize);
    document.removeEventListener('visibilitychange', this.boundVisibilityChange);
  }

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    this.audio.applySettings(this.settings);
    this.emitHud();
  }

  public setSelection(characterId: CharacterId, mode: GameMode): void {
    this.characterId = characterId;
    this.mode = mode;
    this.emitHud();
  }

  public setPhase(next: GamePhase): void {
    this.phase = next;
    this.syncBodyState();
    this.callbacks.onPhaseChange(next);
    if (next === 'menu' || next === 'splash') {
      this.audio.setBossIntensity(false);
      this.audio.stopMusic();
    }
    this.emitHud();
  }

  private syncBodyState(): void {
    if (typeof document === 'undefined') return;
    const mapped =
      this.phase === 'splash' || this.phase === 'menu'
        ? 'title'
        : this.phase === 'levelup'
          ? 'paused'
          : this.phase;
    document.body.dataset.state = mapped;
    document.body.dataset.phase = this.phase;
  }

  public startRun(characterId: CharacterId, mode: GameMode): void {
    this.input.clearHeldInputs();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    this.characterId = characterId;
    this.mode = mode;
    this.dailyInfo = getDailyChallengeInfo();
    this.rng = new SeededRNG(
      mode === 'daily' ? this.dailyInfo.seed : (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0
    );

    const cfg = CHARACTERS[characterId];
    this.player = {
      x: ARENA_WIDTH * 0.5,
      y: ARENA_HEIGHT * 0.5,
      vx: 0,
      vy: 0,
      angle: 0,
      radius: 17,
      hp: cfg.maxHp,
      maxHp: cfg.maxHp,
      ghostHp: cfg.maxHp,
      speed: cfg.speed,
      fireRate: cfg.fireRate,
      damage: cfg.damage,
      bulletSpeed: cfg.bulletSpeed,
      pierce: 0,
      critChance: 0.06,
      magnetRadius: 160,
      dashCooldownMax: cfg.dashCooldown,
      dashCooldown: 0,
      dashTimer: 0,
      dashDirX: 1,
      dashDirY: 0,
      fireCooldown: 0,
      invulnTimer: 1.5, // Safe opening spawn protection
      hitFlash: 0,
      recoil: 0,
      walkPhase: 0,
      alive: true,
    };

    this.activePowerUps = {
      shield: 0,
      rapidFire: 0,
      spreadShot: 0,
      slowMo: 0,
    };

    this.enemies = [];
    this.pickups = [];
    this.bullets.clear();
    this.particles.clear();
    this.floatingTexts.clear();
    this.afterimages.clear();
    this.shockwaves.clear();

    this.cameraX = this.player.x;
    this.cameraY = this.player.y;
    this.shakeTrauma = 0;
    this.hitstopTimer = 0;
    this.deathDelayTimer = 0;

    this.score = 0;
    this.bestScore = getBestScore(mode, mode === 'daily' ? this.dailyInfo.dateKey : undefined);
    this.combo = 1;
    this.comboTimer = 0;
    this.maxCombo = 1;
    this.xp = 0;
    this.level = 1;
    this.xpToNext = xpForNextLevel(1);
    this.levelUpChoices = [];
    this.kills = 0;
    this.bossesDefeated = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.damageTaken = 0;
    this.waveDamageTaken = 0;
    this.waveShotsFired = 0;
    this.waveShotsHit = 0;
    this.usedBomb = false;
    this.runDurationSec = 0;
    this.finalStats = null;
    this.announcerMsg = null;

    // Activate concise interactive tutorial during Wave 1
    this.tutorial = {
      active: true,
      moved: false,
      shot: false,
      dashed: false,
      eliminated: false,
      completed: false,
    };
    this.tutorialMoveDist = 0;

    this.beginWave(1);
    this.phase = 'playing';
    this.syncBodyState();
    this.callbacks.onPhaseChange('playing');
    this.audio.setBossIntensity(false);
    this.audio.startMusic();
    this.emitHud();
  }

  public pause(): void {
    if (this.phase !== 'playing') return;
    this.input.clearHeldInputs();
    this.phase = 'paused';
    this.syncBodyState();
    this.callbacks.onPhaseChange('paused');
    this.audio.stopMusic();
    this.emitHud();
  }

  public resume(): void {
    if (this.phase !== 'paused') return;
    this.input.clearHeldInputs();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.phase = 'playing';
    this.syncBodyState();
    this.callbacks.onPhaseChange('playing');
    this.audio.startMusic();
    this.emitHud();
  }

  public returnToMenu(): void {
    this.input.clearHeldInputs();
    this.audio.stopMusic();
    this.audio.setBossIntensity(false);
    this.phase = 'menu';
    this.syncBodyState();
    this.callbacks.onPhaseChange('menu');
    this.emitHud();
  }

  public selectUpgrade(upgradeId: string): void {
    if (this.phase !== 'levelup') return;
    const chosen = this.levelUpChoices.find((u) => u.id === upgradeId);
    if (!chosen) return;

    switch (chosen.id) {
      case 'dmg_amp':
        this.player.damage = Math.round(this.player.damage * 1.22);
        break;
      case 'fire_rate':
        this.player.fireRate = Number((this.player.fireRate * 1.18).toFixed(2));
        break;
      case 'move_speed':
        this.player.speed = Math.round(this.player.speed * 1.14);
        break;
      case 'hull_plate':
        this.player.maxHp += 25;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 30);
        this.player.ghostHp = Math.max(this.player.ghostHp, this.player.hp);
        break;
      case 'phase_cap':
        this.player.dashCooldownMax = Math.max(0.55, this.player.dashCooldownMax * 0.8);
        break;
      case 'crit_optics':
        this.player.critChance = Math.min(0.65, this.player.critChance + 0.12);
        break;
      case 'rail_pierce':
        this.player.pierce += 1;
        break;
      case 'mag_core':
        this.player.magnetRadius = Math.round(this.player.magnetRadius * 1.55);
        this.player.speed = Math.round(this.player.speed * 1.1);
        break;
    }

    this.audio.playPowerUp();
    this.spawnFloatingText(this.player.x, this.player.y - 34, chosen.title.toUpperCase(), '#FFE600', 1.15);
    this.spawnShockwave(this.player.x, this.player.y, 170, '#00F0FF', 4);
    this.levelUpChoices = [];
    this.input.clearHeldInputs();
    this.phase = 'playing';
    this.syncBodyState();
    this.callbacks.onPhaseChange('playing');
    this.emitHud();
  }

  private beginWave(waveNum: number): void {
    this.wave = waveNum;
    this.waveDamageTaken = 0;
    this.waveShotsFired = 0;
    this.waveShotsHit = 0;

    const dailyHp = this.mode === 'daily' ? this.dailyInfo.enemyHpMult : 1;
    const dailySpd = this.mode === 'daily' ? this.dailyInfo.enemySpeedMult : 1;
    this.wavePlan = buildWavePlan(waveNum, this.settings.difficulty, dailyHp, dailySpd);
    this.enemiesToSpawn = this.wavePlan.totalEnemies;
    this.bossPending = this.wavePlan.isBossWave;
    // Slight initial breathing room on wave 1 so player survives opening seconds calmly
    this.spawnTimer = waveNum === 1 ? 1.4 : 0.7;
    this.waveBanner = this.wavePlan.isBossWave
      ? `BOSS WAVE ${String(waveNum).padStart(2, '0')} · ${this.wavePlan.bossName}`
      : `WAVE ${String(waveNum).padStart(2, '0')}`;
    this.waveBannerTimer = 2.4;

    if (this.wavePlan.isBossWave) {
      this.bossAlertTimer = 2.6;
      this.audio.playBossAlert();
      this.audio.setBossIntensity(true);
    } else {
      this.audio.setBossIntensity(false);
    }

    if (waveNum > 1) {
      this.tutorial.active = false;
    }
  }

  private update(dt: number): void {
    this.elapsedTime += dt;

    // Live World Camera Tour on Splash & Main Menu
    if (this.phase === 'splash' || this.phase === 'menu') {
      this.updateAmbientTour(dt);
      return;
    }

    if (this.phase !== 'playing') {
      return;
    }

    // Expire announcer banner cleanly
    if (this.announcerMsg && performance.now() > this.announcerMsg.expiresAt) {
      this.announcerMsg = null;
    }

    // Decay screen shake & visual timers in real dt even during hitstop
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 1.9);
    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);
      if (this.waveBannerTimer === 0) this.waveBanner = null;
    }
    if (this.bossAlertTimer > 0) {
      this.bossAlertTimer = Math.max(0, this.bossAlertTimer - dt);
    }

    // Smooth ghost health bar trailing damage
    if (this.player.ghostHp > this.player.hp) {
      this.player.ghostHp = Math.max(
        this.player.hp,
        this.player.ghostHp - dt * Math.max(32, (this.player.ghostHp - this.player.hp) * 3.5)
      );
    } else {
      this.player.ghostHp = this.player.hp;
    }

    // Brief defeat slow-mo shatter beat before Game Over modal
    if (!this.player.alive) {
      this.deathDelayTimer -= dt;
      this.updateParticlesAndVfx(dt * 0.45);
      if (this.deathDelayTimer <= 0) {
        this.finalizeGameOver();
      }
      return;
    }

    // Hitstop freeze frame on heavy kills/impacts
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateParticlesAndVfx(dt * 0.3);
      return;
    }

    this.runDurationSec += dt;
    this.input.tick(dt);

    // Slow-motion power-up affects enemies and enemy projectiles, keeping player responsive
    const worldTimeScale = this.activePowerUps.slowMo > 0 ? 0.38 : 1;
    const enemyDt = dt * worldTimeScale;

    this.updatePowerUpTimers(dt);
    this.updateComboTimer(dt);
    this.updatePlayer(dt);
    this.updateWaveSpawning(enemyDt);
    this.updateEnemies(enemyDt);
    this.updateBullets(dt, enemyDt);
    this.updatePickups(dt);
    this.updateParticlesAndVfx(dt);
    this.updateCamera(dt);

    // Emit HUD snapshot at ~15Hz (decoupled from 60fps loop)
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.065) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateAmbientTour(dt: number): void {
    // Gentle orbital pan across the cyberpunk grid
    this.cameraX = ARENA_WIDTH * 0.5 + Math.cos(this.elapsedTime * 0.18) * 340;
    this.cameraY = ARENA_HEIGHT * 0.5 + Math.sin(this.elapsedTime * 0.14) * 220;

    for (const d of this.ambientDrones) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.x < ARENA_PADDING + 80 || d.x > ARENA_WIDTH - ARENA_PADDING - 80) d.vx *= -1;
      if (d.y < ARENA_PADDING + 80 || d.y > ARENA_HEIGHT - ARENA_PADDING - 80) d.vy *= -1;
      d.angle = Math.atan2(d.vy, d.vx);
    }

    if (Math.random() < dt * 7) {
      this.spawnParticle(
        this.cameraX + (Math.random() - 0.5) * this.viewWidth,
        this.cameraY + (Math.random() - 0.5) * this.viewHeight,
        (Math.random() - 0.5) * 40,
        (Math.random() - 0.5) * 40,
        Math.random() < 0.5 ? '#00F0FF' : '#FF1E8A',
        2.5,
        1.1,
        'dot'
      );
    }
    this.updateParticlesAndVfx(dt);
  }

  private updatePowerUpTimers(dt: number): void {
    if (this.activePowerUps.rapidFire > 0) {
      this.activePowerUps.rapidFire = Math.max(0, this.activePowerUps.rapidFire - dt);
    }
    if (this.activePowerUps.spreadShot > 0) {
      this.activePowerUps.spreadShot = Math.max(0, this.activePowerUps.spreadShot - dt);
    }
    if (this.activePowerUps.slowMo > 0) {
      this.activePowerUps.slowMo = Math.max(0, this.activePowerUps.slowMo - dt);
    }
  }

  private updateComboTimer(dt: number): void {
    if (this.combo > 1) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
        this.comboTimer = 0;
      }
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    const cfg = CHARACTERS[this.characterId];

    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 9);

    const move = this.input.getMoveVector();
    const aim = this.input.getAimWorldPoint(
      this.cameraX,
      this.cameraY,
      this.viewWidth,
      this.viewHeight,
      p.x,
      p.y,
      p.angle
    );
    p.angle = aim.angle;

    // Trigger buffered Dash
    if (p.dashCooldown <= 0 && p.dashTimer <= 0 && this.input.consumeDashIntent()) {
      const hasMove = Math.hypot(move.x, move.y) > 0.1;
      p.dashDirX = hasMove ? move.x : Math.cos(p.angle);
      p.dashDirY = hasMove ? move.y : Math.sin(p.angle);
      const len = Math.hypot(p.dashDirX, p.dashDirY) || 1;
      p.dashDirX /= len;
      p.dashDirY /= len;

      p.dashTimer = 0.16;
      p.dashCooldown = p.dashCooldownMax;
      p.invulnTimer = Math.max(p.invulnTimer, 0.24);
      this.audio.playDash();
      this.addTrauma(0.18);

      if (this.tutorial.active && !this.tutorial.dashed) {
        this.tutorial.dashed = true;
        this.checkTutorialCompletion();
      }

      // Character-specific dash ability!
      if (this.characterId === 'strider') {
        // Phase Wake: lethal cyan plasma burst at origin
        this.spawnShockwave(p.x, p.y, 115, '#00F0FF', 3.5);
        this.damageEnemiesInRadius(p.x, p.y, 115, p.damage * 1.15, 220, '#00F0FF');
      } else {
        // Bastion Aegis Pulse: wide knockback wave + clears nearby enemy bullets
        this.spawnShockwave(p.x, p.y, 165, '#FF1E8A', 4.5);
        this.damageEnemiesInRadius(p.x, p.y, 165, p.damage * 0.9, 440, '#FF1E8A');
        this.clearEnemyBulletsInRadius(p.x, p.y, 165);
      }

      this.emitParticles(p.x, p.y, 12, cfg.primaryColor, 260, 'spark');
    }

    if (p.dashTimer > 0) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      const dashSpeed = cfg.dashDistance / 0.16;
      p.vx = p.dashDirX * dashSpeed;
      p.vy = p.dashDirY * dashSpeed;

      // Spawn ghost afterimage during dash
      const img = this.afterimages.acquire();
      img.x = p.x;
      img.y = p.y;
      img.angle = p.angle;
      img.color = cfg.primaryColor;
      img.life = 0.22;
      img.maxLife = 0.22;
      img.characterId = this.characterId;
    } else {
      const targetVx = move.x * p.speed;
      const targetVy = move.y * p.speed;
      const accel = 1 - Math.exp(-15 * dt);
      p.vx += (targetVx - p.vx) * accel;
      p.vy += (targetVy - p.vy) * accel;
    }

    const prevX = p.x;
    const prevY = p.y;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    const clamped = clampToArena(p.x, p.y, p.radius);
    p.x = clamped.x;
    p.y = clamped.y;

    const distMoved = Math.hypot(p.x - prevX, p.y - prevY);
    p.walkPhase += distMoved * 0.055;

    if (this.tutorial.active && !this.tutorial.moved) {
      this.tutorialMoveDist += distMoved;
      if (this.tutorialMoveDist >= 90) {
        this.tutorial.moved = true;
        this.checkTutorialCompletion();
      }
    }

    // Weapon firing
    if (this.input.isFiring() && p.fireCooldown <= 0) {
      this.firePlayerWeapon();
    }
  }

  private firePlayerWeapon(): void {
    const p = this.player;
    const cfg = CHARACTERS[this.characterId];
    const rateMult = this.activePowerUps.rapidFire > 0 ? 2.0 : 1.0;
    p.fireCooldown = 1 / (p.fireRate * rateMult);
    p.recoil = 1;

    const isSpread = this.activePowerUps.spreadShot > 0;
    const angles: number[] = [];

    if (isSpread) {
      angles.push(p.angle - 0.22, p.angle - 0.11, p.angle, p.angle + 0.11, p.angle + 0.22);
    } else if (cfg.twinShot) {
      angles.push(p.angle - 0.03, p.angle + 0.03);
    } else {
      angles.push(p.angle);
    }

    const perpX = -Math.sin(p.angle);
    const perpY = Math.cos(p.angle);
    const muzzleDist = p.radius + 8;

    angles.forEach((shotAngle, idx) => {
      const lateralOffset =
        cfg.twinShot && !isSpread ? (idx === 0 ? -7 : 7) : 0;
      const startX = p.x + Math.cos(p.angle) * muzzleDist + perpX * lateralOffset;
      const startY = p.y + Math.sin(p.angle) * muzzleDist + perpY * lateralOffset;

      const isCrit = this.rng.next() < p.critChance;
      const b = this.bullets.acquire();
      b.fromPlayer = true;
      b.x = startX;
      b.y = startY;
      b.prevX = startX;
      b.prevY = startY;
      b.vx = Math.cos(shotAngle) * p.bulletSpeed;
      b.vy = Math.sin(shotAngle) * p.bulletSpeed;
      b.radius = isCrit ? 6 : 4.5;
      b.damage = Math.round(p.damage * (isCrit ? 2 : 1) * (isSpread ? 0.8 : 1));
      b.color = isCrit
        ? '#FFE600'
        : this.activePowerUps.spreadShot > 0
          ? '#FF1E8A'
          : cfg.primaryColor;
      b.life = 1.45;
      b.maxLife = 1.45;
      b.pierce = p.pierce;
      b.isCrit = isCrit;
      b.hitIds.length = 0;

      this.shotsFired++;
      this.waveShotsFired++;
    });

    // Muzzle sparks
    const mx = p.x + Math.cos(p.angle) * muzzleDist;
    const my = p.y + Math.sin(p.angle) * muzzleDist;
    for (let i = 0; i < 3; i++) {
      const a = p.angle + (Math.random() - 0.5) * 0.65;
      const spd = 140 + Math.random() * 140;
      this.spawnParticle(mx, my, Math.cos(a) * spd, Math.sin(a) * spd, cfg.primaryColor, 2.2, 0.14, 'spark');
    }

    this.audio.playShoot(cfg.twinShot);

    if (this.tutorial.active && !this.tutorial.shot) {
      this.tutorial.shot = true;
      this.checkTutorialCompletion();
    }
  }

  private updateWaveSpawning(dt: number): void {
    // Between-wave cooldown
    if (this.waveBreakTimer > 0) {
      this.waveBreakTimer -= dt;
      if (this.waveBreakTimer <= 0) {
        this.beginWave(this.wave + 1);
      }
      return;
    }

    // Spawn boss first on boss waves
    if (this.bossPending && this.bossAlertTimer <= 1.2) {
      this.bossPending = false;
      this.spawnEnemy('boss');
    }

    if (this.enemiesToSpawn > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = this.wavePlan.spawnInterval;
        const kind = pickEnemyKind(this.wavePlan.weights, this.rng);
        this.spawnEnemy(kind);
        this.enemiesToSpawn--;
      }
      return;
    }

    // Check if wave cleared (no living enemies left)
    const aliveCount = this.enemies.filter((e) => !e.isDying).length;
    if (aliveCount === 0 && !this.bossPending) {
      this.onWaveCleared();
    }
  }

  private onWaveCleared(): void {
    const clearedWave = this.wave;
    const bossCleared = this.wavePlan.isBossWave;

    this.checkAchievements(clearedWave);

    // Slight between-wave heal reward
    const heal = bossCleared ? 30 : 10;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
    this.spawnFloatingText(this.player.x, this.player.y - 30, `+${heal} HP`, '#00F0FF', 1.0);

    // Trigger asynchronous Gemini AI Announcer commentary (non-blocking)
    const waveAccuracy = computeAccuracy(this.waveShotsHit, this.waveShotsFired);
    const totalAccuracy = computeAccuracy(this.shotsHit, this.shotsFired);
    const reqId = ++this.announcerSeq;
    void fetchWaveCommentary({
      wave: clearedWave,
      kills: this.kills,
      accuracy: this.waveShotsFired > 0 ? waveAccuracy : totalAccuracy,
      damageTaken: Math.round(this.waveDamageTaken),
      maxCombo: this.maxCombo,
      character: CHARACTERS[this.characterId].name,
      bossDefeated: bossCleared,
      mode: this.mode,
    }).then((result) => {
      if (this.phase === 'gameover' || this.phase === 'menu') return;
      if (reqId !== this.announcerSeq) return;
      this.announcerMsg = {
        id: reqId,
        line: result.line,
        wave: clearedWave,
        source: result.source,
        expiresAt: performance.now() + 5600,
      };
      this.emitHud();
    });

    this.waveBreakTimer = 2.4;
    this.waveBanner = `WAVE ${String(clearedWave).padStart(2, '0')} CLEARED`;
    this.waveBannerTimer = 2.1;
    this.emitHud();
  }

  private spawnEnemy(kind: EnemyKind): void {
    // Spawn around perimeter of the player's viewport (clamped inside arena), never right on top of player
    let x = ARENA_WIDTH * 0.5;
    let y = ARENA_HEIGHT * 0.5;
    for (let attempt = 0; attempt < 12; attempt++) {
      const angle = this.rng.next() * Math.PI * 2;
      const dist = kind === 'boss' ? 520 : 440 + this.rng.next() * 240;
      const candidate = clampToArena(
        this.player.x + Math.cos(angle) * dist,
        this.player.y + Math.sin(angle) * dist,
        kind === 'boss' ? 60 : 28
      );
      if (Math.hypot(candidate.x - this.player.x, candidate.y - this.player.y) >= 340) {
        x = candidate.x;
        y = candidate.y;
        break;
      }
    }

    const hpMult = this.wavePlan.hpMult;
    const spdMult = this.wavePlan.speedMult;

    const specs: Record<
      EnemyKind,
      { radius: number; hp: number; speed: number; xp: number; score: number }
    > = {
      chaser: { radius: 15, hp: 32, speed: 158, xp: 12, score: 100 },
      shooter: { radius: 18, hp: 52, speed: 118, xp: 18, score: 160 },
      dasher: { radius: 14, hp: 40, speed: 175, xp: 20, score: 190 },
      brute: { radius: 27, hp: 145, speed: 88, xp: 34, score: 300 },
      boss: {
        radius: 46,
        hp: 680 + Math.floor(this.wave / 5) * 320,
        speed: 108,
        xp: 120,
        score: 1800,
      },
    };

    const s = specs[kind];
    const maxHp = Math.round(s.hp * hpMult);

    this.enemies.push({
      id: this.nextEntityId++,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: s.radius,
      hp: maxHp,
      maxHp,
      speed: s.speed * spdMult,
      angle: Math.atan2(this.player.y - y, this.player.x - x),
      hitFlash: 0,
      koTimer: 0,
      isDying: false,
      stateTimer: 0.7 + this.rng.next() * 0.9,
      aiState: 'seek',
      telegraphAngle: 0,
      telegraphRatio: 0,
      attackCooldown: 1.0 + this.rng.next() * 1.1,
      hasAttackToken: false,
      xpValue: Math.round(s.xp * (this.mode === 'daily' ? this.dailyInfo.xpMult : 1)),
      scoreValue: s.score,
      bossPhase: 1,
      bossPatternIndex: 0,
      bossName: this.wavePlan.bossName || 'OVERLORD MK-I',
      strafeDir: this.rng.next() < 0.5 ? -1 : 1,
    });

    this.spawnShockwave(x, y, s.radius * 2.5, kind === 'boss' ? '#FFE600' : '#FF1E8A', 2.5);
  }

  private updateEnemies(dt: number): void {
    // Attack token pool: limit concurrent ranged/charge attacks so dense waves stay fair
    const maxAttackTokens = Math.min(5, 2 + Math.floor(this.wave / 2));
    let activeTokens = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      if (!this.enemies[i].isDying && this.enemies[i].hasAttackToken) {
        activeTokens++;
      }
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 1.5);

      if (e.isDying) {
        e.koTimer -= dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.vx *= 0.9;
        e.vy *= 0.9;
        if (e.koTimer <= 0) {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      const dx = this.player.x - e.x;
      const dy = this.player.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const toPlayerAngle = Math.atan2(dy, dx);

      if (e.attackCooldown > 0) e.attackCooldown -= dt;

      if (e.kind === 'chaser') {
        // Policy 1: Flanking Swarmer (pursuit + subtle sinusoidal weave)
        const weave = Math.sin(this.elapsedTime * 4.2 + e.id) * 0.42;
        const moveAngle = toPlayerAngle + (dist > 110 ? weave : 0);
        e.vx += (Math.cos(moveAngle) * e.speed - e.vx) * Math.min(1, dt * 6);
        e.vy += (Math.sin(moveAngle) * e.speed - e.vy) * Math.min(1, dt * 6);
        e.angle = Math.atan2(e.vy, e.vx);
      } else if (e.kind === 'shooter') {
        // Policy 2: Standoff Ranged Kiter with 0.42s sight-line telegraph
        e.angle = toPlayerAngle;
        if (e.aiState === 'windup') {
          e.vx *= 0.88;
          e.vy *= 0.88;
          e.stateTimer -= dt;
          e.telegraphRatio = Math.min(1, 1 - e.stateTimer / 0.42);
          e.telegraphAngle = toPlayerAngle;
          if (e.stateTimer <= 0) {
            this.fireEnemyBullet(e.x, e.y, e.telegraphAngle, 390 * this.wavePlan.bulletSpeedMult, 12, '#FF1E8A');
            e.aiState = 'orbit';
            e.telegraphRatio = 0;
            e.attackCooldown = 1.9 + this.rng.next() * 0.7;
            if (e.hasAttackToken) {
              e.hasAttackToken = false;
              activeTokens--;
            }
          }
        } else {
          // Maintain standoff range [250..360] while strafing laterally
          let radial = 0;
          if (dist > 350) radial = 1;
          else if (dist < 220) radial = -0.85;

          const perpX = -Math.sin(toPlayerAngle) * e.strafeDir;
          const perpY = Math.cos(toPlayerAngle) * e.strafeDir;
          const dirX = Math.cos(toPlayerAngle) * radial + perpX * 0.85;
          const dirY = Math.sin(toPlayerAngle) * radial + perpY * 0.85;
          const norm = Math.hypot(dirX, dirY) || 1;
          e.vx += ((dirX / norm) * e.speed - e.vx) * Math.min(1, dt * 5);
          e.vy += ((dirY / norm) * e.speed - e.vy) * Math.min(1, dt * 5);

          if (e.attackCooldown <= 0 && dist < 560 && activeTokens < maxAttackTokens) {
            e.aiState = 'windup';
            e.stateTimer = 0.42;
            e.telegraphAngle = toPlayerAngle;
            e.hasAttackToken = true;
            activeTokens++;
          }
        }
      } else if (e.kind === 'dasher') {
        // Policy 3: Line-of-Sight Charger (Orbit -> 0.5s Lock-on Laser -> High-speed Charge -> Recover)
        if (e.aiState === 'windup') {
          e.vx *= 0.84;
          e.vy *= 0.84;
          e.stateTimer -= dt;
          e.telegraphRatio = Math.min(1, 1 - e.stateTimer / 0.5);
          e.angle = e.telegraphAngle;
          if (e.stateTimer <= 0) {
            e.aiState = 'charge';
            e.stateTimer = 0.36;
            e.telegraphRatio = 0;
            const chargeSpeed = e.speed * 3.5;
            e.vx = Math.cos(e.telegraphAngle) * chargeSpeed;
            e.vy = Math.sin(e.telegraphAngle) * chargeSpeed;
            this.emitParticles(e.x, e.y, 8, '#FFE600', 180, 'spark');
          }
        } else if (e.aiState === 'charge') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'recover';
            e.stateTimer = 0.55;
            e.attackCooldown = 2.0 + this.rng.next() * 0.6;
            if (e.hasAttackToken) {
              e.hasAttackToken = false;
              activeTokens--;
            }
          }
        } else if (e.aiState === 'recover') {
          e.vx *= 0.88;
          e.vy *= 0.88;
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'seek';
          }
        } else {
          // Approach then lock on
          const strafeX = -Math.sin(toPlayerAngle) * e.strafeDir * 0.5;
          const strafeY = Math.cos(toPlayerAngle) * e.strafeDir * 0.5;
          const dirX = Math.cos(toPlayerAngle) + strafeX;
          const dirY = Math.sin(toPlayerAngle) + strafeY;
          const norm = Math.hypot(dirX, dirY) || 1;
          e.vx += ((dirX / norm) * e.speed - e.vx) * Math.min(1, dt * 6);
          e.vy += ((dirY / norm) * e.speed - e.vy) * Math.min(1, dt * 6);
          e.angle = toPlayerAngle;

          if (e.attackCooldown <= 0 && dist < 440 && activeTokens < maxAttackTokens) {
            e.aiState = 'windup';
            e.stateTimer = 0.5;
            e.telegraphAngle = toPlayerAngle;
            e.hasAttackToken = true;
            activeTokens++;
          }
        }
      } else if (e.kind === 'brute') {
        // Policy 4: Tanky Juggernaut with telegraphed radial shockwave slam
        e.angle += dt * 0.85;
        if (e.aiState === 'windup') {
          e.vx *= 0.85;
          e.vy *= 0.85;
          e.stateTimer -= dt;
          e.telegraphRatio = Math.min(1, 1 - e.stateTimer / 0.65);
          if (e.stateTimer <= 0) {
            e.aiState = 'seek';
            e.telegraphRatio = 0;
            e.attackCooldown = 2.8;
            this.spawnShockwave(e.x, e.y, 132, '#FFE600', 4.5);
            this.audio.playExplosion(0.9);
            this.addTrauma(0.24);
            // Radial 8-way short-range pulse bolts
            for (let k = 0; k < 8; k++) {
              const a = (k * Math.PI) / 4;
              this.fireEnemyBullet(e.x, e.y, a, 280 * this.wavePlan.bulletSpeedMult, 14, '#FFE600');
            }
            if (dist < 130) {
              this.hurtPlayer(18, e.x, e.y);
            }
          }
        } else {
          e.vx += (Math.cos(toPlayerAngle) * e.speed - e.vx) * Math.min(1, dt * 4);
          e.vy += (Math.sin(toPlayerAngle) * e.speed - e.vy) * Math.min(1, dt * 4);
          if (e.attackCooldown <= 0 && dist < 170) {
            e.aiState = 'windup';
            e.stateTimer = 0.65;
          }
        }
      } else if (e.kind === 'boss') {
        this.updateBossBehavior(e, dt, dist, toPlayerAngle);
      }

      // Soft separation between enemies so crowds read cleanly
      for (let j = i - 1; j >= 0; j--) {
        const other = this.enemies[j];
        if (other.isDying) continue;
        const sx = e.x - other.x;
        const sy = e.y - other.y;
        const minD = e.radius + other.radius + 4;
        const dSq = sx * sx + sy * sy;
        if (dSq > 0.01 && dSq < minD * minD) {
          const d = Math.sqrt(dSq);
          const push = ((minD - d) / minD) * 140 * dt;
          const nx = sx / d;
          const ny = sy / d;
          e.x += nx * push;
          e.y += ny * push;
          other.x -= nx * push;
          other.y -= ny * push;
        }
      }

      e.x += e.vx * dt;
      e.y += e.vy * dt;
      const clamped = clampToArena(e.x, e.y, e.radius);
      e.x = clamped.x;
      e.y = clamped.y;

      // Contact damage against player
      if (circlesOverlap(e.x, e.y, e.radius * 0.85, this.player.x, this.player.y, this.player.radius)) {
        const contactDmg =
          e.kind === 'boss' ? 24 : e.kind === 'brute' ? 20 : e.kind === 'dasher' ? 16 : 12;
        this.hurtPlayer(contactDmg, e.x, e.y);
      }
    }
  }

  private updateBossBehavior(
    boss: EnemyEntity,
    dt: number,
    dist: number,
    toPlayerAngle: number
  ): void {
    const hpRatio = boss.hp / Math.max(1, boss.maxHp);
    boss.bossPhase = hpRatio < 0.35 ? 3 : hpRatio < 0.7 ? 2 : 1;
    const speedScale = 1 + (boss.bossPhase - 1) * 0.22;

    if (boss.aiState === 'windup') {
      boss.vx *= 0.88;
      boss.vy *= 0.88;
      boss.stateTimer -= dt;
      boss.telegraphRatio = Math.min(1, 1 - boss.stateTimer / 0.65);

      if (boss.stateTimer <= 0) {
        boss.telegraphRatio = 0;
        const pattern = boss.bossPatternIndex % 3;
        boss.bossPatternIndex++;

        if (pattern === 0) {
          // Pattern A: Spiral Dual-Helix Barrage
          boss.aiState = 'spiral';
          boss.stateTimer = 2.2;
          boss.attackCooldown = 0.08;
        } else if (pattern === 1) {
          // Pattern B: Targeted Nova Fan Spread
          boss.aiState = 'spread';
          boss.stateTimer = 1.6;
          boss.attackCooldown = 0.1;
        } else {
          // Pattern C: Heavy Charge + Minion Summon
          boss.aiState = 'charge';
          boss.stateTimer = 0.55;
          boss.telegraphAngle = toPlayerAngle;
          const chargeSpd = boss.speed * 3.1 * speedScale;
          boss.vx = Math.cos(toPlayerAngle) * chargeSpd;
          boss.vy = Math.sin(toPlayerAngle) * chargeSpd;
          this.spawnShockwave(boss.x, boss.y, 160, '#FFE600', 4);
          if (this.enemies.length < 10) {
            this.spawnEnemy('chaser');
            this.spawnEnemy('chaser');
          }
        }
      }
      return;
    }

    if (boss.aiState === 'spiral') {
      boss.vx *= 0.92;
      boss.vy *= 0.92;
      boss.stateTimer -= dt;
      boss.angle += dt * 2.8 * speedScale;
      if (boss.attackCooldown <= 0) {
        boss.attackCooldown = 0.14 / speedScale;
        const arms = boss.bossPhase >= 3 ? 4 : 3;
        for (let k = 0; k < arms; k++) {
          const a = boss.angle + (k * Math.PI * 2) / arms;
          this.fireEnemyBullet(
            boss.x + Math.cos(a) * boss.radius * 0.8,
            boss.y + Math.sin(a) * boss.radius * 0.8,
            a,
            320 * this.wavePlan.bulletSpeedMult,
            13,
            '#FF1E8A'
          );
        }
      }
      if (boss.stateTimer <= 0) {
        boss.aiState = 'seek';
        boss.stateTimer = 1.5;
      }
      return;
    }

    if (boss.aiState === 'spread') {
      boss.vx *= 0.9;
      boss.vy *= 0.9;
      boss.stateTimer -= dt;
      if (boss.attackCooldown <= 0) {
        boss.attackCooldown = 0.48 / speedScale;
        const count = boss.bossPhase >= 2 ? 7 : 5;
        const arc = 1.15;
        for (let k = 0; k < count; k++) {
          const a = toPlayerAngle - arc * 0.5 + (arc * k) / (count - 1);
          this.fireEnemyBullet(
            boss.x,
            boss.y,
            a,
            380 * this.wavePlan.bulletSpeedMult,
            14,
            '#FFE600'
          );
        }
      }
      if (boss.stateTimer <= 0) {
        boss.aiState = 'seek';
        boss.stateTimer = 1.5;
      }
      return;
    }

    if (boss.aiState === 'charge') {
      boss.stateTimer -= dt;
      if (boss.stateTimer <= 0) {
        boss.aiState = 'seek';
        boss.stateTimer = 1.6;
        this.spawnShockwave(boss.x, boss.y, 140, '#FF1E8A', 3.5);
      }
      return;
    }

    // Default seek/orbit before next windup
    const desiredDist = 300;
    const radial = dist > desiredDist ? 0.9 : -0.4;
    const perpX = -Math.sin(toPlayerAngle) * boss.strafeDir;
    const perpY = Math.cos(toPlayerAngle) * boss.strafeDir;
    const tx = Math.cos(toPlayerAngle) * radial + perpX * 0.7;
    const ty = Math.sin(toPlayerAngle) * radial + perpY * 0.7;
    const norm = Math.hypot(tx, ty) || 1;
    boss.vx += ((tx / norm) * boss.speed * speedScale - boss.vx) * Math.min(1, dt * 4);
    boss.vy += ((ty / norm) * boss.speed * speedScale - boss.vy) * Math.min(1, dt * 4);
    boss.angle += dt * 1.1;

    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.aiState = 'windup';
      boss.stateTimer = 0.65;
    }
  }

  private fireEnemyBullet(
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    color: string
  ): void {
    const b = this.bullets.acquire();
    b.fromPlayer = false;
    b.x = x;
    b.y = y;
    b.prevX = x;
    b.prevY = y;
    b.vx = Math.cos(angle) * speed;
    b.vy = Math.sin(angle) * speed;
    b.radius = 5.5;
    b.damage = Math.round(damage * DIFFICULTY_CONFIG[this.settings.difficulty].enemyDamageMult);
    b.color = color;
    b.life = 3.2;
    b.maxLife = 3.2;
    b.pierce = 0;
    b.isCrit = false;
    b.hitIds.length = 0;
  }

  private updateBullets(playerDt: number, enemyDt: number): void {
    const items = this.bullets.items;

    for (let i = 0; i < items.length; i++) {
      const b = items[i];
      if (!b.active) continue;

      const stepDt = b.fromPlayer ? playerDt : enemyDt;
      b.prevX = b.x;
      b.prevY = b.y;
      b.x += b.vx * stepDt;
      b.y += b.vy * stepDt;
      b.life -= stepDt;

      if (
        b.life <= 0 ||
        b.x < ARENA_PADDING ||
        b.x > ARENA_WIDTH - ARENA_PADDING ||
        b.y < ARENA_PADDING ||
        b.y > ARENA_HEIGHT - ARENA_PADDING
      ) {
        if (b.life > 0) {
          this.emitParticles(b.x, b.y, 4, b.color, 130, 'spark');
        }
        this.bullets.release(b);
        continue;
      }

      if (b.fromPlayer) {
        let destroyed = false;
        for (let j = 0; j < this.enemies.length; j++) {
          const e = this.enemies[j];
          if (e.isDying || b.hitIds.includes(e.id)) continue;

          if (segmentIntersectsCircle(b.prevX, b.prevY, b.x, b.y, e.x, e.y, e.radius + b.radius)) {
            b.hitIds.push(e.id);
            this.shotsHit++;
            this.waveShotsHit++;
            this.damageEnemy(e, b.damage, b.vx * 0.14, b.vy * 0.14, b.isCrit);

            if (b.pierce > 0) {
              b.pierce--;
            } else {
              this.bullets.release(b);
              destroyed = true;
              break;
            }
          }
        }
        if (destroyed) continue;
      } else {
        if (
          segmentIntersectsCircle(
            b.prevX,
            b.prevY,
            b.x,
            b.y,
            this.player.x,
            this.player.y,
            this.player.radius + b.radius * 0.8
          )
        ) {
          this.hurtPlayer(b.damage, b.x, b.y);
          this.bullets.release(b);
        }
      }
    }
  }

  private damageEnemiesInRadius(
    cx: number,
    cy: number,
    radius: number,
    damage: number,
    knockback: number,
    color: string
  ): void {
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.isDying) continue;
      const dx = e.x - cx;
      const dy = e.y - cy;
      const d = Math.hypot(dx, dy);
      if (d <= radius + e.radius) {
        const nx = d > 0.01 ? dx / d : 1;
        const ny = d > 0.01 ? dy / d : 0;
        this.damageEnemy(e, Math.round(damage), nx * knockback, ny * knockback, false, color);
      }
    }
  }

  private clearEnemyBulletsInRadius(cx: number, cy: number, radius: number): void {
    const items = this.bullets.items;
    const rSq = radius * radius;
    for (let i = 0; i < items.length; i++) {
      const b = items[i];
      if (!b.active || b.fromPlayer) continue;
      const dx = b.x - cx;
      const dy = b.y - cy;
      if (dx * dx + dy * dy <= rSq) {
        this.emitParticles(b.x, b.y, 3, '#00F0FF', 120, 'spark');
        this.bullets.release(b);
      }
    }
  }

  private damageEnemy(
    e: EnemyEntity,
    damage: number,
    kbX: number,
    kbY: number,
    isCrit: boolean,
    customColor?: string
  ): void {
    if (e.isDying) return;
    e.hp -= damage;
    e.hitFlash = 0.06;

    const kbResist = e.kind === 'boss' ? 0.08 : e.kind === 'brute' ? 0.32 : 1;
    e.vx += kbX * kbResist;
    e.vy += kbY * kbResist;

    this.spawnFloatingText(
      e.x + (Math.random() - 0.5) * 14,
      e.y - e.radius - 6,
      isCrit ? `${damage}!` : `${damage}`,
      customColor || (isCrit ? '#FFE600' : '#FFFFFF'),
      isCrit ? 1.25 : 0.95
    );
    this.emitParticles(e.x, e.y, isCrit ? 8 : 5, isCrit ? '#FFE600' : '#00F0FF', 220, 'spark');
    this.audio.playHit(isCrit);

    if (e.hp <= 0) {
      this.killEnemy(e);
    }
  }

  private killEnemy(e: EnemyEntity): void {
    e.isDying = true;
    e.koTimer = 0.28;
    e.telegraphRatio = 0;
    e.hasAttackToken = false;

    this.kills++;
    if (e.kind === 'boss') {
      this.bossesDefeated++;
    }

    // Increment combo
    if (this.comboTimer > 0) {
      this.combo = Math.min(MAX_COMBO, this.combo + 1);
    } else {
      this.combo = 1;
    }
    this.comboTimer = COMBO_WINDOW_SEC;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;

    const points = computeKillScore(e.scoreValue, this.combo, this.settings.difficulty);
    this.score += points;
    if (this.score > this.bestScore) this.bestScore = this.score;

    // Weight-scaled juice: particles, shockwave, hitstop, camera trauma, explosion SFX
    const isHeavy = e.kind === 'boss' || e.kind === 'brute';
    const blastColor =
      e.kind === 'dasher' ? '#FFE600' : e.kind === 'boss' ? '#FFE600' : '#FF1E8A';
    const count = e.kind === 'boss' ? 46 : e.kind === 'brute' ? 26 : 16;

    this.emitParticles(e.x, e.y, count, blastColor, e.kind === 'boss' ? 460 : 300, 'shard');
    this.emitParticles(e.x, e.y, Math.round(count * 0.6), '#00F0FF', 240, 'spark');
    this.spawnShockwave(e.x, e.y, e.radius * (e.kind === 'boss' ? 4.8 : 2.9), blastColor, isHeavy ? 5 : 3);
    this.audio.playExplosion(e.kind === 'boss' ? 2.0 : e.kind === 'brute' ? 1.3 : 0.85);
    this.addTrauma(e.kind === 'boss' ? 0.68 : e.kind === 'brute' ? 0.34 : 0.16);
    if (isHeavy) {
      this.hitstopTimer = e.kind === 'boss' ? 0.075 : 0.04;
    }

    // Drop XP shards
    const shards = e.kind === 'boss' ? 8 : e.kind === 'brute' ? 3 : 1;
    const valuePerShard = Math.max(4, Math.round(e.xpValue / shards));
    for (let s = 0; s < shards; s++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 80;
      this.pickups.push({
        id: this.nextEntityId++,
        kind: 'xp',
        x: e.x,
        y: e.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        radius: 9,
        value: valuePerShard,
        life: 14,
        maxLife: 14,
        bobPhase: Math.random() * Math.PI * 2,
      });
    }

    // Power-up drop chance (guaranteed on Boss)
    const diffDrop = DIFFICULTY_CONFIG[this.settings.difficulty].powerUpDropChance;
    const dailyBonus = this.mode === 'daily' ? this.dailyInfo.powerUpDropBonus : 0;
    const dropChance = e.kind === 'boss' ? 1.0 : diffDrop + dailyBonus;

    if (this.rng.next() < dropChance) {
      const pKind = rollPowerUpKind(this.rng);
      this.pickups.push({
        id: this.nextEntityId++,
        kind: pKind,
        x: e.x + (Math.random() - 0.5) * 18,
        y: e.y + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 40,
        vy: (Math.random() - 0.5) * 40,
        radius: 16,
        value: 1,
        life: 16,
        maxLife: 16,
        bobPhase: Math.random() * Math.PI * 2,
      });
    }

    if (this.tutorial.active && !this.tutorial.eliminated) {
      this.tutorial.eliminated = true;
      this.checkTutorialCompletion();
    }

    this.checkAchievements(0);
  }

  private hurtPlayer(rawDamage: number, sourceX: number, sourceY: number): void {
    const p = this.player;
    if (!p.alive || p.invulnTimer > 0) return;

    // Shield absorbs hit and unleashes defensive shockwave
    if (this.activePowerUps.shield > 0) {
      this.activePowerUps.shield--;
      p.invulnTimer = 0.75;
      this.spawnShockwave(p.x, p.y, 170, '#00F0FF', 5);
      this.clearEnemyBulletsInRadius(p.x, p.y, 175);
      this.spawnFloatingText(p.x, p.y - 30, 'SHIELD BLOCK', '#00F0FF', 1.1);
      this.audio.playDash();
      this.addTrauma(0.28);
      this.emitHud();
      return;
    }

    const dmg = Math.max(1, Math.round(rawDamage));
    p.hp = Math.max(0, p.hp - dmg);
    p.invulnTimer = 0.65;
    p.hitFlash = 0.12;
    this.damageTaken += dmg;
    this.waveDamageTaken += dmg;

    // Knockback away from hazard
    const dx = p.x - sourceX;
    const dy = p.y - sourceY;
    const len = Math.hypot(dx, dy) || 1;
    p.vx += (dx / len) * 260;
    p.vy += (dy / len) * 260;

    this.spawnFloatingText(p.x, p.y - 26, `-${dmg}`, '#FF1E8A', 1.15);
    this.emitParticles(p.x, p.y, 16, '#FF1E8A', 280, 'shard');
    this.audio.playPlayerHurt();
    this.addTrauma(0.45);
    this.hitstopTimer = 0.045;

    if (p.hp <= 0) {
      p.alive = false;
      this.deathDelayTimer = 0.55;
      this.audio.playExplosion(2.0);
      this.spawnShockwave(p.x, p.y, 260, '#FF1E8A', 6);
      this.emitParticles(p.x, p.y, 44, '#00F0FF', 420, 'shard');
      this.emitParticles(p.x, p.y, 30, '#FF1E8A', 380, 'spark');
      this.addTrauma(0.75);
    }

    this.emitHud();
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const item = this.pickups[i];
      item.life -= dt;
      if (item.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }

      const dx = p.x - item.x;
      const dy = p.y - item.y;
      const dist = Math.hypot(dx, dy) || 1;

      // Magnetic attraction toward player
      const magnet = item.kind === 'xp' ? p.magnetRadius : p.magnetRadius * 0.75;
      if (dist < magnet) {
        const pull = (1 - dist / magnet) * 620 + 220;
        item.vx += ((dx / dist) * pull - item.vx) * Math.min(1, dt * 10);
        item.vy += ((dy / dist) * pull - item.vy) * Math.min(1, dt * 10);
      } else {
        item.vx *= 0.92;
        item.vy *= 0.92;
      }

      item.x += item.vx * dt;
      item.y += item.vy * dt;

      if (circlesOverlap(p.x, p.y, p.radius + 8, item.x, item.y, item.radius)) {
        this.collectPickup(item);
        this.pickups.splice(i, 1);
      }
    }
  }

  private collectPickup(item: PickupEntity): void {
    if (item.kind === 'xp') {
      this.xp += item.value;
      this.audio.playUiClick(true);
      if (this.xp >= this.xpToNext) {
        this.xp -= this.xpToNext;
        this.level++;
        this.xpToNext = xpForNextLevel(this.level);
        this.triggerLevelUp();
      }
      return;
    }

    this.applyPowerUp(item.kind);
  }

  private applyPowerUp(kind: PowerUpKind): void {
    const p = this.player;
    switch (kind) {
      case 'shield':
        this.activePowerUps.shield = Math.min(3, this.activePowerUps.shield + 2);
        this.spawnFloatingText(p.x, p.y - 32, 'SHIELD ONLINE', '#00F0FF', 1.1);
        this.audio.playPowerUp();
        break;
      case 'rapidFire':
        this.activePowerUps.rapidFire = 8.5;
        this.spawnFloatingText(p.x, p.y - 32, 'RAPID FIRE', '#FFE600', 1.1);
        this.audio.playPowerUp();
        break;
      case 'spreadShot':
        this.activePowerUps.spreadShot = 8.5;
        this.spawnFloatingText(p.x, p.y - 32, 'SPREAD SHOT', '#FF1E8A', 1.1);
        this.audio.playPowerUp();
        break;
      case 'slowMo':
        this.activePowerUps.slowMo = 6.5;
        this.spawnFloatingText(p.x, p.y - 32, 'CHRONO SLOW', '#38BDF8', 1.1);
        this.audio.playPowerUp();
        break;
      case 'bomb':
        this.usedBomb = true;
        this.spawnFloatingText(p.x, p.y - 34, 'NOVA BOMB!', '#FFE600', 1.3);
        this.spawnShockwave(p.x, p.y, 920, '#FFE600', 10);
        this.spawnShockwave(p.x, p.y, 680, '#FF1E8A', 6);
        this.audio.playBomb();
        this.addTrauma(0.75);
        this.hitstopTimer = 0.06;
        // Clear all enemy bullets & heavily damage/wipe all on-screen enemies
        this.clearEnemyBulletsInRadius(p.x, p.y, 1600);
        for (let i = 0; i < this.enemies.length; i++) {
          const e = this.enemies[i];
          if (e.isDying) continue;
          const bombDmg = e.kind === 'boss' ? Math.round(e.maxHp * 0.28) : e.maxHp + 100;
          this.damageEnemy(e, bombDmg, 0, 0, true, '#FFE600');
        }
        this.checkAchievements(0);
        break;
    }
    this.emitHud();
  }

  private triggerLevelUp(): void {
    this.levelUpChoices = rollUpgradeChoices(this.rng);
    this.input.clearHeldInputs();
    this.audio.playLevelUp();
    this.phase = 'levelup';
    this.syncBodyState();
    this.callbacks.onPhaseChange('levelup');
    this.emitHud();
  }

  private checkTutorialCompletion(): void {
    if (
      this.tutorial.moved &&
      this.tutorial.shot &&
      this.tutorial.dashed &&
      this.tutorial.eliminated
    ) {
      this.tutorial.completed = true;
      this.audio.playAchievement();
      this.spawnFloatingText(this.player.x, this.player.y - 42, 'TRAINING COMPLETE', '#00F0FF', 1.15);
    }
    this.emitHud();
  }

  private checkAchievements(waveCleared: number): void {
    const newlyUnlocked = evaluateNewAchievements(
      {
        kills: this.kills,
        combo: this.combo,
        waveCleared,
        bossesDefeated: this.bossesDefeated,
        waveDamageTaken: this.waveDamageTaken,
        waveShotsFired: this.waveShotsFired,
        waveShotsHit: this.waveShotsHit,
        usedBomb: this.usedBomb,
        isDaily: this.mode === 'daily',
      },
      this.unlockedAchievementSet
    );

    if (newlyUnlocked.length > 0) {
      newlyUnlocked.forEach((id) => this.unlockedAchievementSet.add(id));
      this.audio.playAchievement();
      this.callbacks.onAchievementsUnlocked(newlyUnlocked);
    }
  }

  private finalizeGameOver(): void {
    this.audio.stopMusic();
    this.audio.setBossIntensity(false);
    this.input.clearHeldInputs();

    this.finalStats = createFinalRunStats({
      score: this.score,
      wave: this.wave,
      kills: this.kills,
      bossesDefeated: this.bossesDefeated,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      damageTaken: Math.round(this.damageTaken),
      maxCombo: this.maxCombo,
      level: this.level,
      durationSec: Math.round(this.runDurationSec),
      characterId: this.characterId,
      difficulty: this.settings.difficulty,
      mode: this.mode,
      dailyDateKey: this.mode === 'daily' ? this.dailyInfo.dateKey : undefined,
    });

    this.phase = 'gameover';
    this.syncBodyState();
    this.callbacks.onPhaseChange('gameover');
    this.emitHud();
  }

  private updateParticlesAndVfx(dt: number): void {
    const pItems = this.particles.items;
    for (let i = 0; i < pItems.length; i++) {
      const p = pItems[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.release(p);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const damp = Math.pow(p.drag, dt * 60);
      p.vx *= damp;
      p.vy *= damp;
      p.rotation += p.vRot * dt;
    }

    const ftItems = this.floatingTexts.items;
    for (let i = 0; i < ftItems.length; i++) {
      const ft = ftItems[i];
      if (!ft.active) continue;
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.release(ft);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
    }

    const aiItems = this.afterimages.items;
    for (let i = 0; i < aiItems.length; i++) {
      const img = aiItems[i];
      if (!img.active) continue;
      img.life -= dt;
      if (img.life <= 0) {
        this.afterimages.release(img);
      }
    }

    const swItems = this.shockwaves.items;
    for (let i = 0; i < swItems.length; i++) {
      const s = swItems[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        this.shockwaves.release(s);
        continue;
      }
      const progress = 1 - s.life / s.maxLife;
      const eased = 1 - Math.pow(1 - progress, 3);
      s.radius = s.maxRadius * eased;
    }
  }

  private updateCamera(dt: number): void {
    const aim = this.input.getAimWorldPoint(
      this.cameraX,
      this.cameraY,
      this.viewWidth,
      this.viewHeight,
      this.player.x,
      this.player.y,
      this.player.angle
    );

    // Subtle lookahead toward cursor/aim vector
    const lookX = Math.max(-75, Math.min(75, (aim.x - this.player.x) * 0.14));
    const lookY = Math.max(-55, Math.min(55, (aim.y - this.player.y) * 0.14));

    const targetX = this.player.x + lookX;
    const targetY = this.player.y + lookY;
    const smooth = 1 - Math.exp(-8.5 * dt);

    this.cameraX += (targetX - this.cameraX) * smooth;
    this.cameraY += (targetY - this.cameraY) * smooth;

    // Softly clamp camera so arena bounds frame nicely
    const halfW = this.viewWidth * 0.5;
    const halfH = this.viewHeight * 0.5;
    if (ARENA_WIDTH > this.viewWidth) {
      this.cameraX = Math.max(halfW - 60, Math.min(ARENA_WIDTH - halfW + 60, this.cameraX));
    } else {
      this.cameraX = ARENA_WIDTH * 0.5;
    }
    if (ARENA_HEIGHT > this.viewHeight) {
      this.cameraY = Math.max(halfH - 60, Math.min(ARENA_HEIGHT - halfH + 60, this.cameraY));
    } else {
      this.cameraY = ARENA_HEIGHT * 0.5;
    }
  }

  private addTrauma(amount: number): void {
    if (!this.settings.screenShake) return;
    this.shakeTrauma = Math.min(1, this.shakeTrauma + amount);
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    color: string,
    size: number,
    maxLife: number,
    shape: 'dot' | 'spark' | 'shard'
  ): void {
    const p = this.particles.acquire();
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.color = color;
    p.size = size;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.drag = shape === 'spark' ? 0.91 : 0.94;
    p.shape = shape;
    p.rotation = Math.random() * Math.PI * 2;
    p.vRot = (Math.random() - 0.5) * 14;
  }

  private emitParticles(
    x: number,
    y: number,
    count: number,
    color: string,
    maxSpeed: number,
    shape: 'dot' | 'spark' | 'shard'
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.25 + Math.random() * 0.75) * maxSpeed;
      const size = shape === 'shard' ? 2.5 + Math.random() * 3.5 : 1.8 + Math.random() * 2.2;
      const life = 0.25 + Math.random() * 0.35;
      this.spawnParticle(x, y, Math.cos(angle) * spd, Math.sin(angle) * spd, color, size, life, shape);
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    scale = 1
  ): void {
    const ft = this.floatingTexts.acquire();
    ft.x = x;
    ft.y = y;
    ft.vy = -52;
    ft.text = text;
    ft.color = color;
    ft.scale = scale;
    ft.life = 0.72;
    ft.maxLife = 0.72;
  }

  private spawnShockwave(
    x: number,
    y: number,
    maxRadius: number,
    color: string,
    lineWidth = 3.5
  ): void {
    const s = this.shockwaves.acquire();
    s.x = x;
    s.y = y;
    s.radius = 8;
    s.maxRadius = maxRadius;
    s.color = color;
    s.life = 0.38;
    s.maxLife = 0.38;
    s.lineWidth = lineWidth;
  }

  private render(): void {
    const shakeMag = this.settings.screenShake ? this.shakeTrauma * this.shakeTrauma * 18 : 0;
    const shakeOffsetX = shakeMag > 0 ? (Math.random() * 2 - 1) * shakeMag : 0;
    const shakeOffsetY = shakeMag > 0 ? (Math.random() * 2 - 1) * shakeMag : 0;

    const aim = this.input.getAimWorldPoint(
      this.cameraX,
      this.cameraY,
      this.viewWidth,
      this.viewHeight,
      this.player.x,
      this.player.y,
      this.player.angle
    );

    this.renderer.render(this.ctx, {
      time: this.elapsedTime,
      width: this.viewWidth,
      height: this.viewHeight,
      cameraX: this.cameraX,
      cameraY: this.cameraY,
      shakeOffsetX,
      shakeOffsetY,
      isMenuTour: this.phase === 'splash' || this.phase === 'menu',
      player: {
        x: this.player.x,
        y: this.player.y,
        angle: this.player.angle,
        radius: this.player.radius,
        hp: this.player.hp,
        maxHp: this.player.maxHp,
        characterId: this.characterId,
        invulnTimer: this.player.invulnTimer,
        hitFlash: this.player.hitFlash,
        dashCooldownRatio:
          this.player.dashCooldownMax > 0
            ? this.player.dashCooldown / this.player.dashCooldownMax
            : 0,
        recoil: this.player.recoil,
        walkPhase: this.player.walkPhase,
        alive: this.player.alive,
      },
      aimX: aim.x,
      aimY: aim.y,
      showCrosshair: this.phase === 'playing' && !aim.usingTouchAim,
      activePowerUps: this.activePowerUps,
      enemies: this.enemies,
      pickups: this.pickups,
      bullets: this.bullets,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      afterimages: this.afterimages,
      shockwaves: this.shockwaves,
      ambientDrones: this.ambientDrones,
      slowMoIntensity: Math.min(1, this.activePowerUps.slowMo / 1.5),
    });
  }

  public getHudSnapshot(): HudSnapshot {
    const bossEntity = this.enemies.find((e) => e.kind === 'boss' && !e.isDying);
    const boss: BossHudInfo | null = bossEntity
      ? {
          name: bossEntity.bossName,
          hp: Math.max(0, Math.round(bossEntity.hp)),
          maxHp: Math.round(bossEntity.maxHp),
          phase: bossEntity.bossPhase,
        }
      : null;

    const livingEnemies = this.enemies.filter((e) => !e.isDying).length;
    const dashRatio =
      this.player.dashCooldownMax > 0
        ? Math.max(0, Math.min(1, this.player.dashCooldown / this.player.dashCooldownMax))
        : 0;

    return {
      phase: this.phase,
      hp: Math.round(this.player.hp),
      maxHp: Math.round(this.player.maxHp),
      ghostHp: Math.round(this.player.ghostHp),
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      wave: this.wave,
      waveEnemiesRemaining: livingEnemies + this.enemiesToSpawn + (this.bossPending ? 1 : 0),
      waveBanner: this.waveBanner,
      bossAlert: this.bossAlertTimer > 0,
      combo: this.combo,
      comboTimerRatio: this.combo > 1 ? Math.max(0, this.comboTimer / COMBO_WINDOW_SEC) : 0,
      xp: Math.round(this.xp),
      xpToNext: Math.round(this.xpToNext),
      level: this.level,
      dashCooldownRatio: dashRatio,
      dashReady: dashRatio <= 0.001,
      activePowerUps: { ...this.activePowerUps },
      boss,
      tutorial: { ...this.tutorial },
      announcer: this.announcerMsg ? { ...this.announcerMsg } : null,
      characterId: this.characterId,
      mode: this.mode,
      difficulty: this.settings.difficulty,
      dailyCode: this.mode === 'daily' ? this.dailyInfo.code : null,
      kills: this.kills,
      accuracy: computeAccuracy(this.shotsHit, this.shotsFired),
      levelUpChoices: [...this.levelUpChoices],
      finalStats: this.finalStats ? { ...this.finalStats } : null,
    };
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate(this.getHudSnapshot());
  }
}
