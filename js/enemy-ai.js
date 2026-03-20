// Enemy AI system - mirrors enemy_ai.gml and ai_shared.gml
const EnemyAI = {
  findClosestTarget(enemy, players) {
    let closest = null;
    let minDist = Infinity;
    for (const p of players) {
      if (!p.alive) continue;
      const dist = Math.abs(p.gridX - enemy.gridX) + Math.abs(p.gridY - enemy.gridY);
      if (dist < minDist) {
        minDist = dist;
        closest = p;
      }
    }
    return closest;
  },

  findBestTarget(enemy, players) {
    let best = null;
    let bestScore = -Infinity;
    for (const p of players) {
      if (!p.alive) continue;
      const dist = Math.abs(p.gridX - enemy.gridX) + Math.abs(p.gridY - enemy.gridY);
      const distScore = Math.max(0, 10 - dist);
      const hpScore = (1 - p.hp / p.maxHP) * 15;
      const score = distScore + hpScore;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    return best;
  },

  getDirectionToTarget(enemy, target) {
    const dx = target.gridX - enemy.gridX;
    const dy = target.gridY - enemy.gridY;
    if (Math.abs(dx) > Math.abs(dy)) {
      return dx > 0 ? Dir.RIGHT : Dir.LEFT;
    }
    return dy > 0 ? Dir.DOWN : Dir.UP;
  },

  isAdjacent(a, b) {
    return Math.abs(a.gridX - b.gridX) + Math.abs(a.gridY - b.gridY) <= 1.5;
  },

  // Main AI decision function
  decide(enemy, players, allCharacters, gameMap) {
    if (enemy.frozenTurns > 0) {
      return { action: 'wait' };
    }

    const target = this.findBestTarget(enemy, players);
    if (!target) return { action: 'wait' };

    // Attack if within weapon range
    const dist = Math.abs(target.gridX - enemy.gridX) + Math.abs(target.gridY - enemy.gridY);
    const range = getWeaponRange(enemy.weapon);
    if (dist <= range) {
      const dir = this.getDirectionToTarget(enemy, target);
      return { action: 'attack', target, direction: dir };
    }

    // Move toward target
    const dir = this.getDirectionToTarget(enemy, target);
    return { action: 'move', direction: dir, target };
  },

  // Try to find a valid move direction, with fallbacks
  findValidMoveDirection(enemy, preferredDir, allCharacters, gameMap) {
    // Try preferred direction first
    const newGX = enemy.gridX + DIR_DX[preferredDir];
    const newGY = enemy.gridY + DIR_DY[preferredDir];
    if (enemy.canMoveTo(newGX, newGY, gameMap, allCharacters)) {
      return preferredDir;
    }

    // Try alternative directions (shuffled)
    const alternatives = [Dir.DOWN, Dir.LEFT, Dir.RIGHT, Dir.UP].filter(d => d !== preferredDir);
    for (let i = alternatives.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [alternatives[i], alternatives[j]] = [alternatives[j], alternatives[i]];
    }

    for (const altDir of alternatives) {
      const aGX = enemy.gridX + DIR_DX[altDir];
      const aGY = enemy.gridY + DIR_DY[altDir];
      if (enemy.canMoveTo(aGX, aGY, gameMap, allCharacters)) {
        return altDir;
      }
    }

    return null; // No valid direction
  }
};
