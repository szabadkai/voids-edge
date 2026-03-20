// Level-up screen - choose stat boost or perk when a crew member levels up
const LevelUpScreen = {
  queue: [],        // [{crewId, name, oldLevel, newLevel}]
  current: null,
  selectedIndex: 0,
  options: [],
  time: 0,
  returnPayload: null,

  enter(payload) {
    this.queue = payload?.levelUps || [];
    this.returnPayload = payload?.returnPayload || null;
    this.time = 0;
    this._nextCrewMember();
  },

  _nextCrewMember() {
    if (this.queue.length === 0) {
      // All level-ups handled — return to results
      if (this.returnPayload) {
        GameController.replace(GameState.COMBAT_RESULTS, this.returnPayload);
      } else {
        GameController.go(GameState.STARMAP);
      }
      return;
    }

    this.current = this.queue.shift();
    this.selectedIndex = 0;
    this._buildOptions();
  },

  _buildOptions() {
    const crew = CrewRoster.getMember(this.current.crewId);
    if (!crew) { this._nextCrewMember(); return; }

    this.options = [];

    // Always offer stat boosts
    const stats = [
      { key: 'strength', label: 'STR', val: crew.strength },
      { key: 'dexterity', label: 'DEX', val: crew.dexterity },
      { key: 'constitution', label: 'CON', val: crew.constitution },
      { key: 'intelligence', label: 'INT', val: crew.intelligence },
      { key: 'wisdom', label: 'WIS', val: crew.wisdom },
      { key: 'charisma', label: 'CHA', val: crew.charisma },
    ];

    // Offer +2 to lowest stat or +1 to any two
    const sorted = [...stats].sort((a, b) => a.val - b.val);

    this.options.push({
      type: 'stat_boost',
      label: `+2 ${sorted[0].label} (${sorted[0].val} → ${sorted[0].val + 2})`,
      desc: `Boost your weakest stat`,
      apply: () => { crew[sorted[0].key] += 2; },
    });

    this.options.push({
      type: 'stat_boost',
      label: `+1 ${sorted[0].label} & +1 ${sorted[1].label}`,
      desc: `Balanced improvement`,
      apply: () => { crew[sorted[0].key] += 1; crew[sorted[1].key] += 1; },
    });

    // HP boost option
    this.options.push({
      type: 'hp_boost',
      label: `+4 Max HP (${crew.maxHP} → ${crew.maxHP + 4})`,
      desc: 'Toughen up for harder fights',
      apply: () => { crew.maxHP += 4; crew.hp = Math.min(crew.hp + 4, crew.maxHP); },
    });

    // Role-specific perks based on crew role
    const perk = this._getRolePerk(crew);
    if (perk) this.options.push(perk);
  },

  _getRolePerk(crew) {
    const role = crew.role.toLowerCase();

    if (role.includes('security') || role.includes('officer')) {
      return {
        type: 'perk', label: 'Battle Hardened',
        desc: '+1 to all attack rolls permanently',
        apply: () => { crew._attackBonus = (crew._attackBonus || 0) + 1; },
      };
    }
    if (role.includes('medic') || role.includes('science')) {
      return {
        type: 'perk', label: 'Field Medic',
        desc: 'Heal 2 HP at start of each turn in combat',
        apply: () => { crew._regenPerTurn = (crew._regenPerTurn || 0) + 2; },
      };
    }
    if (role.includes('engineer')) {
      return {
        type: 'perk', label: 'Improvised Armor',
        desc: '+2 AC permanently',
        apply: () => { crew._acBonus = (crew._acBonus || 0) + 2; },
      };
    }
    if (role.includes('navigator') || role.includes('comms')) {
      return {
        type: 'perk', label: 'Evasive Instincts',
        desc: '+2 DEX and enemies have disadvantage on first attack',
        apply: () => { crew.dexterity += 2; crew._firstStrikeDodge = true; },
      };
    }
    return {
      type: 'perk', label: 'Veteran',
      desc: '+1 to all ability scores',
      apply: () => {
        crew.strength += 1; crew.dexterity += 1; crew.constitution += 1;
        crew.intelligence += 1; crew.wisdom += 1; crew.charisma += 1;
      },
    };
  },

  update(dt) {
    this.time += dt;
  },

  render(ctx) {
    const W = CANVAS_W;
    const H = CANVAS_H;

    // Background
    ctx.fillStyle = '#080818';
    ctx.fillRect(0, 0, W, H);

    if (!this.current) return;

    const crew = CrewRoster.getMember(this.current.crewId);
    if (!crew) return;

    // Title with glow
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 24px monospace';
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#facc15';
    ctx.fillText('LEVEL UP!', W / 2, 45);
    ctx.shadowBlur = 0;
    ctx.restore();

    // Character info
    ctx.save();
    ctx.textAlign = 'center';

    // Portrait
    Portraits.draw(ctx, crew.id, W / 2, 110, 64, {
      borderColor: '#facc15', border: 3, glow: '#facc15',
    });

    ctx.font = 'bold 16px monospace';
    ctx.fillStyle = '#e0e0e0';
    ctx.fillText(crew.name, W / 2, 160);

    ctx.font = '12px monospace';
    ctx.fillStyle = '#9ca3af';
    ctx.fillText(`${crew.role}  |  Level ${this.current.oldLevel} → ${this.current.newLevel}`, W / 2, 178);
    ctx.restore();

    // Remaining level-ups
    if (this.queue.length > 0) {
      ctx.save();
      ctx.textAlign = 'right';
      ctx.font = '10px monospace';
      ctx.fillStyle = '#6b7280';
      ctx.fillText(`${this.queue.length} more level-up${this.queue.length > 1 ? 's' : ''} pending`, W - 30, 25);
      ctx.restore();
    }

    // Options
    const startY = 210;
    const optH = 60;
    const optW = 500;
    const optX = (W - optW) / 2;

    ctx.save();
    for (let i = 0; i < this.options.length; i++) {
      const opt = this.options[i];
      const y = startY + i * (optH + 6);
      const isSelected = i === this.selectedIndex;

      // Background
      ctx.fillStyle = isSelected ? 'rgba(250, 204, 21, 0.12)' : 'rgba(15, 15, 35, 0.7)';
      ctx.strokeStyle = isSelected ? '#facc15' : '#333';
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.beginPath();
      ctx.roundRect(optX, y, optW, optH, 4);
      ctx.fill();
      ctx.stroke();

      // Icon/type indicator
      const typeColors = { stat_boost: '#60a5fa', hp_boost: '#4ade80', perk: '#c084fc' };
      ctx.fillStyle = typeColors[opt.type] || '#9ca3af';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(opt.type.replace('_', ' ').toUpperCase(), optX + 12, y + 16);

      // Label
      ctx.font = isSelected ? 'bold 14px monospace' : '14px monospace';
      ctx.fillStyle = isSelected ? '#facc15' : '#e0e0e0';
      ctx.fillText(opt.label, optX + 12, y + 35);

      // Description
      ctx.font = '10px monospace';
      ctx.fillStyle = '#6b7280';
      ctx.fillText(opt.desc, optX + 12, y + 50);

      // Selection indicator
      if (isSelected) {
        ctx.fillStyle = '#facc15';
        ctx.fillText('►', optX - 14, y + 35);
      }
    }
    ctx.restore();

    // Footer
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '11px monospace';
    ctx.fillStyle = '#4b5563';
    ctx.fillText('↑↓ Navigate  |  Enter: Choose  |  This choice is permanent!', W / 2, H - 20);
    ctx.restore();
  },

  handleKeyDown(e) {
    switch (e.key) {
      case 'ArrowUp':
      case 'w':
      case 'W':
        this.selectedIndex = (this.selectedIndex - 1 + this.options.length) % this.options.length;
        AudioManager.playSFX('menu_beep');
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        this.selectedIndex = (this.selectedIndex + 1) % this.options.length;
        AudioManager.playSFX('menu_beep');
        break;
      case 'Enter':
      case ' ':
        this._selectOption();
        break;
    }
  },

  handleClick(mx, my) {
    const startY = 210;
    const optH = 60;
    const optW = 500;
    const optX = (CANVAS_W - optW) / 2;

    for (let i = 0; i < this.options.length; i++) {
      const y = startY + i * (optH + 6);
      if (mx >= optX && mx <= optX + optW && my >= y && my <= y + optH) {
        this.selectedIndex = i;
        this._selectOption();
        return;
      }
    }
  },

  handleMouseMove(mx, my) {
    const startY = 210;
    const optH = 60;
    const optW = 500;
    const optX = (CANVAS_W - optW) / 2;

    for (let i = 0; i < this.options.length; i++) {
      const y = startY + i * (optH + 6);
      if (mx >= optX && mx <= optX + optW && my >= y && my <= y + optH) {
        this.selectedIndex = i;
        return;
      }
    }
  },

  _selectOption() {
    const opt = this.options[this.selectedIndex];
    if (!opt) return;

    AudioManager.playSFX('menu_select');
    opt.apply();
    this._nextCrewMember();
  },
};
