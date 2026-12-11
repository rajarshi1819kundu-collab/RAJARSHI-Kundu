import React from 'react';
import type { AchievementDef } from '../game/types';
import { Award } from 'lucide-react';

interface AchievementToastProps {
  achievement: AchievementDef | null;
}

export const AchievementToast: React.FC<AchievementToastProps> = ({ achievement }) => {
  if (!achievement) return null;

  const frameClass =
    achievement.accent === 'magenta'
      ? 'neon-frame-magenta'
      : achievement.accent === 'yellow'
        ? 'neon-frame-yellow'
        : 'neon-frame-cyan';

  const iconColor =
    achievement.accent === 'magenta'
      ? 'text-[#FF1E8A]'
      : achievement.accent === 'yellow'
        ? 'text-[#FFE600]'
        : 'text-cyan-300';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 pointer-events-none animate-toast-in"
    >
      <div className={`${frameClass} cyber-cut-sm px-4 py-3 flex items-center gap-3 max-w-xs`}>
        <Award className={`w-6 h-6 shrink-0 ${iconColor}`} />
        <div className="min-w-0">
          <div className="text-[10px] font-display tracking-widest uppercase text-slate-400">
            Achievement Unlocked
          </div>
          <div className="font-display font-bold text-sm text-white truncate">
            {achievement.title}
          </div>
          <div className="text-xs text-slate-300 leading-snug">{achievement.description}</div>
        </div>
      </div>
    </div>
  );
};
