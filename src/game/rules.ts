import type {
  AchievementDef,
  CharacterConfig,
  CharacterId,
  Difficulty,
  EnemyKind,
  PowerUpKind,
  RunStats,
  UpgradeOption,
  WavePlan,
} from './types';
import { SeededRNG } from './rng';

export const ARENA_WIDTH = 2200;
export const ARENA_HEIGHT = 1500;
export const ARENA_PADDING = 36;
export const COMBO_WINDOW_SEC = 3.6;
export const MAX_COMBO = 12;

export const CHARACTERS: Record<CharacterId, CharacterConfig> = {
  strider: {
    id: 'strider',
    name: 'VEX',
    callsign: 'STRIDER',
    role: 'High-Mobility Striker',
    abilityName: 'Phase Wake',
    abilityDesc: 'Faster movement & dash; dashing releases a lethal plasma wake that burns chasers.',
    primaryColor: '#00F0FF',
    secondaryColor: '#38BDF8',
    maxHp: 100,
    speed: 335,
    fireRate: 6.4,
    damage: 20,
    dashCooldown: 1.55,
    dashDistance: 215,
    bulletSpeed: 960,
    twinShot: false,
  },
  bastion: {
    id: 'bastion',
    name: 'KORA',
    callsign: 'BASTION',
    role: 'Heavy Twin-Gunner',
    abilityName: 'Aegis Pulse',
    abilityDesc: 'Twin-linked cannons & heavier armor; dashing triggers a defensive knockback pulse.',
    primaryColor: '#FF1E8A',
    secondaryColor: '#FFE600',
    maxHp: 135,
    speed: 275,
    fireRate: 5.0,
    damage: 16,
    dashCooldown: 2.15,
    dashDistance: 175,
    bulletSpeed: 880,
    twinShot: true,
  },
};

export interface DifficultyMod {
  label: string;
  enemyHpMult: number;
  enemySpeedMult: number;
  enemyDamageMult: number;
  spawnCountMult: number;
  scoreMult: number;
  powerUpDropChance: number;
}

export const DIFFICULTY_CONFIG: Record<Difficulty, DifficultyMod> = {
  easy: {
    label: 'Easy',
    enemyHpMult: 0.78,
    enemySpeedMult: 0.86,
    enemyDamageMult: 0.75,
    spawnCountMult: 0.85,
    scoreMult: 0.85,
    powerUpDropChance: 0.2,
  },
  normal: {
    label: 'Normal',
    enemyHpMult: 1.0,
    enemySpeedMult: 1.0,
    enemyDamageMult: 1.0,
    spawnCountMult: 1.0,
    scoreMult: 1.0,
    powerUpDropChance: 0.14,
  },
  hard: {
    label: 'Hard',
    enemyHpMult: 1.32,
    enemySpeedMult: 1.14,
    enemyDamageMult: 1.3,
    spawnCountMult: 1.2,
    scoreMult: 1.35,
    powerUpDropChance: 0.11,
  },
};

export const BOSS_NAMES = [
  'OVERLORD MK-I',
  'VORTEX CORE',
  'APEX SENTINEL',
  'CRIMSON MONOLITH',
  'HYPERION ZERO',
] as const;

