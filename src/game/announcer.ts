import type { GameMode } from './types';

export interface WaveCommentaryPayload {
  wave: number;
  kills: number;
  accuracy: number;
  damageTaken: number;
  maxCombo: number;
  character: string;
  bossDefeated: boolean;
  mode: GameMode;
}

export interface CommentaryResult {
  line: string;
  source: 'gemini' | 'fallback';
}

/**
 * Generates a contextual, witty preset announcer line when the Gemini API
 * is unavailable, offline, or times out.
 */
export function buildFallbackCommentary(stats: WaveCommentaryPayload): string {
  const { wave, kills, accuracy, damageTaken, maxCombo, bossDefeated } = stats;

  if (bossDefeated) {
    const bossLines = [
      `Wave ${wave} boss vaporized—the grid just lost its finest hardware to ${kills} total takedowns.`,
      `Boss down on Wave ${wave}! Even the mainframe is sweating after that x${maxCombo} spree.`,
      `Sector boss scrapped on Wave ${wave}. Somebody call maintenance before the next swarm arrives.`,
    ];
    return bossLines[wave % bossLines.length];
  }

  if (damageTaken === 0 && wave >= 1) {
    const flawlessLines = [
      `Zero damage on Wave ${wave}—are you dodging bullets or negotiating with them?`,
      `Flawless Wave ${wave} sweep at ${accuracy}% accuracy. The hostiles barely scratched your shadow.`,
      `Untouched through Wave ${wave}! Clean footwork, ${kills} kills, zero paint chipped.`,
    ];
    return flawlessLines[(wave + kills) % flawlessLines.length];
  }

  if (accuracy >= 70) {
    return `Surgical ${accuracy}% accuracy on Wave ${wave}—every plasma bolt came with a receipt.`;
  }

  if (maxCombo >= 7) {
    return `A x${maxCombo} combo chain through Wave ${wave}? Keep that tempo and the grid will melt.`;
  }

  if (damageTaken >= 45) {
    return `Wave ${wave} cleared with ${damageTaken} hull damage taken—try dodging with Space next time, pilot.`;
  }

  if (accuracy > 0 && accuracy < 35) {
    return `Wave ${wave} survived with ${accuracy}% accuracy—bold strategy, suppressing the entire zip code.`;
  }

  const generalLines = [
    `Wave ${wave} scrubbed—${kills} hostiles down and the arena is already spooling up harder threats.`,
    `Solid Wave ${wave} hold at ${accuracy}% accuracy. Stay light on your thrusters for the next drop.`,
    `Wave ${wave} in the books with a x${maxCombo} peak combo. Don't blink—reinforcements incoming.`,
  ];
  return generalLines[wave % generalLines.length];
}

/**
 * Requests a short, witty Gemini commentary line from `/api/announcer`,
 * always resolving cleanly with a safe fallback on error or timeout.
 */
export async function fetchWaveCommentary(
  stats: WaveCommentaryPayload
): Promise<CommentaryResult> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3200);

  try {
    const res = await fetch('/api/announcer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(stats),
      signal: controller.signal,
    });

    if (!res.ok) {
      return { line: buildFallbackCommentary(stats), source: 'fallback' };
    }

    const data = (await res.json()) as { line?: string; source?: string };
    if (typeof data.line === 'string' && data.line.trim().length > 0) {
      return {
        line: data.line.trim(),
        source: data.source === 'gemini' ? 'gemini' : 'fallback',
      };
    }

    return { line: buildFallbackCommentary(stats), source: 'fallback' };
  } catch {
    return { line: buildFallbackCommentary(stats), source: 'fallback' };
  } finally {
    clearTimeout(timeoutId);
  }
}
