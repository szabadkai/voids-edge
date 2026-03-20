// Character class - mirrors character_base + obj_Player + obj_Enemy
class Character {
  constructor(config) {
    // Identity
    this.name = config.name || 'Unknown';
    this.isPlayer = config.isPlayer !== false;
    this.chrIndex = config.chrIndex || 1;
    // Grid position
    this.gridX = config.gridX || 0;
    this.gridY = config.gridY || 0;

    // Pixel position (for smooth movement)
    this.x = this.gridX * DISPLAY_SIZE;
    this.y = this.gridY * DISPLAY_SIZE;

    // D&D ability scores
    this.strength = config.strength || 10;
    this.dexterity = config.dexterity || 10;
    this.constitution = config.constitution || 10;
    this.intelligence = config.intelligence || 10;
    this.wisdom = config.wisdom || 10;
    this.charisma = config.charisma || 10;

    // Derived modifiers
    this.strMod = 0;
    this.dexMod = 0;
    this.conMod = 0;
    this.intMod = 0;
    this.wisMod = 0;
    this.chaMod = 0;
    this.updateAbilityModifiers();

    // Level & XP
    this.xp = config.xp || 0;
    this.level = config.level || 1;
    this.xpToNextLevel = XPSystem.getXPToNextLevel(this.level);
    this.proficiencyBonus = XPSystem.getProficiencyBonus(this.level);
    this.lastASILevel = 0;
    this.needsASI = false;

    // HP
    this.maxHP = config.maxHP || (8 + this.conMod);
    this.hp = config.hp !== undefined ? config.hp : this.maxHP;

    // Combat
    this.baseArmorClass = config.baseArmorClass || (this.isPlayer ? 11 : 10);
    this.equippedWeaponId = config.weaponId || 0;
    this.attackBonus = 0;
    this.damageModifier = 0;
    this.defenseScore = 0;

    // Turn state
    this.state = TURNSTATE.INACTIVE;
    this.maxMoves = this.isPlayer ? MAX_MOVES_PLAYER : MAX_MOVES_ENEMY;
    this.moves = this.maxMoves;

    // Animation
    this.direction = Dir.DOWN;
    this.animState = State.IDLE;
    this.animFrame = 0;
    this.animTimer = 0;
    this.animPlaying = false;
    this.animCallback = null;

    // Movement animation
    this.isMoving = false;
    this.moveStartX = 0;
    this.moveStartY = 0;
    this.moveTargetX = 0;
    this.moveTargetY = 0;
    this.moveProgress = 0;

    // Status effects
    this.frozenTurns = 0;
    this.burnTurns = 0;

    // Visual effects
    this.damageFlash = 0;
    this.flashColor = '#ff0000';
    this.showDamageText = false;
    this.damageTextValue = 0;
    this.damageTextTimer = 0;

    // XP reward for killing this character (enemies only)
    this.xpReward = config.xpReward || 0;

    this.updateCombatStats();
  }

  get weapon() {
    return Weapons[this.equippedWeaponId];
  }

  get alive() {
    return this.hp > 0;
  }

  updateAbilityModifiers() {
    this.strMod = XPSystem.calculateAbilityModifier(this.strength);
    this.dexMod = XPSystem.calculateAbilityModifier(this.dexterity);
    this.conMod = XPSystem.calculateAbilityModifier(this.constitution);
    this.intMod = XPSystem.calculateAbilityModifier(this.intelligence);
    this.wisMod = XPSystem.calculateAbilityModifier(this.wisdom);
    this.chaMod = XPSystem.calculateAbilityModifier(this.charisma);
  }

  updateCombatStats() {
    const weapon = this.weapon;

    // Finesse: use DEX if higher than STR
    let abilityMod = this.strMod;
    if (weapon.specialType === SpecialType.FINESSE) {
      abilityMod = Math.max(this.strMod, this.dexMod);
    }

    this.attackBonus = abilityMod + this.proficiencyBonus + weapon.attackBonus;
    this.damageModifier = abilityMod + weapon.damageBonus;

    // Defense
    let acBonus = 0;
    if (weapon.specialType === SpecialType.DEFENSE_COUNTER) acBonus = 2;
    // Cover bonus from map tile
    acBonus += (this._coverBonus || 0);
    this.defenseScore = this.baseArmorClass + this.dexMod + acBonus;
  }

  equipWeapon(weaponId) {
    if (weaponId >= 0 && weaponId < Weapons.length) {
      this.equippedWeaponId = weaponId;
      this.updateCombatStats();
    }
  }

  gainXP(amount) {
    if (!this.isPlayer) return;
    this.xp += amount;
    const newLevel = XPSystem.getLevelFromXP(this.xp);
    while (this.level < newLevel) {
      this.level++;
      this.proficiencyBonus = XPSystem.getProficiencyBonus(this.level);
      // HP increase: roll d8 + CON mod (take average of 5 for simplicity)
      const hpGain = Math.max(1, 5 + this.conMod);
      this.maxHP += hpGain;
      this.hp = Math.min(this.hp + hpGain, this.maxHP);

      if (XPSystem.isASILevel(this.level) && this.level > this.lastASILevel) {
        this.needsASI = true;
      }
      this.updateCombatStats();
      CombatLog.add(`${this.name} reached level ${this.level}!`, 'crit');
    }
    this.xpToNextLevel = XPSystem.getXPToNextLevel(this.level);
  }