export const UPGRADE_POOL: readonly UpgradeOption[] = [
  {
    id: 'dmg_amp',
    title: 'Plasma Overclock',
    category: 'damage',
    statDelta: '+22% Weapon Damage',
    description: 'Boosts projectile kinetic output across all primary fire.',
    accent: 'magenta',
  },
  {
    id: 'fire_rate',
    title: 'Cyclic Accelerator',
    category: 'fireRate',
    statDelta: '+18% Fire Rate',
    description: 'Tightens trigger cycle for sustained neon suppression.',
    accent: 'yellow',
  },
  {
    id: 'move_speed',
    title: 'Vector Thrusters',
    category: 'speed',
    statDelta: '+14% Move Speed',
    description: 'Upgrades lateral strafe acceleration and pursuit evasion.',
    accent: 'cyan',
  },
  {
    id: 'hull_plate',
    title: 'Nano Hull Plating',
    category: 'health',
    statDelta: '+25 Max HP & Repair 30',
    description: 'Reinforces chassis integrity and restores field armor immediately.',
    accent: 'cyan',
  },
  {
    id: 'phase_cap',
    title: 'Phase Capacitor',
    category: 'dash',
    statDelta: '-20% Dash Cooldown',
    description: 'Recharges blink thrusters faster for aggressive repositioning.',
    accent: 'cyan',
  },
  {
    id: 'crit_optics',
    title: 'Crit Optics',
    category: 'damage',
    statDelta: '+12% Crit Chance (2x)',
    description: 'Targeting matrix locks onto weak points for double damage.',
    accent: 'yellow',
  },
  {
    id: 'rail_pierce',
    title: 'Rail Penetrator',
    category: 'utility',
    statDelta: '+1 Bullet Pierce',
    description: 'Shots punch straight through lined-up hostiles.',
    accent: 'magenta',
  },
  {
    id: 'mag_core',
    title: 'Flux Magnetizer',
    category: 'utility',
    statDelta: '+55% Pickup Range & +10% Speed',
    description: 'Draws XP shards and power-ups from deep across the grid.',
    accent: 'yellow',
  },
];

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    id: 'first_blood',
    title: 'First Blood',
    description: 'Eliminate your first hostile in the arena.',
    accent: 'cyan',
  },
  {
    id: 'combo_5',
    title: 'Flow State',
    description: 'Reach a x5 kill combo multiplier.',
    accent: 'yellow',
  },
  {
    id: 'combo_10',
    title: 'Unstoppable Force',
    description: 'Reach a x10 kill combo multiplier.',
    accent: 'magenta',
  },
  {
    id: 'wave_5',
    title: 'Sector Contender',
    description: 'Survive through Wave 5 and face the first boss.',
    accent: 'cyan',
  },
  {
    id: 'boss_slayer',
    title: 'Apex Breaker',
    description: 'Destroy a Sector Boss.',
    accent: 'magenta',
  },
  {
    id: 'wave_10',
    title: 'Grid Veteran',
    description: 'Reach Wave 10 in a single run.',
    accent: 'yellow',
  },
  {
    id: 'untouchable',
    title: 'Untouchable',
    description: 'Clear an entire wave without taking damage.',
    accent: 'cyan',
  },
  {
    id: 'sharpshooter',
    title: 'Laser Precision',
    description: 'Finish a wave with at least 65% shot accuracy (15+ shots).',
    accent: 'yellow',
  },
  {
    id: 'bomb_sweep',
    title: 'Nova Detonation',
    description: 'Trigger a Screen-Clearing Bomb power-up.',
    accent: 'magenta',
  },
  {
    id: 'daily_runner',
    title: 'Daily Contender',
    description: 'Complete Wave 1 in Daily Challenge mode.',
    accent: 'cyan',
  },
];

/** Builds wave composition, difficulty scaling, and boss presence (every 5th wave). */
export function buildWavePlan(
  wave: number,
  difficulty: Difficulty,
  dailyHpMult = 1,
  dailySpeedMult = 1
): WavePlan {
  const safeWave = Math.max(1, Math.floor(wave));
  const diff = DIFFICULTY_CONFIG[difficulty];
  const isBossWave = safeWave % 5 === 0;

  // Keep Wave 1 approachable during interactive tutorial
  const baseCount =
    safeWave === 1
      ? 7
      : Math.round((7 + safeWave * 3.1 + Math.pow(safeWave, 1.18)) * diff.spawnCountMult);

  const totalEnemies = isBossWave ? Math.max(6, Math.round(baseCount * 0.55)) : baseCount;
  const spawnInterval = Math.max(0.28, 1.25 - safeWave * 0.065);

  const hpMult = (1 + (safeWave - 1) * 0.14) * diff.enemyHpMult * dailyHpMult;
  const speedMult = (1 + Math.min(0.65, (safeWave - 1) * 0.032)) * diff.enemySpeedMult * dailySpeedMult;
  const bulletSpeedMult = (1 + Math.min(0.55, (safeWave - 1) * 0.03)) * diff.enemySpeedMult;

  const weights: Record<Exclude<EnemyKind, 'boss'>, number> = {
    chaser: safeWave === 1 ? 100 : Math.max(24, 65 - safeWave * 2.5),
    shooter: safeWave < 2 ? 0 : Math.min(34, 14 + safeWave * 2.2),
    dasher: safeWave < 3 ? 0 : Math.min(28, 8 + (safeWave - 2) * 2.6),
    brute: safeWave < 4 ? 0 : Math.min(22, 6 + (safeWave - 3) * 2.1),
  };

  const bossIndex = Math.floor(safeWave / 5 - 1) % BOSS_NAMES.length;

  return {
    wave: safeWave,
    isBossWave,
    totalEnemies,
    spawnInterval,
    hpMult,
    speedMult,
    bulletSpeedMult,
    weights,
    bossName: isBossWave ? BOSS_NAMES[bossIndex] : undefined,
  };
}

/** Picks an enemy archetype from a wave's weighted table using the provided RNG. */
export function pickEnemyKind(
  weights: Record<Exclude<EnemyKind, 'boss'>, number>,
  rng: SeededRNG
): Exclude<EnemyKind, 'boss'> {
  const entries: Array<[Exclude<EnemyKind, 'boss'>, number]> = [
    ['chaser', weights.chaser],
    ['shooter', weights.shooter],
    ['dasher', weights.dasher],
    ['brute', weights.brute],
  ];
  const total = entries.reduce((sum, [, w]) => sum + Math.max(0, w), 0);
  if (total <= 0) return 'chaser';
  let roll = rng.next() * total;
  for (const [kind, weight] of entries) {
    roll -= Math.max(0, weight);
    if (roll <= 0) return kind;
  }
  return 'chaser';
}

