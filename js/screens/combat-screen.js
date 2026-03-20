// Combat screen - wraps the existing Game/combat system as a GameController screen
const CombatScreen = {
  initialized: false,
  _endHandled: false,

  enter(payload) {
    this.initialized = false;
    this._endHandled = false;

    // Init renderer reference
    Renderer.canvas = GameController.canvas;
    Renderer.ctx = GameController.ctx;
    Renderer.ctx.imageSmoothingEnabled = false;

    // Init combat log
    CombatLog.init();
    UI.init();

    // Set up characters from payload or defaults
    Game.characters = [];
    const faction = payload?.faction ?? Faction.NEUTRAL;
    Game.gameMap = GameMap.createArenaForFaction(GRID_COLS, GRID_ROWS, faction);
    this._combatTime = 0;

    if (payload && payload.landingParty) {
      // Spawn from landing party (accepts crew objects or IDs)
      const spawnPositions = [
        { gridX: 2, gridY: 3 }, { gridX: 2, gridY: 4 }, { gridX: 2, gridY: 5 },
        { gridX: 3, gridY: 3 }, { gridX: 3, gridY: 5 },
      ];
      payload.landingParty.forEach((member, i) => {
        const crew = typeof member === 'string' ? CrewRoster.getMember(member) : member;
        if (!crew || i >= spawnPositions.length) return;
        const spawn = spawnPositions[i];
        const player = new Character({
          ...crew,
          isPlayer: true,
          gridX: spawn.gridX,
          gridY: spawn.gridY,
        });
        Game.characters.push(player);
      });

      // Spawn enemies based on threat level and faction
      this._spawnEnemies(payload.threatLevel || 1, faction);
    } else {
      // Default spawn for testing
      Game.spawnCharacters();
    }

    // Build turn list
    Game.turnManager = new TurnManager();
    Game.turnManager.buildTurnList(Game.characters);
    Game.updateUI();

    this.initialized = true;
  },

  _spawnEnemies(threatLevel, faction) {
    const enemySpawns = [
      { gridX: 8, gridY: 2 }, { gridX: 9, gridY: 5 }, { gridX: 6, gridY: 7 },
      { gridX: 7, gridY: 3 }, { gridX: 9, gridY: 7 },
    ];

    // Use faction-specific enemies, fallback to neutral
    const templates = FactionEnemies[faction] || FactionEnemies[Faction.NEUTRAL];

    // Number of enemies scales with threat (2-5)
    const count = Math.min(1 + threatLevel, enemySpawns.length);

    for (let i = 0; i < count; i++) {
      // Pick template — higher threat uses stronger enemies (later in list)
      const templateIdx = Math.min(
        Math.floor(Math.random() * Math.min(threatLevel + 1, templates.length)),
        templates.length - 1
      );
      const template = templates[templateIdx];
      const spawn = enemySpawns[i];

      // Scale HP with threat level
      const hpScale = 1 + (threatLevel - 1) * 0.25;

      const enemy = new Character({
        ...template,
        maxHP: Math.round(template.maxHP * hpScale),
        hp: Math.round(template.maxHP * hpScale),
        isPlayer: false,
        gridX: spawn.gridX,
        gridY: spawn.gridY,
        baseArmorClass: 10,
      });
      Game.characters.push(enemy);
    }
  },

  update(dt) {
    if (!this.initialized) return;
    this._combatTime = (this._combatTime || 0) + dt;

    // Update all characters
    for (const c of Game.characters) {
      c.update(dt);
    }

    // Process enemy turns
    const tm = Game.turnManager;
    if (tm && tm.combatActive) {
      const current = tm.currentCharacter;
      if (current && !current.isPlayer && current.alive) {
        tm.processEnemyTurn(dt);
      }
    }

    // Update UI
    Game.updateUI();

    // Check for combat end and transition
    if (tm && tm.combatOver && !this._endHandled) {
      this._endHandled = true;
      setTimeout(() => {
        const results = {
          victory: tm.victoryMessage === 'VICTORY!',
          characters: Game.characters,
          systemId: GameController.payload?.systemId,
          systemName: GameController.payload?.systemName,
          threatLevel: GameController.payload?.threatLevel || 1,
        };
        // Sync combat results back to crew roster
        CrewRoster.syncFromCombat(Game.characters);
        GameController.replace(GameState.COMBAT_RESULTS, results);
      }, 2000);
    }
  },

  render(ctx) {
    if (!this.initialized) return;

    Renderer.clear();
    Renderer.drawMap(Game.gameMap, this._combatTime || 0);

    const current = Game.turnManager?.currentCharacter;
    if (current && current.isPlayer && current.alive) {
      Renderer.drawMoveIndicators(current, Game.gameMap, Game.characters);
    }

    const sorted = [...Game.characters].sort((a, b) => a.gridY - b.gridY);
    for (const c of sorted) {
      Renderer.drawCharacter(c);
    }

    Renderer.drawGridCursor(GameController.mouseX, GameController.mouseY);

    if (Game.turnManager?.combatOver) {
      Renderer.drawCombatOverlay(Game.turnManager.victoryMessage);
    }
  },

  handleKeyDown(e) {
    Game.handleKeyDown(e);
  },

  handleClick(mx, my) {
    Game.handleClick(mx, my);
  },

  handleMouseMove(mx, my) {
    Game.mouseX = mx;
    Game.mouseY = my;
  },
};
