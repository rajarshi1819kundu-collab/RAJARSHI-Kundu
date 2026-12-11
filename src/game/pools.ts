import type {
  PooledAfterimage,
  PooledBullet,
  PooledFloatingText,
  PooledParticle,
  PooledShockwave,
} from './types';

/**
 * Fixed-capacity, zero-GC object pool.
 * Reuses pre-allocated objects in-place so the 60fps loop never allocates garbage.
 */
export class ObjectPool<T extends { active: boolean }> {
  public readonly items: T[];
  public readonly capacity: number;
  private cursor = 0;

  constructor(capacity: number, factory: () => T) {
    this.capacity = capacity;
    this.items = new Array<T>(capacity);
    for (let i = 0; i < capacity; i++) {
      this.items[i] = factory();
      this.items[i].active = false;
    }
  }

  /**
   * Acquires an inactive slot, or recycles the oldest slot if the pool is full
   * (guaranteed bounded memory with no allocations).
   */
  acquire(): T {
    for (let i = 0; i < this.capacity; i++) {
      const idx = (this.cursor + i) % this.capacity;
      const candidate = this.items[idx];
      if (!candidate.active) {
        candidate.active = true;
        this.cursor = (idx + 1) % this.capacity;
        return candidate;
      }
    }
    // Ring-buffer eviction when full so explosions never stall or allocate
    const recycled = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.capacity;
    recycled.active = true;
    return recycled;
  }

  release(item: T): void {
    item.active = false;
  }

  clear(): void {
    for (let i = 0; i < this.capacity; i++) {
      this.items[i].active = false;
    }
    this.cursor = 0;
  }

  get activeCount(): number {
    let count = 0;
    for (let i = 0; i < this.capacity; i++) {
      if (this.items[i].active) count++;
    }
    return count;
  }
}

export function createBulletPool(capacity = 320): ObjectPool<PooledBullet> {
  return new ObjectPool<PooledBullet>(capacity, () => ({
    active: false,
    fromPlayer: true,
    x: 0,
    y: 0,
    prevX: 0,
    prevY: 0,
    vx: 0,
    vy: 0,
    radius: 5,
    damage: 10,
    color: '#00F0FF',
    life: 0,
    maxLife: 1.5,
    pierce: 0,
    isCrit: false,
    hitIds: [],
  }));
}

export function createParticlePool(capacity = 520): ObjectPool<PooledParticle> {
  return new ObjectPool<PooledParticle>(capacity, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 3,
    color: '#00F0FF',
    life: 0,
    maxLife: 0.5,
    drag: 0.94,
    shape: 'dot',
    rotation: 0,
    vRot: 0,
  }));
}

export function createFloatingTextPool(capacity = 64): ObjectPool<PooledFloatingText> {
  return new ObjectPool<PooledFloatingText>(capacity, () => ({
    active: false,
    x: 0,
    y: 0,
    vy: -42,
    text: '',
    color: '#FFFFFF',
    scale: 1,
    life: 0,
    maxLife: 0.7,
  }));
}

export function createAfterimagePool(capacity = 36): ObjectPool<PooledAfterimage> {
  return new ObjectPool<PooledAfterimage>(capacity, () => ({
    active: false,
    x: 0,
    y: 0,
    angle: 0,
    color: '#00F0FF',
    life: 0,
    maxLife: 0.25,
    characterId: 'strider',
  }));
}

export function createShockwavePool(capacity = 24): ObjectPool<PooledShockwave> {
  return new ObjectPool<PooledShockwave>(capacity, () => ({
    active: false,
    x: 0,
    y: 0,
    radius: 10,
    maxRadius: 200,
    color: '#00F0FF',
    life: 0,
    maxLife: 0.45,
    lineWidth: 4,
  }));
}