  takeDamage(amount) {
    this.hp = Math.max(0, this.hp - amount);
    this.damageFlash = 15;
    this.flashColor = '#ff0000';
    this.showDamageText = true;
    this.damageTextValue = amount;
    this.damageTextTimer = 60;

    if (this.hp <= 0) {
      this.state = TURNSTATE.DEAD;
      this.animState = State.DIE;
    }
  }

  heal(amount) {
    this.hp = Math.min(this.maxHP, this.hp + amount);
  }

  // Grid-based movement
  canMoveTo(newGridX, newGridY, gameMap, characters) {
    // Bounds check
    if (newGridX < 0 || newGridX >= GRID_COLS || newGridY < 0 || newGridY >= GRID_ROWS) return false;
    // Wall check
    if (gameMap && gameMap.isWall(newGridX, newGridY)) return false;
    // Character collision
    for (const c of characters) {
      if (c !== this && c.alive && c.gridX === newGridX && c.gridY === newGridY) return false;
    }
    return true;
  }

  startMove(dir, gameMap, characters) {
    const newGX = this.gridX + DIR_DX[dir];
    const newGY = this.gridY + DIR_DY[dir];

    if (!this.canMoveTo(newGX, newGY, gameMap, characters)) return false;
    if (this.moves <= 0) return false;

    this.direction = dir;
    this.gridX = newGX;
    this.gridY = newGY;
    this.moveStartX = this.x;
    this.moveStartY = this.y;
    this.moveTargetX = newGX * DISPLAY_SIZE;
    this.moveTargetY = newGY * DISPLAY_SIZE;
    this.moveProgress = 0;
    this.isMoving = true;
    this.animState = State.RUN;
    this.animFrame = 0;
    this.moves--;
    return true;
  }

  startAttackAnim(dir, callback) {
    this.direction = dir;
    this.animState = State.ATTACK;
    this.animFrame = 0;
    this.animTimer = 0;
    this.animPlaying = true;
    this.animCallback = callback;
  }

  update(dt) {
    // Movement interpolation
    if (this.isMoving) {
      this.moveProgress += dt * 5; // Speed of movement animation
      if (this.moveProgress >= 1) {
        this.moveProgress = 1;
        this.x = this.moveTargetX;
        this.y = this.moveTargetY;
        this.isMoving = false;
        this.animState = State.IDLE;
        this.animFrame = 0;
      } else {
        this.x = this.moveStartX + (this.moveTargetX - this.moveStartX) * this.moveProgress;
        this.y = this.moveStartY + (this.moveTargetY - this.moveStartY) * this.moveProgress;
      }
    }

    // Animation
    this.animTimer += dt;
    if (this.animTimer >= 1 / ANIM_FPS) {
      this.animTimer -= 1 / ANIM_FPS;
      const spriteName = SpriteManager.getSpriteName(this.chrIndex, this.animState, this.direction);
      const frameCount = SpriteManager.getFrameCount(spriteName);

      if (this.animPlaying && this.animState === State.ATTACK) {
        this.animFrame++;
        if (this.animFrame >= frameCount) {
          this.animPlaying = false;
          this.animState = State.IDLE;
          this.animFrame = 0;
          if (this.animCallback) {
            this.animCallback();
            this.animCallback = null;
          }
        }
      } else {
        this.animFrame = (this.animFrame + 1) % frameCount;
      }
    }

    // Visual effects
    if (this.damageFlash > 0) this.damageFlash--;
    if (this.damageTextTimer > 0) {
      this.damageTextTimer--;
      if (this.damageTextTimer <= 0) this.showDamageText = false;
    }
  }

  getDisplayX() { return this.isMoving ? this.x : this.gridX * DISPLAY_SIZE; }
  getDisplayY() { return this.isMoving ? this.y : this.gridY * DISPLAY_SIZE; }
}

// Legacy crew defaults for combat testing (kept for backward compat with Game.spawnCharacters)
const CrewRosterLegacy = [
  { name: "Torres", chrIndex: 1, strength: 16, dexterity: 14, constitution: 15, intelligence: 10, wisdom: 12, charisma: 13, weaponId: 1 },
  { name: "Kim", chrIndex: 2, strength: 8, dexterity: 16, constitution: 12, intelligence: 18, wisdom: 14, charisma: 10, weaponId: 11 },
  { name: "Chen", chrIndex: 3, strength: 10, dexterity: 18, constitution: 14, intelligence: 14, wisdom: 16, charisma: 8, weaponId: 11 },
  { name: "Vasquez", chrIndex: 4, strength: 8, dexterity: 12, constitution: 14, intelligence: 17, wisdom: 18, charisma: 10, weaponId: 11 },
  { name: "Cole", chrIndex: 5, strength: 18, dexterity: 14, constitution: 17, intelligence: 8, wisdom: 10, charisma: 12, weaponId: 7 },
];

