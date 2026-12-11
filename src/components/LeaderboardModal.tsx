import React, { useState } from 'react';
import type { GameMode, LeaderboardEntry } from '../game/types';
import { CHARACTERS, DIFFICULTY_CONFIG } from '../game/rules';
import { formatDateKey } from '../game/rng';
import { X } from 'lucide-react';

interface LeaderboardModalProps {
  entries: LeaderboardEntry[];
  initialTab?: GameMode;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  entries,
  initialTab = 'standard',
  onClose,
}) => {
  const [tab, setTab] = useState<GameMode>(initialTab);
  const today = formatDateKey();

  const filtered = entries
    .filter((e) => {
      if (tab === 'daily') return e.mode === 'daily' && e.dailyDateKey === today;
      return e.mode === 'standard';
    })
    .slice(0, 12);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050711]/84 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaderboard-title"
    >
      <div className="w-full max-w-2xl neon-frame-yellow cyber-cut p-6 animate-toast-in max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between mb-4 shrink-0">
          <div>
            <h2 id="leaderboard-title" className="font-display text-2xl font-bold text-white">
              Leaderboard
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {tab === 'daily' ? `Today's Seed · ${today}` : 'All-Time Standard Arena Rankings'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Leaderboard"
            className="w-9 h-9 flex items-center justify-center border border-slate-700 hover:border-yellow-400 text-slate-300 hover:text-yellow-300 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex gap-2 mb-4 shrink-0" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'standard'}
            onClick={() => setTab('standard')}
            className={`px-4 py-2 text-xs font-display font-bold uppercase tracking-wider cyber-cut-sm transition-colors ${
              tab === 'standard'
                ? 'bg-cyan-400 text-[#050711]'
                : 'bg-[#070B1A] border border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            Standard
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'daily'}
            onClick={() => setTab('daily')}
            className={`px-4 py-2 text-xs font-display font-bold uppercase tracking-wider cyber-cut-sm transition-colors ${
              tab === 'daily'
                ? 'bg-[#FFE600] text-[#050711]'
                : 'bg-[#070B1A] border border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            Daily Challenge
          </button>
        </div>

        {/* Rankings Table */}
        <div className="overflow-y-auto flex-1 border border-slate-800 bg-[#050814]">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No runs recorded yet for this board. Launch a mission to claim rank #1.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-display uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Pilot</th>
                  <th className="py-2.5 px-3 text-right">Score</th>
                  <th className="py-2.5 px-3 text-right">Wave</th>
                  <th className="py-2.5 px-3 text-right hidden sm:table-cell">Accuracy</th>
                  <th className="py-2.5 px-3 text-right hidden sm:table-cell">Loadout</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((entry, idx) => (
                  <tr
                    key={entry.id}
                    className="border-b border-slate-900/90 hover:bg-slate-900/50 transition-colors"
                  >
                    <td className="py-2.5 px-3 font-mono-num text-slate-400">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="py-2.5 px-3 font-display font-bold text-white">
                      {entry.name}
                    </td>
                    <td className="py-2.5 px-3 font-mono-num font-bold text-right text-[#FFE600]">
                      {entry.score.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 font-mono-num text-right text-cyan-300">
                      {entry.wave}
                    </td>
                    <td className="py-2.5 px-3 font-mono-num text-right text-slate-300 hidden sm:table-cell">
                      {entry.accuracy}%
                    </td>
                    <td className="py-2.5 px-3 text-right text-xs text-slate-400 hidden sm:table-cell">
                      {CHARACTERS[entry.characterId].name} ·{' '}
                      {DIFFICULTY_CONFIG[entry.difficulty].label}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-2.5 bg-cyan-400 hover:bg-cyan-300 text-[#050711] font-display font-bold uppercase tracking-widest cyber-cut-sm transition-colors shrink-0"
        >
          Close
        </button>
      </div>
    </div>
  );
};
