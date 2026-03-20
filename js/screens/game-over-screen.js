// Game Over screen - shown when all crew die in combat
const GameOverScreen = {
  time: 0,
  systemName: '',
  causeText: '',

  enter(payload) {
    this.time = 0;
    this.systemName = payload?.systemName || 'Unknown';
    this.causeText = payload?.causeText || 'Your crew was lost.';
    // Increment loop count on game over (metaprogression)
    const newLoop = SaveSystem.incrementLoopCount();
    this.loopCount = newLoop;
  },

  update(dt) {
    this.time += dt;
  },

  render(ctx) {
    const W = CANVAS_W;
    const H = CANVAS_H;

    // Dark background with red vignette
    ctx.fillStyle = '#050508';
    ctx.fillRect(0, 0, W, H);

    // Red vignette
    const vg = ctx.createRadialGradient(W / 2, H / 2, 50, W / 2, H / 2, 400);
    vg.addColorStop(0, 'rgba(100, 10, 10, 0.08)');
    vg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    // Floating particles (debris)
    ctx.save();
    for (let i = 0; i < 30; i++) {
      const seed = i * 137.5;
      const px = (seed * 7.3 + this.time * 8 * (0.5 + (i % 3) * 0.3)) % W;
      const py = (seed * 3.1 + this.time * 15 * (0.3 + (i % 4) * 0.2)) % H;
      const alpha = 0.1 + 0.1 * Math.sin(this.time * 2 + i);
      ctx.fillStyle = `rgba(200, 60, 60, ${alpha})`;
      ctx.fillRect(px, py, 1 + (i % 2), 1 + (i % 2));
    }
    ctx.restore();

    ctx.save();
    ctx.textAlign = 'center';

    // Fade in effect
    const fadeIn = Math.min(1, this.time / 1.5);
    ctx.globalAlpha = fadeIn;

    // GAME OVER title
    const pulse = 0.8 + 0.2 * Math.sin(this.time * 1.5);
    ctx.font = 'bold 48px monospace';
    ctx.fillStyle = `rgba(233, 69, 96, ${pulse})`;
    ctx.shadowColor = '#e94560';
    ctx.shadowBlur = 20;
    ctx.fillText('MISSION FAILED', W / 2, H / 2 - 60);
    ctx.shadowBlur = 0;

    // Horizontal line
    ctx.strokeStyle = 'rgba(233, 69, 96, 0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 180, H / 2 - 30);
    ctx.lineTo(W / 2 + 180, H / 2 - 30);
    ctx.stroke();

    // Location
    ctx.font = '14px monospace';
    ctx.fillStyle = '#9ca3af';
    ctx.fillText(`Last known position: ${this.systemName}`, W / 2, H / 2);

    // Cause
    ctx.font = '12px monospace';
    ctx.fillStyle = '#6b7280';
    ctx.fillText(this.causeText, W / 2, H / 2 + 28);

    // Loop count
    if (this.loopCount > 0) {
      ctx.font = '11px monospace';
      ctx.fillStyle = '#e94560';
      ctx.fillText(`Time Loop: Iteration #${this.loopCount}`, W / 2, H / 2 + 48);
    }

    // Crew status
    ctx.fillStyle = '#f87171';
    ctx.fillText('All crew members lost.', W / 2, H / 2 + 68);

    // Prompt (delayed)
    if (this.time > 2.5) {
      const promptAlpha = Math.min(1, (this.time - 2.5) / 1);
      ctx.globalAlpha = promptAlpha;
      ctx.font = '13px monospace';
      ctx.fillStyle = '#e94560';
      ctx.fillText('Press Enter to return to Main Menu', W / 2, H / 2 + 120);

      ctx.font = '11px monospace';
      ctx.fillStyle = '#4b5563';
      ctx.fillText('The void claims another ship.', W / 2, H / 2 + 150);
    }

    ctx.restore();
  },

  handleKeyDown(e) {
    if (this.time < 2.5) return; // Don't allow skip during intro
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
      AudioManager.playSFX('menu_select');
      GameController.navStack = [];
      GameController.go(GameState.MAIN_MENU);
    }
  },

  handleClick() {
    if (this.time < 2.5) return;
    AudioManager.playSFX('menu_select');
    GameController.navStack = [];
    GameController.go(GameState.MAIN_MENU);
  },

  handleMouseMove() {},
};
