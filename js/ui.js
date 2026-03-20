// UI system - combat log and sidebar updates
const CombatLog = {
  messages: [],
  maxMessages: 50,
  element: null,

  init() {
    this.element = document.getElementById('log-messages');
  },

  add(text, type = 'info') {
    this.messages.push({ text, type });
    if (this.messages.length > this.maxMessages) {
      this.messages.shift();
    }
    this.render();
  },

  render() {
    if (!this.element) return;
    const html = this.messages.map(m =>
      `<div class="log-${m.type}">${m.text}</div>`
    ).join('');
    this.element.innerHTML = html;
    // Auto-scroll to bottom
    const container = document.getElementById('combat-log');
    container.scrollTop = container.scrollHeight;
  },

  clear() {
    this.messages = [];
    this.render();
  }
};

const UI = {
  init() {
    CombatLog.init();
  },

  updateTurnOrder(turnManager) {
    const el = document.getElementById('turn-list');
    if (!el || !turnManager.turnList.length) return;

    el.innerHTML = turnManager.turnList.map((c, i) => {
      const isCurrent = i === turnManager.currentIndex;
      const color = !c.alive ? '#555' : c.isPlayer ? '#93c5fd' : '#fca5a5';
      const marker = isCurrent ? '▶ ' : '  ';
      const status = !c.alive ? ' ✗' : c.frozenTurns > 0 ? ' ❄' : c.burnTurns > 0 ? ' 🔥' : '';
      const style = `color:${color};${isCurrent ? 'font-weight:bold;' : ''}${!c.alive ? 'text-decoration:line-through;' : ''}`;
      return `<div style="${style}">${marker}${c.name} (HP:${c.hp}/${c.maxHP})${status}</div>`;
    }).join('');
  },

  updateCharacterPanel(char) {
    const el = document.getElementById('char-details');
    if (!el || !char) return;

    const weapon = char.weapon;
    const hpPct = (char.hp / char.maxHP * 100).toFixed(0);
    const hpColor = char.hp / char.maxHP > 0.5 ? '#4ade80' : char.hp / char.maxHP > 0.25 ? '#facc15' : '#f87171';

    el.innerHTML = `
      <div style="color:${char.isPlayer ? '#93c5fd' : '#fca5a5'};font-weight:bold;margin-bottom:4px;">${char.name} (Lv.${char.level})</div>
      <div class="hp-bar"><div class="hp-bar-fill" style="width:${hpPct}%;background:${hpColor}"></div></div>
      <div class="stat-row"><span class="stat-label">HP</span><span class="stat-value">${char.hp}/${char.maxHP}</span></div>
      <div class="stat-row"><span class="stat-label">AC</span><span class="stat-value">${char.defenseScore}</span></div>
      <div class="stat-row"><span class="stat-label">Attack</span><span class="stat-value">+${char.attackBonus}</span></div>
      <div class="stat-row"><span class="stat-label">Damage</span><span class="stat-value">${weapon.damageDice}+${char.damageModifier}</span></div>
      <div class="stat-row"><span class="stat-label">Weapon</span><span class="stat-value">${weapon.name}</span></div>
      <div class="stat-row"><span class="stat-label">Moves</span><span class="stat-value">${char.moves}/${char.maxMoves}</span></div>
      <hr style="border-color:#333;margin:4px 0">
      <div class="stat-row"><span class="stat-label">STR</span><span class="stat-value">${char.strength} (${char.strMod >= 0 ? '+' : ''}${char.strMod})</span></div>
      <div class="stat-row"><span class="stat-label">DEX</span><span class="stat-value">${char.dexterity} (${char.dexMod >= 0 ? '+' : ''}${char.dexMod})</span></div>
      <div class="stat-row"><span class="stat-label">CON</span><span class="stat-value">${char.constitution} (${char.conMod >= 0 ? '+' : ''}${char.conMod})</span></div>
      <div class="stat-row"><span class="stat-label">INT</span><span class="stat-value">${char.intelligence} (${char.intMod >= 0 ? '+' : ''}${char.intMod})</span></div>
      <div class="stat-row"><span class="stat-label">WIS</span><span class="stat-value">${char.wisdom} (${char.wisMod >= 0 ? '+' : ''}${char.wisMod})</span></div>
      <div class="stat-row"><span class="stat-label">CHA</span><span class="stat-value">${char.charisma} (${char.chaMod >= 0 ? '+' : ''}${char.chaMod})</span></div>
      ${char.isPlayer ? `<hr style="border-color:#333;margin:4px 0"><div class="stat-row"><span class="stat-label">XP</span><span class="stat-value">${char.xp}/${char.xpToNextLevel}</span></div>` : ''}
    `;
  },

  updateWeaponBar(player) {
    const el = document.getElementById('weapon-bar');
    if (!el || !player) return;

    // Show this character's assigned weapon — weapons are managed in crew select
    const crewId = player.name?.toLowerCase();
    const assignedId = (typeof Inventory !== 'undefined' && crewId)
      ? Inventory.getAssignment(crewId)
      : player.equippedWeaponId;
    const w = Weapons[assignedId];

    let html = '<span style="color:#9ca3af;margin-right:4px;">Weapon:</span>';
    if (w) {
      html += `<span class="weapon-slot active" title="${w.name}: ${w.description}">⚔ ${w.name}</span>`;
      html += `<span style="color:#6b7280;margin-left:8px;font-size:10px">${w.damageDice} — ${w.description}</span>`;
    }
    el.innerHTML = html;
  }
};
