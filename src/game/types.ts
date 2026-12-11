/**
 * Core type definitions for NEON SIEGE.
 * Kept framework-agnostic so pure game rules and tests import them cleanly.
 */

export type GamePhase =
  | 'splash'
  | 'menu'
  | 'playing'
  | 'paused'
  | 'levelup'
  | 'gameover';

export type Difficulty = 'easy' | 'normal' | 'hard';

export type GameMode = 'standard' | 'daily';

export type CharacterId = 'strider' | 'bastion';

export type EnemyKind = 'chaser' | 'shooter' | 'dasher' | 'brute' | 'boss';

export type PowerUpKind = 'shield' | 'rapidFire' | 'spreadShot' | 'slowMo' | 'bomb';

export interface CharacterConfig {
  id: CharacterId;
  name: string;
  callsign: string;
  role: string;
  abilityName: string;
  abilityDesc: string;
  primaryColor: string;
  secondaryColor: string;
  maxHp: number;
  speed: number;
  fireRate: number; // shots per second
  damage: number;
  dashCooldown: number;
  dashDistance: number;
  bulletSpeed: number;
  twinShot: boolean;
}

export interface GameSettings {
  muted: boolean;
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  difficulty: Difficulty;
  screenShake: boolean;
  touchControls: 'auto' | 'on' | 'off';
}

export interface DailyChallengeInfo {
  dateKey: string; // YYYY-MM-DD
  seed: number;
  code: string;
  modifierName: string;
  modifierDesc: string;
  enemySpeedMult: number;
  enemyHpMult: number;
  xpMult: number;
  powerUpDropBonus: number;
}

export interface UpgradeOption {
  id: string;
  title: string;
  category: 'damage' | 'speed' | 'health' | 'fireRate' | 'dash' | 'utility';
  statDelta: string;
  description: string;
  accent: 'cyan' | 'magenta' | 'yellow';
}

export interface ActivePowerUps {
  shield: number; // remaining shield charges (0..3)
  rapidFire: number; // remaining seconds
  spreadShot: number; // remaining seconds
  slowMo: number; // remaining seconds
}

export interface TutorialProgress {
  active: boolean;
  moved: boolean;
  shot: boolean;
  dashed: boolean;
  eliminated: boolean;
  completed: boolean;
}

export interface AnnouncerMessage {
  id: number;
  line: string;
  wave: number;
  source: 'gemini' | 'fallback';
  expiresAt: number;
}

export interface BossHudInfo {
  name: string;
  hp: number;
  maxHp: number;
  phase: number;
}

export interface RunStats {
  score: number;
  wave: number;
  kills: number;
  bossesDefeated: number;
  shotsFired: number;
  shotsHit: number;
  accuracy: number;
  damageTaken: number;
  maxCombo: number;
  level: number;
  durationSec: number;
  characterId: CharacterId;
  difficulty: Difficulty;
  mode: GameMode;
  dailyDateKey?: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  ghostHp: number;
  score: number;
  bestScore: number;
  wave: number;
  waveEnemiesRemaining: number;
  waveBanner: string | null;
  bossAlert: boolean;
  combo: number;
  comboTimerRatio: number; // 0..1
  xp: number;
  xpToNext: number;
  level: number;
  dashCooldownRatio: number; // 0 = ready, 1 = full cooldown
  dashReady: boolean;
  activePowerUps: ActivePowerUps;
  boss: BossHudInfo | null;
  tutorial: TutorialProgress;
  announcer: AnnouncerMessage | null;
  characterId: CharacterId;
  mode: GameMode;
  difficulty: Difficulty;
  dailyCode: string | null;
  kills: number;
  accuracy: number;
  levelUpChoices: UpgradeOption[];
  finalStats: RunStats | null;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  wave: number;
  kills: number;
  accuracy: number;
  characterId: CharacterId;
  difficulty: Difficulty;
  mode: GameMode;
  dailyDateKey?: string;
  timestamp: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  accent: 'cyan' | 'magenta' | 'yellow';
}

export interface UnlockedAchievement {
  id: string;
  unlockedAt: number;
}

export interface WavePlan {
  wave: number;
  isBossWave: boolean;
  totalEnemies: number;
  spawnInterval: number;
  hpMult: number;
  speedMult: number;
  bulletSpeedMult: number;
  weights: Record<Exclude<EnemyKind, 'boss'>, number>;
  bossName?: string;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  angle: number;
  hitFlash: number;
  koTimer: number; // > 0 when dissolving after death
  isDying: boolean;
  stateTimer: number;
  aiState: 'seek' | 'orbit' | 'windup' | 'charge' | 'recover' | 'spiral' | 'spread';
  telegraphAngle: number;
  telegraphRatio: number; // 0..1 visual windup progress
  attackCooldown: number;
  hasAttackToken: boolean;
  xpValue: number;
  scoreValue: number;
  bossPhase: number;
  bossPatternIndex: number;
  bossName: string;
  strafeDir: number;
}

export interface PickupEntity {
  id: number;
  kind: 'xp' | PowerUpKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  value: number;
  life: number;
  maxLife: number;
  bobPhase: number;
}

export interface PooledBullet {
  active: boolean;
  fromPlayer: boolean;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  life: number;
  maxLife: number;
  pierce: number;
  isCrit: boolean;
  hitIds: number[];
}

export interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  drag: number;
  shape: 'dot' | 'spark' | 'ring' | 'shard';
  rotation: number;
  vRot: number;
}

export interface PooledFloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface PooledAfterimage {
  active: boolean;
  x: number;
  y: number;
  angle: number;
  color: string;
  life: number;
  maxLife: number;
  characterId: CharacterId;
}

export interface PooledShockwave {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth: number;
}
