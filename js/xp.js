// XP and leveling system - mirrors xp_system.gml
const XP_TABLE = [0, 100, 220, 364, 537, 744, 991, 1284, 1631, 2040, 2522, 3087, 3748, 4520, 5418, 6463, 7678, 9090, 10731, 12637, 15365];

const XPSystem = {
  getLevelFromXP(xp) {
    for (let i = XP_TABLE.length - 1; i >= 0; i--) {
      if (xp >= XP_TABLE[i]) return i + 1;
    }
    return 1;
  },

  getXPToNextLevel(level) {
    if (level >= 20) return Infinity;
    return XP_TABLE[level]; // XP_TABLE[level] is the threshold for level+1
  },

  getProficiencyBonus(level) {
    if (level <= 4) return 2;
    if (level <= 8) return 3;
    if (level <= 12) return 4;
    if (level <= 16) return 5;
    return 6;
  },

  calculateAbilityModifier(score) {
    return Math.floor((score - 10) / 2);
  },

  // ASI available at levels 4, 8, 12, 16, 20
  isASILevel(level) {
    return [4, 8, 12, 16, 20].includes(level);
  }
};
