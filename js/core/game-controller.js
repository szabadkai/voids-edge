// Game controller - state machine, nav stack, main game loop
const GameController = {
  currentState: null,
  navStack: [],
  payload: null,
  canvas: null,
  ctx: null,
  lastTime: 0,
  mouseX: 0,
  mouseY: 0,
  transition: null, // { type: 'fade', progress: 0, duration: 0.4, targetState, targetPayload }

  // Screen registry - maps GameState to screen objects
  screens: {},

  async init() {
    // Set up canvas
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;

    // Size canvas
    this.resizeCanvas();

    // Register screens
    this.screens[GameState.MAIN_MENU] = MainMenu;
    this.screens[GameState.STARMAP] = StarMap;
    this.screens[GameState.CREW_SELECT] = CrewSelect;
    this.screens[GameState.DIALOG] = DialogScreen;
    this.screens[GameState.COMBAT] = CombatScreen;
    this.screens[GameState.COMBAT_RESULTS] = CombatResultsScreen;
    this.screens[GameState.SETTINGS] = SettingsScreen;
    this.screens[GameState.LEVEL_UP] = LevelUpScreen;
    this.screens[GameState.EXPLORATION] = ExplorationScreen;
    this.screens[GameState.GAME_OVER] = GameOverScreen;

    // Init audio
    AudioManager.init();

    // Load sprites, portraits, and weapon icons
    await Promise.all([SpriteManager.loadAll(), Portraits.loadAll(), WeaponIcons.loadAll()]);
    document.getElementById('loading').classList.add('hidden');

    // Init input
    this._setupInput();

    // Show/hide combat sidebar
    this._updateLayout();

    // Start at main menu
    this.go(GameState.MAIN_MENU);

    // Start game loop
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  },

  resizeCanvas() {
    // Use full available width for non-combat screens
    CANVAS_W = 960;
    CANVAS_H = 600;
    this.canvas.width = CANVAS_W;
    this.canvas.height = CANVAS_H;
  },

  // Navigate to a new state
  go(state, payload) {
    // Start fade transition
    this.transition = {
      type: 'fade',
      progress: 0,
      duration: 0.3,
      phase: 'out', // fade out current, then fade in new
      targetState: state,
      targetPayload: payload || null,
    };
  },

  // Navigate directly without transition (internal)
  _switchState(state, payload) {
    // Push current state to stack (if we have one)
    if (this.currentState) {
      this.navStack.push({ state: this.currentState, payload: this.payload });
    }

    this.currentState = state;
    this.payload = payload || null;

    // Enter new screen
    const screen = this.screens[state];
    if (screen && screen.enter) {
      screen.enter(payload);
    }

    this._updateLayout();
    console.log(`State: ${state}`, payload || '');
  },

  // Go back to previous state
  back() {
    if (this.navStack.length === 0) return;
    const prev = this.navStack.pop();
    this.currentState = prev.state;
    this.payload = prev.payload;

    const screen = this.screens[this.currentState];
    if (screen && screen.enter) {
      screen.enter(prev.payload);
    }

    this._updateLayout();
  },

  // Go to state replacing current (no stack push)
  replace(state, payload) {
    this.currentState = state;
    this.payload = payload || null;

    const screen = this.screens[state];
    if (screen && screen.enter) {
      screen.enter(payload);
    }

    this._updateLayout();
  },

  _updateLayout() {
    const sidebar = document.getElementById('sidebar');
    const weaponBar = document.getElementById('weapon-bar');
    const isCombat = this.currentState === GameState.COMBAT;

    if (sidebar) sidebar.style.display = isCombat ? 'flex' : 'none';
    if (weaponBar) weaponBar.style.display = isCombat ? 'flex' : 'none';

    // Resize canvas for combat (smaller to make room for sidebar)
    if (isCombat) {
      CANVAS_W = COMBAT_W;
      CANVAS_H = COMBAT_H;
    } else {
      CANVAS_W = 960;
      CANVAS_H = 600;
    }
    this.canvas.width = CANVAS_W;
    this.canvas.height = CANVAS_H;
    this.ctx.imageSmoothingEnabled = false;
  },

  _setupInput() {
    window.addEventListener('keydown', (e) => {
      AudioManager.tryResumePending();
      if (this.transition) return; // Block input during transitions

      // Pause menu intercepts input when open
      if (PauseMenu.active) {
        PauseMenu.handleKeyDown(e);
        return;
      }

      // Escape opens pause menu during missions (combat, dialog, results)
      // Navigation screens (starmap, crew_select) handle Escape themselves
      const pauseStates = [GameState.COMBAT, GameState.DIALOG,
        GameState.COMBAT_RESULTS, GameState.STARMAP, GameState.CREW_SELECT,
        GameState.LEVEL_UP, GameState.EXPLORATION];
      if (e.key === 'Escape' && pauseStates.includes(this.currentState)) {
        PauseMenu.open();
        AudioManager.playSFX('menu_select');
        return;
      }

      const screen = this.screens[this.currentState];
      if (screen && screen.handleKeyDown) screen.handleKeyDown(e);
    });

    window.addEventListener('keyup', (e) => {
      const screen = this.screens[this.currentState];
      if (screen && screen.handleKeyUp) screen.handleKeyUp(e);
    });

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseX = (e.clientX - rect.left) * (this.canvas.width / rect.width);
      this.mouseY = (e.clientY - rect.top) * (this.canvas.height / rect.height);
      const screen = this.screens[this.currentState];
      if (screen && screen.handleMouseMove) screen.handleMouseMove(this.mouseX, this.mouseY);
    });

    this.canvas.addEventListener('click', (e) => {
      AudioManager.tryResumePending();
      const rect = this.canvas.getBoundingClientRect();
      const mx = (e.clientX - rect.left) * (this.canvas.width / rect.width);
      const my = (e.clientY - rect.top) * (this.canvas.height / rect.height);
      if (this.transition) return;
      if (PauseMenu.active) { PauseMenu.handleClick(mx, my); return; }
      const screen = this.screens[this.currentState];
      if (screen && screen.handleClick) screen.handleClick(mx, my);
    });
  },

  _loop(timestamp) {
    const dt = Math.min((timestamp - this.lastTime) / 1000, 0.05);
    this.lastTime = timestamp;

    this._update(dt);
    this._render();

    requestAnimationFrame((t) => this._loop(t));
  },

  _update(dt) {
    // Handle transition
    if (this.transition) {
      this.transition.progress += dt / this.transition.duration;

      if (this.transition.phase === 'out' && this.transition.progress >= 1) {
        // Switch state at peak of fade
        this.transition.phase = 'in';
        this.transition.progress = 0;
        this._switchState(this.transition.targetState, this.transition.targetPayload);
      } else if (this.transition.phase === 'in' && this.transition.progress >= 1) {
        // Transition complete
        this.transition = null;
      }
      return; // Don't update screen during transition
    }

    const screen = this.screens[this.currentState];
    if (screen && screen.update) screen.update(dt);
    PauseMenu.update(dt);
  },

  _render() {
    const ctx = this.ctx;

    // Render current screen
    const screen = this.screens[this.currentState];
    if (screen && screen.render) {
      screen.render(ctx);
    }

    // Pause menu overlay (drawn on top of everything)
    PauseMenu.render(ctx);

    // Transition overlay
    if (this.transition) {
      let alpha;
      if (this.transition.phase === 'out') {
        alpha = Math.min(1, this.transition.progress);
      } else {
        alpha = 1 - Math.min(1, this.transition.progress);
      }
      ctx.save();
      ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.restore();
    }
  },

  // Create placeholder screen for unimplemented states
  _placeholder(name) {
    return {
      enter() {},
      update(dt) {},
      render(ctx) {
        ctx.fillStyle = '#0f0f1e';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.save();
        ctx.textAlign = 'center';
        ctx.font = 'bold 24px monospace';
        ctx.fillStyle = '#e94560';
        ctx.fillText(name, CANVAS_W / 2, CANVAS_H / 2 - 10);
        ctx.font = '14px monospace';
        ctx.fillStyle = '#9ca3af';
        ctx.fillText('Coming soon... Press Escape to go back', CANVAS_W / 2, CANVAS_H / 2 + 20);
        ctx.restore();
      },
      handleKeyDown(e) {
        if (e.key === 'Escape') GameController.back();
      },
      handleClick() {}
    };
  }
};
