import React from 'react';
import type { HudSnapshot } from '../game/types';

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onMainMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onRestart,
  onOpenSettings,
  onMainMenu,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#050711]/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="w-full max-w-sm neon-frame-cyan cyber-cut p-6 animate-toast-in">
        <div className="text-center mb-5">
          <div className="text-xs font-display tracking-[0.25em] uppercase text-cyan-300">
            Simulation Halted
          </div>
          <h2 id="pause-title" className="font-display text-3xl font-bold text-white mt-1">
            Paused
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-6 text-center bg-[#050814] border border-slate-800 p-3">
          <div>
            <div className="text-[11px] text-slate-400">Wave</div>
            <div className="font-mono-num text-lg font-bold text-cyan-300">{hud.wave}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Score</div>
            <div className="font-mono-num text-lg font-bold text-white">
              {hud.score.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Kills</div>
            <div className="font-mono-num text-lg font-bold text-[#FFE600]">{hud.kills}</div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 bg-cyan-400 hover:bg-cyan-300 text-[#050711] font-display font-bold tracking-widest uppercase cyber-cut-sm transition-colors"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 bg-[#0A1128] hover:bg-slate-800 border border-slate-700 text-slate-100 font-display font-semibold tracking-wider uppercase text-sm cyber-cut-sm transition-colors"
          >
            Restart Run
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full py-2.5 bg-[#0A1128] hover:bg-slate-800 border border-slate-700 text-slate-100 font-display font-semibold tracking-wider uppercase text-sm cyber-cut-sm transition-colors"
          >
            Settings
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full py-2.5 text-slate-300 hover:text-[#FF1E8A] font-display font-semibold tracking-wider uppercase text-sm transition-colors"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