/** Calculates XP required to advance from the given level to level + 1. */
export function xpForNextLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return Math.round(55 + (safeLevel - 1) * 35 + Math.pow(safeLevel - 1, 1.45) * 12);
}

/** Computes kill score applying combo multiplier and difficulty bonus. */
export function computeKillScore(
  baseScore: number,
  combo: number,
  difficulty: Difficulty
): number {
  const clampedCombo = Math.max(1, Math.min(MAX_COMBO, Math.floor(combo)));
  return Math.round(baseScore * clampedCombo * DIFFICULTY_CONFIG[difficulty].scoreMult);
}

/** Computes integer shot accuracy percentage (0..100). */
export function computeAccuracy(shotsHit: number, shotsFired: number): number {
  if (shotsFired <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((shotsHit / shotsFired) * 100)));
}

/** Rolls 3 distinct random upgrades, prioritizing core stat diversity. */
export function rollUpgradeChoices(rng: SeededRNG): UpgradeOption[] {
  const pool = [...UPGRADE_POOL];
  const chosen: UpgradeOption[] = [];
  while (chosen.length < 3 && pool.length > 0) {
    const idx = Math.floor(rng.next() * pool.length);
    chosen.push(pool.splice(idx, 1)[0]);
  }
  return chosen;
}

/** Picks a random power-up kind using the run RNG. */
export function rollPowerUpKind(rng: SeededRNG): PowerUpKind {
  const roll = rng.next();
  if (roll < 0.24) return 'shield';
  if (roll < 0.48) return 'rapidFire';
  if (roll < 0.72) return 'spreadShot';
  if (roll < 0.88) return 'slowMo';
  return 'bomb';
}

/** Circle-circle intersection check. */
export function circlesOverlap(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number
): boolean {
  const dx = ax - bx;
  const dy = ay - by;
  const r = ar + br;
  return dx * dx + dy * dy <= r * r;
}

/** Continuous swept segment-to-circle hit test to prevent fast bullet tunneling. */
export function segmentIntersectsCircle(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  cx: number,
  cy: number,
  radius: number
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) {
    return circlesOverlap(x1, y1, 0, cx, cy, radius);
  }
  let t = ((cx - x1) * dx + (cy - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const closestX = x1 + t * dx;
  const closestY = y1 + t * dy;
  const distX = cx - closestX;
  const distY = cy - closestY;
  return distX * distX + distY * distY <= radius * radius;
}

/** Clamps a position inside the playable arena boundaries. */
export function clampToArena(
  x: number,
  y: number,
  radius: number
): { x: number; y: number } {
  const minX = ARENA_PADDING + radius;
  const maxX = ARENA_WIDTH - ARENA_PADDING - radius;
  const minY = ARENA_PADDING + radius;
  const maxY = ARENA_HEIGHT - ARENA_PADDING - radius;
  return {
    x: Math.max(minX, Math.min(maxX, x)),
    y: Math.max(minY, Math.min(maxY, y)),
  };
}

export interface AchievementCheckContext {
  kills: number;
  combo: number;
  waveCleared: number;
  bossesDefeated: number;
  waveDamageTaken: number;
  waveShotsFired: number;
  waveShotsHit: number;
  usedBomb: boolean;
  isDaily: boolean;
}

/** Evaluates which achievement IDs are newly satisfied given current run context. */
export function evaluateNewAchievements(
  ctx: AchievementCheckContext,
  alreadyUnlocked: ReadonlySet<string>
): string[] {
  const unlockedNow: string[] = [];
  const check = (id: string, condition: boolean) => {
    if (condition && !alreadyUnlocked.has(id)) {
      unlockedNow.push(id);
    }
  };

  check('first_blood', ctx.kills >= 1);
  check('combo_5', ctx.combo >= 5);
  check('combo_10', ctx.combo >= 10);
  check('wave_5', ctx.waveCleared >= 5);
  check('boss_slayer', ctx.bossesDefeated >= 1);
  check('wave_10', ctx.waveCleared >= 10);
  check('untouchable', ctx.waveCleared >= 1 && ctx.waveDamageTaken === 0);
  check(
    'sharpshooter',
    ctx.waveCleared >= 1 &&
      ctx.waveShotsFired >= 15 &&
      computeAccuracy(ctx.waveShotsHit, ctx.waveShotsFired) >= 65
  );
  check('bomb_sweep', ctx.usedBomb);
  check('daily_runner', ctx.isDaily && ctx.waveCleared >= 1);

  return unlockedNow;
}

/** Creates an immutable snapshot of end-of-run statistics. */
export function createFinalRunStats(input: Omit<RunStats, 'accuracy'>): RunStats {
  return {
    ...input,
    accuracy: computeAccuracy(input.shotsHit, input.shotsFired),
  };
}
