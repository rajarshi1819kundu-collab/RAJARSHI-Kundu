import React from 'react';
import type { UpgradeOption } from '../game/types';

interface LevelUpModalProps {
  level: number;
  choices: UpgradeOption[];
  onSelect: (upgradeId: string) => void;
}

export const LevelUpModal: React.FC<LevelUpModalProps> = ({ level, choices, onSelect }) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#050711]/84 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="levelup-title"
    >
      <div className="w-full max-w-2xl neon-frame-yellow cyber-cut p-5 sm:p-7 animate-toast-in">
        <div className="text-center mb-5">
          <div className="text-xs font-display tracking-[0.25em] uppercase text-[#FFE600]">
            Level {level} Reached
          </div>
          <h2
            id="levelup-title"
            className="font-display text-2xl sm:text-3xl font-bold text-white mt-1"
          >
            Choose an Upgrade
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Click a module or press 1, 2, or 3 to deploy immediately.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          {choices.map((u, idx) => {
            const borderClass =
              u.accent === 'magenta'
                ? 'border-[#FF1E8A]/60 hover:border-[#FF1E8A] hover:bg-[#FF1E8A]/10'
                : u.accent === 'yellow'
                  ? 'border-[#FFE600]/60 hover:border-[#FFE600] hover:bg-[#FFE600]/10'
                  : 'border-cyan-400/60 hover:border-cyan-300 hover:bg-cyan-400/10';
            const accentText =
              u.accent === 'magenta'
                ? 'text-[#FF1E8A]'
                : u.accent === 'yellow'
                  ? 'text-[#FFE600]'
                  : 'text-cyan-300';

            return (
              <button
                key={u.id}
                type="button"
                onClick={() => onSelect(u.id)}
                className={`text-left p-4 bg-[#070B1A] border ${borderClass} cyber-cut-sm transition-transform duration-150 active:scale-[0.98] flex flex-col justify-between gap-3`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-mono-num text-slate-400 mb-2">
                    <span>Option {idx + 1}</span>
                    <span className="text-slate-300">[{idx + 1}]</span>
                  </div>
                  <div className="font-display text-base sm:text-lg font-bold text-white leading-snug">
                    {u.title}
                  </div>
                  <div className={`font-mono-num text-xs sm:text-sm font-bold mt-1.5 ${accentText}`}>
                    {u.statDelta}
                  </div>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{u.description}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
