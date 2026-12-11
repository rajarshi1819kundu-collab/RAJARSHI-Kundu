import type { GameSettings, LeaderboardEntry, UnlockedAchievement } from './types';
import { formatDateKey } from './rng';

const SETTINGS_KEY = 'neon_siege_settings_v1';
const LEADERBOARD_KEY = 'neon_siege_leaderboard_v1';
const ACHIEVEMENTS_KEY = 'neon_siege_achievements_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  muted: false,
  sfxVolume: 0.72,
  musicVolume: 0.48,
  difficulty: 'normal',
  screenShake: true,
  touchControls: 'auto',
};

function getSeedLeaderboard(): LeaderboardEntry[] {
  const today = formatDateKey();
  return [
    {
      id: 'seed-1',
      name: 'KAI-09',
      score: 18450,
      wave: 11,
      kills: 214,
      accuracy: 74,
      characterId: 'strider',
      difficulty: 'hard',
      mode: 'standard',
      timestamp: Date.now() - 86400000 * 3,
    },
    {
      id: 'seed-2',
      name: 'NYX',
      score: 12900,
      wave: 8,
      kills: 146,
      accuracy: 68,
      characterId: 'bastion',
      difficulty: 'normal',
      mode: 'standard',
      timestamp: Date.now() - 86400000 * 2,
    },
    {
      id: 'seed-3',
      name: 'VALKYRIE',
      score: 8650,
      wave: 6,
      kills: 98,
      accuracy: 63,
      characterId: 'strider',
      difficulty: 'normal',
      mode: 'standard',
      timestamp: Date.now() - 86400000,
    },
    {
      id: 'seed-daily-1',
      name: 'ZERO-DAY',
      score: 11200,
      wave: 7,
      kills: 132,
      accuracy: 71,
      characterId: 'strider',
      difficulty: 'normal',
      mode: 'daily',
      dailyDateKey: today,
      timestamp: Date.now() - 3600000 * 4,
    },
    {
      id: 'seed-daily-2',
      name: 'PULSE',
      score: 7400,
      wave: 5,
      kills: 84,
      accuracy: 61,
      characterId: 'bastion',
      difficulty: 'normal',
      mode: 'daily',
      dailyDateKey: today,
      timestamp: Date.now() - 3600000 * 2,
    },
  ];
}

function safeGetItem(key: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore quota or storage restriction errors cleanly
  }
}

export function loadSettings(): GameSettings {
  const raw = safeGetItem(SETTINGS_KEY);
  if (!raw) return { ...DEFAULT_SETTINGS };
  try {
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      muted: Boolean(parsed.muted),
      sfxVolume:
        typeof parsed.sfxVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.sfxVolume))
          : DEFAULT_SETTINGS.sfxVolume,
      musicVolume:
        typeof parsed.musicVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.musicVolume))
          : DEFAULT_SETTINGS.musicVolume,
      difficulty:
        parsed.difficulty === 'easy' || parsed.difficulty === 'hard'
          ? parsed.difficulty
          : 'normal',
      screenShake:
        typeof parsed.screenShake === 'boolean'
          ? parsed.screenShake
          : DEFAULT_SETTINGS.screenShake,
      touchControls:
        parsed.touchControls === 'on' || parsed.touchControls === 'off'
          ? parsed.touchControls
          : 'auto',
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  safeSetItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function loadLeaderboard(): LeaderboardEntry[] {
  const raw = safeGetItem(LEADERBOARD_KEY);
  if (!raw) {
    const seeded = getSeedLeaderboard();
    saveLeaderboard(seeded);
    return seeded;
  }
  try {
    const parsed = JSON.parse(raw) as LeaderboardEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return getSeedLeaderboard();
    }
    return parsed.sort((a, b) => b.score - a.score);
  } catch {
    return getSeedLeaderboard();
  }
}

export function saveLeaderboard(entries: LeaderboardEntry[]): void {
  safeSetItem(LEADERBOARD_KEY, JSON.stringify(entries.slice(0, 40)));
}

export function addLeaderboardEntry(
  entry: Omit<LeaderboardEntry, 'id' | 'timestamp'>
): LeaderboardEntry[] {
  const existing = loadLeaderboard();
  const next: LeaderboardEntry = {
    ...entry,
    name: entry.name.trim().toUpperCase().slice(0, 14) || 'RUNNER',
    id: `run-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
  };
  const updated = [...existing, next]
    .sort((a, b) => b.score - a.score)
    .slice(0, 40);
  saveLeaderboard(updated);
  return updated;
}

export function getBestScore(mode: 'standard' | 'daily', dailyDateKey?: string): number {
  const entries = loadLeaderboard().filter((e) => {
    if (e.mode !== mode) return false;
    if (mode === 'daily' && dailyDateKey) {
      return e.dailyDateKey === dailyDateKey;
    }
    return true;
  });
  return entries.length > 0 ? entries[0].score : 0;
}

export function loadAchievements(): UnlockedAchievement[] {
  const raw = safeGetItem(ACHIEVEMENTS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as UnlockedAchievement[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAchievements(unlocked: UnlockedAchievement[]): void {
  safeSetItem(ACHIEVEMENTS_KEY, JSON.stringify(unlocked));
}
