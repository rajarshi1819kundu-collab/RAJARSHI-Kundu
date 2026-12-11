import React, { useEffect } from 'react';
import { NeonLogo } from './NeonLogo';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  useEffect(() => {
    const timer = window.setTimeout(onComplete, 1450);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#050711]/88 px-6"
      role="region"
      aria-label="NEON SIEGE Intro"
    >
      <div className="relative flex flex-col items-center gap-5 animate-toast-in">
        <div className="relative overflow-hidden px-4 py-2">
          <NeonLogo />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-transparent via-cyan-400/20 to-transparent animate-scan-sweep"
          />
        </div>

        <p className="font-display text-sm sm:text-base tracking-[0.26em] uppercase text-cyan-200/90 text-center">
          Survive the Endless Neon Grid
        </p>

        <div className="w-52 h-1 bg-slate-800/90 overflow-hidden">
          <div className="h-full w-full bg-cyan-400 origin-left animate-neon-pulse" />
        </div>

        <button
          type="button"
          onClick={onComplete}
          className="mt-2 px-4 py-2 text-xs font-medium tracking-wider uppercase text-slate-300 hover:text-cyan-300 transition-colors"
        >
          Skip Intro
        </button>
      </div>
    </div>
  );
};
