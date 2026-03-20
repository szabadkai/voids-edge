// Combat game module - used by CombatScreen
// No longer auto-starts; GameController manages the lifecycle
const Game = {
  characters: [],
  gameMap: null,
  turnManager: null,
  mouseX: 0,
  mouseY: 0,
  keys: {},

  spawnCharacters() {
    this.characters = [];

    // Default spawn for testing (used when no landing party provided)
    const playerSpawns = [
      { gridX: 3, gridY: 4 },
      { gridX: 3, gridY: 5 },
    ];

    const defaults = typeof CrewRosterLegacy !== 'undefined' ? CrewRosterLegacy : CrewRosterDefaults;
    for (let i = 0; i < 2 && i < defaults.length; i++) {
      const crew = defaults[i];
      const spawn = playerSpawns[i];
      const player = new Character({
        ...crew,
        isPlayer: true,
        gridX: spawn.gridX,
        gridY: spawn.gridY,
      });
      this.characters.push(player);
    }

    // Spawn enemies
    const enemySpawns = [
      { gridX: 8, gridY: 2, template: 0 },
      { gridX: 9, gridY: 5, template: 1 },
      { gridX: 6, gridY: 7, template: 2 },
    ];

    for (const spawn of enemySpawns) {
      const template = EnemyTemplates[spawn.template];
      const enemy = new Character({
        ...template,
        isPlayer: false,
        gridX: spawn.gridX,
        gridY: spawn.gridY,
        baseArmorClass: 10,
      });
      this.characters.push(enemy);
    }
  },

  handleKeyDown(e) {
    this.keys[e.key] = true;
    const tm = this.turnManager;
    if (!tm || !tm.combatActive) {
      if (e.key === 'r' || e.key === 'R') this.restart();
      return;
    }

    const char = tm.currentCharacter;
    if (!char || !char.isPlayer || char.isMoving || char.animPlaying) return;

    // Movement
    let dir = null;
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') dir = Dir.DOWN;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') dir = Dir.LEFT;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') dir = Dir.RIGHT;
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') dir = Dir.UP;

    if (dir !== null) {
      // Check if there's an enemy in that direction — bump to attack
      const bumpTarget = Combat.findTargetInDirection(char, dir, this.characters);
      if (bumpTarget && Combat.isInRange(char, bumpTarget)) {
        this.playerAttackDirection(char, dir);
        return;
      }

      if (e.shiftKey) {
        this.playerAttackDirection(char, dir);
        return;
      }
      if (char.moves > 0) {
        char.startMove(dir, this.gameMap, this.characters);
        if (char.moves <= 0 && !this.hasAdjacentEnemy(char)) {
          setTimeout(() => {
            if (char.state === TURNSTATE.ACTIVE && char.moves <= 0) {
              tm.nextTurn();
            }
          }, 300);
        }
      }
    }

    if (e.key === ' ') {
      e.preventDefault();
      this.playerAutoAttack(char);
    }

    // Map number keys to this character's available weapons
    if ((e.key >= '1' && e.key <= '9') || e.key === '0') {
      const crewId = char.name?.toLowerCase();
      const available = (typeof Inventory !== 'undefined' && crewId)
        ? [Inventory.getAssignment(crewId)] // Only their assigned weapon
        : (typeof Inventory !== 'undefined'
          ? Inventory.getDiscoveredList()
          : Array.from({ length: 11 }, (_, i) => i));
      const keyIndex = e.key === '0' ? 9 : parseInt(e.key) - 1;
      if (keyIndex >= 0 && keyIndex < available.length) {
        this.switchWeapon(available[keyIndex]);
      }
    }

    if (e.key === 'Enter' || e.key === 'e' || e.key === 'E') {
      if (char.state === TURNSTATE.ACTIVE) tm.nextTurn();
    }
  },

  handleClick(mx, my) {
    const tm = this.turnManager;
    if (!tm || !tm.combatActive) return;

    const char = tm.currentCharacter;
    if (!char || !char.isPlayer || char.isMoving || char.animPlaying) return;

    const gx = Math.floor(mx / DISPLAY_SIZE);
    const gy = Math.floor(my / DISPLAY_SIZE);

    const target = this.characters.find(c =>
      !c.isPlayer && c.alive && c.gridX === gx && c.gridY === gy
    );

    if (target && Combat.isInRange(char, target)) {
      const dir = this.getDirectionTo(char, target);
      char.startAttackAnim(dir, () => {
        Combat.resolveAttack(char, target);
        char.moves = 0;
        if (!tm.checkCombatEnd()) tm.nextTurn();
      });
      return;
    }

    if (char.moves > 0) {
      const dx = gx - char.gridX;
      const dy = gy - char.gridY;
      if (Math.abs(dx) + Math.abs(dy) === 1) {
        let dir;
        if (dx === 1) dir = Dir.RIGHT;
        else if (dx === -1) dir = Dir.LEFT;
        else if (dy === 1) dir = Dir.DOWN;
        else dir = Dir.UP;
        char.startMove(dir, this.gameMap, this.characters);
      }
    }
  },

  playerAttackDirection(char, dir) {
    const target = Combat.findTargetInDirection(char, dir, this.characters);
    if (target) {
      char.startAttackAnim(dir, () => {
        Combat.resolveAttack(char, target);
        char.moves = 0;
        if (!this.turnManager.checkCombatEnd()) this.turnManager.nextTurn();
      });
    }
  },

  playerAutoAttack(char) {
    let closest = null;
    let closestDist = Infinity;
    for (const c of this.characters) {
      if (c.isPlayer || !c.alive) continue;
      const dist = Math.abs(c.gridX - char.gridX) + Math.abs(c.gridY - char.gridY);
      if (dist <= getWeaponRange(char.weapon) && dist < closestDist) {
        closestDist = dist;
        closest = c;
      }
    }
    if (closest) {
      const dir = this.getDirectionTo(char, closest);
      char.startAttackAnim(dir, () => {
        Combat.resolveAttack(char, closest);
        char.moves = 0;
        if (!this.turnManager.checkCombatEnd()) this.turnManager.nextTurn();
      });
    }
  },

  hasAdjacentEnemy(char) {
    return this.characters.some(c =>
      !c.isPlayer && c.alive &&
      Math.abs(c.gridX - char.gridX) + Math.abs(c.gridY - char.gridY) <= getWeaponRange(char.weapon)
    );
  },

  getDirectionTo(from, to) {
    const dx = to.gridX - from.gridX;
    const dy = to.gridY - from.gridY;
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? Dir.RIGHT : Dir.LEFT;
    return dy > 0 ? Dir.DOWN : Dir.UP;
  },

  switchWeapon(id) {
    const tm = this.turnManager;
    if (!tm || !tm.combatActive) return;
    const char = tm.currentCharacter;
    if (!char || !char.isPlayer) return;
    // Only allow equipping this character's assigned weapon
    if (typeof Inventory !== 'undefined') {
      const crewId = char.name?.toLowerCase();
      if (crewId && Inventory.getAssignment(crewId) !== id) return;
    }
    char.equipWeapon(id);
    CombatLog.add(`${char.name} equips ${char.weapon.name}`, 'info');
    this.updateUI();
  },

  updateUI() {
    if (!this.turnManager) return;
    UI.updateTurnOrder(this.turnManager);
    const current = this.turnManager.currentCharacter;
    if (current) {
      UI.updateCharacterPanel(current);
      if (current.isPlayer) UI.updateWeaponBar(current);
    }
  },

  restart() {
    CombatLog.clear();
    this.characters = [];
    this.spawnCharacters();
    this.turnManager = new TurnManager();
    this.turnManager.buildTurnList(this.characters);
    this.updateUI();
  }
};

// Default crew roster for combat testing (when no CrewRoster system is available)
const CrewRosterDefaults = [
  { name: "Torres", chrIndex: 1, strength: 16, dexterity: 14, constitution: 15, intelligence: 10, wisdom: 12, charisma: 13, weaponId: 1 },
  { name: "Kim", chrIndex: 2, strength: 8, dexterity: 16, constitution: 12, intelligence: 18, wisdom: 14, charisma: 10, weaponId: 11 },
  { name: "Chen", chrIndex: 3, strength: 10, dexterity: 18, constitution: 14, intelligence: 14, wisdom: 16, charisma: 8, weaponId: 11 },
  { name: "Vasquez", chrIndex: 4, strength: 8, dexterity: 12, constitution: 14, intelligence: 17, wisdom: 18, charisma: 10, weaponId: 11 },
  { name: "Cole", chrIndex: 5, strength: 18, dexterity: 14, constitution: 17, intelligence: 8, wisdom: 10, charisma: 12, weaponId: 7 },
];
