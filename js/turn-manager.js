// Turn manager - mirrors obj_TurnManager
class TurnManager {
  constructor() {
    this.turnList = [];
    this.currentIndex = 0;
    this.combatActive = false;
    this.combatOver = false;
    this.victoryMessage = '';
    this.waitingForAnimation = false;
    this.enemyThinking = false;
    this.enemyThinkTimer = 0;
  }

  buildTurnList(characters) {
    this.turnList = characters.filter(c => c.alive);
    // Shuffle
    for (let i = this.turnList.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.turnList[i], this.turnList[j]] = [this.turnList[j], this.turnList[i]];
    }
    this.currentIndex = 0;
    this.combatActive = true;
    this.combatOver = false;

    // Log turn order
    CombatLog.add('--- Combat Begins! ---', 'system');
    const order = this.turnList.map(c => c.name).join(', ');
    CombatLog.add(`Turn order: ${order}`, 'info');

    this.activateCurrentCharacter();
  }

  get currentCharacter() {
    if (this.turnList.length === 0) return null;
    return this.turnList[this.currentIndex];
  }

  activateCurrentCharacter() {
    // Clean dead characters from list
    this.turnList = this.turnList.filter(c => c.alive);
    if (this.turnList.length === 0) return;
    if (this.currentIndex >= this.turnList.length) this.currentIndex = 0;

    const char = this.currentCharacter;
    if (!char) return;

    // Process status effects
    Combat.processStatusEffects(char);

    // Process tile effects (hazard damage, healing, etc.)
    if (Game.gameMap && Game.gameMap.processTileEffect) {
      Game.gameMap.processTileEffect(char);
    }

    // Apply cover AC bonus
    if (Game.gameMap && Game.gameMap.getCoverBonus) {
      char._coverBonus = Game.gameMap.getCoverBonus(char.gridX, char.gridY);
    }

    // Skip frozen characters
    if (char.frozenTurns > 0) {
      this.nextTurn();
      return;
    }

    // Check if tile damage killed the character
    if (!char.alive) {
      this.nextTurn();
      return;
    }

    char.state = TURNSTATE.ACTIVE;
    char.moves = char.maxMoves;
    char.updateCombatStats();

    CombatLog.add(`--- ${char.name}'s turn ---`, 'system');
    CombatLog.add(`Moves: ${char.moves} | HP: ${char.hp}/${char.maxHP} | Weapon: ${char.weapon.name}`, 'info');
  }

  nextTurn() {
    const prev = this.currentCharacter;
    if (prev) prev.state = TURNSTATE.INACTIVE;

    this.currentIndex = (this.currentIndex + 1) % this.turnList.length;

    // Check for combat end
    if (this.checkCombatEnd()) return;

    this.activateCurrentCharacter();
  }

  checkCombatEnd() {
    if (!Game || !Game.characters) return false;

    const playersAlive = Game.characters.filter(c => c.isPlayer && c.alive).length;
    const enemiesAlive = Game.characters.filter(c => !c.isPlayer && c.alive).length;

    if (enemiesAlive === 0 && playersAlive > 0) {
      this.combatActive = false;
      this.combatOver = true;
      this.victoryMessage = 'VICTORY!';

      // Distribute XP
      const totalXP = Game.characters
        .filter(c => !c.isPlayer && !c.alive)
        .reduce((sum, c) => sum + c.xpReward, 0);
      const perPlayer = Math.floor(totalXP / playersAlive);

      CombatLog.add('=== VICTORY! ===', 'crit');
      CombatLog.add(`Total XP earned: ${totalXP} (${perPlayer} each)`, 'info');

      Game.characters.filter(c => c.isPlayer && c.alive).forEach(p => p.gainXP(perPlayer));
      return true;
    }

    if (playersAlive === 0) {
      this.combatActive = false;
      this.combatOver = true;
      this.victoryMessage = 'DEFEAT...';
      CombatLog.add('=== DEFEAT ===', 'miss');
      return true;
    }

    return false;
  }

  // Handle enemy turn
  processEnemyTurn(dt) {
    const enemy = this.currentCharacter;
    if (!enemy || enemy.isPlayer || !enemy.alive) return;

    // Wait for animations
    if (enemy.isMoving || enemy.animPlaying) return;

    // Add thinking delay for visual feedback
    if (!this.enemyThinking) {
      this.enemyThinking = true;
      this.enemyThinkTimer = 0.3;
      return;
    }

    this.enemyThinkTimer -= dt;
    if (this.enemyThinkTimer > 0) return;

    this.enemyThinking = false;

    if (enemy.moves <= 0) {
      this.nextTurn();
      return;
    }

    const players = Game.characters.filter(c => c.isPlayer && c.alive);
    const decision = EnemyAI.decide(enemy, players, Game.characters, Game.gameMap);

    switch (decision.action) {
      case 'attack': {
        enemy.moves = 0; // Attack ends turn
        const dir = decision.direction;
        enemy.startAttackAnim(dir, () => {
          Combat.resolveAttack(enemy, decision.target);
          if (this.checkCombatEnd()) return;
          this.nextTurn();
        });
        break;
      }
      case 'move': {
        const validDir = EnemyAI.findValidMoveDirection(enemy, decision.direction, Game.characters, Game.gameMap);
        if (validDir !== null) {
          enemy.startMove(validDir, Game.gameMap, Game.characters);
        } else {
          enemy.moves = 0;
          this.nextTurn();
        }
        break;
      }
      default:
        enemy.moves = 0;
        this.nextTurn();
    }
  }
}
