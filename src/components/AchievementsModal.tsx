import React from 'react';
import { ACHIEVEMENTS } from '../game/rules';
import type { UnlockedAchievement } from '../game/types';
import { Award, Lock, X } from 'lucide-react';

interface AchievementsModalProps {
  unlocked: UnlockedAchievement[];
  onClose: () => void;
}

export const AchievementsModal: React.FC<AchievementsModalProps> = ({ unlocked, onClose }) => {
  const unlockedMap = new Map(unlocked.map((u) => [u.id, u.unlockedAt]));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050711]/84 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="achievements-title"
    >
      <div className="w-full max-w-2xl neon-frame-magenta cyber-cut p-6 animate-toast-in max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between mb-4 shrink-0">
          <div>
            <h2 id="achievements-title" className="font-display text-2xl font-bold text-white">
              Achievements
            </h2>
            <p className="text-xs text-slate-400 font-mono-num mt-0.5">
              {unlocked.length} of {ACHIEVEMENTS.length} unlocked
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Achievements"
            className="w-9 h-9 flex items-center justify-center border border-slate-700 hover:border-pink-400 text-slate-300 hover:text-pink-300 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-y-auto pr-1 flex-1">
          {ACHIEVEMENTS.map((ach) => {
            const isUnlocked = unlockedMap.has(ach.id);
            const accentClass =
              ach.accent === 'magenta'
                ? 'text-[#FF1E8A] border-[#FF1E8A]/50'
                : ach.accent === 'yellow'
                  ? 'text-[#FFE600] border-[#FFE600]/50'
                  : 'text-cyan-300 border-cyan-400/50';

            return (
              <div
                key={ach.id}
                className={`p-3.5 border bg-[#060916] flex items-start gap-3 ${
                  isUnlocked ? accentClass : 'border-slate-800 opacity-65'
                }`}
              >
                <div className="mt-0.5 shrink-0">
                  {isUnlocked ? (
                    <Award className="w-5 h-5" />
                  ) : (
                    <Lock className="w-5 h-5 text-slate-500" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm text-white">
                    {ach.title}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5 leading-snug">
                    {ach.description}
                  </div>
                </div>
              </div>
            );
          })}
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
