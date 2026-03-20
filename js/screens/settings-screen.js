// Settings screen - audio controls, display options
const SettingsScreen = {
  selectedIndex: 0,
  items: [],
  dragging: null,  // { index, param } when dragging a slider

  enter() {
    this.selectedIndex = 0;
    this.dragging = null;
    this._buildItems();
  },

  _buildItems() {
    this.items = [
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
      {
        type: 'button', label: 'Test SFX',
        action: () => AudioManager.playSFX('menu_select'),
      },
      {
        type: 'button', label: 'Back',
        action: () => GameController.back(),
      },
    ];
  },

  update(dt) {},

  render(ctx) {
    const W = CANVAS_W;
    const H = CANVAS_H;

    // Background
    ctx.fillStyle = '#08081a';
    ctx.fillRect(0, 0, W, H);

    // Starfield-like subtle dots
    ctx.save();
    ctx.globalAlpha = 0.3;
    for (let i = 0; i < 80; i++) {
      const sx = (i * 137.5) % W;
      const sy = (i * 97.3) % H;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx, sy, 1, 1);
    }
    ctx.restore();

    // Panel background
    const panelW = 500;
    const panelH = 380;
    const panelX = (W - panelW) / 2;
    const panelY = (H - panelH) / 2 - 10;

    ctx.fillStyle = 'rgba(15, 15, 35, 0.9)';
    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 2;
    this._roundRect(ctx, panelX, panelY, panelW, panelH, 8);

    // Title
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 24px monospace';
    ctx.fillStyle = '#e94560';
    ctx.fillText('SETTINGS', W / 2, panelY + 40);
    ctx.restore();

    // Items
    const startY = panelY + 75;
    const rowH = 48;

    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      const y = startY + i * rowH;
      const isSelected = i === this.selectedIndex;

      this._renderItem(ctx, item, panelX + 30, y, panelW - 60, isSelected);
    }

    // Footer
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '11px monospace';
    ctx.fillStyle = '#555';
    ctx.fillText(
      'Arrow Keys: navigate | Left/Right: adjust | Enter: select | Esc: back',
      W / 2, H - 25
    );
    ctx.restore();
  },

  _renderItem(ctx, item, x, y, w, isSelected) {
    // Highlight bar
    if (isSelected) {
      ctx.fillStyle = 'rgba(233, 69, 96, 0.1)';
      this._roundRect(ctx, x - 8, y - 6, w + 16, 38, 4, true, false);
    }

    ctx.save();
    ctx.font = isSelected ? 'bold 14px monospace' : '14px monospace';
    ctx.fillStyle = isSelected ? '#e94560' : '#c0c0d0';
    ctx.textBaseline = 'middle';

    if (item.type === 'slider') {
      // Label on left
      ctx.textAlign = 'left';
      ctx.fillText(item.label, x, y + 12);

      // Slider on right
      const sliderX = x + 220;
      const sliderW = w - 280;
      const sliderY = y + 12;
      const val = item.get();

      this._drawSlider(ctx, sliderX, sliderY, sliderW, val, isSelected);

      // Percentage
      ctx.textAlign = 'right';
      ctx.font = '12px monospace';
      ctx.fillStyle = '#9ca3af';
      ctx.fillText(`${Math.round(val * 100)}%`, x + w, sliderY);
    } else if (item.type === 'toggle') {
      ctx.textAlign = 'left';
      ctx.fillText(item.label, x, y + 12);

      // Toggle indicator
      const val = item.get();
      const toggleX = x + 220;
      const toggleY = y + 5;

      ctx.fillStyle = val ? '#e94560' : '#1a2a3e';
      ctx.strokeStyle = isSelected ? '#e94560' : '#334';
      ctx.lineWidth = 1.5;
      this._roundRect(ctx, toggleX, toggleY, 44, 18, 9);

      // Knob
      ctx.fillStyle = '#e0e0e0';
      ctx.beginPath();
      ctx.arc(val ? toggleX + 36 : toggleX + 8, toggleY + 9, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.textAlign = 'right';
      ctx.font = '12px monospace';
      ctx.fillStyle = val ? '#f87171' : '#4ade80';
      ctx.fillText(val ? 'ON' : 'OFF', x + w, y + 12);
    } else if (item.type === 'button') {
      ctx.textAlign = 'center';
      const btnW = 160;
      const btnX = x + (w - btnW) / 2;

      ctx.fillStyle = isSelected ? 'rgba(233, 69, 96, 0.25)' : 'rgba(30, 30, 60, 0.5)';
      ctx.strokeStyle = isSelected ? '#e94560' : '#334';
      ctx.lineWidth = 1.5;
      this._roundRect(ctx, btnX, y - 2, btnW, 30, 4);

      ctx.fillStyle = isSelected ? '#e94560' : '#9ca3af';
      ctx.fillText(item.label, x + w / 2, y + 12);
    }

    ctx.restore();
  },

  _drawSlider(ctx, x, y, w, value, isSelected) {
    // Track
    ctx.fillStyle = '#1a2a3e';
    this._roundRect(ctx, x, y - 3, w, 6, 3, true, false);

    // Filled portion
    ctx.fillStyle = isSelected ? '#e94560' : '#60a5fa';
    this._roundRect(ctx, x, y - 3, w * value, 6, 3, true, false);

    // Knob
    const knobX = x + w * value;
    ctx.fillStyle = '#e0e0e0';
    ctx.strokeStyle = isSelected ? '#e94560' : '#60a5fa';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(knobX, y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  },

  _roundRect(ctx, x, y, w, h, r, fill = true, stroke = true) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
  },

  handleKeyDown(e) {
    const item = this.items[this.selectedIndex];

    switch (e.key) {
      case 'ArrowUp':
      case 'w':
      case 'W':
        this.selectedIndex = (this.selectedIndex - 1 + this.items.length) % this.items.length;
        AudioManager.playSFX('menu_beep');
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        this.selectedIndex = (this.selectedIndex + 1) % this.items.length;
        AudioManager.playSFX('menu_beep');
        break;
      case 'ArrowLeft':
      case 'a':
      case 'A':
        if (item.type === 'slider') {
          item.set(Math.max(0, item.get() - 0.05));
        }
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        if (item.type === 'slider') {
          item.set(Math.min(1, item.get() + 0.05));
        }
        break;
      case 'Enter':
      case ' ':
        if (item.type === 'toggle') {
          item.toggle();
          AudioManager.playSFX('menu_select');
        } else if (item.type === 'button') {
          item.action();
          AudioManager.playSFX('menu_select');
        }
        break;
      case 'Escape':
        GameController.back();
        AudioManager.playSFX('menu_select');
        break;
    }
  },

  handleClick(mx, my) {
    const W = CANVAS_W;
    const H = CANVAS_H;
    const panelW = 500;
    const panelH = 380;
    const panelX = (W - panelW) / 2;
    const panelY = (H - panelH) / 2 - 10;
    const startY = panelY + 75;
    const rowH = 48;
    const itemX = panelX + 30;
    const itemW = panelW - 60;

    for (let i = 0; i < this.items.length; i++) {
      const y = startY + i * rowH;
      if (my >= y - 6 && my <= y + 32) {
        this.selectedIndex = i;
        const item = this.items[i];

        if (item.type === 'slider') {
          const sliderX = itemX + 220;
          const sliderW = itemW - 280;
          if (mx >= sliderX - 10 && mx <= sliderX + sliderW + 10) {
            const val = Math.max(0, Math.min(1, (mx - sliderX) / sliderW));
            item.set(val);
          }
        } else if (item.type === 'toggle') {
          item.toggle();
          AudioManager.playSFX('menu_select');
        } else if (item.type === 'button') {
          item.action();
          AudioManager.playSFX('menu_select');
        }
        return;
      }
    }
  },

  handleMouseMove(mx, my) {
    // Allow slider dragging on mouse move if mouse is held
    // (handled via click for simplicity)
  },
};
