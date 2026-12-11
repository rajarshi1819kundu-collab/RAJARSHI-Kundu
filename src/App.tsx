import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NeonSiegeEngine } from './game/engine';
import type {
  AchievementDef,
  CharacterId,
  GameMode,
  GamePhase,
  GameSettings,
  HudSnapshot,
  LeaderboardEntry,
  UnlockedAchievement,
} from './game/types';
import { ACHIEVEMENTS } from './game/rules';
import { getDailyChallengeInfo } from './game/rng';
import {
  addLeaderboardEntry,
  loadAchievements,
  loadLeaderboard,
  loadSettings,
  saveAchievements,
  saveSettings,
} from './game/storage';
import { SplashScreen } from './components/SplashScreen';
import { MainMenu } from './components/MainMenu';
import { GameHud } from './components/GameHud';
import { TouchControls } from './components/TouchControls';
import { LevelUpModal } from './components/LevelUpModal';
import { PauseModal } from './components/PauseModal';
import { GameOverModal } from './components/GameOverModal';
import { SettingsModal } from './components/SettingsModal';
import { HowToPlayModal } from './components/HowToPlayModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { AchievementsModal } from './components/AchievementsModal';
import { AchievementToast } from './components/AchievementToast';

type ActiveOverlay = null | 'settings' | 'howto' | 'leaderboard' | 'achievements';

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<NeonSiegeEngine | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() => loadLeaderboard());
  const [unlockedAchievements, setUnlockedAchievements] = useState<UnlockedAchievement[]>(() =>
    loadAchievements()
  );
  const [characterId, setCharacterId] = useState<CharacterId>('strider');
  const [mode, setMode] = useState<GameMode>('standard');
  const [phase, setPhase] = useState<GamePhase>('splash');
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [overlay, setOverlay] = useState<ActiveOverlay>(null);
  const [toastQueue, setToastQueue] = useState<AchievementDef[]>([]);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  const dailyInfo = useMemo(() => getDailyChallengeInfo(), []);

  // Detect touch / mobile layout for virtual controls
  useEffect(() => {
    const checkTouch = () => {
      const coarse =
        typeof window !== 'undefined' &&
        (window.matchMedia('(pointer: coarse)').matches ||
          'ontouchstart' in window ||
          window.innerWidth < 860);
      setIsTouchDevice(coarse);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  // Display achievement toasts sequentially
  useEffect(() => {
    if (toastQueue.length === 0) return;
    const timer = window.setTimeout(() => {
      setToastQueue((prev) => prev.slice(1));
    }, 3400);
    return () => window.clearTimeout(timer);
  }, [toastQueue]);

  // Mount the Canvas2D simulation engine exactly once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const initialSettings = loadSettings();
    const initialAchievements = loadAchievements();

    const engine = new NeonSiegeEngine(
      canvas,
      initialSettings,
      initialAchievements.map((a) => a.id),
      {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onPhaseChange: (nextPhase) => {
          setPhase(nextPhase);
        },
        onAchievementsUnlocked: (ids) => {
          const now = Date.now();
          setUnlockedAchievements((prev) => {
            const existing = new Set(prev.map((p) => p.id));
            const additions: UnlockedAchievement[] = ids
              .filter((id) => !existing.has(id))
              .map((id) => ({ id, unlockedAt: now }));
            if (additions.length === 0) return prev;
            const merged = [...prev, ...additions];
            saveAchievements(merged);
            return merged;
          });

          const defs = ids
            .map((id) => ACHIEVEMENTS.find((a) => a.id === id))
            .filter((d): d is AchievementDef => Boolean(d));
          if (defs.length > 0) {
            setToastQueue((prev) => [...prev, ...defs]);
          }
        },
        onSettingsChanged: (next) => {
          setSettings(next);
          saveSettings(next);
        },
      }
    );

    engineRef.current = engine;
    engine.startLoop();

    // Support ?autostart=1 to jump directly into gameplay
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const startMode: GameMode = params.get('mode') === 'daily' ? 'daily' : 'standard';
      const startChar: CharacterId = params.get('char') === 'bastion' ? 'bastion' : 'strider';
      setMode(startMode);
      setCharacterId(startChar);
      engine.startRun(startChar, startMode);
    } else {
      engine.setPhase('splash');
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.updateSettings(next);
    engineRef.current?.audio.playUiClick(true);
  }, []);

  const handleToggleMute = useCallback(() => {
    setSettings((prev) => {
      const next = { ...prev, muted: !prev.muted };
      saveSettings(next);
      engineRef.current?.updateSettings(next);
      return next;
    });
  }, []);

  const handleSelectCharacter = useCallback(
    (id: CharacterId) => {
      setCharacterId(id);
      engineRef.current?.setSelection(id, mode);
      engineRef.current?.audio.unlock();
      engineRef.current?.audio.playUiClick();
    },
    [mode]
  );

  const handleSelectMode = useCallback(
    (nextMode: GameMode) => {
      setMode(nextMode);
      engineRef.current?.setSelection(characterId, nextMode);
      engineRef.current?.audio.unlock();
      engineRef.current?.audio.playUiClick();
    },
    [characterId]
  );

  const handleStartGame = useCallback(() => {
    setOverlay(null);
    engineRef.current?.audio.unlock();
    engineRef.current?.audio.playUiClick();
    engineRef.current?.startRun(characterId, mode);
  }, [characterId, mode]);

  const handleSaveScore = useCallback(
    (callsign: string) => {
      const stats = hud?.finalStats;
      if (!stats) return;
      const updated = addLeaderboardEntry({
        name: callsign,
        score: stats.score,
        wave: stats.wave,
        kills: stats.kills,
        accuracy: stats.accuracy,
        characterId: stats.characterId,
        difficulty: stats.difficulty,
        mode: stats.mode,
        dailyDateKey: stats.dailyDateKey,
      });
      setLeaderboard(updated);
      engineRef.current?.audio.playPowerUp();
    },
    [hud?.finalStats]
  );

  const showTouchControls =
    phase === 'playing' &&
    (settings.touchControls === 'on' ||
      (settings.touchControls === 'auto' && isTouchDevice));

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#050711]">
      {/* Isolated Full-Bleed Canvas2D Viewport */}
      <div className="fixed inset-0 z-0">
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          className={`block w-full h-full ${phase === 'playing' ? 'cursor-crosshair' : 'cursor-default'}`}
        />
      </div>

      {/* Animated Splash Screen */}
      {phase === 'splash' && (
        <SplashScreen
          onComplete={() => {
            engineRef.current?.setPhase('menu');
          }}
        />
      )}

      {/* Main Menu */}
      {phase === 'menu' && (
        <MainMenu
          characterId={characterId}
          mode={mode}
          difficulty={settings.difficulty}
          dailyInfo={dailyInfo}
          muted={settings.muted}
          unlockedCount={unlockedAchievements.length}
          totalAchievements={ACHIEVEMENTS.length}
          onSelectCharacter={handleSelectCharacter}
          onSelectMode={handleSelectMode}
          onStart={handleStartGame}
          onOpenHowToPlay={() => {
            engineRef.current?.audio.unlock();
            engineRef.current?.audio.playUiClick();
            setOverlay('howto');
          }}
          onOpenLeaderboard={() => {
            engineRef.current?.audio.unlock();
            engineRef.current?.audio.playUiClick();
            setOverlay('leaderboard');
          }}
          onOpenAchievements={() => {
            engineRef.current?.audio.unlock();
            engineRef.current?.audio.playUiClick();
            setOverlay('achievements');
          }}
          onOpenSettings={() => {
            engineRef.current?.audio.unlock();
            engineRef.current?.audio.playUiClick();
            setOverlay('settings');
          }}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Active Gameplay HUD */}
      {(phase === 'playing' || phase === 'paused' || phase === 'levelup') && hud && (
        <GameHud
          hud={hud}
          muted={settings.muted}
          onPause={() => engineRef.current?.pause()}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Mobile / Touch Dual-Stick Controls */}
      {hud && (
        <TouchControls
          visible={showTouchControls}
          dashReady={hud.dashReady}
          onMove={(dx, dy) => engineRef.current?.input.setTouchMove(dx, dy)}
          onAim={(dx, dy, firing) => engineRef.current?.input.setTouchAim(dx, dy, firing)}
          onDash={() => engineRef.current?.input.triggerDash()}
        />
      )}

      {/* Level-Up Upgrade Picker */}
      {phase === 'levelup' && hud && (
        <LevelUpModal
          level={hud.level}
          choices={hud.levelUpChoices}
          onSelect={(id) => engineRef.current?.selectUpgrade(id)}
        />
      )}

      {/* Pause Modal */}
      {phase === 'paused' && hud && overlay === null && (
        <PauseModal
          hud={hud}
          onResume={() => {
            engineRef.current?.audio.playUiClick();
            engineRef.current?.resume();
          }}
          onRestart={handleStartGame}
          onOpenSettings={() => {
            engineRef.current?.audio.playUiClick();
            setOverlay('settings');
          }}
          onMainMenu={() => {
            engineRef.current?.audio.playUiClick();
            engineRef.current?.returnToMenu();
          }}
        />
      )}

      {/* Game Over Modal */}
      {phase === 'gameover' && hud?.finalStats && overlay === null && (
        <GameOverModal
          stats={hud.finalStats}
          bestScore={hud.bestScore}
          onSaveScore={handleSaveScore}
          onPlayAgain={handleStartGame}
          onOpenLeaderboard={() => setOverlay('leaderboard')}
          onMainMenu={() => engineRef.current?.returnToMenu()}
        />
      )}

      {/* Secondary Modals */}
      {overlay === 'settings' && (
        <SettingsModal
          settings={settings}
          onUpdate={handleUpdateSettings}
          onClose={() => setOverlay(null)}
        />
      )}
      {overlay === 'howto' && <HowToPlayModal onClose={() => setOverlay(null)} />}
      {overlay === 'leaderboard' && (
        <LeaderboardModal
          entries={leaderboard}
          initialTab={mode}
          onClose={() => setOverlay(null)}
        />
      )}
      {overlay === 'achievements' && (
        <AchievementsModal
          unlocked={unlockedAchievements}
          onClose={() => setOverlay(null)}
        />
      )}

      {/* Live Achievement Unlock Toast */}
      <AchievementToast achievement={toastQueue[0] ?? null} />
    </div>
  );
}

export default App;
