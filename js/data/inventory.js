// Inventory system - tracks discovered weapons, manages loot drops & assignments
const Inventory = {
  // Set of weapon IDs the player has found (indices into Weapons array)
  discoveredWeapons: new Set(),

  // Weapon assignments: { crewId: weaponId }
  // Each weapon can only be assigned to ONE crew member at a time
  assignments: {},

  init() {
    // Start with fists + each crew member's starting weapon
    this.discoveredWeapons = new Set([0]);
    this.assignments = {};

    // Register each crew member's starting weapon (no duplicates)
    if (typeof CrewRoster !== 'undefined' && CrewRoster.members) {
      const taken = new Set();
      for (const m of CrewRoster.members) {
        if (m.weaponId !== undefined && m.weaponId >= 0 && m.weaponId <= 10) {
          this.discoveredWeapons.add(m.weaponId);
          if (m.weaponId === 0 || !taken.has(m.weaponId)) {
            this.assignments[m.id] = m.weaponId;
            if (m.weaponId !== 0) taken.add(m.weaponId);
          } else {
            // Duplicate weapon — give fists
            this.assignments[m.id] = 0;
            m.weaponId = 0;
          }
        }
      }
    }
  },

  hasWeapon(weaponId) {
    return this.discoveredWeapons.has(weaponId);
  },

  addWeapon(weaponId) {
    if (weaponId >= 0 && weaponId <= 10) {
      this.discoveredWeapons.add(weaponId);
    }
  },

  getDiscoveredList() {
    return [...this.discoveredWeapons].sort((a, b) => a - b);
  },

  // Get which weapon a crew member has equipped
  getAssignment(crewId) {
    return this.assignments[crewId] ?? 0; // Default to fists
  },

  // Assign a weapon to a crew member (unassigns from previous holder)
  assignWeapon(crewId, weaponId) {
    if (!this.discoveredWeapons.has(weaponId)) return;

    // Unassign from whoever currently has it (unless it's fists)
    if (weaponId !== 0) {
      for (const [id, wid] of Object.entries(this.assignments)) {
        if (wid === weaponId && id !== crewId) {
          this.assignments[id] = 0; // Give them fists
          // Update crew roster
          if (typeof CrewRoster !== 'undefined') {
            const m = CrewRoster.getMember(id);
            if (m) m.weaponId = 0;
          }
        }
      }
    }

    this.assignments[crewId] = weaponId;
    // Update crew roster
    if (typeof CrewRoster !== 'undefined') {
      const m = CrewRoster.getMember(crewId);
      if (m) m.weaponId = weaponId;
    }
  },

  // Get list of weapons available to assign (discovered but not assigned to others, + fists always)
  getAvailableWeapons(crewId) {
    const assigned = new Set();
    for (const [id, wid] of Object.entries(this.assignments)) {
      if (id !== crewId && wid !== 0) assigned.add(wid);
    }
    return this.getDiscoveredList().filter(wid => wid === 0 || !assigned.has(wid));
  },

  // Get who currently holds a weapon (null if nobody)
  getHolder(weaponId) {
    if (weaponId === 0) return null; // Fists are shared
    for (const [id, wid] of Object.entries(this.assignments)) {
      if (wid === weaponId) return id;
    }
    return null;
  },

  // Generate loot drops after combat based on threat level
  generateLoot(threatLevel, enemiesKilled) {
    const loot = [];

    // Base drop chance scales with threat
    const baseChance = 0.15 + threatLevel * 0.1;
    const rolls = Math.min(enemiesKilled, 3); // Max 3 loot rolls

    // Weapon pool by threat tier
    const weaponPools = {
      1: [2, 1],           // Vibroknife, Monoblade
      2: [3, 4, 5],        // Arc Projector, Cryo Emitter, Riot Shield
      3: [6, 7, 8],        // Deflection Gauntlet, Powered Sledge, Plasma Blade
      4: [9, 10],          // Chain Axe, Plasma Pistol
      5: [9, 10, 8],       // High-tier repeats
    };

    for (let i = 0; i < rolls; i++) {
      if (Math.random() < baseChance) {
        // Pick a weapon from appropriate tier (can reach 1 tier above)
        const tier = Math.min(threatLevel + (Math.random() < 0.2 ? 1 : 0), 5);
        const pool = weaponPools[tier] || weaponPools[1];
        const weaponId = pool[Math.floor(Math.random() * pool.length)];

        if (!this.discoveredWeapons.has(weaponId)) {
          loot.push({
            type: 'weapon',
            weaponId,
            name: Weapons[weaponId]?.name || 'Unknown',
            isNew: true,
          });
          this.discoveredWeapons.add(weaponId);
        }
      }
    }

    return loot;
  },

  serialize() {
    return {
      discovered: [...this.discoveredWeapons],
      assignments: { ...this.assignments },
    };
  },

  deserialize(data) {
    // Handle old format (just an array) and new format (object)
    if (Array.isArray(data)) {
      this.discoveredWeapons = new Set(data);
      this.assignments = {};
    } else {
      this.discoveredWeapons = new Set(data?.discovered || [0]);
      this.assignments = data?.assignments || {};
    }
  },
};
