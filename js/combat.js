// Combat resolution system
const Combat = {
  // Resolve an attack from attacker to defender
  resolveAttack(attacker, defender) {
    const weapon = attacker.weapon;
    const attack = Dice.rollAttack(attacker.attackBonus, defender.defenseScore);

    if (attack.isCrit) {
      // Critical hit - double dice
      const dmgResult = Dice.rollDamage(weapon.damageDice, attacker.damageModifier);
      const critDmg = Dice.rollDamage(weapon.damageDice, 0);
      const totalDmg = dmgResult.finalTotal + critDmg.finalTotal;

      CombatLog.add(
        `${attacker.name} CRITS ${defender.name}! (${attack.roll}+${attack.attackBonus}=${attack.total} vs AC ${attack.targetAC})`,
        'crit'
      );
      CombatLog.add(`Critical damage: ${totalDmg}!`, 'damage');

      defender.takeDamage(totalDmg);
      this.handleSpecialAttack(attacker, defender, weapon, totalDmg);

      return { hit: true, crit: true, damage: totalDmg, roll: attack.roll };
    }

    if (attack.hits) {
      const dmgResult = Dice.rollDamage(weapon.damageDice, attacker.damageModifier);
      const totalDmg = dmgResult.finalTotal;

      CombatLog.add(
        `${attacker.name} hits ${defender.name}! (${attack.roll}+${attack.attackBonus}=${attack.total} vs AC ${attack.targetAC})`,
        'hit'
      );
      CombatLog.add(`Damage: ${totalDmg} (${weapon.damageDice}+${attacker.damageModifier})`, 'damage');

      defender.takeDamage(totalDmg);
      this.handleSpecialAttack(attacker, defender, weapon, totalDmg);

      return { hit: true, crit: false, damage: totalDmg, roll: attack.roll };
    }

    // Miss
    CombatLog.add(
      `${attacker.name} misses ${defender.name}. (${attack.roll}+${attack.attackBonus}=${attack.total} vs AC ${attack.targetAC})`,
      'miss'
    );

    // Counter-attack check for defender
    this.handleDefensiveAbilities(attacker, defender);

    return { hit: false, crit: false, damage: 0, roll: attack.roll };
  },

  handleSpecialAttack(attacker, defender, weapon, damage) {
    switch (weapon.specialType) {
      case SpecialType.FREEZE:
        if (Math.random() < 0.5) {
          defender.frozenTurns = 1;
          CombatLog.add(`${defender.name} is FROZEN!`, 'effect');
        }
        break;

      case SpecialType.BURN:
        if (Math.random() < 0.25) {
          defender.burnTurns = 3;
          CombatLog.add(`${defender.name} is BURNING!`, 'effect');
        }
        break;

      case SpecialType.CHAIN_LIGHTNING:
        // Find adjacent enemies to the target
        if (Game && Game.characters) {
          const adjacent = Game.characters.filter(c =>
            c !== attacker && c !== defender && c.alive &&
            c.isPlayer !== attacker.isPlayer &&
            Math.abs(c.gridX - defender.gridX) + Math.abs(c.gridY - defender.gridY) <= 1
          );
          for (const adj of adjacent) {
            const chainDmg = Math.max(1, Math.floor(damage / 2));
            adj.takeDamage(chainDmg);
            CombatLog.add(`Chain lightning hits ${adj.name} for ${chainDmg}!`, 'effect');
          }
        }
        break;

      case SpecialType.AREA:
        if (Game && Game.characters) {
          const nearby = Game.characters.filter(c =>
            c !== attacker && c !== defender && c.alive &&
            c.isPlayer !== attacker.isPlayer &&
            Math.abs(c.gridX - attacker.gridX) + Math.abs(c.gridY - attacker.gridY) <= 1
          );
          for (const near of nearby) {
            const areaDmg = Dice.rollDamage(weapon.damageDice, 0).finalTotal;
            near.takeDamage(areaDmg);
            CombatLog.add(`Area attack hits ${near.name} for ${areaDmg}!`, 'effect');
          }
        }
        break;

      case SpecialType.SELF_HARM:
        attacker.takeDamage(1);
        CombatLog.add(`${attacker.name} takes 1 self-damage from ${weapon.name}!`, 'effect');
        break;
    }
  },

  handleDefensiveAbilities(attacker, defender) {
    const defWeapon = defender.weapon;
    if (defWeapon.specialType === SpecialType.DEFENSE_COUNTER && defender.alive) {
      const counterDmg = Dice.rollDamage("1d4", defender.strMod).finalTotal;
      attacker.takeDamage(counterDmg);
      CombatLog.add(`${defender.name} counter-attacks for ${counterDmg}!`, 'effect');
    }
  },

  // Process status effects at start of turn
  processStatusEffects(character) {
    if (character.frozenTurns > 0) {
      character.frozenTurns--;
      CombatLog.add(`${character.name} is frozen and cannot act!`, 'effect');
      if (character.frozenTurns <= 0) {
        CombatLog.add(`${character.name} thaws out.`, 'info');
      }
    }

    if (character.burnTurns > 0) {
      character.takeDamage(1);
      character.burnTurns--;
      CombatLog.add(`${character.name} takes 1 burn damage! (${character.burnTurns} turns remaining)`, 'effect');
    }
  },

  // Check if attacker can reach target with weapon
  isInRange(attacker, target) {
    const dist = Math.abs(attacker.gridX - target.gridX) + Math.abs(attacker.gridY - target.gridY);
    const range = getWeaponRange(attacker.weapon);
    return dist <= range;
  },

  // Find target in given direction, scanning up to weapon range
  findTargetInDirection(attacker, dir, characters) {
    const range = getWeaponRange(attacker.weapon);
    for (let step = 1; step <= range; step++) {
      const tx = attacker.gridX + DIR_DX[dir] * step;
      const ty = attacker.gridY + DIR_DY[dir] * step;
      const target = characters.find(c =>
        c !== attacker && c.alive && c.gridX === tx && c.gridY === ty && c.isPlayer !== attacker.isPlayer
      );
      if (target) return target;
    }
    return null;
  }
};
