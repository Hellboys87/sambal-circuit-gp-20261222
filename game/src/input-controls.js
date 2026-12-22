// Sambal Circuit GP — keyboard and mouse controls.
// WASD/arrows drive, Shift drifts, Space/E fires the held item, P pauses,
// R restarts, M mutes. Mouse players can click HUD buttons, and holding
// the mouse on the track steers toward the pointer with auto-throttle —
// a gentle assist so the game is playable one-handed.

export class InputControls {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.hooks = hooks; // {onItem, onPause, onRestart, onMute, onAnyGesture}
    this.keys = new Set();
    this.mouseDown = false;
    this.mouseX = 0;
    this.mouseY = 0;
    this.buttons = []; // filled by the HUD each frame: {id,x,y,w,h}
    this.bindKeyboard();
    this.bindMouse();
  }

  bindKeyboard() {
    window.addEventListener('keydown', (event) => {
      const code = event.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        event.preventDefault();
      }
      this.hooks.onAnyGesture();
      if (event.repeat) return;
      this.keys.add(code);
      if (code === 'Space' || code === 'KeyE') this.hooks.onItem();
      if (code === 'KeyP' || code === 'Escape') this.hooks.onPause();
      if (code === 'KeyR') this.hooks.onRestart();
      if (code === 'KeyM') this.hooks.onMute();
      if (code === 'Enter') this.hooks.onConfirm();
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  bindMouse() {
    const toCanvas = (event) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: (event.clientX - rect.left) * (this.canvas.width / rect.width),
        y: (event.clientY - rect.top) * (this.canvas.height / rect.height),
      };
    };
    this.canvas.addEventListener('mousedown', (event) => {
      this.hooks.onAnyGesture();
      const p = toCanvas(event);
      this.mouseX = p.x; this.mouseY = p.y;
      for (const button of this.buttons) {
        if (p.x >= button.x && p.x <= button.x + button.w &&
            p.y >= button.y && p.y <= button.y + button.h) {
          this.hooks.onButton(button.id);
          return;
        }
      }
      this.mouseDown = true;
    });
    window.addEventListener('mousemove', (event) => {
      const p = toCanvas(event);
      this.mouseX = p.x; this.mouseY = p.y;
    });
    window.addEventListener('mouseup', () => { this.mouseDown = false; });
    this.canvas.addEventListener('touchstart', (event) => {
      this.hooks.onAnyGesture();
      const touch = event.touches[0];
      const p = toCanvas(touch);
      this.mouseX = p.x; this.mouseY = p.y;
      for (const button of this.buttons) {
        if (p.x >= button.x && p.x <= button.x + button.w &&
            p.y >= button.y && p.y <= button.y + button.h) {
          this.hooks.onButton(button.id);
          event.preventDefault();
          return;
        }
      }
      this.mouseDown = true;
      event.preventDefault();
    }, { passive: false });
    window.addEventListener('touchend', () => { this.mouseDown = false; });
  }

  // Resolve the player's control input for this frame. camera + player
  // are needed only for the mouse steer-assist direction.
  playerInput(player, camera, viewW, viewH) {
    const k = this.keys;
    const input = { throttle: 0, brake: 0, steer: 0, drift: false };
    if (k.has('KeyW') || k.has('ArrowUp')) input.throttle = 1;
    if (k.has('KeyS') || k.has('ArrowDown')) input.brake = 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) input.steer -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) input.steer += 1;
    if (k.has('ShiftLeft') || k.has('ShiftRight')) input.drift = true;

    if (this.mouseDown && input.steer === 0) {
      // Pointer in world space; steer toward it, throttle held for you.
      const worldX = camera.x + (this.mouseX - viewW / 2) / camera.zoom;
      const worldY = camera.y + (this.mouseY - viewH / 2) / camera.zoom;
      const want = Math.atan2(worldY - player.y, worldX - player.x);
      let diff = want - player.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      input.steer = Math.max(-1, Math.min(1, diff * 1.8));
      input.throttle = Math.abs(diff) > 2.4 ? 0 : 1;
      if (Math.abs(diff) > 0.75 && Math.abs(diff) < 1.5) input.drift = true;
    }
    return input;
  }
}
