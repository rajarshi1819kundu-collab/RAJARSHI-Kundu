import React, { useRef, useState } from 'react';

interface TouchControlsProps {
  visible: boolean;
  dashReady: boolean;
  onMove: (dx: number, dy: number) => void;
  onAim: (dx: number, dy: number, firing: boolean) => void;
  onDash: () => void;
}

/**
 * Responsive dual-thumb virtual joystick + aim/fire pad + Dash button
 * for touch screens and narrow mobile viewports.
 */
export const TouchControls: React.FC<TouchControlsProps> = ({
  visible,
  dashReady,
  onMove,
  onAim,
  onDash,
}) => {
  const [moveKnob, setMoveKnob] = useState({ x: 0, y: 0 });
  const [aimKnob, setAimKnob] = useState({ x: 0, y: 0 });
  const movePointerId = useRef<number | null>(null);
  const aimPointerId = useRef<number | null>(null);
  const moveBaseRef = useRef<HTMLDivElement | null>(null);
  const aimBaseRef = useRef<HTMLDivElement | null>(null);

  if (!visible) return null;

  const maxDist = 40;

  const computeVector = (
    clientX: number,
    clientY: number,
    el: HTMLDivElement | null
  ): { nx: number; ny: number; kx: number; ky: number } => {
    if (!el) return { nx: 0, ny: 0, kx: 0, ky: 0 };
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxDist);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    return {
      nx: clamped > 4 ? kx / maxDist : 0,
      ny: clamped > 4 ? ky / maxDist : 0,
      kx,
      ky,
    };
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-25 pointer-events-none flex items-end justify-between p-4 sm:p-6">
      {/* Left Virtual Movement Joystick */}
      <div
        ref={moveBaseRef}
        data-testid="touch-move-joystick"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          movePointerId.current = e.pointerId;
          const v = computeVector(e.clientX, e.clientY, moveBaseRef.current);
          setMoveKnob({ x: v.kx, y: v.ky });
          onMove(v.nx, v.ny);
        }}
        onPointerMove={(e) => {
          if (movePointerId.current !== e.pointerId) return;
          const v = computeVector(e.clientX, e.clientY, moveBaseRef.current);
          setMoveKnob({ x: v.kx, y: v.ky });
          onMove(v.nx, v.ny);
        }}
        onPointerUp={(e) => {
          if (movePointerId.current !== e.pointerId) return;
          movePointerId.current = null;
          setMoveKnob({ x: 0, y: 0 });
          onMove(0, 0);
        }}
        onPointerCancel={() => {
          movePointerId.current = null;
          setMoveKnob({ x: 0, y: 0 });
          onMove(0, 0);
        }}
        className="pointer-events-auto relative w-28 h-28 rounded-full border-2 border-cyan-400/45 bg-[#070B1A]/65 flex items-center justify-center touch-none"
        aria-label="Movement Joystick"
      >
        <div
          className="w-11 h-11 rounded-full bg-cyan-400/80 border-2 border-white/80 shadow-[0_0_14px_rgba(0,240,255,0.65)]"
          style={{
            transform: `translate(${moveKnob.x}px, ${moveKnob.y}px)`,
          }}
        />
      </div>

      {/* Right Aim/Shoot Stick + Dash Button */}
      <div className="pointer-events-auto flex items-end gap-3">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onDash();
          }}
          aria-label="Dash"
          className={`w-14 h-14 rounded-full font-display font-bold text-xs tracking-wider uppercase border-2 transition-transform active:scale-95 ${
            dashReady
              ? 'bg-cyan-400/25 border-cyan-300 text-cyan-200 shadow-[0_0_16px_rgba(0,240,255,0.45)]'
              : 'bg-slate-900/70 border-slate-600 text-slate-400'
          }`}
        >
          Dash
        </button>

        <div
          ref={aimBaseRef}
          data-testid="touch-aim-joystick"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            aimPointerId.current = e.pointerId;
            const v = computeVector(e.clientX, e.clientY, aimBaseRef.current);
            setAimKnob({ x: v.kx, y: v.ky });
            onAim(v.nx, v.ny, true);
          }}
          onPointerMove={(e) => {
            if (aimPointerId.current !== e.pointerId) return;
            const v = computeVector(e.clientX, e.clientY, aimBaseRef.current);
            setAimKnob({ x: v.kx, y: v.ky });
            onAim(v.nx, v.ny, true);
          }}
          onPointerUp={(e) => {
            if (aimPointerId.current !== e.pointerId) return;
            aimPointerId.current = null;
            setAimKnob({ x: 0, y: 0 });
            onAim(0, 0, false);
          }}
          onPointerCancel={() => {
            aimPointerId.current = null;
            setAimKnob({ x: 0, y: 0 });
            onAim(0, 0, false);
          }}
          className="relative w-28 h-28 rounded-full border-2 border-[#FF1E8A]/55 bg-[#12081A]/65 flex items-center justify-center touch-none"
          aria-label="Aim and Shoot Joystick"
        >
          <div
            className="w-11 h-11 rounded-full bg-[#FF1E8A]/85 border-2 border-white/80 shadow-[0_0_14px_rgba(255,30,138,0.65)]"
            style={{
              transform: `translate(${aimKnob.x}px, ${aimKnob.y}px)`,
            }}
          />
        </div>
      </div>
    </div>
  );
};
