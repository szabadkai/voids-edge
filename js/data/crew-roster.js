// Crew roster - persistent crew data across the game
const CrewRoster = {
  members: [],

  init() {
    this.members = [
      { id: 'torres', name: 'Torres', role: 'First Officer', chrIndex: 1, strength: 16, dexterity: 14, constitution: 15, intelligence: 10, wisdom: 12, charisma: 13, level: 1, xp: 0, hp: 10, maxHP: 10, weaponId: 1, status: 'healthy', morale: 80 },
      { id: 'kim', name: 'Kim', role: 'Science Officer', chrIndex: 2, strength: 8, dexterity: 16, constitution: 12, intelligence: 18, wisdom: 14, charisma: 10, level: 1, xp: 0, hp: 9, maxHP: 9, weaponId: 11, status: 'healthy', morale: 85 },
      { id: 'chen', name: 'Chen', role: 'Navigator', chrIndex: 3, strength: 10, dexterity: 18, constitution: 14, intelligence: 14, wisdom: 16, charisma: 8, level: 1, xp: 0, hp: 9, maxHP: 9, weaponId: 11, status: 'healthy', morale: 70 },
      { id: 'vasquez', name: 'Vasquez', role: 'Chief Medical Officer', chrIndex: 4, strength: 8, dexterity: 12, constitution: 14, intelligence: 17, wisdom: 18, charisma: 10, level: 1, xp: 0, hp: 9, maxHP: 9, weaponId: 11, status: 'healthy', morale: 75 },
      { id: 'cole', name: 'Cole', role: 'Security Chief', chrIndex: 5, strength: 18, dexterity: 14, constitution: 17, intelligence: 8, wisdom: 10, charisma: 12, level: 1, xp: 0, hp: 11, maxHP: 11, weaponId: 7, status: 'healthy', morale: 90 },
      { id: 'reeves', name: 'Reeves', role: 'Communications', chrIndex: 6, strength: 10, dexterity: 12, constitution: 12, intelligence: 16, wisdom: 14, charisma: 17, level: 2, xp: 100, hp: 6, maxHP: 8, weaponId: 11, status: 'injured', morale: 60 },
      { id: 'murphy', name: 'Murphy', role: 'Chief Engineer', chrIndex: 7, strength: 15, dexterity: 10, constitution: 16, intelligence: 18, wisdom: 12, charisma: 8, level: 3, xp: 220, hp: 4, maxHP: 12, weaponId: 11, status: 'wounded', morale: 45 },
      { id: 'jackson', name: 'Jackson', role: 'Executive Officer', chrIndex: 1, strength: 17, dexterity: 12, constitution: 14, intelligence: 14, wisdom: 12, charisma: 18, level: 4, xp: 364, hp: 14, maxHP: 14, weaponId: 11, status: 'healthy', morale: 80 },
      { id: 'rodriguez', name: 'Rodriguez', role: 'Junior Science', chrIndex: 2, strength: 8, dexterity: 14, constitution: 10, intelligence: 17, wisdom: 14, charisma: 12, level: 1, xp: 0, hp: 2, maxHP: 7, weaponId: 11, status: 'critical', morale: 30 },
      { id: 'thompson', name: 'Thompson', role: 'Operations', chrIndex: 3, strength: 12, dexterity: 15, constitution: 14, intelligence: 12, wisdom: 16, charisma: 10, level: 2, xp: 100, hp: 7, maxHP: 9, weaponId: 11, status: 'injured', morale: 55 },
    ];
  },

  getMember(id) {
    return this.members.find(m => m.id === id);
  },

  getAvailable() {
    return this.members.filter(m => m.hp > 0);
  },

  syncFromCombat(characters) {
    for (const char of characters) {
      if (!char.isPlayer) continue;
      // Find crew member by name match
      const crew = this.members.find(m => m.name === char.name);
      if (!crew) continue;
      crew.hp = char.hp;
      crew.maxHP = char.maxHP;
      crew.xp = char.xp;
      crew.level = char.level;
      crew.weaponId = char.equippedWeaponId;

      // Update status
      if (crew.hp <= 0) crew.status = 'dead';
      else if (crew.hp < crew.maxHP * 0.25) crew.status = 'critical';
      else if (crew.hp < crew.maxHP * 0.5) crew.status = 'wounded';
      else if (crew.hp < crew.maxHP) crew.status = 'injured';
      else crew.status = 'healthy';
    }
  },

  serialize() {
    return JSON.parse(JSON.stringify(this.members));
  },

  deserialize(data) {
    this.members = data;
  }
};