// Faction-specific enemy templates
const FactionEnemies = {
  [Faction.HUMAN]: [
    { name: "Security Drone", chrIndex: 6, strength: 10, dexterity: 14, constitution: 12, intelligence: 8, wisdom: 8, charisma: 4, maxHP: 7, xpReward: 60, weaponId: 17 },
    { name: "Patrol Bot", chrIndex: 6, strength: 14, dexterity: 10, constitution: 14, intelligence: 6, wisdom: 6, charisma: 4, maxHP: 10, xpReward: 70, weaponId: 13 },
    { name: "Rogue Soldier", chrIndex: 1, strength: 14, dexterity: 12, constitution: 14, intelligence: 10, wisdom: 10, charisma: 8, maxHP: 12, xpReward: 80, weaponId: 12 },
    { name: "Corrupted Officer", chrIndex: 1, strength: 16, dexterity: 12, constitution: 16, intelligence: 12, wisdom: 10, charisma: 10, maxHP: 16, xpReward: 100, weaponId: 17 },
  ],
  [Faction.KETHMORI]: [
    { name: "Keth'mori Scout", chrIndex: 3, strength: 10, dexterity: 16, constitution: 12, intelligence: 14, wisdom: 12, charisma: 8, maxHP: 8, xpReward: 65, weaponId: 18 },
    { name: "Psychic Warrior", chrIndex: 3, strength: 14, dexterity: 14, constitution: 14, intelligence: 16, wisdom: 14, charisma: 10, maxHP: 14, xpReward: 90, weaponId: 18 },
    { name: "Glyph Sentinel", chrIndex: 7, strength: 16, dexterity: 8, constitution: 18, intelligence: 12, wisdom: 14, charisma: 6, maxHP: 18, xpReward: 110, weaponId: 14 },
  ],
  [Faction.FREE_COLONIES]: [
    { name: "Pirate Raider", chrIndex: 5, strength: 14, dexterity: 14, constitution: 12, intelligence: 8, wisdom: 8, charisma: 10, maxHP: 9, xpReward: 65, weaponId: 19 },
    { name: "Smuggler", chrIndex: 3, strength: 10, dexterity: 16, constitution: 10, intelligence: 12, wisdom: 10, charisma: 14, maxHP: 7, xpReward: 60, weaponId: 16 },
    { name: "Corsair Captain", chrIndex: 5, strength: 16, dexterity: 14, constitution: 16, intelligence: 10, wisdom: 12, charisma: 14, maxHP: 16, xpReward: 100, weaponId: 19 },
  ],
  [Faction.WATCHERS]: [
    { name: "Watcher Enforcer", chrIndex: 6, strength: 14, dexterity: 14, constitution: 14, intelligence: 14, wisdom: 14, charisma: 10, maxHP: 12, xpReward: 80, weaponId: 22 },
    { name: "Observation Drone", chrIndex: 6, strength: 8, dexterity: 16, constitution: 10, intelligence: 16, wisdom: 14, charisma: 4, maxHP: 6, xpReward: 60, weaponId: 22 },
    { name: "Watcher Commander", chrIndex: 7, strength: 16, dexterity: 12, constitution: 16, intelligence: 18, wisdom: 16, charisma: 14, maxHP: 20, xpReward: 120, weaponId: 22 },
  ],
  [Faction.SWARM]: [
    { name: "Swarm Drone", chrIndex: 7, strength: 10, dexterity: 16, constitution: 8, intelligence: 4, wisdom: 8, charisma: 2, maxHP: 5, xpReward: 45, weaponId: 20 },
    { name: "Hive Warrior", chrIndex: 7, strength: 16, dexterity: 14, constitution: 16, intelligence: 6, wisdom: 10, charisma: 4, maxHP: 14, xpReward: 85, weaponId: 20 },
    { name: "Brood Mother", chrIndex: 7, strength: 18, dexterity: 8, constitution: 20, intelligence: 8, wisdom: 12, charisma: 6, maxHP: 22, xpReward: 130, weaponId: 21 },
  ],
  [Faction.NEUTRAL]: [
    { name: "Void Horror", chrIndex: 6, strength: 14, dexterity: 12, constitution: 14, intelligence: 10, wisdom: 12, charisma: 6, maxHP: 12, xpReward: 80, weaponId: 23 },
    { name: "Temporal Echo", chrIndex: 3, strength: 12, dexterity: 18, constitution: 10, intelligence: 14, wisdom: 14, charisma: 8, maxHP: 8, xpReward: 75, weaponId: 14 },
    { name: "Crystal Beast", chrIndex: 5, strength: 18, dexterity: 8, constitution: 18, intelligence: 4, wisdom: 10, charisma: 4, maxHP: 16, xpReward: 90, weaponId: 15 },
    { name: "Void Entity", chrIndex: 7, strength: 16, dexterity: 14, constitution: 16, intelligence: 16, wisdom: 14, charisma: 10, maxHP: 20, xpReward: 120, weaponId: 23 },
  ],
};

// Backward-compatible alias
const EnemyTemplates = FactionEnemies[Faction.NEUTRAL];
