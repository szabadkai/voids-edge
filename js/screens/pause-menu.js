// Pause menu overlay - settings and quit from any screen
const PauseMenu = {
  active: false,
  selectedIndex: 0,
  items: [],
  parentState: null, // State we paused from

  open() {
    if (this.active) return;
    this.active = true;
    this.selectedIndex = 0;
    this.parentState = GameController.currentState;
    this._buildItems();
  },

  close() {
    this.active = false;
  },

  _buildItems() {
    this.items = [
      { label: 'Resume', action: () => this.close() },
      {
        type: 'slider', label: 'Master Volume',
        get: () => AudioManager.masterVolume,
        set: (v) => AudioManager.setMasterVolume(v),
      },
      {
        type: 'slider', label: 'Music Volume',
        get: () => AudioManager.musicVolume,
        set: (v) => AudioManager.setMusicVolume(v),
      },
      {
        type: 'slider', label: 'SFX Volume',
        get: () => AudioManager.sfxVolume,
        set: (v) => AudioManager.setSFXVolume(v),
      },
      {
        type: 'toggle', label: 'Muted',
        get: () => AudioManager.muted,
        toggle: () => AudioManager.toggleMute(),
      },
      { label: 'Save Game', action: () => {
        SaveSystem.save(1);
        this._flashMessage = 'Game saved!';
        this._flashTimer = 1.5;
      }},
      { label: 'Quit to Menu', action: () => this._quitToMenu(), danger: true },
    ];
  },

  _quitToMenu() {
    this.close();
    GameController.navStack = [];
    GameController.transition = null;
    GameController.go(GameState.MAIN_MENU);
  },

  _flashMessage: null,
  _flashTimer: 0,

  update(dt) {
    if (this._flashTimer > 0) {
      this._flashTimer -= dt;
      if (this._flashTimer <= 0) this._flashMessage = null;
    }
  },

  render(ctx) {
    if (!this.active) return;

    const W = CANVAS_W;
    const H = CANVAS_H;

    // Dim overlay
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, W, H);

    // Panel
    const panelW = 420;
    const panelH = 340;
    const panelX = (W - panelW) / 2;
    const panelY = (H - panelH) / 2;

    ctx.fillStyle = 'rgba(10, 10, 30, 0.95)';
    ctx.strokeStyle = '#e94560';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(panelX, panelY, panelW, panelH, 8);
    ctx.fill();
    ctx.stroke();

    // Title
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px monospace';
    ctx.fillStyle = '#e94560';
    ctx.fillText('PAUSED', W / 2, panelY + 35);
    ctx.restore();

    // Items
    const startY = panelY + 60;
    const rowH = 36;

    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      const y = startY + i * rowH;
      const isSelected = i === this.selectedIndex;

      this._renderItem(ctx, item, panelX + 24, y, panelW - 48, isSelected);
    }

    // Flash message
    if (this._flashMessage) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = 'bold 13px monospace';
      ctx.fillStyle = '#4ade80';
      ctx.fillText(this._flashMessage, W / 2, panelY + panelH - 15);
      ctx.restore();
    }

    // Footer
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '10px monospace';
    ctx.fillStyle = '#4b5563';
    ctx.fillText('Esc: resume  |  ↑↓: navigate  |  ←→: adjust  |  Enter: select', W / 2, panelY + panelH + 20);
    ctx.restore();
  },

  _renderItem(ctx, item, x, y, w, isSelected) {
    // Highlight
    if (isSelected) {
      ctx.fillStyle = 'rgba(233, 69, 96, 0.12)';
      ctx.beginPath();
      ctx.roundRect(x - 6, y - 4, w + 12, 30, 3);
      ctx.fill();
    }

    ctx.save();
    ctx.textBaseline = 'middle';
    const cy = y + 12;

    if (item.type === 'slider') {
      // Label
      ctx.font = isSelected ? 'bold 12px monospace' : '12px monospace';
      ctx.fillStyle = isSelected ? '#e94560' : '#c0c0d0';
      ctx.textAlign = 'left';
      ctx.fillText(item.label, x, cy);

      // Slider
      const sliderX = x + 180;
      const sliderW = w - 240;
      const val = item.get();

      // Track
      ctx.fillStyle = '#1a2a3e';
      ctx.beginPath();
      ctx.roundRect(sliderX, cy - 3, sliderW, 6, 3);
      ctx.fill();

      // Fill
      ctx.fillStyle = isSelected ? '#e94560' : '#60a5fa';
      ctx.beginPath();
      ctx.roundRect(sliderX, cy - 3, sliderW * val, 6, 3);
      ctx.fill();

      // Knob
      ctx.fillStyle = '#e0e0e0';
      ctx.beginPath();
      ctx.arc(sliderX + sliderW * val, cy, 5, 0, Math.PI * 2);
      ctx.fill();

      // Percentage
      ctx.textAlign = 'right';
      ctx.font = '11px monospace';
      ctx.fillStyle = '#9ca3af';
      ctx.fillText(`${Math.round(val * 100)}%`, x + w, cy);

    } else if (item.type === 'toggle') {
      ctx.font = isSelected ? 'bold 12px monospace' : '12px monospace';
      ctx.fillStyle = isSelected ? '#e94560' : '#c0c0d0';
      ctx.textAlign = 'left';
      ctx.fillText(item.label, x, cy);

      const val = item.get();
      ctx.textAlign = 'right';
      ctx.fillStyle = val ? '#f87171' : '#4ade80';
      ctx.fillText(val ? 'ON' : 'OFF', x + w, cy);

    } else {
      // Button
      ctx.font = isSelected ? 'bold 13px monospace' : '13px monospace';
      ctx.fillStyle = item.danger ? '#f87171'
        : isSelected ? '#e94560' : '#c0c0d0';
      ctx.textAlign = 'center';
      ctx.fillText(item.label, x + w / 2, cy);

      if (isSelected) {
        ctx.fillText('►', x + w / 2 - 70, cy);
        ctx.fillText('◄', x + w / 2 + 70, cy);
      }
    }

    ctx.restore();
  },

  handleKeyDown(e) {
    if (!this.active) return false;

    const item = this.items[this.selectedIndex];

    switch (e.key) {
      case 'Escape':
        this.close();
        AudioManager.playSFX('menu_select');
        return true;

      case 'ArrowUp':
      case 'w':
      case 'W':
        this.selectedIndex = (this.selectedIndex - 1 + this.items.length) % this.items.length;
        AudioManager.playSFX('menu_beep');
        return true;

      case 'ArrowDown':
      case 's':
      case 'S':
        this.selectedIndex = (this.selectedIndex + 1) % this.items.length;
        AudioManager.playSFX('menu_beep');
        return true;

      case 'ArrowLeft':
      case 'a':
      case 'A':
        if (item.type === 'slider') item.set(Math.max(0, item.get() - 0.05));
        return true;

      case 'ArrowRight':
      case 'd':
      case 'D':
        if (item.type === 'slider') item.set(Math.min(1, item.get() + 0.05));
        return true;

      case 'Enter':
      case ' ':
        if (item.type === 'toggle') {
          item.toggle();
        } else if (item.action) {
          item.action();
        }
        AudioManager.playSFX('menu_select');
        return true;
    }

    return true; // Consume all input while pause is open
  },

  handleClick(mx, my) {
    if (!this.active) return false;

    const W = CANVAS_W;
    const H = CANVAS_H;
    const panelW = 420;
    const panelH = 340;
    const panelX = (W - panelW) / 2;
    const panelY = (H - panelH) / 2;
    const startY = panelY + 60;
    const rowH = 36;
    const itemX = panelX + 24;
    const itemW = panelW - 48;

    for (let i = 0; i < this.items.length; i++) {
      const y = startY + i * rowH;
      if (my >= y - 4 && my <= y + 26 && mx >= itemX && mx <= itemX + itemW) {
        this.selectedIndex = i;
        const item = this.items[i];

        if (item.type === 'slider') {
          const sliderX = itemX + 180;
          const sliderW = itemW - 240;
          if (mx >= sliderX - 5 && mx <= sliderX + sliderW + 5) {
            item.set(Math.max(0, Math.min(1, (mx - sliderX) / sliderW)));
          }
        } else if (item.type === 'toggle') {
          item.toggle();
          AudioManager.playSFX('menu_select');
        } else if (item.action) {
          item.action();
          AudioManager.playSFX('menu_select');
        }
        return true;
      }
    }

    return true; // Consume clicks while pause is open
  },
};
