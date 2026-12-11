import test from 'node:test';
import assert from 'node:assert/strict';
import { SeededRNG, getDailyChallengeInfo } from './rng';
import { ObjectPool, createBulletPool, createParticlePool } from './pools';
import {
  ARENA_HEIGHT,
  ARENA_PADDING,
  ARENA_WIDTH,
  buildWavePlan,
  circlesOverlap,
  clampToArena,
  computeAccuracy,
  computeKillScore,
  evaluateNewAchievements,
  pickEnemyKind,
  rollUpgradeChoices,
  segmentIntersectsCircle,
  xpForNextLevel,
} from './rules';
import { buildFallbackCommentary } from './announcer';

test('SeededRNG and Daily Challenge are deterministic for the same date', () => {
  const a = getDailyChallengeInfo('2026-12-11');
  const b = getDailyChallengeInfo('2026-12-11');
  const c = getDailyChallengeInfo('2026-12-12');

  assert.equal(a.seed, b.seed);
  assert.equal(a.code, b.code);
  assert.equal(a.modifierName, b.modifierName);
  assert.notEqual(a.seed, c.seed);

  const rng1 = new SeededRNG(a.seed);
  const rng2 = new SeededRNG(b.seed);
  for (let i = 0; i < 10; i++) {
    assert.equal(rng1.next(), rng2.next());
  }
});

test('Wave planner schedules bosses every 5th wave and scales difficulty monotonically', () => {
  const w1 = buildWavePlan(1, 'normal');
  const w4 = buildWavePlan(4, 'normal');
  const w5 = buildWavePlan(5, 'normal');
  const w10 = buildWavePlan(10, 'normal');
  const w5Hard = buildWavePlan(5, 'hard');

  assert.equal(w1.isBossWave, false);
  assert.equal(w4.isBossWave, false);
  assert.equal(w5.isBossWave, true);
  assert.ok(typeof w5.bossName === 'string' && w5.bossName.length > 0);
  assert.equal(w10.isBossWave, true);

  assert.ok(w4.hpMult > w1.hpMult);
  assert.ok(w10.hpMult > w5.hpMult);
  assert.ok(w5Hard.hpMult > w5.hpMult);
  assert.ok(w5Hard.speedMult > w5.speedMult);

  // Wave 1 stays approachable with chasers only
  assert.equal(w1.weights.shooter, 0);
  assert.equal(w1.weights.dasher, 0);
  assert.equal(w1.weights.brute, 0);
  assert.ok(w4.weights.brute > 0);
});

test('Weighted enemy picker produces valid archetypes', () => {
  const rng = new SeededRNG(42);
  const plan = buildWavePlan(6, 'normal');
  const seen = new Set<string>();
  for (let i = 0; i < 80; i++) {
    seen.add(pickEnemyKind(plan.weights, rng));
  }
  assert.ok(seen.has('chaser'));
  assert.ok(seen.has('shooter'));
  assert.ok(seen.has('dasher'));
  assert.ok(seen.has('brute'));
});

test('Combo scoring, accuracy, XP curve, and 3-upgrade rolling work accurately', () => {
  assert.equal(computeKillScore(100, 1, 'normal'), 100);
  assert.equal(computeKillScore(100, 5, 'normal'), 500);
  assert.equal(computeKillScore(100, 99, 'normal'), 1200); // capped at MAX_COMBO (12)
  assert.ok(computeKillScore(100, 3, 'hard') > computeKillScore(100, 3, 'easy'));

  assert.equal(computeAccuracy(0, 0), 0);
  assert.equal(computeAccuracy(15, 20), 75);
  assert.equal(computeAccuracy(25, 20), 100);

  assert.ok(xpForNextLevel(2) > xpForNextLevel(1));
  assert.ok(xpForNextLevel(5) > xpForNextLevel(2));

  const upgrades = rollUpgradeChoices(new SeededRNG(99));
  assert.equal(upgrades.length, 3);
  const uniqueIds = new Set(upgrades.map((u) => u.id));
  assert.equal(uniqueIds.size, 3);
});

test('Collision math and arena clamping prevent tunneling and out-of-bounds positions', () => {
  assert.equal(circlesOverlap(0, 0, 10, 15, 0, 10), true);
  assert.equal(circlesOverlap(0, 0, 10, 25, 0, 10), false);

  // Fast bullet passing straight through target center between frames
  assert.equal(segmentIntersectsCircle(0, 0, 100, 0, 50, 5, 10), true);
  assert.equal(segmentIntersectsCircle(0, 0, 100, 0, 50, 30, 10), false);

  const clampedMin = clampToArena(-500, -500, 16);
  assert.equal(clampedMin.x, ARENA_PADDING + 16);
  assert.equal(clampedMin.y, ARENA_PADDING + 16);

  const clampedMax = clampToArena(ARENA_WIDTH + 500, ARENA_HEIGHT + 500, 16);
  assert.equal(clampedMax.x, ARENA_WIDTH - ARENA_PADDING - 16);
  assert.equal(clampedMax.y, ARENA_HEIGHT - ARENA_PADDING - 16);
});

test('ObjectPool enforces bounded capacity and reuses slots cleanly with zero leaks', () => {
  const pool = new ObjectPool(3, () => ({ active: false, id: 0 }));
  const a = pool.acquire();
  a.id = 1;
  const b = pool.acquire();
  b.id = 2;
  const c = pool.acquire();
  c.id = 3;
  assert.equal(pool.activeCount, 3);

  // Acquiring when full recycles oldest slot without growing array
  const d = pool.acquire();
  assert.equal(pool.items.length, 3);
  assert.equal(pool.activeCount, 3);
  assert.equal(d, a);

  pool.release(b);
  assert.equal(pool.activeCount, 2);
  pool.clear();
  assert.equal(pool.activeCount, 0);

  const bullets = createBulletPool(16);
  const particles = createParticlePool(32);
  assert.equal(bullets.capacity, 16);
  assert.equal(particles.capacity, 32);
});

test('Achievement evaluator unlocks eligible milestones without duplicates', () => {
  const unlocked = new Set<string>(['first_blood']);
  const newly = evaluateNewAchievements(
    {
      kills: 18,
      combo: 6,
      waveCleared: 5,
      bossesDefeated: 1,
      waveDamageTaken: 0,
      waveShotsFired: 20,
      waveShotsHit: 16,
      usedBomb: true,
      isDaily: true,
    },
    unlocked
  );

  assert.equal(newly.includes('first_blood'), false);
  assert.equal(newly.includes('combo_5'), true);
  assert.equal(newly.includes('wave_5'), true);
  assert.equal(newly.includes('boss_slayer'), true);
  assert.equal(newly.includes('untouchable'), true);
  assert.equal(newly.includes('sharpshooter'), true);
  assert.equal(newly.includes('bomb_sweep'), true);
  assert.equal(newly.includes('daily_runner'), true);
});

test('Fallback AI announcer produces contextual commentary across player stat profiles', () => {
  const bossLine = buildFallbackCommentary({
    wave: 5,
    kills: 72,
    accuracy: 60,
    damageTaken: 20,
    maxCombo: 8,
    character: 'VEX',
    bossDefeated: true,
    mode: 'standard',
  });
  assert.ok(bossLine.length > 15);
  assert.ok(bossLine.includes('5'));

  const flawlessLine = buildFallbackCommentary({
    wave: 2,
    kills: 20,
    accuracy: 58,
    damageTaken: 0,
    maxCombo: 4,
    character: 'KORA',
    bossDefeated: false,
    mode: 'daily',
  });
  assert.ok(flawlessLine.length > 15);
});
