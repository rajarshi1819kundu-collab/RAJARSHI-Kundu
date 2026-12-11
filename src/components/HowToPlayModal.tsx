import React from 'react';
import { X } from 'lucide-react';
import { EnemyIcon } from './NeonLogo';

interface HowToPlayModalProps {
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ onClose }) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050711]/84 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="howto-title"
    >
      <div className="w-full max-w-2xl neon-frame-cyan cyber-cut p-6 animate-toast-in max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h2 id="howto-title" className="font-display text-2xl font-bold text-white">
            How to Play
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close How to Play"
            className="w-9 h-9 flex items-center justify-center border border-slate-700 hover:border-cyan-400 text-slate-300 hover:text-cyan-300 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-6 text-sm text-slate-300">
          {/* Controls */}
          <section>
            <h3 className="font-display text-base font-bold text-cyan-300 uppercase tracking-wider mb-2">
              Controls
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-[#060916] border border-slate-800 p-3.5 text-xs sm:text-sm">
              <div>
                <strong className="text-white">Desktop:</strong> WASD / Arrows to move, Mouse to aim
                &amp; hold Left Click to fire, Space / Shift / Right Click to Dash, P or Esc to
                Pause, M to Mute.
              </div>
              <div>
                <strong className="text-white">Mobile / Touch:</strong> Left virtual joystick to
                move, Right virtual pad to aim &amp; auto-fire, Dash button to blink through
                hazards.
              </div>
            </div>
          </section>

          {/* Enemy Archetypes */}
          <section>
            <h3 className="font-display text-base font-bold text-[#FF1E8A] uppercase tracking-wider mb-2">
              Hostile Archetypes
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <EnemyRow
                kind="chaser"
                name="Chaser"
                desc="Agile swarmer that weaves toward your hull."
              />
              <EnemyRow
                kind="shooter"
                name="Shooter"
                desc="Keeps standoff distance and fires telegraphed bolts."
              />
              <EnemyRow
                kind="dasher"
                name="Dasher"
                desc="Locks a yellow laser line before charging at high speed."
              />
              <EnemyRow
                kind="brute"
                name="Brute"
                desc="Heavy armor with a close-range radial shockwave slam."
              />
              <div className="sm:col-span-2">
                <EnemyRow
                  kind="boss"
                  name="Sector Boss (Every 5 Waves)"
                  desc="Cycles spiral barrages, fan spreads, and minion-summoning charges across 3 phases."
                />
              </div>
            </div>
          </section>

          {/* Power-Ups & Progression */}
          <section>
            <h3 className="font-display text-base font-bold text-[#FFE600] uppercase tracking-wider mb-2">
              Power-Ups &amp; Upgrades
            </h3>
            <p className="text-xs sm:text-sm leading-relaxed">
              Collect glowing <strong className="text-cyan-300">XP shards</strong> to level up and
              pick from 3 randomized combat upgrades. Watch for hexagonal field drops:{' '}
              <strong className="text-cyan-300">Shield [S]</strong>,{' '}
              <strong className="text-[#FFE600]">Rapid Fire [R]</strong>,{' '}
              <strong className="text-[#FF1E8A]">Spread Shot [W]</strong>,{' '}
              <strong className="text-sky-300">Slow-Motion [T]</strong>, and{' '}
              <strong className="text-amber-300">Nova Bomb [B]</strong>. Chain kills rapidly to
              climb up to a <strong className="text-[#FFE600]">x12 Combo</strong> multiplier.
            </p>
          </section>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full py-2.5 bg-cyan-400 hover:bg-cyan-300 text-[#050711] font-display font-bold uppercase tracking-widest cyber-cut-sm transition-colors"
        >
          Got It
        </button>
      </div>
    </div>
  );
};

const EnemyRow: React.FC<{
  kind: 'chaser' | 'shooter' | 'dasher' | 'brute' | 'boss';
  name: string;
  desc: string;
}> = ({ kind, name, desc }) => (
  <div className="flex items-center gap-3 bg-[#060916] border border-slate-800 p-2.5">
    <EnemyIcon kind={kind} className="w-9 h-9 shrink-0" />
    <div className="min-w-0">
      <div className="font-display font-bold text-white text-sm">{name}</div>
      <div className="text-xs text-slate-400 leading-snug">{desc}</div>
    </div>
  </div>
);
