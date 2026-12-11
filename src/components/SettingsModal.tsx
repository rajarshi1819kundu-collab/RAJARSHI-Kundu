import React from 'react';
import type { Difficulty, GameSettings } from '../game/types';
import { X } from 'lucide-react';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdate: (next: GameSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdate,
  onClose,
}) => {
  const difficulties: Difficulty[] = ['easy', 'normal', 'hard'];
  const touchModes: Array<GameSettings['touchControls']> = ['auto', 'on', 'off'];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050711]/84 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="w-full max-w-md neon-frame-cyan cyber-cut p-6 animate-toast-in max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h2 id="settings-title" className="font-display text-2xl font-bold text-white">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="w-9 h-9 flex items-center justify-center border border-slate-700 hover:border-cyan-400 text-slate-300 hover:text-cyan-300 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col gap-5">
          {/* Audio Mute */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-white">Master Audio</div>
              <div className="text-xs text-slate-400">Toggle procedural SFX and synth soundtrack</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={!settings.muted}
              onClick={() => onUpdate({ ...settings, muted: !settings.muted })}
              className={`px-4 py-2 text-xs font-display font-bold uppercase tracking-wider cyber-cut-sm transition-colors ${
                !settings.muted
                  ? 'bg-cyan-400 text-[#050711]'
                  : 'bg-slate-800 text-slate-300 border border-slate-700'
              }`}
            >
              {settings.muted ? 'Muted' : 'Enabled'}
            </button>
          </div>

          {/* Volume Sliders */}
          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor="sfx-volume" className="text-slate-300">
                  Sound Effects Volume
                </label>
                <span className="font-mono-num text-cyan-300">
                  {Math.round(settings.sfxVolume * 100)}%
                </span>
              </div>
              <input
                id="sfx-volume"
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.sfxVolume * 100)}
                onChange={(e) =>
                  onUpdate({ ...settings, sfxVolume: Number(e.target.value) / 100 })
                }
                className="w-full accent-cyan-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor="music-volume" className="text-slate-300">
                  Synth Music Volume
                </label>
                <span className="font-mono-num text-cyan-300">
                  {Math.round(settings.musicVolume * 100)}%
                </span>
              </div>
              <input
                id="music-volume"
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.musicVolume * 100)}
                onChange={(e) =>
                  onUpdate({ ...settings, musicVolume: Number(e.target.value) / 100 })
                }
                className="w-full accent-cyan-400"
              />
            </div>
          </div>

          {/* Difficulty Selector */}
          <div>
            <div className="text-sm font-semibold text-white mb-2">Difficulty</div>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Difficulty">
              {difficulties.map((d) => {
                const active = settings.difficulty === d;
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdate({ ...settings, difficulty: d })}
                    className={`py-2.5 text-xs font-display font-bold uppercase tracking-wider cyber-cut-sm transition-colors ${
                      active
                        ? d === 'hard'
                          ? 'bg-[#FF1E8A] text-white'
                          : d === 'easy'
                            ? 'bg-cyan-400 text-[#050711]'
                            : 'bg-[#FFE600] text-[#050711]'
                        : 'bg-[#070B1A] border border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Screen Shake Toggle */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-white">Screen Shake</div>
              <div className="text-xs text-slate-400">Camera impact recoil on blasts and hits</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.screenShake}
              onClick={() => onUpdate({ ...settings, screenShake: !settings.screenShake })}
              className={`px-4 py-2 text-xs font-display font-bold uppercase tracking-wider cyber-cut-sm transition-colors ${
                settings.screenShake
                  ? 'bg-cyan-400 text-[#050711]'
                  : 'bg-slate-800 text-slate-300 border border-slate-700'
              }`}
            >
              {settings.screenShake ? 'On' : 'Off'}
            </button>
          </div>

          {/* Virtual Touch Controls Override */}
          <div>
            <div className="text-sm font-semibold text-white mb-2">On-Screen Touch Joysticks</div>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Touch Controls">
              {touchModes.map((mode) => {
                const active = settings.touchControls === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdate({ ...settings, touchControls: mode })}
                    className={`py-2 text-xs font-display font-bold uppercase tracking-wider cyber-cut-sm transition-colors ${
                      active
                        ? 'bg-cyan-400 text-[#050711]'
                        : 'bg-[#070B1A] border border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full py-2.5 bg-cyan-400 hover:bg-cyan-300 text-[#050711] font-display font-bold uppercase tracking-widest cyber-cut-sm transition-colors"
        >
          Done
        </button>
      </div>
    </div>
  );
};
