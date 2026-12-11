import type { DailyChallengeInfo } from './types';

/**
 * Deterministic 32-bit PRNG (Mulberry32) used for Daily Challenge seeds
 * and reproducible wave/upgrade rolls.
 */
export class SeededRNG {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0 || 0x6d2b79f5;
  }

  /** Returns a float in [0, 1). */
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns a float in [min, max). */
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** Returns an integer in [min, max] inclusive. */
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }

  /** Picks one item uniformly from a non-empty array. */
  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)];
  }
}

/** FNV-1a 32-bit string hash for converting date strings into numeric seeds. */
export function hashStringToSeed(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

const DAILY_MODIFIERS = [
  {
    name: 'Overclocked Grid',
    desc: 'Hostiles move 15% faster · +25% XP gain',
    enemySpeedMult: 1.15,
    enemyHpMult: 1.0,
    xpMult: 1.25,
    powerUpDropBonus: 0.04,
  },
  {
    name: 'Titanium Hulls',
    desc: 'Hostiles have +20% armor · Higher power-up drops',
    enemySpeedMult: 0.98,
    enemyHpMult: 1.2,
    xpMult: 1.15,
    powerUpDropBonus: 0.08,
  },
  {
    name: 'Surge Protocol',
    desc: 'Faster hostiles & higher drop density across all waves',
    enemySpeedMult: 1.1,
    enemyHpMult: 1.08,
    xpMult: 1.2,
    powerUpDropBonus: 0.1,
  },
  {
    name: 'Neon Blitz',
    desc: 'Glass-cannon arena: lighter foes, brisk pace, +30% XP',
    enemySpeedMult: 1.18,
    enemyHpMult: 0.88,
    xpMult: 1.3,
    powerUpDropBonus: 0.06,
  },
];

/** Formats a Date into YYYY-MM-DD in local time. */
export function formatDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Generates deterministic Daily Challenge configuration from a calendar date.
 */
export function getDailyChallengeInfo(dateOrKey?: Date | string): DailyChallengeInfo {
  const dateKey =
    typeof dateOrKey === 'string' ? dateOrKey : formatDateKey(dateOrKey ?? new Date());
  const seed = hashStringToSeed(`NEON-SIEGE-DAILY::${dateKey}`);
  const rng = new SeededRNG(seed);
  const mod = DAILY_MODIFIERS[rng.int(0, DAILY_MODIFIERS.length - 1)];
  const codeHex = (seed & 0xffffff).toString(16).toUpperCase().padStart(6, '0');

  return {
    dateKey,
    seed,
    code: `NS-${codeHex}`,
    modifierName: mod.name,
    modifierDesc: mod.desc,
    enemySpeedMult: mod.enemySpeedMult,
    enemyHpMult: mod.enemyHpMult,
    xpMult: mod.xpMult,
    powerUpDropBonus: mod.powerUpDropBonus,
  };
}
