import React from 'react';
import type { HudSnapshot } from '../game/types';
import { CHARACTERS } from '../game/rules';
import { Pause, Volume2, VolumeX, Shield, Zap, Flame, Clock, Check } from 'lucide-react';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onPause: () => void;
  onToggleMute: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({ hud, muted, onPause, onToggleMute }) => {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const ghostPct = Math.max(hpPct, Math.min(100, (hud.ghostHp / Math.max(1, hud.maxHp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));
  const dashFillPct = Math.round((1 - hud.dashCooldownRatio) * 100);
  const charCfg = CHARACTERS[hud.characterId];
  const lowHp = hpPct <= 30;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none flex flex-col justify-between p-3 sm:p-5">
      {/* Top Perimeter Row: Left Vitality/Dash | Center Wave & Boss | Right Score/Combo/Utility */}
      <div className="flex items-start justify-between gap-3 w-full">
        {/* TOP-LEFT: Vitality, XP & Dash */}
        <div className="w-40 sm:w-64 flex flex-col gap-2">
          <div className="bg-[#070B1A]/88 border border-cyan-400/30 cyber-cut-sm px-2.5 sm:px-3 py-2 sm:py-2.5">
            <div className="flex items-baseline justify-between gap-2 mb-1.5">
              <span className="text-[11px] font-display font-semibold tracking-widest uppercase text-slate-400">
                {charCfg.name} HP
              </span>
              <span
                className={`font-mono-num text-sm sm:text-base font-bold ${
                  lowHp ? 'text-[#FF1E8A]' : 'text-white'
                }`}
              >
                {hud.hp}
                <span className="text-slate-400 text-xs">/{hud.maxHp}</span>
              </span>
            </div>

            {/* Health Bar with delayed trailing ghost damage bar (compositor scaleX) */}
            <div className="relative h-2.5 w-full bg-slate-900 overflow-hidden">
              <div
                className="absolute inset-0 bg-[#FFE600]/80 origin-left"
                style={{ transform: `scaleX(${ghostPct / 100})` }}
              />
              <div
                className={`absolute inset-0 origin-left ${
                  lowHp ? 'bg-[#FF1E8A]' : 'bg-cyan-400'
                }`}
                style={{ transform: `scaleX(${hpPct / 100})` }}
              />
            </div>

            {/* XP Progress & Level */}
            <div className="mt-2 flex items-center gap-2">
              <span className="text-[10px] font-mono-num font-bold text-[#FFE600] whitespace-nowrap">
                LV {hud.level}
              </span>
              <div className="flex-1 h-1.5 bg-slate-900 overflow-hidden">
                <div
                  className="h-full w-full bg-[#FFE600] origin-left"
                  style={{ transform: `scaleX(${xpPct / 100})` }}
                />
              </div>
            </div>

            {/* Dash Cooldown Meter */}
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-[10px] font-display tracking-wider uppercase text-slate-400">
                Dash [Space]
              </span>
              <span
                className={`text-[10px] font-mono-num font-bold ${
                  hud.dashReady ? 'text-cyan-300' : 'text-slate-400'
                }`}
              >
                {hud.dashReady ? 'READY' : `${dashFillPct}%`}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full bg-slate-900 overflow-hidden">
              <div
                className={`h-full w-full origin-left ${
                  hud.dashReady ? 'bg-cyan-300' : 'bg-cyan-500/55'
                }`}
                style={{ transform: `scaleX(${dashFillPct / 100})` }}
              />
            </div>
          </div>

          {/* Active Power-Ups Row */}
          {(hud.activePowerUps.shield > 0 ||
            hud.activePowerUps.rapidFire > 0 ||
            hud.activePowerUps.spreadShot > 0 ||
            hud.activePowerUps.slowMo > 0) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {hud.activePowerUps.shield > 0 && (
                <div className="flex items-center gap-1.5 px-2 py-1 bg-[#070B1A]/90 border border-cyan-400/50 text-cyan-300 text-xs font-mono-num">
                  <Shield className="w-3.5 h-3.5" />
                  <span>{hud.activePowerUps.shield}</span>
                </div>
              )}
              {hud.activePowerUps.rapidFire > 0 && (
                <div className="flex items-center gap-1.5 px-2 py-1 bg-[#070B1A]/90 border border-yellow-400/60 text-[#FFE600] text-xs font-mono-num">
                  <Zap className="w-3.5 h-3.5" />
                  <span>{hud.activePowerUps.rapidFire.toFixed(1)}s</span>
                </div>
              )}
              {hud.activePowerUps.spreadShot > 0 && (
                <div className="flex items-center gap-1.5 px-2 py-1 bg-[#070B1A]/90 border border-pink-500/60 text-[#FF1E8A] text-xs font-mono-num">
                  <Flame className="w-3.5 h-3.5" />
                  <span>{hud.activePowerUps.spreadShot.toFixed(1)}s</span>
                </div>
              )}
              {hud.activePowerUps.slowMo > 0 && (
                <div className="flex items-center gap-1.5 px-2 py-1 bg-[#070B1A]/90 border border-sky-400/60 text-sky-300 text-xs font-mono-num">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{hud.activePowerUps.slowMo.toFixed(1)}s</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* TOP-CENTER: Wave Counter, Boss Health Bar & AI Announcer */}
        <div className="flex-1 max-w-lg flex flex-col items-center gap-2 pt-0.5">
          <div className="flex items-center gap-3 text-center hud-text-shadow">
            <span className="font-display text-lg sm:text-2xl font-bold tracking-widest text-white">
              WAVE {String(hud.wave).padStart(2, '0')}
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="font-mono-num text-xs sm:text-sm text-cyan-300">
              {hud.waveEnemiesRemaining} left
            </span>
            {hud.dailyCode && (
              <>
                <span aria-hidden="true" className="hidden sm:inline text-slate-600">
                  ·
                </span>
                <span className="hidden sm:inline font-mono-num text-xs text-[#FFE600]">
                  {hud.dailyCode}
                </span>
              </>
            )}
          </div>

          {/* Dedicated Boss Health Bar */}
          {hud.boss && (
            <div className="w-full max-w-md bg-[#11081A]/90 border border-[#FF1E8A]/60 cyber-cut-sm px-3 py-2">
              <div className="flex items-baseline justify-between text-xs mb-1">
                <span className="font-display font-bold tracking-wider text-[#FF1E8A]">
                  {hud.boss.name} · PHASE {hud.boss.phase}
                </span>
                <span className="font-mono-num text-slate-200">
                  {hud.boss.hp}/{hud.boss.maxHp}
                </span>
              </div>
              <div className="h-2.5 w-full bg-slate-950 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#FF1E8A] to-[#FFE600] transition-all duration-100"
                  style={{
                    width: `${Math.max(0, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100)}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Wave Transition / Boss Alert Banner */}
          {hud.waveBanner && (
            <div
              className={`px-4 py-1.5 font-display text-sm sm:text-base font-bold tracking-[0.2em] uppercase animate-toast-in ${
                hud.bossAlert
                  ? 'bg-[#210715]/92 border border-[#FF1E8A] text-[#FFE600]'
                  : 'bg-[#070D1F]/88 border border-cyan-400/50 text-cyan-300'
              }`}
            >
              {hud.waveBanner}
            </div>
          )}

          {/* AI Announcer (HEX) Between-Wave Commentary */}
          {hud.announcer && (
            <div
              key={hud.announcer.id}
              className="w-full max-w-md bg-[#080D20]/92 border border-cyan-400/40 cyber-cut-sm px-3.5 py-2 animate-toast-in"
            >
              <div className="flex items-center justify-between text-[10px] font-display tracking-widest uppercase text-cyan-300 mb-0.5">
                <span>HEX Announcer</span>
                <span className="text-slate-400 font-mono-num">Wave {hud.announcer.wave}</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-100 leading-snug">
                {hud.announcer.line}
              </p>
            </div>
          )}
        </div>

        {/* TOP-RIGHT: Score, Combo & Utility Controls */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2 pointer-events-auto">
            <div className="text-right mr-1 pointer-events-none hud-text-shadow">
              <div className="text-[10px] font-display tracking-widest uppercase text-slate-400">
                Score
              </div>
              <div
                data-testid="hud-score"
                className="font-mono-num text-xl sm:text-3xl font-bold text-white leading-none"
              >
                {hud.score.toLocaleString()}
              </div>
            </div>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? 'Unmute Audio [M]' : 'Mute Audio [M]'}
              title="Toggle Mute (M)"
              className="w-9 h-9 flex items-center justify-center bg-[#070B1A]/88 border border-cyan-400/35 text-cyan-300 hover:bg-cyan-400/15 cyber-cut-sm transition-colors"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Pause Game [P]"
              title="Pause (P / Esc)"
              className="w-9 h-9 flex items-center justify-center bg-[#070B1A]/88 border border-cyan-400/35 text-cyan-300 hover:bg-cyan-400/15 cyber-cut-sm transition-colors"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* Combo Multiplier Readout */}
          {hud.combo > 1 && (
            <div className="bg-[#16091F]/90 border border-[#FF1E8A]/60 cyber-cut-sm px-3 py-1.5 text-right min-w-[108px]">
              <div className="flex items-baseline justify-end gap-1.5">
                <span className="text-[10px] font-display tracking-widest uppercase text-pink-300">
                  Combo
                </span>
                <span className="font-mono-num text-lg sm:text-xl font-bold text-[#FFE600]">
                  x{hud.combo}
                </span>
              </div>
              <div className="mt-1 h-1 w-full bg-slate-900 overflow-hidden">
                <div
                  className="h-full w-full bg-[#FF1E8A] origin-left"
                  style={{ transform: `scaleX(${hud.comboTimerRatio})` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom-Center: Interactive Wave 1 Tutorial Checklist (lifted above mobile joysticks on small viewports) */}
      {hud.tutorial.active && !hud.tutorial.completed && (
        <div className="mx-auto mb-36 sm:mb-2 bg-[#070B1A]/90 border border-cyan-400/40 cyber-cut-sm px-3.5 sm:px-4 py-2 max-w-2xl">
          <div className="flex flex-wrap items-center justify-center gap-x-3.5 sm:gap-x-4 gap-y-1.5 text-[11px] sm:text-xs">
            <TutorialStep done={hud.tutorial.moved} label="Move (WASD)" />
            <TutorialStep done={hud.tutorial.shot} label="Aim & Shoot (Click)" />
            <TutorialStep done={hud.tutorial.dashed} label="Dash (Space)" />
            <TutorialStep done={hud.tutorial.eliminated} label="Eliminate Hostile" />
          </div>
        </div>
      )}
    </div>
  );
};

const TutorialStep: React.FC<{ done: boolean; label: string }> = ({ done, label }) => (
  <span
    className={`inline-flex items-center gap-1.5 font-medium transition-colors ${
      done ? 'text-cyan-300 line-through opacity-75' : 'text-slate-100'
    }`}
  >
    <span
      className={`w-4 h-4 inline-flex items-center justify-center border text-[10px] ${
        done
          ? 'bg-cyan-400 border-cyan-400 text-[#050711]'
          : 'border-slate-500 text-transparent'
      }`}
    >
      <Check className="w-3 h-3" />
    </span>
    <span>{label}</span>
  </span>
);
