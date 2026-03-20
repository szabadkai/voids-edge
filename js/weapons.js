// Weapon system - mirrors weapon_system.gml
const SpecialType = {
  NONE: 'none',
  FINESSE: 'finesse',
  CHAIN_LIGHTNING: 'chain_lightning',
  FREEZE: 'freeze',
  DEFENSE_COUNTER: 'defense_counter',
  REFLECT: 'reflect',
  AREA: 'area',
  BURN: 'burn',
  SELF_HARM: 'self_harm',
  RANGED: 'ranged'
};

function createWeapon(name, damageDice, attackBonus, damageBonus, specialType, description) {
  return { name, damageDice, attackBonus, damageBonus, specialType, description };
}

const Weapons = [
  createWeapon("Fists", "1d1", 0, 0, SpecialType.NONE, "Basic unarmed strike"),
  createWeapon("Monoblade", "1d8", 1, 0, SpecialType.FINESSE, "Molecular-edge blade, uses DEX if higher"),
  createWeapon("Vibroknife", "1d4", 2, 0, SpecialType.FINESSE, "Fast vibrating knife, uses DEX if higher"),
  createWeapon("Arc Projector", "1d6", 2, 0, SpecialType.CHAIN_LIGHTNING, "Lightning chains to adjacent enemies"),
  createWeapon("Cryo Emitter", "1d4", 1, 0, SpecialType.FREEZE, "50% chance to freeze target"),
  createWeapon("Riot Shield & Baton", "1d6", 2, 0, SpecialType.DEFENSE_COUNTER, "+2 AC, counter-attack on miss"),
  createWeapon("Deflection Gauntlet", "1d4", 0, 0, SpecialType.REFLECT, "Reflects 50% of received damage"),
  createWeapon("Powered Sledge", "2d6", 3, 0, SpecialType.AREA, "Hits all adjacent enemies"),
  createWeapon("Plasma Blade", "1d8", 2, 0, SpecialType.BURN, "25% chance to inflict burn (3 turns)"),
  createWeapon("Chain Axe Overclocked", "1d12", 4, 0, SpecialType.SELF_HARM, "Massive damage, hurts user for 1"),
  createWeapon("Plasma Pistol", "1d8", 2, 0, SpecialType.RANGED, "Ranged attack, 4 tile range"),
  createWeapon("Phaser", "1d6", 0, 0, SpecialType.RANGED, "Standard-issue energy sidearm, 4 tile range"), // 11
  // Enemy weapons (12+) — indices shifted by +1 for Phaser
  createWeapon("Scrap Shiv", "1d4", 0, 0, SpecialType.NONE, "Crude blade"),              // 12
  createWeapon("Pipe Wrench", "1d6", 0, 0, SpecialType.NONE, "Heavy blunt weapon"),      // 13
  createWeapon("Cyber Claws", "1d6", 1, 0, SpecialType.NONE, "Augmented claws"),         // 14
  createWeapon("Predator Fangs", "1d8", 0, 0, SpecialType.NONE, "Natural weapons"),      // 15
  createWeapon("Raider Knife", "1d4", 1, 0, SpecialType.NONE, "Quick blade"),            // 16
  createWeapon("Stun Baton", "1d6", 1, 0, SpecialType.FREEZE, "Security stun weapon"),   // 17
  createWeapon("Psi Blade", "1d8", 2, 0, SpecialType.BURN, "Psychic energy blade"),      // 18
  createWeapon("Boarding Cutlass", "1d8", 1, 0, SpecialType.NONE, "Pirate blade"),       // 19
  createWeapon("Swarm Mandibles", "1d6", 0, 0, SpecialType.NONE, "Organic cutting jaws"),// 20
  createWeapon("Acid Spit", "1d4", 1, 0, SpecialType.BURN, "Corrosive ranged attack"),   // 21
  createWeapon("Watcher Beam", "1d8", 2, 0, SpecialType.RANGED, "Precision energy beam"),// 22
  createWeapon("Void Tendril", "1d10", 2, 0, SpecialType.CHAIN_LIGHTNING, "Eldritch appendage"), // 23
];

function getWeaponRange(weapon) {
  return weapon.specialType === SpecialType.RANGED ? 4 : 1;
}
