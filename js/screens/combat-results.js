// Combat results screen - shows victory/defeat, XP, crew status, rewards
const CombatResultsScreen = {
  victory: false,
  characters: [],
  systemId: null,
  systemName: '',
  time: 0,

  // Computed rewards
  xpRewards: {},   // { crewId: amount }
  totalXP: 0,
  enemiesKilled: 0,
  enemiesTotal: 0,
  levelUps: [],    // [{ name, oldLevel, newLevel, crewId }]
  lootDrops: [],   // [{ type, weaponId, name, isNew }]
  threatLevel: 1,
  _levelUpsHandled: false, // true once we've routed to level-up screen

  enter(payload) {
    this.victory = payload?.victory || false;
    this.characters = payload?.characters || [];
    this.systemId = payload?.systemId || null;
    this.systemName = payload?.systemName || '';
    this.threatLevel = payload?.threatLevel || 1;
    this.time = 0;
    this.xpRewards = {};
    this.totalXP = 0;
    this.levelUps = [];
    this.lootDrops = payload?.lootDrops || [];
    this._levelUpsHandled = payload?._levelUpsHandled || false;

    // Mark system as conquered on victory
    if (this.victory && this.systemId && typeof StarMap !== 'undefined') {
      StarMap.conquered.add(this.systemId);
      const sys = StarSystemData?.find(s => s.id === this.systemId);
      if (sys) {
        for (const connId of sys.connections) {
          StarMap.unlocked.add(connId);
        }
      }
    }

    // Restore cached data when returning from level-up screen
    if (this._levelUpsHandled) {
      this.xpRewards = payload?.xpRewards || {};
      this.totalXP = payload?.totalXP || 0;
      this.enemiesKilled = payload?.enemiesKilled || 0;
      this.enemiesTotal = payload?.enemiesTotal || 0;
    }

    // Calculate rewards (only on first entry, not when returning from level-up)
    if (!this._levelUpsHandled) {
      this._calculateRewards();

      // Generate loot
      if (this.victory && typeof Inventory !== 'undefined') {
        this.lootDrops = Inventory.generateLoot(this.threatLevel, this.enemiesKilled);
      }

      // Apply crew healing for benched members
      this._healBenchedCrew();

      // If there are level-ups, route to level-up screen first
      if (this.levelUps.length > 0) {
        const returnPayload = {
          victory: this.victory,
          characters: this.characters,
          systemId: this.systemId,
          systemName: this.systemName,
          threatLevel: this.threatLevel,
          lootDrops: this.lootDrops,
          xpRewards: this.xpRewards,
          totalXP: this.totalXP,
          enemiesKilled: this.enemiesKilled,
          enemiesTotal: this.enemiesTotal,
          _levelUpsHandled: true,
        };
        GameController.replace(GameState.LEVEL_UP, {
          levelUps: [...this.levelUps],
          returnPayload,
        });
        return;
      }
    }
  },

  _calculateRewards() {
    const players = this.characters.filter(c => c.isPlayer);
    const enemies = this.characters.filter(c => !c.isPlayer);
    this.enemiesTotal = enemies.length;
    this.enemiesKilled = enemies.filter(c => !c.alive).length;

    if (!this.victory) return;

    // XP per enemy killed (base 25, bonus for large fights)
    const baseXP = 25;
    const xpPerKill = baseXP + (this.enemiesKilled > 3 ? 10 : 0);
    this.totalXP = this.enemiesKilled * xpPerKill;

    // Distribute XP to surviving players
    const survivors = players.filter(c => c.alive);
    if (survivors.length === 0) return;

    const xpEach = Math.floor(this.totalXP / survivors.length);

    for (const c of survivors) {
      const crewId = c.name.toLowerCase();
      this.xpRewards[crewId] = xpEach;

      const crew = CrewRoster.getMember(crewId);
      if (crew) {
        const oldLevel = crew.level;
        crew.xp += xpEach;

        // Check level up (XP thresholds: 100, 200, 400, 800...)
        const xpTable = [0, 100, 200, 400, 800, 1600, 3200];
        while (crew.level < xpTable.length - 1 &&
               crew.xp >= xpTable[crew.level]) {
          crew.level++;
          // Level up bonus: +1d6 HP
          const hpGain = Math.floor(Math.random() * 6) + 1 +
            Math.floor((crew.constitution - 10) / 2);
          crew.maxHP += Math.max(1, hpGain);
          crew.hp = Math.min(crew.hp + Math.max(1, hpGain), crew.maxHP);
        }

        if (crew.level > oldLevel) {
          this.levelUps.push({
            crewId: crew.id,
            name: crew.name,
            oldLevel,
            newLevel: crew.level,
          });
        }
      }
    }

    // Award supplies for victory
    if (typeof DialogEngine !== 'undefined' && DialogEngine.state?.resources) {
      DialogEngine.state.resources.supplies = (DialogEngine.state.resources.supplies || 0) + 1;
      this.suppliesGained = 1;
    }

    // Dead players get half XP
    for (const c of players.filter(p => !p.alive)) {
      const crewId = c.name.toLowerCase();
      const halfXP = Math.floor(xpEach / 2);
      this.xpRewards[crewId] = halfXP;
      const crew = CrewRoster.getMember(crewId);
      if (crew) crew.xp += halfXP;
    }
  },

  _healBenchedCrew() {
    const combatNames = new Set(
      this.characters.filter(c => c.isPlayer).map(c => c.name.toLowerCase())
    );

    for (const m of CrewRoster.members) {
      if (m.hp <= 0) continue;
      if (combatNames.has(m.id)) continue;

      const healAmount = Math.max(1, Math.floor(m.maxHP * 0.25));
      m.hp = Math.min(m.maxHP, m.hp + healAmount);

      m._benchCount = (m._benchCount || 0) + 1;
      if (m._benchCount >= 2) {
        m.hp = m.maxHP;
        m._benchCount = 0;
      }

      if (m.hp >= m.maxHP) m.status = 'healthy';
      else if (m.hp >= m.maxHP * 0.5) m.status = 'injured';
      else if (m.hp >= m.maxHP * 0.25) m.status = 'wounded';
      else m.status = 'critical';
    }

    for (const m of CrewRoster.members) {
      if (combatNames.has(m.id)) m._benchCount = 0;
    }
  },

  update(dt) {
    this.time += dt;
  },

  render(ctx) {
    const W = CANVAS_W;
    const H = CANVAS_H;

    ctx.fillStyle = '#080818';
    ctx.fillRect(0, 0, W, H);

    // Title with glow
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 28px monospace';
    ctx.shadowBlur = 15;

    if (this.victory) {
      ctx.fillStyle = '#4ade80';
      ctx.shadowColor = '#4ade80';
      ctx.fillText('VICTORY', W / 2, 50);
    } else {
      ctx.fillStyle = '#f87171';
      ctx.shadowColor = '#f87171';
      ctx.fillText('DEFEAT', W / 2, 50);
    }
    ctx.shadowBlur = 0;

    ctx.font = '13px monospace';
    ctx.fillStyle = '#9ca3af';
    ctx.fillText(`Mission: ${this.systemName}`, W / 2, 75);
    ctx.restore();

    // Rewards summary (victory only)
    if (this.victory) {
      this._drawRewardsSummary(ctx, W);
    }

    // Crew status
    this._drawCrewTable(ctx, W, H);

    // Loot drops
    if (this.lootDrops.length > 0) {
      this._drawLootDrops(ctx, W, H);
    }

    // Return button
    this._drawReturnButton(ctx, W, H);
  },

  _drawRewardsSummary(ctx, W) {
    const boxW = 400;
    const boxX = (W - boxW) / 2;
    const boxY = 90;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 30, 15, 0.6)';
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, 50, 4);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = '#4ade80';
    ctx.fillText('MISSION REWARDS', W / 2, boxY + 18);

    ctx.font = '11px monospace';
    ctx.fillStyle = '#d1d5db';
    let rewardLine = `Enemies: ${this.enemiesKilled}/${this.enemiesTotal}  |  XP earned: ${this.totalXP}  |  Benched crew healed`;
    if (this.suppliesGained) rewardLine += '  |  +1 Supplies';
    ctx.fillText(rewardLine, W / 2, boxY + 38);
    ctx.restore();
  },

  _drawCrewTable(ctx, W, H) {
    const tableX = 60;
    const tableY = this.victory ? 155 : 100;
    const rowH = 44;
    const players = this.characters.filter(c => c.isPlayer);

    ctx.save();
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = '#60a5fa';
    ctx.textAlign = 'left';

    const cols = { name: tableX + 45, level: tableX + 230, hp: tableX + 310,
                   status: tableX + 420, xp: tableX + 530 };

    ctx.fillText('CREW', cols.name, tableY);
    ctx.fillText('LEVEL', cols.level, tableY);
    ctx.fillText('HP', cols.hp, tableY);
    ctx.fillText('STATUS', cols.status, tableY);
    ctx.fillText('XP GAINED', cols.xp, tableY);

    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tableX, tableY + 8);
    ctx.lineTo(W - 60, tableY + 8);
    ctx.stroke();

    for (let i = 0; i < players.length; i++) {
      const c = players[i];
      const ry = tableY + 22 + i * rowH;
      const crewId = c.name.toLowerCase();

      Portraits.draw(ctx, crewId, tableX + 18, ry + 8, 32, {
        borderColor: c.alive ? '#60a5fa' : '#6b7280',
        dead: !c.alive,
        border: 1.5,
      });

      ctx.font = 'bold 12px monospace';
      ctx.fillStyle = c.alive ? '#e0e0e0' : '#6b7280';
      ctx.fillText(c.name, cols.name, ry + 4);

      const crew = CrewRoster.getMember(crewId);
      if (crew) {
        ctx.font = '9px monospace';
        ctx.fillStyle = '#6b7280';
        ctx.fillText(crew.role, cols.name, ry + 18);
      }

      ctx.font = '12px monospace';
      ctx.fillStyle = '#e0e0e0';
      ctx.fillText(`Lv ${c.level}`, cols.level, ry + 4);

      const hpColor = c.hp <= 0 ? '#f87171'
        : c.hp < c.maxHP * 0.5 ? '#facc15' : '#4ade80';
      ctx.fillStyle = hpColor;
      ctx.fillText(`${Math.max(0, c.hp)}/${c.maxHP}`, cols.hp, ry + 4);

      const barX = cols.hp;
      ctx.fillStyle = '#333';
      ctx.fillRect(barX, ry + 10, 60, 4);
      ctx.fillStyle = hpColor;
      ctx.fillRect(barX, ry + 10, 60 * Math.max(0, c.hp / c.maxHP), 4);

      const status = c.hp <= 0 ? 'KIA' : c.hp < c.maxHP * 0.25 ? 'CRITICAL'
        : c.hp < c.maxHP * 0.5 ? 'WOUNDED'
        : c.hp < c.maxHP ? 'INJURED' : 'HEALTHY';
      const statusColors = {
        KIA: '#f87171', CRITICAL: '#f87171', WOUNDED: '#fb923c',
        INJURED: '#facc15', HEALTHY: '#4ade80'
      };
      ctx.fillStyle = statusColors[status] || '#9ca3af';
      ctx.font = '10px monospace';
      ctx.fillText(status, cols.status, ry + 4);

      const xpGain = this.xpRewards[crewId] || 0;
      if (xpGain > 0) {
        ctx.fillStyle = '#c084fc';
        ctx.font = 'bold 11px monospace';
        ctx.fillText(`+${xpGain} XP`, cols.xp, ry + 4);
      } else {
        ctx.fillStyle = '#4b5563';
        ctx.font = '11px monospace';
        ctx.fillText('\u2014', cols.xp, ry + 4);
      }
    }
    ctx.restore();
  },

  _drawLootDrops(ctx, W, H) {
    const players = this.characters.filter(c => c.isPlayer);
    const tableY = this.victory ? 155 : 100;
    const lootY = tableY + 22 + players.length * 44 + 10;

    ctx.save();

    // Loot header
    ctx.fillStyle = 'rgba(30, 15, 40, 0.6)';
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 1;

    const boxW = Math.min(W - 120, 700);
    const boxX = (W - boxW) / 2;
    const boxH = 20 + this.lootDrops.length * 36;

    ctx.beginPath();
    ctx.roundRect(boxX, lootY, boxW, boxH, 4);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = '#c084fc';
    ctx.fillText('LOOT FOUND', W / 2, lootY + 14);

    // Draw each loot item
    ctx.textAlign = 'left';
    for (let i = 0; i < this.lootDrops.length; i++) {
      const drop = this.lootDrops[i];
      const iy = lootY + 24 + i * 36;

      // Weapon icon
      if (typeof WeaponIcons !== 'undefined') {
        WeaponIcons.drawPanel(ctx, drop.weaponId, boxX + 50, iy + 10, 20);
      }

      // Weapon name + NEW badge
      ctx.font = 'bold 12px monospace';
      ctx.fillStyle = '#e0e0e0';
      const nameText = drop.name;
      ctx.fillText(nameText, boxX + 100, iy + 10);

      if (drop.isNew) {
        const nameW = ctx.measureText(nameText).width;
        const flash = 0.7 + 0.3 * Math.sin(this.time * 5);
        ctx.globalAlpha = flash;
        ctx.font = 'bold 9px monospace';
        ctx.fillStyle = '#facc15';
        ctx.fillText(' NEW!', boxX + 102 + nameW, iy + 10);
        ctx.globalAlpha = 1;
      }

      // Weapon stats
      const weapon = typeof Weapons !== 'undefined' ? Weapons[drop.weaponId] : null;
      if (weapon) {
        ctx.font = '9px monospace';
        ctx.fillStyle = '#9ca3af';
        const range = typeof getWeaponRange !== 'undefined' ? getWeaponRange(weapon) : 1;
        ctx.fillText(
          `${weapon.damageDice || ''}  |  ${weapon.description || ''}`,
          boxX + 100, iy + 24
        );
      }
    }

    ctx.restore();
  },

  _drawReturnButton(ctx, W, H) {
    const btnY = H - 65;
    const btnW = 260;
    const pulse = 0.7 + 0.3 * Math.sin(this.time * 3);

    ctx.save();
    ctx.textAlign = 'center';

    ctx.fillStyle = `rgba(233, 69, 96, ${pulse * 0.8})`;
    ctx.beginPath();
    ctx.roundRect((W - btnW) / 2, btnY, btnW, 38, 4);
    ctx.fill();

    ctx.strokeStyle = '#e94560';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = '#fff';
    ctx.fillText('RETURN TO STAR MAP', W / 2, btnY + 24);

    ctx.font = '10px monospace';
    ctx.fillStyle = '#6b7280';
    ctx.fillText('Press Enter or click to continue', W / 2, H - 12);

    ctx.restore();
  },

  handleKeyDown(e) {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
      AudioManager.playSFX('menu_select');
      this._returnToStarMap();
    }
  },

  handleClick(mx, my) {
    AudioManager.playSFX('menu_select');
    this._returnToStarMap();
  },

  handleMouseMove() {},

  _returnToStarMap() {
    // On defeat, go to game over screen
    if (!this.victory) {
      GameController.navStack = [];
      GameController.go(GameState.GAME_OVER, {
        systemName: this.systemName || 'Unknown System',
        causeText: 'The mission ended in failure. No crew survived.',
      });
      return;
    }

    SaveSystem.save(1);
    GameController.navStack = [];
    GameController.go(GameState.STARMAP);
  },
};
