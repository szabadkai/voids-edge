// D&D dice rolling system
const Dice = {
  roll(sides) {
    return Math.floor(Math.random() * sides) + 1;
  },

  d20() {
    return this.roll(20);
  },

  // Parse dice notation like "1d6", "2d8+3"
  rollNotation(notation) {
    const match = notation.match(/(\d+)d(\d+)([+-]\d+)?/);
    if (!match) return 0;
    const count = parseInt(match[1]);
    const sides = parseInt(match[2]);
    const mod = match[3] ? parseInt(match[3]) : 0;
    let total = 0;
    const rolls = [];
    for (let i = 0; i < count; i++) {
      const r = this.roll(sides);
      rolls.push(r);
      total += r;
    }
    return { total: total + mod, rolls, mod, notation };
  },

  rollAttack(attackBonus, targetAC) {
    const roll = this.d20();
    const total = roll + attackBonus;
    const isCrit = roll === 20;
    const isFumble = roll === 1;
    const hits = isCrit || (!isFumble && total >= targetAC);
    return { roll, total, attackBonus, targetAC, hits, isCrit, isFumble };
  },

  rollDamage(diceNotation, damageModifier) {
    const result = this.rollNotation(diceNotation);
    const total = Math.max(1, result.total + damageModifier);
    return { ...result, damageModifier, finalTotal: total };
  }
};
