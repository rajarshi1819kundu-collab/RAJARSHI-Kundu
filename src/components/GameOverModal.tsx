import React, { useState } from 'react';
import type { RunStats } from '../game/types';
import { CHARACTERS, DIFFICULTY_CONFIG } from '../game/rules';

interface GameOverModalProps {
  stats: RunStats;
  bestScore: number;
  onSaveScore: (callsign: string) => void;
  onPlayAgain: () => void;
  onOpenLeaderboard: () => void;
  onMainMenu: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  stats,
  bestScore,
  onSaveScore,
  onPlayAgain,
  onOpenLeaderboard,
  onMainMenu,
}) => {
  const [callsign, setCallsign] = useState('RUNNER');
  const [saved, setSaved] = useState(false);

  const isNewBest = stats.score > 0 && stats.score >= bestScore;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (saved) return;
    onSaveScore(callsign);
    setSaved(true);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#050711]/86 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
    >
      <div className="w-full max-w-lg neon-frame-magenta cyber-cut p-6 sm:p-7 animate-toast-in my-auto">
        <div className="text-center mb-5">
          <div className="text-xs font-display tracking-[0.25em] uppercase text-[#FF1E8A]">
            {isNewBest ? 'New High Score' : 'Signal Lost'}
          </div>
          <h2 id="gameover-title" className="font-display text-3xl sm:text-4xl font-bold text-white mt-1">
            Game Over
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {CHARACTERS[stats.characterId].name} · {DIFFICULTY_CONFIG[stats.difficulty].label} ·{' '}
            {stats.mode === 'daily' ? `Daily (${stats.dailyDateKey})` : 'Standard Arena'}
          </p>
        </div>

        {/* Core Run Stats */}
        <div className="grid grid-cols-3 gap-2.5 mb-5">
          <StatTile label="Final Score" value={stats.score.toLocaleString()} accent="text-[#FFE600]" />
          <StatTile label="Wave Reached" value={String(stats.wave)} accent="text-cyan-300" />
          <StatTile label="Eliminations" value={String(stats.kills)} accent="text-white" />
          <StatTile label="Accuracy" value={`${stats.accuracy}%`} accent="text-cyan-300" />
          <StatTile label="Best Combo" value={`x${stats.maxCombo}`} accent="text-[#FF1E8A]" />
          <StatTile label="Level" value={`LV ${stats.level}`} accent="text-white" />
        </div>

        {/* Save to Local Leaderboard */}
        <form onSubmit={handleSave} className="mb-5">
          <label htmlFor="pilot-callsign" className="block text-xs text-slate-300 mb-1.5">
            Save score to leaderboard
          </label>
          <div className="flex gap-2">
            <input
              id="pilot-callsign"
              type="text"
              maxLength={14}
              value={callsign}
              disabled={saved}
              onChange={(e) => setCallsign(e.target.value)}
              placeholder="Enter callsign"
              className="flex-1 px-3 py-2 bg-[#050814] border border-slate-700 text-sm font-mono-num uppercase text-white placeholder:text-slate-500 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={saved}
              className={`px-4 py-2 font-display font-bold text-xs tracking-wider uppercase cyber-cut-sm transition-colors whitespace-nowrap ${
                saved
                  ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 cursor-default'
                  : 'bg-[#FFE600] hover:bg-yellow-300 text-[#050711]'
              }`}
            >
              {saved ? 'Saved' : 'Save Score'}
            </button>
          </div>
        </form>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="flex-1 py-3 bg-cyan-400 hover:bg-cyan-300 text-[#050711] font-display font-bold tracking-widest uppercase cyber-cut-sm transition-colors"
          >
            Play Again
          </button>
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="px-4 py-3 bg-[#0A1128] hover:bg-slate-800 border border-slate-700 text-slate-100 font-display font-semibold text-sm tracking-wider uppercase cyber-cut-sm transition-colors whitespace-nowrap"
          >
            Leaderboard
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="px-4 py-3 bg-[#0A1128] hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white font-display font-semibold text-sm tracking-wider uppercase cyber-cut-sm transition-colors whitespace-nowrap"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};

const StatTile: React.FC<{ label: string; value: string; accent: string }> = ({
  label,
  value,
  accent,
}) => (
  <div className="bg-[#060916] border border-slate-800 p-2.5 text-center">
    <div className="text-[11px] text-slate-400">{label}</div>
    <div className={`font-mono-num text-lg sm:text-xl font-bold mt-0.5 ${accent}`}>{value}</div>
  </div>
);
