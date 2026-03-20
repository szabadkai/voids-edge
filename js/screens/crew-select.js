// Crew selection screen - pick landing party from roster
const CrewSelect = {
  // From payload
  systemId: null,
  systemName: '',
  sceneId: null,
  threatLevel: 1,
  faction: 0,

  // State
  rosterIndex: 0,   // Highlighted crew in roster list
  party: [],         // Selected crew member IDs (max 5)
  maxParty: 5,
  time: 0,
  section: 'roster', // 'roster' or 'launch'

  enter(payload) {
    this.systemId = payload?.systemId || null;
    this.systemName = payload?.systemName || 'Unknown';
    this.sceneId = payload?.sceneId || null;
    this.threatLevel = payload?.threatLevel || 1;
    this.faction = payload?.faction || 0;
    this.rosterIndex = 0;
    this.party = [];
    this.section = 'roster';
    this.time = 0;
  },

  update(dt) {
    this.time += dt;
  },

  render(ctx) {
    const W = CANVAS_W;
    const H = CANVAS_H;

    // Background
    ctx.fillStyle = '#0a0a1a';
    ctx.fillRect(0, 0, W, H);

    // Header
    this._drawHeader(ctx, W);

    // Two panels: roster (left), party + stats (right)
    const panelY = 70;
    const panelH = H - 120;

    this._drawRosterPanel(ctx, 20, panelY, 420, panelH);
    this._drawPartyPanel(ctx, 460, panelY, W - 480, panelH);

    // Footer
    this._drawFooter(ctx, W, H);
  },

  _drawHeader(ctx, W) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = '#e94560';
    ctx.fillText('SELECT LANDING PARTY', W / 2, 28);

    ctx.font = '12px monospace';
    ctx.fillStyle = '#9ca3af';
    ctx.fillText(`Mission: ${this.systemName}  |  Threat: ${'★'.repeat(this.threatLevel)}${'☆'.repeat(5 - this.threatLevel)}  |  Faction: ${FACTION_NAMES[this.faction]}`, W / 2, 50);
    ctx.restore();
  },

  _drawRosterPanel(ctx, x, y, w, h) {
    // Panel background
    ctx.fillStyle = 'rgba(15, 15, 35, 0.8)';
    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();
    ctx.stroke();

    // Title
    ctx.save();
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = '#60a5fa';
    ctx.fillText('CREW ROSTER', x + 12, y + 20);
    ctx.restore();

    const crew = CrewRoster.members;
    const rowH = 44;
    const startY = y + 35;

    for (let i = 0; i < crew.length; i++) {
      const m = crew[i];
      const ry = startY + i * rowH;
      if (ry + rowH > y + h) break;

      const isHighlighted = i === this.rosterIndex;
      const isInParty = this.party.includes(m.id);
      const isDead = m.hp <= 0;

      // Row background
      if (isHighlighted) {
        ctx.fillStyle = 'rgba(233, 69, 96, 0.15)';
        ctx.fillRect(x + 4, ry, w - 8, rowH - 2);
      }

      // Portrait
      Portraits.draw(ctx, m.id, x + 28, ry + 20, 32, {
        borderColor: isDead ? '#6b7280' : isInParty ? '#4ade80' : '#60a5fa',
        dead: isDead,
        glow: isHighlighted ? '#e94560' : null,
        border: isInParty ? 2.5 : 1.5,
      });

      // Selection indicator
      if (isInParty) {
        ctx.fillStyle = '#4ade80';
        ctx.font = 'bold 14px monospace';
        ctx.fillText('✓', x + 48, ry + 12);
      }

      // Name & role
      ctx.font = 'bold 12px monospace';
      ctx.fillStyle = isDead ? '#6b7280' : isInParty ? '#4ade80' : '#e0e0e0';
      ctx.fillText(m.name, x + 56, ry + 16);

      ctx.font = '10px monospace';
      ctx.fillStyle = '#9ca3af';
      ctx.fillText(m.role, x + 56, ry + 30);

      // HP bar
      const barX = x + 220;
      const barW = 80;
      const barH = 6;
      const barY = ry + 10;
      const hpRatio = m.maxHP > 0 ? m.hp / m.maxHP : 0;

      ctx.fillStyle = '#333';
      ctx.fillRect(barX, barY, barW, barH);
      ctx.fillStyle = hpRatio > 0.5 ? '#4ade80' : hpRatio > 0.25 ? '#facc15' : '#f87171';
      ctx.fillRect(barX, barY, barW * hpRatio, barH);

      ctx.font = '9px monospace';
      ctx.fillStyle = '#9ca3af';
      ctx.fillText(`${m.hp}/${m.maxHP}`, barX + barW + 6, barY + 6);

      // Level
      ctx.fillText(`Lv${m.level}`, barX, ry + 30);

      // Status
      const statusColors = {
        healthy: '#4ade80', injured: '#facc15', wounded: '#fb923c',
        critical: '#f87171', dead: '#6b7280',
      };
      ctx.fillStyle = statusColors[m.status] || '#9ca3af';
      ctx.fillText(m.status.toUpperCase(), barX + 40, ry + 30);

      // Weapon name (from inventory assignment)
      const wid = (typeof Inventory !== 'undefined') ? Inventory.getAssignment(m.id) : (m.weaponId || 0);
      const weapon = (typeof Weapons !== 'undefined') ? Weapons[wid] : null;
      if (weapon) {
        // Truncate weapon name to fit
        let wName = weapon.name;
        if (wName.length > 14) wName = wName.substring(0, 13) + '..';
        ctx.fillStyle = '#c084fc';
        ctx.font = '9px monospace';
        const weapLabel = isHighlighted ? `< ${wName} >` : wName;
        ctx.fillText(weapLabel, barX + 110, ry + 30);
      }
    }
  },

  _drawPartyPanel(ctx, x, y, w, h) {
    // Panel background
    ctx.fillStyle = 'rgba(15, 15, 35, 0.8)';
    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();
    ctx.stroke();

    // Title
    ctx.save();
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = '#60a5fa';
    ctx.fillText(`PARTY (${this.party.length}/${this.maxParty})`, x + 12, y + 20);
    ctx.restore();

    // Party slots
    const slotH = 50;
    const startY = y + 35;

    for (let i = 0; i < this.maxParty; i++) {
      const sy = startY + i * slotH;
      const memberId = this.party[i];

      ctx.strokeStyle = memberId ? '#4ade80' : '#333';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 8, sy, w - 16, slotH - 4);

      if (memberId) {
        const m = CrewRoster.getMember(memberId);
        if (m) {
          Portraits.draw(ctx, m.id, x + 30, sy + 22, 34, {
            borderColor: '#4ade80', border: 1.5,
          });
          ctx.font = 'bold 12px monospace';
          ctx.fillStyle = '#e0e0e0';
          ctx.fillText(m.name, x + 54, sy + 18);
          ctx.font = '10px monospace';
          ctx.fillStyle = '#9ca3af';
          const pwid = (typeof Inventory !== 'undefined') ? Inventory.getAssignment(m.id) : (m.weaponId || 0);
          const pw = (typeof Weapons !== 'undefined') ? Weapons[pwid] : null;
          const weapName = pw ? pw.name : 'Fists';
          // Truncate weapon name for party panel
          let dispWeapName = weapName;
          if (dispWeapName.length > 12) dispWeapName = dispWeapName.substring(0, 11) + '..';
          ctx.fillText(`${m.role} | Lv${m.level} | ${dispWeapName}`, x + 54, sy + 34);
        }
      } else {
        ctx.font = '10px monospace';
        ctx.fillStyle = '#4b5563';
        ctx.fillText(`— Empty Slot ${i + 1} —`, x + 16, sy + 26);
      }
    }

    // Stats preview of highlighted crew member
    const highlighted = CrewRoster.members[this.rosterIndex];
    if (highlighted) {
      this._drawStatPreview(ctx, x + 8, startY + this.maxParty * slotH + 15, w - 16, highlighted);
    }

    // Launch button
    const btnY = y + h - 50;
    const btnW = w - 40;
    const btnX = x + 20;
    const canLaunch = this.party.length > 0;
    const isLaunchFocused = this.section === 'launch';

    ctx.fillStyle = canLaunch
      ? (isLaunchFocused ? '#e94560' : 'rgba(233, 69, 96, 0.6)')
      : 'rgba(75, 85, 99, 0.4)';
    ctx.beginPath();
    ctx.roundRect(btnX, btnY, btnW, 36, 4);
    ctx.fill();

    if (isLaunchFocused && canLaunch) {
      ctx.strokeStyle = '#e94560';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = canLaunch ? '#fff' : '#6b7280';
    ctx.textAlign = 'center';
    ctx.fillText('LAUNCH MISSION', btnX + btnW / 2, btnY + 23);
    ctx.textAlign = 'left';
  },

  _drawStatPreview(ctx, x, y, w, m) {
    ctx.save();
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = '#e94560';
    ctx.fillText(`${m.name} — Stats`, x, y);

    const stats = [
      { label: 'STR', val: m.strength },
      { label: 'DEX', val: m.dexterity },
      { label: 'CON', val: m.constitution },
      { label: 'INT', val: m.intelligence },
      { label: 'WIS', val: m.wisdom },
      { label: 'CHA', val: m.charisma },
    ];

    const cols = 3;
    const colW = w / cols;
    const rowH = 16;

    for (let i = 0; i < stats.length; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const sx = x + col * colW;
      const sy = y + 16 + row * rowH;
      const mod = Math.floor((stats[i].val - 10) / 2);
      const modStr = mod >= 0 ? `+${mod}` : `${mod}`;

      ctx.font = '10px monospace';
      ctx.fillStyle = '#9ca3af';
      ctx.fillText(`${stats[i].label}: `, sx, sy);
      ctx.fillStyle = '#e0e0e0';
      ctx.fillText(`${stats[i].val} (${modStr})`, sx + 35, sy);
    }
    ctx.restore();
  },

  _drawFooter(ctx, W, H) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '12px monospace';
    ctx.fillStyle = '#6b7280';
    ctx.fillText('↑↓: Navigate  |  ←→: Change weapon  |  Space: Toggle crew  |  Tab: Launch  |  Esc: Back', W / 2, H - 16);
    ctx.restore();
  },

  // --- Input ---

  handleKeyDown(e) {
    const crew = CrewRoster.members;

    switch (e.key) {
      case 'Escape':
        GameController.back();
        break;

      case 'ArrowUp':
      case 'w':
      case 'W':
        if (this.section === 'roster') {
          this.rosterIndex = (this.rosterIndex - 1 + crew.length) % crew.length;
        }
        break;

      case 'ArrowDown':
      case 's':
      case 'S':
        if (this.section === 'roster') {
          this.rosterIndex = (this.rosterIndex + 1) % crew.length;
        }
        break;

      case 'ArrowLeft':
      case 'a':
      case 'A':
        if (this.section === 'roster') this._cycleWeapon(-1);
        break;

      case 'ArrowRight':
      case 'd':
      case 'D':
        if (this.section === 'roster') this._cycleWeapon(1);
        break;

      case 'Tab':
        e.preventDefault();
        this.section = this.section === 'roster' ? 'launch' : 'roster';
        break;

      case 'Enter':
      case ' ':
        e.preventDefault();
        if (this.section === 'launch') {
          this._launch();
        } else {
          this._toggleCrew(this.rosterIndex);
        }
        break;
    }
  },

  handleClick(mx, my) {
    const crew = CrewRoster.members;

    // Check roster clicks (left panel)
    const rosterX = 20, rosterY = 105, rosterW = 420, rowH = 44;
    for (let i = 0; i < crew.length; i++) {
      const ry = rosterY + i * rowH;
      if (mx >= rosterX && mx <= rosterX + rosterW && my >= ry && my <= ry + rowH) {
        this.rosterIndex = i;
        this._toggleCrew(i);
        return;
      }
    }

    // Check party slot clicks (right panel) — click to remove
    const partyX = 460, partyY = 70, partyW = CANVAS_W - 480;
    const slotStartY = partyY + 35;
    const slotH = 50;
    for (let i = 0; i < this.party.length; i++) {
      const sy = slotStartY + i * slotH;
      if (mx >= partyX + 8 && mx <= partyX + partyW - 8 &&
          my >= sy && my <= sy + slotH - 4) {
        this.party.splice(i, 1);
        AudioManager.playSFX('menu_beep');
        return;
      }
    }

    // Check launch button click (right panel)
    const btnX = 480, btnY = 70 + (CANVAS_H - 120) - 50, btnW = CANVAS_W - 520;
    if (mx >= btnX && mx <= btnX + btnW && my >= btnY && my <= btnY + 36) {
      this._launch();
    }
  },

  handleMouseMove(mx, my) {
    // Update highlight on roster hover
    const rosterX = 20, rosterY = 105, rosterW = 420, rowH = 44;
    const crew = CrewRoster.members;
    for (let i = 0; i < crew.length; i++) {
      const ry = rosterY + i * rowH;
      if (mx >= rosterX && mx <= rosterX + rosterW && my >= ry && my <= ry + rowH) {
        this.rosterIndex = i;
        return;
      }
    }
  },

  _cycleWeapon(dir) {
    if (typeof Inventory === 'undefined') return;
    const m = CrewRoster.members[this.rosterIndex];
    if (!m || m.hp <= 0) return;

    const available = Inventory.getAvailableWeapons(m.id);
    if (available.length <= 1) return; // Only fists, nothing to cycle

    const currentWid = Inventory.getAssignment(m.id);
    const idx = available.indexOf(currentWid);
    let nextIdx = idx + dir;
    if (nextIdx < 0) nextIdx = available.length - 1;
    if (nextIdx >= available.length) nextIdx = 0;

    Inventory.assignWeapon(m.id, available[nextIdx]);
    AudioManager.playSFX('menu_beep');
  },

  _toggleCrew(index) {
    const m = CrewRoster.members[index];
    if (!m || m.hp <= 0) return; // Can't select dead crew

    const idx = this.party.indexOf(m.id);
    if (idx >= 0) {
      // Remove from party
      this.party.splice(idx, 1);
    } else if (this.party.length < this.maxParty) {
      // Add to party
      this.party.push(m.id);
    }
  },

  _launch() {
    if (this.party.length === 0) return;

    // Build landing party data
    const landingParty = this.party.map(id => CrewRoster.getMember(id)).filter(Boolean);

    // Navigate to dialog (or combat if no dialog)
    const targetState = (typeof DialogScreen !== 'undefined' && this.sceneId)
      ? GameState.DIALOG
      : GameState.COMBAT;

    GameController.go(targetState, {
      landingParty,
      systemId: this.systemId,
      systemName: this.systemName,
      sceneId: this.sceneId,
      threatLevel: this.threatLevel,
      faction: this.faction,
    });
  },
};
