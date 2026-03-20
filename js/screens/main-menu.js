// Main menu screen
const MainMenu = {
  selectedIndex: 0,
  options: [],
  stars: [],
  titleAlpha: 0,
  time: 0,

  enter(payload) {
    this.selectedIndex = 0;
    this.titleAlpha = 0;
    this.time = 0;

    // Start music
    AudioManager.playMusic('main_theme');

    this.options = [
      { label: 'New Game', action: 'new_game', enabled: true },
      { label: 'Continue', action: 'continue', enabled: SaveSystem.hasAnySave() },
      { label: 'Settings', action: 'settings', enabled: true },
    ];

    // Generate starfield
    if (this.stars.length === 0) {
      for (let i = 0; i < 200; i++) {
        this.stars.push({
          x: Math.random() * CANVAS_W,
          y: Math.random() * CANVAS_H,
          size: Math.random() * 2 + 0.5,
          speed: Math.random() * 0.3 + 0.05,
          brightness: Math.random() * 0.5 + 0.5,
        });
      }
    }
  },

  update(dt) {
    this.time += dt;
    // Fade in title
    if (this.titleAlpha < 1) this.titleAlpha = Math.min(1, this.titleAlpha + dt * 0.8);

    // Animate stars
    for (const star of this.stars) {
      star.y += star.speed;
      if (star.y > CANVAS_H) {
        star.y = 0;
        star.x = Math.random() * CANVAS_W;
      }
    }
  },

  render(ctx) {
    // Black background
    ctx.fillStyle = '#05050f';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Starfield
    for (const star of this.stars) {
      const twinkle = 0.5 + Math.sin(this.time * 2 + star.x) * 0.3;
      ctx.save();
      ctx.globalAlpha = star.brightness * twinkle;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Nebula glow
    const grad = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H * 0.3, 50, CANVAS_W / 2, CANVAS_H * 0.3, 300);
    grad.addColorStop(0, 'rgba(100, 20, 80, 0.15)');
    grad.addColorStop(0.5, 'rgba(30, 10, 60, 0.1)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Title
    ctx.save();
    ctx.globalAlpha = this.titleAlpha;
    ctx.textAlign = 'center';

    // Title glow
    ctx.shadowColor = '#e94560';
    ctx.shadowBlur = 20;
    ctx.font = 'bold 48px monospace';
    ctx.fillStyle = '#e94560';
    ctx.fillText("VOID'S EDGE", CANVAS_W / 2, CANVAS_H * 0.25);
    ctx.shadowBlur = 0;

    // Subtitle
    ctx.font = '14px monospace';
    ctx.fillStyle = '#9ca3af';
    ctx.fillText('The Exodus Protocol', CANVAS_W / 2, CANVAS_H * 0.25 + 30);

    // Loop count indicator
    if (SaveSystem.getLoopCount() > 0) {
      ctx.font = '11px monospace';
      ctx.fillStyle = '#e94560';
      ctx.fillText(`Loop ${SaveSystem.getLoopCount()}`, CANVAS_W / 2, CANVAS_H * 0.25 + 50);
    }
    ctx.restore();

    // Menu options
    const menuY = CANVAS_H * 0.5;
    const lineHeight = 40;

    for (let i = 0; i < this.options.length; i++) {
      const opt = this.options[i];
      const y = menuY + i * lineHeight;
      const isSelected = i === this.selectedIndex;

      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = isSelected ? 'bold 20px monospace' : '18px monospace';

      if (!opt.enabled) {
        ctx.fillStyle = '#444';
      } else if (isSelected) {
        // Pulse effect
        const pulse = 0.8 + Math.sin(this.time * 4) * 0.2;
        ctx.fillStyle = '#e94560';
        ctx.globalAlpha = pulse;

        // Selection indicator
        ctx.fillText('>', CANVAS_W / 2 - 100, y);
        ctx.fillText('<', CANVAS_W / 2 + 100, y);
      } else {
        ctx.fillStyle = '#e0e0e0';
      }

      ctx.fillText(opt.label, CANVAS_W / 2, y);
      ctx.restore();
    }

    // Footer
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '11px monospace';
    ctx.fillStyle = '#555';
    ctx.fillText('Arrow Keys to navigate, Enter to select', CANVAS_W / 2, CANVAS_H - 30);
    ctx.restore();
  },

  handleKeyDown(e) {
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      do {
        this.selectedIndex = (this.selectedIndex - 1 + this.options.length) % this.options.length;
      } while (!this.options[this.selectedIndex].enabled && this.selectedIndex !== 0);
      AudioManager.playSFX('menu_beep');
    }
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      do {
        this.selectedIndex = (this.selectedIndex + 1) % this.options.length;
      } while (!this.options[this.selectedIndex].enabled && this.selectedIndex !== 0);
      AudioManager.playSFX('menu_beep');
    }
    if (e.key === 'Enter' || e.key === ' ') {
      AudioManager.playSFX('menu_select');
      this.selectOption();
    }
  },

  handleClick(mx, my) {
    const menuY = CANVAS_H * 0.5;
    const lineHeight = 40;

    for (let i = 0; i < this.options.length; i++) {
      const opt = this.options[i];
      if (!opt.enabled) continue;
      const y = menuY + i * lineHeight;
      if (my >= y - 15 && my <= y + 10 && mx >= CANVAS_W / 2 - 120 && mx <= CANVAS_W / 2 + 120) {
        this.selectedIndex = i;
        this.selectOption();
        return;
      }
    }
  },

  selectOption() {
    const opt = this.options[this.selectedIndex];
    if (!opt.enabled) return;

    switch (opt.action) {
      case 'new_game':
        // Initialize all game systems
        CrewRoster.init();
        StarMap.initState();
        DialogEngine.initState();
        Inventory.init();
        // Carry forward loop count from metaprogression
        DialogEngine.state.loop_count = SaveSystem.getLoopCount();
        // Initialize resources
        DialogEngine.state.resources = { fuel: 10, supplies: 5, intel: 0 };
        // Loop memory: crew starts slightly stronger
        const loops = SaveSystem.getLoopCount();
        if (loops > 0) {
          for (const m of CrewRoster.members) {
            m.maxHP += Math.min(loops, 5); // +1 HP per loop, max +5
            m.hp = m.maxHP;
          }
        }
        GameController.go(GameState.STARMAP);
        break;
      case 'continue':
        const saveData = SaveSystem.load(1);
        if (saveData) {
          CrewRoster.init();
          if (saveData.crew_roster) CrewRoster.deserialize(saveData.crew_roster);
          if (saveData.star_map_state) {
            StarMap.initState();
            StarMap.deserialize(saveData.star_map_state);
          }
          if (saveData.dialog_state) {
            DialogEngine.initState();
            DialogEngine.deserialize(saveData.dialog_state);
          }
          Inventory.init();
          if (saveData.inventory) Inventory.deserialize(saveData.inventory);
          GameController.go(GameState.STARMAP);
        }
        break;
      case 'settings':
        GameController.go(GameState.SETTINGS);
        break;
    }
  },

  handleMouseMove(mx, my) {}
};
