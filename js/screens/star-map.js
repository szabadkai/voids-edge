// Star map screen - visual node graph of star systems
const StarMap = {
  // State
  systems: [],
  unlocked: new Set(),
  visited: new Set(),
  conquered: new Set(),  // Systems where combat was won
  currentSystem: null,
  selectedIndex: 0,
  hoverSystem: null,
  time: 0,

  // Stars background
  stars: [],

  // Ship sprite
  shipImage: null,
  shipLoaded: false,

  initState() {
    // Called on New Game — set up initial progression
    this.unlocked = new Set(['system_001']);
    this.visited = new Set();
    this.conquered = new Set();
    this.currentSystem = null;
    this.selectedIndex = 0;
  },

  enter(payload) {
    // Load ship sprite once
    if (!this.shipImage) {
      this.shipImage = new Image();
      this.shipImage.onload = () => { this.shipLoaded = true; };
      this.shipImage.src = 'assets/ship.png';
    }

    // Generate background stars once
    if (this.stars.length === 0) {
      this.stars = [];
      for (let i = 0; i < 150; i++) {
        this.stars.push({
          x: Math.random() * 960,
          y: Math.random() * 600,
          size: Math.random() * 1.5 + 0.5,
          brightness: Math.random() * 0.5 + 0.3,
          twinkleSpeed: Math.random() * 2 + 1,
        });
      }
    }

    // Copy system data with screen positions
    this.systems = StarSystemData.map(s => ({
      ...s,
      sx: s.x * 760 + 100, // Screen X (with margins)
      sy: s.y * 440 + 80,  // Screen Y (with margins)
    }));

    // Apply progression rules based on dialog flags
    this._applyProgression();

    // Set ship position to first unlocked system if not set
    if (!this.currentSystem) {
      const firstUnlocked = this.systems.find(s => this.unlocked.has(s.id));
      if (firstUnlocked) this.currentSystem = firstUnlocked.id;
    }

    this.hoverSystem = null;
    this.time = 0;
    this.warningText = null;
    this.warningTime = 0;
    this.confirmText = null;
    this.confirmTime = 0;
  },

  _applyProgression() {
    // Check dialog engine flags if available
    const flags = (typeof DialogEngine !== 'undefined' && DialogEngine.state)
      ? DialogEngine.state.flags || {}
      : {};

    for (const [flag, systemIds] of Object.entries(StarProgressionRules)) {
      if (flags[flag]) {
        for (const id of systemIds) this.unlocked.add(id);
      }
    }
  },

  update(dt) {
    this.time += dt;
    if (this.warningTime > 0) this.warningTime -= dt;
    if (this.confirmTime > 0) this.confirmTime -= dt;
  },

  render(ctx) {
    const W = CANVAS_W;
    const H = CANVAS_H;

    // Background
    ctx.fillStyle = '#05050f';
    ctx.fillRect(0, 0, W, H);

    // Stars
    for (const star of this.stars) {
      const twinkle = 0.5 + 0.5 * Math.sin(this.time * star.twinkleSpeed);
      ctx.globalAlpha = star.brightness * twinkle;
      ctx.fillStyle = '#fff';
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    ctx.globalAlpha = 1;

    // Nebula glow in center
    const grad = ctx.createRadialGradient(W * 0.55, H * 0.4, 50, W * 0.55, H * 0.4, 350);
    grad.addColorStop(0, 'rgba(100, 50, 150, 0.08)');
    grad.addColorStop(0.5, 'rgba(50, 20, 100, 0.04)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Draw connections first (behind nodes)
    this._drawConnections(ctx);

    // Draw system nodes
    for (const sys of this.systems) {
      this._drawNode(ctx, sys);
    }

    // Draw ship icon at current system
    this._drawShipIcon(ctx);

    // Draw tooltip for hovered system
    if (this.hoverSystem) {
      this._drawTooltip(ctx, this.hoverSystem);
    }

    // Title
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px monospace';
    ctx.fillStyle = '#e94560';
    ctx.fillText('STAR MAP', W / 2, 30);

    // Instructions
    ctx.font = '12px monospace';
    ctx.fillStyle = '#6b7280';
    ctx.fillText('Click a system to travel  |  Tab: cycle systems  |  Enter: select  |  Esc: back', W / 2, H - 16);
    ctx.restore();

    // Selection indicator
    this._drawSelectionIndicator(ctx);

    // Resource HUD bar at top
    this._drawResourceHUD(ctx, W, H);

    // Warning text (e.g. no fuel)
    if (this.warningText && this.warningTime > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = 'bold 13px monospace';
      ctx.fillStyle = `rgba(248, 113, 113, ${Math.min(1, this.warningTime)})`;
      ctx.fillText(this.warningText, W / 2, H - 40);
      ctx.restore();
    }

    // Confirm text (e.g. used supply)
    if (this.confirmText && this.confirmTime > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = '12px monospace';
      ctx.fillStyle = `rgba(74, 222, 128, ${Math.min(1, this.confirmTime)})`;
      ctx.fillText(this.confirmText, W / 2, H - 40);
      ctx.restore();
    }
  },

  _drawConnections(ctx) {
    ctx.save();
    for (const sys of this.systems) {
      for (const connId of sys.connections) {
        const target = this.systems.find(s => s.id === connId);
        if (!target) continue;
        // Only draw each connection once (lower id draws)
        if (sys.id > connId) continue;

        const bothUnlocked = this.unlocked.has(sys.id) && this.unlocked.has(connId);
        ctx.strokeStyle = bothUnlocked ? 'rgba(100, 140, 200, 0.3)' : 'rgba(60, 60, 80, 0.15)';
        ctx.lineWidth = bothUnlocked ? 1.5 : 1;

        if (bothUnlocked) {
          // Dashed line for unlocked connections
          ctx.setLineDash([6, 4]);
        } else {
          ctx.setLineDash([2, 6]);
        }

        ctx.beginPath();
        ctx.moveTo(sys.sx, sys.sy);
        ctx.lineTo(target.sx, target.sy);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    ctx.restore();
  },

  _drawNode(ctx, sys) {
    const isUnlocked = this.unlocked.has(sys.id);
    const isVisited = this.visited.has(sys.id);
    const isCurrent = this.currentSystem === sys.id;
    const isHovered = this.hoverSystem && this.hoverSystem.id === sys.id;
    const isSelected = this.systems[this.selectedIndex]?.id === sys.id;

    const x = sys.sx;
    const y = sys.sy;
    const baseRadius = 14;

    ctx.save();

    if (!isUnlocked) {
      // Locked — dim gray
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = '#4b5563';
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
      // Lock icon (small X)
      ctx.strokeStyle = '#6b7280';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 3, y - 3); ctx.lineTo(x + 3, y + 3);
      ctx.moveTo(x + 3, y - 3); ctx.lineTo(x - 3, y + 3);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Glow effect for unlocked systems
    const pulse = 0.7 + 0.3 * Math.sin(this.time * 2 + sys.x * 10);
    const factionColor = FACTION_COLORS[sys.faction] || '#9ca3af';

    if (isCurrent) {
      // Current system — bright yellow glow
      const glow = ctx.createRadialGradient(x, y, 0, x, y, baseRadius * 2.5);
      glow.addColorStop(0, 'rgba(250, 204, 21, 0.3)');
      glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 40, y - 40, 80, 80);
    } else if (isHovered || isSelected) {
      // Hover glow
      const glow = ctx.createRadialGradient(x, y, 0, x, y, baseRadius * 2);
      glow.addColorStop(0, 'rgba(233, 69, 96, 0.2)');
      glow.addColorStop(1, 'rgba(233, 69, 96, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 35, y - 35, 70, 70);
    }

    // Outer ring — faction color
    ctx.strokeStyle = factionColor;
    ctx.lineWidth = 2;
    ctx.globalAlpha = isVisited ? 0.8 : pulse;
    ctx.beginPath();
    ctx.arc(x, y, baseRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Inner fill
    ctx.globalAlpha = 1;
    if (isCurrent) {
      ctx.fillStyle = '#facc15';
    } else if (isVisited) {
      ctx.fillStyle = '#22d3ee';
    } else {
      ctx.fillStyle = '#e0e0e0';
    }
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();

    // Threat indicator — small dots around node
    if (sys.threat > 0) {
      const threatColors = ['#4ade80', '#facc15', '#fb923c', '#f87171', '#dc2626'];
      ctx.fillStyle = threatColors[Math.min(sys.threat - 1, 4)];
      for (let i = 0; i < sys.threat; i++) {
        const angle = (i / sys.threat) * Math.PI * 2 - Math.PI / 2;
        const dx = Math.cos(angle) * (baseRadius + 6);
        const dy = Math.sin(angle) * (baseRadius + 6);
        ctx.beginPath();
        ctx.arc(x + dx, y + dy, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Victory checkmark for conquered systems
    const isConquered = this.conquered.has(sys.id);
    if (isConquered) {
      ctx.font = 'bold 14px monospace';
      ctx.fillStyle = '#4ade80';
      ctx.textAlign = 'center';
      ctx.fillText('✓', x, y + 5);
    }

    // System name (below node)
    ctx.textAlign = 'center';
    ctx.font = '10px monospace';
    ctx.fillStyle = isConquered ? '#4ade80' : isCurrent ? '#facc15' : isVisited ? '#22d3ee' : '#d1d5db';
    ctx.fillText(sys.name, x, y + baseRadius + 16);

    ctx.restore();
  },

  _drawShipIcon(ctx) {
    if (!this.currentSystem) return;
    const sys = this.systems.find(s => s.id === this.currentSystem);
    if (!sys) return;

    const x = sys.sx + 22;
    const y = sys.sy - 8;
    const pulse = 0.7 + 0.3 * Math.sin(this.time * 3);
    const bob = Math.sin(this.time * 2) * 2;

    ctx.save();
    ctx.globalAlpha = pulse;

    if (this.shipLoaded && this.shipImage) {
      // Draw ship sprite (32x32 source, rendered at 36x36 for starmap visibility)
      const size = 36;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.shipImage, x - size / 2, y - size / 2 + bob, size, size);
    } else {
      // Fallback triangle while image loads
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(x + 10, y + bob);
      ctx.lineTo(x - 5, y - 6 + bob);
      ctx.lineTo(x - 5, y + 6 + bob);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  },

  _drawSelectionIndicator(ctx) {
    const sys = this.systems[this.selectedIndex];
    if (!sys || !this.unlocked.has(sys.id)) return;

    ctx.save();
    const x = sys.sx;
    const y = sys.sy;
    const size = 20 + 4 * Math.sin(this.time * 3);

    ctx.strokeStyle = '#e94560';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);

    // Diamond shape around selected
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.lineTo(x + size, y);
    ctx.lineTo(x, y + size);
    ctx.lineTo(x - size, y);
    ctx.closePath();
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.restore();
  },

  _drawTooltip(ctx, sys) {
    const isUnlocked = this.unlocked.has(sys.id);
    if (!isUnlocked) return;

    const x = sys.sx;
    const y = sys.sy;

    // Position tooltip above or below node
    const tipW = 200;
    const tipH = 80;
    let tipX = x - tipW / 2;
    let tipY = y - tipH - 30;

    // Keep on screen
    if (tipX < 10) tipX = 10;
    if (tipX + tipW > CANVAS_W - 10) tipX = CANVAS_W - tipW - 10;
    if (tipY < 10) tipY = y + 30;

    ctx.save();

    // Background
    ctx.fillStyle = 'rgba(15, 15, 30, 0.92)';
    ctx.strokeStyle = '#e94560';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(tipX, tipY, tipW, tipH, 4);
    ctx.fill();
    ctx.stroke();

    // Content
    const px = tipX + 10;
    let py = tipY + 18;

    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = '#e94560';
    ctx.textAlign = 'left';
    ctx.fillText(sys.name, px, py);
    py += 16;

    ctx.font = '10px monospace';
    ctx.fillStyle = '#9ca3af';
    ctx.fillText(sys.type, px, py);
    py += 14;

    // Faction
    ctx.fillStyle = FACTION_COLORS[sys.faction];
    ctx.fillText('Faction: ' + FACTION_NAMES[sys.faction], px, py);
    py += 14;

    // Threat
    ctx.fillStyle = '#f87171';
    ctx.fillText('Threat: ' + '★'.repeat(sys.threat) + '☆'.repeat(5 - sys.threat), px, py);

    ctx.restore();
  },

  // --- Input ---

  handleKeyDown(e) {
    switch (e.key) {
      case 'Escape':
        GameController.back();
        break;
      case 'Tab':
        e.preventDefault();
        this._cycleSelection(e.shiftKey ? -1 : 1);
        break;
      case 'ArrowRight':
      case 'ArrowDown':
        this._cycleSelection(1);
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        this._cycleSelection(-1);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        this._selectSystem(this.systems[this.selectedIndex]);
        break;
      case 'h':
      case 'H':
        this._useSupply();
        break;
    }
  },

  handleMouseMove(mx, my) {
    this.hoverSystem = null;
    for (const sys of this.systems) {
      const dx = mx - sys.sx;
      const dy = my - sys.sy;
      if (dx * dx + dy * dy < 400) { // ~20px radius
        this.hoverSystem = sys;
        break;
      }
    }
  },

  handleClick(mx, my) {
    for (const sys of this.systems) {
      const dx = mx - sys.sx;
      const dy = my - sys.sy;
      if (dx * dx + dy * dy < 400) {
        // Also update keyboard selection to match
        const idx = this.systems.indexOf(sys);
        if (idx >= 0) this.selectedIndex = idx;
        this._selectSystem(sys);
        return;
      }
    }
  },

  _cycleSelection(dir) {
    // Cycle through unlocked systems only
    const unlockedSystems = this.systems
      .map((s, i) => ({ sys: s, idx: i }))
      .filter(({ sys }) => this.unlocked.has(sys.id));

    if (unlockedSystems.length === 0) return;

    // Find current position in unlocked list
    const currentPos = unlockedSystems.findIndex(({ idx }) => idx === this.selectedIndex);
    let nextPos = currentPos + dir;
    if (nextPos < 0) nextPos = unlockedSystems.length - 1;
    if (nextPos >= unlockedSystems.length) nextPos = 0;

    this.selectedIndex = unlockedSystems[nextPos].idx;
  },

  _selectSystem(sys) {
    if (!sys || !this.unlocked.has(sys.id)) return;

    // Fuel check: traveling to a different system costs 1 fuel
    if (sys.id !== this.currentSystem) {
      const resources = (typeof DialogEngine !== 'undefined' && DialogEngine.state?.resources);
      if (resources) {
        if ((resources.fuel || 0) <= 0) {
          this.warningText = 'Not enough fuel to travel!';
          this.warningTime = 2;
          return;
        }
        resources.fuel--;
      }
    }

    // Navigate to crew select with system info
    GameController.go(GameState.CREW_SELECT, {
      systemId: sys.id,
      systemName: sys.name,
      sceneId: sys.sceneId,
      threatLevel: sys.threat,
      faction: sys.faction,
    });
  },

  _drawResourceHUD(ctx, W, H) {
    const res = (typeof DialogEngine !== 'undefined' && DialogEngine.state?.resources) || {};
    const fuel = res.fuel ?? 0;
    const supplies = res.supplies ?? 0;
    const intel = res.intel ?? 0;
    const loopCount = (typeof SaveSystem !== 'undefined') ? SaveSystem.getLoopCount() : 0;

    ctx.save();
    ctx.textAlign = 'right';
    ctx.font = '10px monospace';

    let hudText = `Fuel: ${fuel}  |  Supplies: ${supplies}  |  Intel: ${intel}`;
    if (loopCount > 0) hudText += `  |  Loop #${loopCount}`;

    ctx.fillStyle = 'rgba(15, 15, 30, 0.7)';
    const textW = ctx.measureText(hudText).width + 20;
    ctx.fillRect(W - textW - 10, 4, textW + 4, 18);

    ctx.fillStyle = '#9ca3af';
    ctx.fillText(hudText, W - 16, 16);

    // Color-code fuel warning
    if (fuel <= 2) {
      ctx.fillStyle = fuel === 0 ? '#f87171' : '#facc15';
      ctx.textAlign = 'right';
      const fuelLabel = `Fuel: ${fuel}`;
      // Draw the fuel part with warning color over the gray
      const fullW = ctx.measureText(hudText).width;
      const fuelW = ctx.measureText(fuelLabel).width;
      const restW = ctx.measureText(hudText.substring(fuelLabel.length)).width;
      ctx.fillText(fuelLabel, W - 16 - restW, 16);
    }

    // H key hint
    ctx.textAlign = 'right';
    ctx.font = '9px monospace';
    ctx.fillStyle = '#4b5563';
    ctx.fillText('[H] Use Supply to heal crew', W - 16, 30);

    ctx.restore();
  },

  _useSupply() {
    const res = (typeof DialogEngine !== 'undefined' && DialogEngine.state?.resources);
    if (!res || (res.supplies || 0) <= 0) {
      this.warningText = 'No supplies available!';
      this.warningTime = 2;
      return;
    }

    // Find most injured crew member
    if (typeof CrewRoster === 'undefined' || !CrewRoster.members) return;
    let mostInjured = null;
    let worstRatio = 1;
    for (const m of CrewRoster.members) {
      if (m.hp <= 0) continue; // skip dead crew
      const ratio = m.hp / m.maxHP;
      if (ratio < 1 && ratio < worstRatio) {
        worstRatio = ratio;
        mostInjured = m;
      }
    }

    if (!mostInjured) {
      this.warningText = 'No crew members need healing!';
      this.warningTime = 2;
      return;
    }

    const healAmount = Math.floor(mostInjured.maxHP * 0.25);
    const actual = Math.min(healAmount, mostInjured.maxHP - mostInjured.hp);
    mostInjured.hp += actual;
    res.supplies--;

    this.confirmText = `${mostInjured.name} healed for ${actual} HP (${res.supplies} supplies left)`;
    this.confirmTime = 2;
  },

  // --- Save/Load ---

  serialize() {
    return {
      unlocked: [...this.unlocked],
      visited: [...this.visited],
      conquered: [...this.conquered],
      currentSystem: this.currentSystem,
    };
  },

  deserialize(data) {
    this.unlocked = new Set(data.unlocked || ['system_001']);
    this.visited = new Set(data.visited || []);
    this.conquered = new Set(data.conquered || []);
    this.currentSystem = data.currentSystem || null;
  },
};
