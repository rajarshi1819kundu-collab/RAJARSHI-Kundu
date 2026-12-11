/**
 * Unified desktop + mobile input controller.
 * Tracks held intents, edge-triggered one-shots, dash input buffering,
 * live screen-to-world mouse projection, and virtual dual-stick state.
 */
export interface InputCallbacks {
  onTogglePause: () => void;
  onToggleMute: () => void;
  onStartShortcut: () => void;
  onUpgradeShortcut: (index: number) => void;
  onUserGesture: () => void;
}

export class InputManager {
  private keys = new Set<string>();
  private mouseDown = false;
  private mouseClientX = 0;
  private mouseClientY = 0;
  private hasMouseMoved = false;

  // Input buffer for responsive Dash presses slightly before cooldown completes
  private dashBufferTimer = 0;

  // Virtual touch controls
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchAimX = 0;
  private touchAimY = 0;
  private touchFiring = false;

  private canvas: HTMLCanvasElement | null = null;
  private callbacks: InputCallbacks;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundMouseMove: (e: MouseEvent) => void;
  private boundMouseDown: (e: MouseEvent) => void;
  private boundMouseUp: (e: MouseEvent) => void;
  private boundContextMenu: (e: MouseEvent) => void;
  private boundBlur: () => void;

  constructor(callbacks: InputCallbacks) {
    this.callbacks = callbacks;

    this.boundKeyDown = (e) => this.handleKeyDown(e);
    this.boundKeyUp = (e) => this.handleKeyUp(e);
    this.boundMouseMove = (e) => this.handleMouseMove(e);
    this.boundMouseDown = (e) => this.handleMouseDown(e);
    this.boundMouseUp = (e) => this.handleMouseUp(e);
    this.boundContextMenu = (e) => e.preventDefault();
    this.boundBlur = () => this.clearHeldInputs();
  }

  public attach(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    window.addEventListener('keydown', this.boundKeyDown, { passive: false });
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('mousemove', this.boundMouseMove);
    canvas.addEventListener('mousedown', this.boundMouseDown);
    window.addEventListener('mouseup', this.boundMouseUp);
    canvas.addEventListener('contextmenu', this.boundContextMenu);
    window.addEventListener('blur', this.boundBlur);
  }

  public detach(): void {
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('mousemove', this.boundMouseMove);
    if (this.canvas) {
      this.canvas.removeEventListener('mousedown', this.boundMouseDown);
      this.canvas.removeEventListener('contextmenu', this.boundContextMenu);
    }
    window.removeEventListener('mouseup', this.boundMouseUp);
    window.removeEventListener('blur', this.boundBlur);
    this.canvas = null;
  }

  public clearHeldInputs(): void {
    this.keys.clear();
    this.mouseDown = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchAimX = 0;
    this.touchAimY = 0;
    this.touchFiring = false;
    this.dashBufferTimer = 0;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    this.callbacks.onUserGesture();
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
      return;
    }

    const code = e.code;
    const isRepeat = e.repeat;

    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (!isRepeat) {
      if (code === 'Escape' || code === 'KeyP') {
        this.callbacks.onTogglePause();
        return;
      }
      if (code === 'KeyM') {
        this.callbacks.onToggleMute();
        return;
      }
      if (code === 'Enter') {
        this.callbacks.onStartShortcut();
      }
      if (code === 'Space') {
        // Space acts as Start on title/splash OR Dash during gameplay
        this.callbacks.onStartShortcut();
        this.dashBufferTimer = 0.14;
      }
      if (code === 'ShiftLeft' || code === 'ShiftRight') {
        this.dashBufferTimer = 0.14;
      }
      if (code === 'Digit1') this.callbacks.onUpgradeShortcut(0);
      if (code === 'Digit2') this.callbacks.onUpgradeShortcut(1);
      if (code === 'Digit3') this.callbacks.onUpgradeShortcut(2);
    }

    this.keys.add(code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleMouseMove(e: MouseEvent): void {
    this.mouseClientX = e.clientX;
    this.mouseClientY = e.clientY;
    this.hasMouseMoved = true;
  }

  private handleMouseDown(e: MouseEvent): void {
    this.callbacks.onUserGesture();
    this.mouseClientX = e.clientX;
    this.mouseClientY = e.clientY;
    this.hasMouseMoved = true;
    if (e.button === 0) {
      this.mouseDown = true;
    } else if (e.button === 2) {
      this.dashBufferTimer = 0.14;
    }
  }

  private handleMouseUp(e: MouseEvent): void {
    if (e.button === 0) {
      this.mouseDown = false;
    }
  }

  // Virtual touch hooks
  public setTouchMove(dx: number, dy: number): void {
    this.callbacks.onUserGesture();
    this.touchMoveX = Math.max(-1, Math.min(1, dx));
    this.touchMoveY = Math.max(-1, Math.min(1, dy));
  }

  public setTouchAim(dx: number, dy: number, firing: boolean): void {
    this.callbacks.onUserGesture();
    this.touchAimX = dx;
    this.touchAimY = dy;
    this.touchFiring = firing;
  }

  public triggerDash(): void {
    this.callbacks.onUserGesture();
    this.dashBufferTimer = 0.14;
  }

  public tick(dt: number): void {
    if (this.dashBufferTimer > 0) {
      this.dashBufferTimer = Math.max(0, this.dashBufferTimer - dt);
    }
  }

  public consumeDashIntent(): boolean {
    if (this.dashBufferTimer > 0) {
      this.dashBufferTimer = 0;
      return true;
    }
    return false;
  }

  public getMoveVector(): { x: number; y: number } {
    let x = this.touchMoveX;
    let y = this.touchMoveY;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;

    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  public isFiring(): boolean {
    return this.mouseDown || this.touchFiring;
  }

  /**
   * Projects live cursor coordinates into world space using real canvas bounds.
   */
  public getAimWorldPoint(
    cameraX: number,
    cameraY: number,
    viewWidth: number,
    viewHeight: number,
    playerX: number,
    playerY: number,
    fallbackAngle: number
  ): { x: number; y: number; angle: number; usingTouchAim: boolean } {
    const touchAimMag = Math.hypot(this.touchAimX, this.touchAimY);
    if (touchAimMag > 0.18) {
      const angle = Math.atan2(this.touchAimY, this.touchAimX);
      return {
        x: playerX + Math.cos(angle) * 260,
        y: playerY + Math.sin(angle) * 260,
        angle,
        usingTouchAim: true,
      };
    }

    if (this.canvas && this.hasMouseMoved) {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const localX = ((this.mouseClientX - rect.left) / rect.width) * viewWidth;
        const localY = ((this.mouseClientY - rect.top) / rect.height) * viewHeight;
        const worldX = cameraX - viewWidth * 0.5 + localX;
        const worldY = cameraY - viewHeight * 0.5 + localY;
        const angle = Math.atan2(worldY - playerY, worldX - playerX);
        return { x: worldX, y: worldY, angle, usingTouchAim: false };
      }
    }

    return {
      x: playerX + Math.cos(fallbackAngle) * 220,
      y: playerY + Math.sin(fallbackAngle) * 220,
      angle: fallbackAngle,
      usingTouchAim: false,
    };
  }
}
