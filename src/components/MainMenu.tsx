import React from 'react';
import type { CharacterId, DailyChallengeInfo, Difficulty, GameMode } from '../game/types';
import { CHARACTERS, DIFFICULTY_CONFIG } from '../game/rules';
import { NeonLogo, ShipIcon } from './NeonLogo';
import { HelpCircle, Settings, Trophy, Award, Volume2, VolumeX, Calendar } from 'lucide-react';

interface MainMenuProps {
  characterId: CharacterId;
  mode: GameMode;
  difficulty: Difficulty;
  dailyInfo: DailyChallengeInfo;
  muted: boolean;
  unlockedCount: number;
  totalAchievements: number;
  onSelectCharacter: (id: CharacterId) => void;
  onSelectMode: (mode: GameMode) => void;
  onStart: () => void;
  onOpenHowToPlay: () => void;
  onOpenLeaderboard: () => void;
  onOpenAchievements: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  characterId,
  mode,
  difficulty,
  dailyInfo,
  muted,
  unlockedCount,
  totalAchievements,
  onSelectCharacter,
  onSelectMode,
  onStart,
  onOpenHowToPlay,
  onOpenLeaderboard,
  onOpenAchievements,
  onOpenSettings,
  onToggleMute,
}) => {
  const charList: CharacterId[] = ['strider', 'bastion'];

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-6 md:p-8 overflow-y-auto">
      {/* Top Utility Row (Compact, zero marketing nav bar) */}
      <div className="flex items-center justify-between w-full max-w-5xl mx-auto shrink-0">
        <div className="text-xs sm:text-sm text-slate-300 flex items-center gap-2 font-mono-num">
          <span className="text-cyan-300 font-semibold">{DIFFICULTY_CONFIG[difficulty].label}</span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="text-slate-400">
            Achievements {unlockedCount}/{totalAchievements}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="w-10 h-10 flex items-center justify-center neon-frame-cyan cyber-cut-sm text-cyan-300 hover:bg-cyan-400/15 transition-colors"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open Settings"
            className="w-10 h-10 flex items-center justify-center neon-frame-cyan cyber-cut-sm text-cyan-300 hover:bg-cyan-400/15 transition-colors"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Focal Centerpiece over Live Arena Backdrop */}
      <main className="w-full max-w-4xl mx-auto flex flex-col items-center gap-5 sm:gap-6 my-auto py-3">
        <div className="flex flex-col items-center gap-2 text-center">
          <NeonLogo />
          <p className="text-sm sm:text-base text-slate-200 max-w-md text-balance hud-text-shadow">
            Outlast relentless neon waves, shatter sector bosses, and climb the arena grid.
          </p>
        </div>

        {/* Mode Segmented Toggle (Standard vs Daily Seeded Challenge) */}
        <div
          className="inline-flex items-center p-1 bg-[#070B19]/92 border border-cyan-400/30 cyber-cut-sm gap-1"
          role="group"
          aria-label="Game Mode"
        >
          <button
            type="button"
            onClick={() => onSelectMode('standard')}
            aria-pressed={mode === 'standard'}
            className={`px-4 py-2 text-xs sm:text-sm font-display font-semibold tracking-wider uppercase transition-all whitespace-nowrap shrink-0 ${
              mode === 'standard'
                ? 'bg-cyan-400 text-[#050711]'
                : 'text-slate-300 hover:text-cyan-200'
            }`}
          >
            Standard Arena
          </button>
          <button
            type="button"
            onClick={() => onSelectMode('daily')}
            aria-pressed={mode === 'daily'}
            className={`px-4 py-2 text-xs sm:text-sm font-display font-semibold tracking-wider uppercase transition-all flex items-center gap-2 whitespace-nowrap shrink-0 ${
              mode === 'daily'
                ? 'bg-[#FFE600] text-[#050711]'
                : 'text-slate-300 hover:text-yellow-200'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Daily Challenge</span>
          </button>
        </div>

        {mode === 'daily' && (
          <div className="neon-frame-yellow cyber-cut-sm px-4 py-2.5 text-center max-w-xl w-full">
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs sm:text-sm">
              <span className="font-mono-num text-[#FFE600] font-bold">
                Seed {dailyInfo.code}
              </span>
              <span aria-hidden="true" className="text-slate-500">
                ·
              </span>
              <span className="font-display font-semibold text-white">
                {dailyInfo.modifierName}
              </span>
              <span aria-hidden="true" className="text-slate-500">
                ·
              </span>
              <span className="text-slate-300">{dailyInfo.dateKey}</span>
            </div>
            <p className="text-xs text-slate-300 mt-1">{dailyInfo.modifierDesc}</p>
          </div>
        )}

        {/* Two Playable Characters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 w-full max-w-2xl">
          {charList.map((id) => {
            const c = CHARACTERS[id];
            const selected = characterId === id;
            const isCyan = id === 'strider';
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectCharacter(id)}
                aria-pressed={selected}
                className={`text-left p-4 cyber-cut transition-transform duration-150 active:scale-[0.99] ${
                  selected
                    ? isCyan
                      ? 'neon-frame-cyan border-cyan-300 shadow-[0_0_26px_rgba(0,240,255,0.28)]'
                      : 'neon-frame-magenta border-[#FF1E8A] shadow-[0_0_26px_rgba(255,30,138,0.28)]'
                    : 'bg-[#080C1A]/85 border border-slate-700/70 hover:border-slate-500'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 flex items-center justify-center bg-[#050711] border border-slate-800 shrink-0">
                    <ShipIcon characterId={id} className="w-10 h-10" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span
                        className={`font-display text-lg font-bold tracking-wide ${
                          isCyan ? 'text-cyan-300' : 'text-[#FF1E8A]'
                        }`}
                      >
                        {c.name} · {c.callsign}
                      </span>
                      <span className="text-xs font-mono-num text-slate-400 shrink-0">
                        {c.maxHp} HP
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-0.5 truncate">{c.role}</p>
                  </div>
                </div>

                <p className="text-xs text-slate-300 mt-3 leading-relaxed">
                  <strong className="text-white font-semibold">{c.abilityName}:</strong>{' '}
                  {c.abilityDesc}
                </p>

                <div className="mt-3 flex items-center gap-4 text-[11px] font-mono-num text-slate-400">
                  <span>Speed {c.speed}</span>
                  <span aria-hidden="true">·</span>
                  <span>Fire {c.fireRate.toFixed(1)}/s</span>
                  <span aria-hidden="true">·</span>
                  <span>Dash {c.dashCooldown.toFixed(1)}s</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Single Dominant Primary CTA + Compact Secondary Row */}
        <div className="flex flex-col items-center gap-3 w-full max-w-md">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="w-full sm:w-72 py-3.5 px-8 bg-cyan-400 hover:bg-cyan-300 active:scale-[0.98] text-[#050711] font-display font-bold text-lg tracking-widest uppercase cyber-cut transition-all shadow-[0_0_28px_rgba(0,240,255,0.45)] whitespace-nowrap"
          >
            {mode === 'daily' ? 'Start Daily Run' : 'Start Game'}
          </button>

          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onOpenHowToPlay}
              className="px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-200 hover:text-cyan-300 bg-[#0A1024]/88 border border-slate-700/80 hover:border-cyan-400/50 cyber-cut-sm transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>How to Play</span>
            </button>
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-200 hover:text-[#FFE600] bg-[#0A1024]/88 border border-slate-700/80 hover:border-yellow-400/50 cyber-cut-sm transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Leaderboard</span>
            </button>
            <button
              type="button"
              onClick={onOpenAchievements}
              className="px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-200 hover:text-[#FF1E8A] bg-[#0A1024]/88 border border-slate-700/80 hover:border-pink-500/50 cyber-cut-sm transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Award className="w-3.5 h-3.5" />
              <span>Achievements</span>
            </button>
          </div>
        </div>
      </main>

      {/* Bottom Safe-Margin Flat Control Hint */}
      <div className="w-full text-center text-xs text-slate-400 tracking-wide shrink-0 pt-2">
        WASD Move · Mouse Aim &amp; Shoot · Space Dash · P Pause · M Mute
      </div>
    </div>
  );
};
