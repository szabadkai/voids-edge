// Exploration screen - planetary surface exploration with fog of war
const ExplorationScreen = {
  // From payload
  landingParty: [],
  systemId: null,
  systemName: '',
  sceneId: null,
  threatLevel: 1,
  faction: 0,

  // Map data — larger grid, scrolling viewport
  cols: 24,
  rows: 18,
  baseTiles: [],
  tiles: [],
  tileSize: 32,

  // Camera (viewport into larger map)
  camX: 0,
  camY: 0,
  viewCols: 0,
  viewRows: 0,

  // Party position
  partyX: 2,
  partyY: 2,

  // UI state
  time: 0,
  popup: null,
  itemsFound: 0,
  moveCount: 0,

  // Terrain decoration seed per tile (for visual variety)
  decorSeed: [],

  enter(payload) {
    this.landingParty = payload?.landingParty || [];
    this.systemId = payload?.systemId || null;
    this.systemName = payload?.systemName || 'Unknown';
    this.sceneId = payload?.sceneId || null;
    this.threatLevel = payload?.threatLevel || 1;
    this.faction = payload?.faction || 0;
    this.time = 0;
    this.popup = null;
    this.itemsFound = 0;
    this.moveCount = 0;

    // Calculate viewport
    const mapAreaW = CANVAS_W - 40;
    const mapAreaH = CANVAS_H - 140;
    this.viewCols = Math.floor(mapAreaW / this.tileSize);
    this.viewRows = Math.floor(mapAreaH / this.tileSize);

    this._generateMap();

    // Find start position (set by generator)
    this._revealFog(this.partyX, this.partyY, 3);
    this._centerCamera();
  },

  _centerCamera() {
    this.camX = Math.max(0, Math.min(this.partyX - Math.floor(this.viewCols / 2), this.cols - this.viewCols));
    this.camY = Math.max(0, Math.min(this.partyY - Math.floor(this.viewRows / 2), this.rows - this.viewRows));
  },

  // =====================
  // MAP GENERATION
  // =====================

  _generateMap() {
    const c = this.cols;
    const r = this.rows;
    this.baseTiles = [];
    this.tiles = [];
    this.decorSeed = [];

    for (let y = 0; y < r; y++) {
      this.baseTiles[y] = [];
      this.tiles[y] = [];
      this.decorSeed[y] = [];
      for (let x = 0; x < c; x++) {
        this.baseTiles[y][x] = ExTile.FLOOR;
        this.tiles[y][x] = ExTile.FOG;
        this.decorSeed[y][x] = Math.random();
      }
    }

    // Natural border — rough terrain edges
    for (let x = 0; x < c; x++) {
      this.baseTiles[0][x] = ExTile.WALL;
      this.baseTiles[r - 1][x] = ExTile.WALL;
    }
    for (let y = 0; y < r; y++) {
      this.baseTiles[y][0] = ExTile.WALL;
      this.baseTiles[y][c - 1] = ExTile.WALL;
    }
    // Irregular border — add some jagged edges
    for (let x = 1; x < c - 1; x++) {
      if (Math.random() < 0.4) this.baseTiles[1][x] = ExTile.WALL;
      if (Math.random() < 0.4) this.baseTiles[r - 2][x] = ExTile.WALL;
    }
    for (let y = 1; y < r - 1; y++) {
      if (Math.random() < 0.3) this.baseTiles[y][1] = ExTile.WALL;
      if (Math.random() < 0.3) this.baseTiles[y][c - 2] = ExTile.WALL;
    }

    // Faction-specific terrain
    switch (this.faction) {
      case Faction.HUMAN: this._genStation(); break;
      case Faction.KETHMORI: this._genRuins(); break;
      case Faction.FREE_COLONIES: this._genOutpost(); break;
      case Faction.SWARM: this._genHive(); break;
      case Faction.WATCHERS: this._genCrystal(); break;
      default: this._genWilderness(); break;
    }

    // Ensure start area is clear
    this.partyX = 2;
    this.partyY = 2;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = this.partyX + dx, ny = this.partyY + dy;
        if (nx > 0 && ny > 0 && nx < c - 1 && ny < r - 1) {
          this.baseTiles[ny][nx] = ExTile.FLOOR;
        }
      }
    }

    // Ensure path exists from start to exit using flood fill
    this._ensurePath();
  },

  _ensurePath() {
    // Find exit
    let exitX = -1, exitY = -1;
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        if (this.baseTiles[y][x] === ExTile.EXIT) { exitX = x; exitY = y; }
      }
    }
    if (exitX < 0) return;

    // BFS from start
    const visited = Array.from({ length: this.rows }, () => new Array(this.cols).fill(false));
    const queue = [[this.partyX, this.partyY]];
    visited[this.partyY][this.partyX] = true;
    const dirs = [[1,0],[-1,0],[0,1],[0,-1]];

    while (queue.length > 0) {
      const [cx, cy] = queue.shift();
      if (cx === exitX && cy === exitY) return; // Path exists
      for (const [ddx, ddy] of dirs) {
        const nx = cx + ddx, ny = cy + ddy;
        if (nx < 0 || ny < 0 || nx >= this.cols || ny >= this.rows) continue;
        if (visited[ny][nx]) continue;
        visited[ny][nx] = true;
        const t = this.baseTiles[ny][nx];
        if (t !== ExTile.WALL) queue.push([nx, ny]);
      }
    }

    // No path — carve a rough corridor from start to exit
    let cx = this.partyX, cy = this.partyY;
    while (cx !== exitX || cy !== exitY) {
      if (cx < exitX) cx++;
      else if (cx > exitX) cx--;
      else if (cy < exitY) cy++;
      else cy--;
      if (this.baseTiles[cy][cx] === ExTile.WALL) {
        this.baseTiles[cy][cx] = ExTile.FLOOR;
      }
    }
  },

  // -- Terrain generators --

  _scatter(type, count, avoidStart) {
    let placed = 0;
    for (let tries = 0; tries < count * 10 && placed < count; tries++) {
      const x = 2 + Math.floor(Math.random() * (this.cols - 4));
      const y = 2 + Math.floor(Math.random() * (this.rows - 4));
      if (avoidStart && Math.abs(x - this.partyX) + Math.abs(y - this.partyY) < 4) continue;
      if (this.baseTiles[y][x] === ExTile.FLOOR) {
        this.baseTiles[y][x] = type;
        placed++;
      }
    }
  },

  _placeCluster(cx, cy, type, size) {
    for (let i = 0; i < size; i++) {
      const x = cx + Math.floor(Math.random() * 3) - 1;
      const y = cy + Math.floor(Math.random() * 3) - 1;
      if (x > 0 && y > 0 && x < this.cols - 1 && y < this.rows - 1) {
        this.baseTiles[y][x] = type;
      }
    }
  },

  _genStation() {
    // Orbital station: corridors, rooms, terminals
    // Vertical corridor walls
    for (let y = 3; y < this.rows - 3; y++) {
      if (Math.random() < 0.6) this._setBase(8, y, ExTile.WALL);
      if (Math.random() < 0.6) this._setBase(16, y, ExTile.WALL);
    }
    // Horizontal corridor walls
    for (let x = 3; x < this.cols - 3; x++) {
      if (Math.random() < 0.5) this._setBase(x, 6, ExTile.WALL);
      if (Math.random() < 0.5) this._setBase(x, 12, ExTile.WALL);
    }
    // Doorways through walls
    this._setBase(8, 5, ExTile.DOOR); this._setBase(8, 9, ExTile.DOOR);
    this._setBase(16, 7, ExTile.DOOR); this._setBase(16, 13, ExTile.DOOR);
    this._setBase(6, 6, ExTile.DOOR); this._setBase(12, 12, ExTile.DOOR);
    // Interior rooms with loot
    this._scatter(ExTile.LOOT, 5, true);
    this._scatter(ExTile.HEALING, 2, true);
    // Exit in far corner
    this._setBase(this.cols - 3, this.rows - 3, ExTile.EXIT);
  },

  _genRuins() {
    // Ancient alien ruins: crumbled walls, pillar clusters, glowing hazards
    // Scattered pillar groups
    const pillars = [[5, 4], [10, 7], [17, 5], [7, 13], [15, 11], [20, 14]];
    for (const [px, py] of pillars) {
      this._placeCluster(px, py, ExTile.WALL, 3 + Math.floor(Math.random() * 3));
    }
    // Ancient energy hazards
    this._scatter(ExTile.HAZARD, 6, true);
    // Loot in ruins
    this._scatter(ExTile.LOOT, 4, true);
    // Glyph doors
    this._setBase(10, 5, ExTile.DOOR); this._setBase(17, 10, ExTile.DOOR);
    // Healing shrine
    this._scatter(ExTile.HEALING, 2, true);
    this._setBase(this.cols - 3, this.rows - 3, ExTile.EXIT);
  },

  _genOutpost() {
    // Pirate outpost / derelict: cargo containers, loot-heavy
    // Container walls in grid-ish pattern
    for (let bx = 4; bx < this.cols - 4; bx += 5) {
      for (let by = 3; by < this.rows - 3; by += 4) {
        if (Math.random() < 0.5) {
          this._placeCluster(bx, by, ExTile.WALL, 2 + Math.floor(Math.random() * 2));
        }
      }
    }
    // Lots of loot!
    this._scatter(ExTile.LOOT, 7, true);
    this._scatter(ExTile.HEALING, 1, true);
    this._scatter(ExTile.HAZARD, 3, true);
    this._setBase(this.cols - 3, this.rows - 3, ExTile.EXIT);
  },

  _genHive() {
    // Organic swarm hive: tunnels, lots of hazards, few safe spots
    // Organic wall clusters — irregular shapes
    for (let i = 0; i < 8; i++) {
      const cx = 3 + Math.floor(Math.random() * (this.cols - 6));
      const cy = 3 + Math.floor(Math.random() * (this.rows - 6));
      this._placeCluster(cx, cy, ExTile.WALL, 3 + Math.floor(Math.random() * 4));
    }
    // Acid pools / bio-hazards
    this._scatter(ExTile.HAZARD, 8, true);
    // Sparse loot
    this._scatter(ExTile.LOOT, 3, true);
    this._scatter(ExTile.HEALING, 2, true);
    this._setBase(this.cols - 3, this.rows - 3, ExTile.EXIT);
  },

  _genCrystal() {
    // Watcher crystal caverns: geometric walls, healing crystals
    // Diagonal crystal formations
    for (let i = 3; i < Math.min(this.cols, this.rows) - 3; i += 3) {
      if (Math.random() < 0.6) this._setBase(i, i, ExTile.WALL);
      if (Math.random() < 0.6) this._setBase(this.cols - 1 - i, i, ExTile.WALL);
    }
    // Crystal clusters
    for (let i = 0; i < 5; i++) {
      const cx = 4 + Math.floor(Math.random() * (this.cols - 8));
      const cy = 4 + Math.floor(Math.random() * (this.rows - 8));
      this._placeCluster(cx, cy, ExTile.WALL, 2);
    }
    this._scatter(ExTile.LOOT, 4, true);
    this._scatter(ExTile.HEALING, 3, true);
    this._scatter(ExTile.HAZARD, 3, true);
    this._setBase(this.cols - 3, this.rows - 3, ExTile.EXIT);
  },

  _genWilderness() {
    // Generic hostile planet: rock outcrops, craters, scattered debris
    // Rock formations
    for (let i = 0; i < 10; i++) {
      const cx = 2 + Math.floor(Math.random() * (this.cols - 4));
      const cy = 2 + Math.floor(Math.random() * (this.rows - 4));
      this._placeCluster(cx, cy, ExTile.WALL, 2 + Math.floor(Math.random() * 3));
    }
    this._scatter(ExTile.LOOT, 4, true);
    this._scatter(ExTile.HAZARD, 5, true);
    this._scatter(ExTile.HEALING, 2, true);
    this._scatter(ExTile.DOOR, 2, true);
    this._setBase(this.cols - 3, this.rows - 3, ExTile.EXIT);
  },

  _setBase(x, y, type) {
    if (y >= 0 && y < this.rows && x >= 0 && x < this.cols) {
      this.baseTiles[y][x] = type;
    }
  },

  _revealFog(cx, cy, radius) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (Math.abs(dx) + Math.abs(dy) > radius) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx >= 0 && nx < this.cols && ny >= 0 && ny < this.rows) {
          this.tiles[ny][nx] = this.baseTiles[ny][nx];
        }
      }
    }
  },

  // =====================
  // UPDATE & RENDER
  // =====================

  update(dt) {
    this.time += dt;
  },

  render(ctx) {
    const W = CANVAS_W;
    const H = CANVAS_H;
    const ts = this.tileSize;
    const theme = this._getTheme();

    // Background — sky/atmosphere color
    ctx.fillStyle = theme.sky || '#080818';
    ctx.fillRect(0, 0, W, H);

    // Map viewport
    const mapAreaW = this.viewCols * ts;
    const mapAreaH = this.viewRows * ts;
    const offsetX = Math.floor((W - mapAreaW) / 2);
    const offsetY = 56;

    // Draw visible tiles
    for (let vy = 0; vy < this.viewRows; vy++) {
      for (let vx = 0; vx < this.viewCols; vx++) {
        const mx = this.camX + vx;
        const my = this.camY + vy;
        if (mx < 0 || my < 0 || mx >= this.cols || my >= this.rows) continue;

        const px = offsetX + vx * ts;
        const py = offsetY + vy * ts;
        const tile = this.tiles[my][mx];
        const seed = this.decorSeed[my][mx];

        this._drawTile(ctx, px, py, ts, tile, mx, my, seed, theme);
      }
    }

    // Draw party token (relative to viewport)
    const ppx = offsetX + (this.partyX - this.camX) * ts;
    const ppy = offsetY + (this.partyY - this.camY) * ts;
    this._drawPartyToken(ctx, ppx, ppy, ts);

    // HUD
    this._drawHUD(ctx, W, offsetY, mapAreaW, mapAreaH, theme);

    // Minimap
    this._drawMinimap(ctx, W);

    // Popup overlay
    if (this.popup) {
      this._drawPopup(ctx, W, H);
    }

    // Footer
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '11px monospace';
    ctx.fillStyle = '#6b7280';
    const hint = this.popup
      ? '↑↓: Choose  |  Enter: Select'
      : 'WASD/Arrows: Move  |  Find the EXIT to proceed  |  Esc: Pause Menu';
    ctx.fillText(hint, W / 2, H - 8);
    ctx.restore();
  },

  // =====================
  // THEME & RENDERING
  // =====================

  _getTheme() {
    const themes = {
      [Faction.HUMAN]: {
        name: 'Station Interior',
        sky: '#080812', floor1: '#1a1a2e', floor2: '#1e1e34',
        wall: '#2a2a4a', wallTop: '#3a3a6a', wallAccent: '#4a4a7a',
        floorDecor: '#222240', fogColor: '#0a0a18',
        hazardColor: '#e94560', lootGlow: '#facc15',
      },
      [Faction.KETHMORI]: {
        name: 'Ancient Ruins',
        sky: '#0a0808', floor1: '#2a2010', floor2: '#2e2414',
        wall: '#4a3a1a', wallTop: '#6a5a2a', wallAccent: '#8a7a3a',
        floorDecor: '#332a18', fogColor: '#0a0808',
        hazardColor: '#a855f7', lootGlow: '#fbbf24',
      },
      [Faction.FREE_COLONIES]: {
        name: 'Pirate Outpost',
        sky: '#080a10', floor1: '#1a1c22', floor2: '#1e2028',
        wall: '#3a3c4a', wallTop: '#4a4c5a', wallAccent: '#5a5c6a',
        floorDecor: '#252830', fogColor: '#060810',
        hazardColor: '#fb923c', lootGlow: '#facc15',
      },
      [Faction.SWARM]: {
        name: 'Hive Surface',
        sky: '#100808', floor1: '#2a1010', floor2: '#2e1414',
        wall: '#4a1a1a', wallTop: '#6a2a2a', wallAccent: '#5a2020',
        floorDecor: '#331818', fogColor: '#0a0505',
        hazardColor: '#22c55e', lootGlow: '#fbbf24',
      },
      [Faction.WATCHERS]: {
        name: 'Crystal Caverns',
        sky: '#08080e', floor1: '#0a1a2e', floor2: '#0e1e34',
        wall: '#1a3a5a', wallTop: '#2a5a8a', wallAccent: '#3a6a9a',
        floorDecor: '#122840', fogColor: '#060810',
        hazardColor: '#e94560', lootGlow: '#22d3ee',
      },
    };
    return themes[this.faction] || {
      name: 'Hostile World',
      sky: '#080810', floor1: '#181820', floor2: '#1c1c28',
      wall: '#2a2a3a', wallTop: '#3a3a4a', wallAccent: '#4a4a5a',
      floorDecor: '#222230', fogColor: '#080810',
      hazardColor: '#f87171', lootGlow: '#facc15',
    };
  },

  _drawTile(ctx, px, py, ts, tile, mx, my, seed, t) {
    switch (tile) {
      case ExTile.FOG:
        ctx.fillStyle = t.fogColor;
        ctx.fillRect(px, py, ts, ts);
        // Subtle noise
        if (seed > 0.7) {
          ctx.fillStyle = 'rgba(255,255,255,0.02)';
          ctx.fillRect(px + seed * 8, py + seed * 6, 2, 2);
        }
        break;

      case ExTile.WALL:
        // 3D-ish terrain wall — top face + side face
        ctx.fillStyle = t.wall;
        ctx.fillRect(px, py, ts, ts);
        // Top highlight (lighter)
        ctx.fillStyle = t.wallTop;
        ctx.fillRect(px + 1, py + 1, ts - 2, ts * 0.4);
        // Surface detail based on faction
        ctx.fillStyle = t.wallAccent;
        if (seed > 0.6) {
          ctx.fillRect(px + 3, py + 3, seed * 8, seed * 6);
        }
        if (seed < 0.3) {
          ctx.fillRect(px + ts * 0.5, py + ts * 0.3, 4, 4);
        }
        // Dark bottom edge
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(px, py + ts - 2, ts, 2);
        break;

      case ExTile.FLOOR: {
        const checker = ((mx + my) % 2 === 0) ? t.floor1 : t.floor2;
        ctx.fillStyle = checker;
        ctx.fillRect(px, py, ts, ts);
        // Ground detail — cracks, pebbles, texture
        ctx.fillStyle = t.floorDecor;
        if (seed > 0.8) {
          // Small crack
          ctx.fillRect(px + seed * 20, py + 4, 1, ts - 8);
        }
        if (seed < 0.15) {
          // Pebble
          ctx.beginPath();
          ctx.arc(px + seed * 24 + 4, py + ts * 0.6, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        if (seed > 0.4 && seed < 0.45) {
          // Scuff mark
          ctx.fillRect(px + 6, py + seed * 20, 8, 1);
        }
        break;
      }

      case ExTile.LOOT: {
        const checker = ((mx + my) % 2 === 0) ? t.floor1 : t.floor2;
        ctx.fillStyle = checker;
        ctx.fillRect(px, py, ts, ts);
        // Glowing crate/beacon
        const glow = 0.3 + 0.2 * Math.sin(this.time * 3 + mx * 0.5);
        ctx.fillStyle = `rgba(250, 204, 21, ${glow * 0.3})`;
        ctx.fillRect(px, py, ts, ts);
        // Crate shape
        ctx.fillStyle = t.lootGlow;
        ctx.globalAlpha = 0.7 + 0.3 * Math.sin(this.time * 2 + mx);
        ctx.fillRect(px + ts * 0.25, py + ts * 0.25, ts * 0.5, ts * 0.5);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + ts * 0.25, py + ts * 0.25, ts * 0.5, ts * 0.5);
        // Cross on crate
        ctx.beginPath();
        ctx.moveTo(px + ts * 0.25, py + ts * 0.5);
        ctx.lineTo(px + ts * 0.75, py + ts * 0.5);
        ctx.moveTo(px + ts * 0.5, py + ts * 0.25);
        ctx.lineTo(px + ts * 0.5, py + ts * 0.75);
        ctx.stroke();
        ctx.globalAlpha = 1;
        break;
      }

      case ExTile.HAZARD: {
        const checker = ((mx + my) % 2 === 0) ? t.floor1 : t.floor2;
        ctx.fillStyle = checker;
        ctx.fillRect(px, py, ts, ts);
        const pulse = 0.15 + 0.12 * Math.sin(this.time * 2.5 + my * 1.5);
        ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
        ctx.fillRect(px, py, ts, ts);
        // Warning triangle
        ctx.strokeStyle = t.hazardColor;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(px + ts * 0.5, py + ts * 0.2);
        ctx.lineTo(px + ts * 0.8, py + ts * 0.75);
        ctx.lineTo(px + ts * 0.2, py + ts * 0.75);
        ctx.closePath();
        ctx.stroke();
        // Exclamation
        ctx.fillStyle = t.hazardColor;
        ctx.font = `bold ${ts * 0.35}px monospace`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('!', px + ts * 0.5, py + ts * 0.55);
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        break;
      }

      case ExTile.DOOR: {
        ctx.fillStyle = t.wall;
        ctx.fillRect(px, py, ts, ts);
        // Door frame
        ctx.strokeStyle = '#c9a020';
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 4, py + 2, ts - 8, ts - 4);
        // Keyhole / lock indicator
        ctx.fillStyle = '#c9a020';
        ctx.beginPath();
        ctx.arc(px + ts * 0.5, py + ts * 0.45, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(px + ts * 0.5 - 1, py + ts * 0.5, 2, ts * 0.2);
        break;
      }

      case ExTile.HEALING: {
        const checker = ((mx + my) % 2 === 0) ? t.floor1 : t.floor2;
        ctx.fillStyle = checker;
        ctx.fillRect(px, py, ts, ts);
        const glow = 0.12 + 0.08 * Math.sin(this.time * 1.8 + mx + my);
        ctx.fillStyle = `rgba(74, 222, 128, ${glow})`;
        ctx.fillRect(px, py, ts, ts);
        // Medical cross
        ctx.fillStyle = '#4ade80';
        ctx.globalAlpha = 0.8;
        const cw = ts * 0.15, ch = ts * 0.4;
        ctx.fillRect(px + ts * 0.5 - cw, py + ts * 0.5 - ch, cw * 2, ch * 2);
        ctx.fillRect(px + ts * 0.5 - ch, py + ts * 0.5 - cw, ch * 2, cw * 2);
        ctx.globalAlpha = 1;
        break;
      }

      case ExTile.EXIT: {
        const checker = ((mx + my) % 2 === 0) ? t.floor1 : t.floor2;
        ctx.fillStyle = checker;
        ctx.fillRect(px, py, ts, ts);
        const pulse = 0.25 + 0.2 * Math.sin(this.time * 2);
        ctx.fillStyle = `rgba(233, 69, 96, ${pulse})`;
        ctx.fillRect(px, py, ts, ts);
        ctx.strokeStyle = '#e94560';
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 2, py + 2, ts - 4, ts - 4);
        ctx.font = `bold ${ts * 0.3}px monospace`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#e94560';
        ctx.fillText('EXIT', px + ts * 0.5, py + ts * 0.5);
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        break;
      }
    }
  },

  _drawPartyToken(ctx, px, py, ts) {
    const lead = this.landingParty[0];
    const bob = Math.sin(this.time * 3) * 1.5;

    if (lead && typeof SpriteManager !== 'undefined' && SpriteManager.loaded) {
      const spriteName = SpriteManager.getSpriteName(lead.chrIndex || 1, State.IDLE, Dir.DOWN);
      if (SpriteManager.sheets[spriteName]) {
        const frameCount = SpriteManager.getFrameCount(spriteName);
        const frame = Math.floor(this.time * ANIM_FPS) % frameCount;
        SpriteManager.drawFrame(ctx, spriteName, frame, px + 2, py + bob, ts - 4, ts - 2);
        // Subtle glow
        ctx.save();
        ctx.globalAlpha = 0.15 + 0.05 * Math.sin(this.time * 2);
        ctx.strokeStyle = '#60a5fa';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 1, py + 1, ts - 2, ts - 2);
        ctx.restore();
        return;
      }
    }

    // Fallback
    ctx.save();
    ctx.fillStyle = '#60a5fa';
    ctx.beginPath();
    ctx.arc(px + ts / 2, py + ts / 2 + bob, ts * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `bold ${ts * 0.4}px monospace`;
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('▼', px + ts / 2, py + ts / 2 + bob);
    ctx.restore();
  },

  _drawMinimap(ctx, W) {
    // Small minimap in bottom-right
    const mmW = 96, mmH = 72;
    const mmX = W - mmW - 12, mmY = CANVAS_H - mmH - 24;
    const tileW = mmW / this.cols, tileH = mmH / this.rows;

    ctx.save();
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = 'rgba(10,10,20,0.85)';
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1;
    ctx.fillRect(mmX - 1, mmY - 1, mmW + 2, mmH + 2);
    ctx.strokeRect(mmX - 1, mmY - 1, mmW + 2, mmH + 2);

    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const tile = this.tiles[y][x];
        if (tile === ExTile.FOG) continue;

        const tx = mmX + x * tileW;
        const ty = mmY + y * tileH;

        switch (tile) {
          case ExTile.WALL: ctx.fillStyle = '#444'; break;
          case ExTile.FLOOR: ctx.fillStyle = '#222'; break;
          case ExTile.LOOT: ctx.fillStyle = '#facc15'; break;
          case ExTile.HAZARD: ctx.fillStyle = '#ef4444'; break;
          case ExTile.HEALING: ctx.fillStyle = '#4ade80'; break;
          case ExTile.EXIT: ctx.fillStyle = '#e94560'; break;
          case ExTile.DOOR: ctx.fillStyle = '#c9a020'; break;
          default: ctx.fillStyle = '#222';
        }
        ctx.fillRect(tx, ty, Math.ceil(tileW), Math.ceil(tileH));
      }
    }

    // Party dot
    ctx.fillStyle = '#60a5fa';
    ctx.beginPath();
    ctx.arc(mmX + this.partyX * tileW + tileW / 2, mmY + this.partyY * tileH + tileH / 2, 2, 0, Math.PI * 2);
    ctx.fill();

    // Viewport rect
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 0.5;
    ctx.strokeRect(mmX + this.camX * tileW, mmY + this.camY * tileH, this.viewCols * tileW, this.viewRows * tileH);

    ctx.restore();
  },

  _drawHUD(ctx, W, offsetY, mapW, mapH, theme) {
    ctx.save();
    // Header
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = '#e94560';
    ctx.fillText(`EXPLORING: ${this.systemName}`, W / 2, 18);
    ctx.font = '10px monospace';
    ctx.fillStyle = '#6b7280';
    ctx.fillText(`${theme.name}  |  Threat: ${'★'.repeat(this.threatLevel)}${'☆'.repeat(5 - this.threatLevel)}`, W / 2, 34);

    // Bottom bar
    const barY = offsetY + mapH + 8;
    ctx.font = '10px monospace';
    ctx.textAlign = 'left';

    // Party portraits
    for (let i = 0; i < this.landingParty.length; i++) {
      const m = this.landingParty[i];
      const px = 16 + i * 44;
      if (typeof Portraits !== 'undefined' && Portraits.images[m.id]) {
        Portraits.draw(ctx, m.id, px + 14, barY + 14, 24, {
          borderColor: m.hp > 0 ? '#60a5fa' : '#6b7280', border: 1,
        });
      }
      // HP bar
      const hpRatio = m.maxHP > 0 ? m.hp / m.maxHP : 0;
      ctx.fillStyle = '#222';
      ctx.fillRect(px + 2, barY + 27, 24, 2);
      ctx.fillStyle = hpRatio > 0.5 ? '#4ade80' : hpRatio > 0.25 ? '#facc15' : '#f87171';
      ctx.fillRect(px + 2, barY + 27, 24 * hpRatio, 2);
    }

    // Stats
    const statsX = 16 + this.landingParty.length * 44 + 16;
    ctx.fillStyle = '#60a5fa';
    ctx.fillText(`HP: ${this.landingParty.reduce((s,m) => s + m.hp, 0)}/${this.landingParty.reduce((s,m) => s + m.maxHP, 0)}`, statsX, barY + 12);
    ctx.fillStyle = '#facc15';
    ctx.fillText(`Items: ${this.itemsFound}`, statsX + 100, barY + 12);
    ctx.fillStyle = '#9ca3af';
    ctx.fillText(`Moves: ${this.moveCount}`, statsX + 180, barY + 12);

    // Resources
    const res = (typeof DialogEngine !== 'undefined' && DialogEngine.state?.resources) || {};
    ctx.fillStyle = '#9ca3af';
    ctx.fillText(`Fuel: ${res.fuel ?? '?'}  Sup: ${res.supplies ?? '?'}  Intel: ${res.intel ?? 0}`, statsX, barY + 26);

    ctx.restore();
  },

  _drawPopup(ctx, W, H) {
    const p = this.popup;
    const boxW = 420;
    const boxH = p.choices ? 140 + p.choices.length * 28 : 120;
    const boxX = (W - boxW) / 2;
    const boxY = (H - boxH) / 2;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(15, 15, 35, 0.95)';
    ctx.strokeStyle = '#e94560';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 16px monospace';
    ctx.fillStyle = '#e94560';
    ctx.fillText(p.title, W / 2, boxY + 28);

    ctx.font = '12px monospace';
    ctx.fillStyle = '#d1d5db';
    // Word-wrap text
    this._drawWrappedText(ctx, p.text, W / 2, boxY + 50, boxW - 40);

    if (p.resultText) {
      ctx.fillStyle = p.resultColor || '#9ca3af';
      ctx.fillText(p.resultText, W / 2, boxY + 76);
    }

    if (p.choices) {
      const startY = boxY + (p.resultText ? 96 : 80);
      for (let i = 0; i < p.choices.length; i++) {
        const cy = startY + i * 28;
        const isSel = i === (p.selectedChoice || 0);
        ctx.fillStyle = isSel ? 'rgba(233, 69, 96, 0.2)' : 'rgba(30, 30, 50, 0.5)';
        ctx.fillRect(boxX + 20, cy, boxW - 40, 24);
        ctx.font = '12px monospace';
        ctx.fillStyle = isSel ? '#e94560' : '#9ca3af';
        ctx.fillText(`${i + 1}. ${p.choices[i].text}`, W / 2, cy + 16);
      }
    }
    ctx.restore();
  },

  _drawWrappedText(ctx, text, cx, y, maxW) {
    const words = text.split(' ');
    let line = '';
    for (const word of words) {
      const test = line + (line ? ' ' : '') + word;
      if (ctx.measureText(test).width > maxW) {
        ctx.fillText(line, cx, y);
        line = word;
        y += 16;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, cx, y);
  },

  // =====================
  // INPUT
  // =====================

  handleKeyDown(e) {
    if (this.popup) {
      this._handlePopupInput(e);
      return;
    }

    let dx = 0, dy = 0;
    switch (e.key) {
      case 'ArrowUp': case 'w': case 'W': dy = -1; break;
      case 'ArrowDown': case 's': case 'S': dy = 1; break;
      case 'ArrowLeft': case 'a': case 'A': dx = -1; break;
      case 'ArrowRight': case 'd': case 'D': dx = 1; break;
    }

    if (dx !== 0 || dy !== 0) {
      this._tryMove(dx, dy);
    }
  },

  handleClick(mx, my) {
    if (this.popup) {
      if (this.popup.choices) return;
      this._dismissPopup();
      return;
    }

    const ts = this.tileSize;
    const mapAreaW = this.viewCols * ts;
    const offsetX = Math.floor((CANVAS_W - mapAreaW) / 2);
    const offsetY = 56;

    const partyPx = offsetX + (this.partyX - this.camX) * ts + ts / 2;
    const partyPy = offsetY + (this.partyY - this.camY) * ts + ts / 2;
    const ddx = mx - partyPx;
    const ddy = my - partyPy;

    if (Math.abs(ddx) > Math.abs(ddy)) {
      this._tryMove(ddx > 0 ? 1 : -1, 0);
    } else if (Math.abs(ddy) > ts / 2) {
      this._tryMove(0, ddy > 0 ? 1 : -1);
    }
  },

  handleMouseMove() {},

  _handlePopupInput(e) {
    const p = this.popup;
    if (!p.choices) {
      if (e.key === 'Enter' || e.key === ' ') this._dismissPopup();
      return;
    }

    if (e.key === 'ArrowUp' || e.key === 'w') {
      p.selectedChoice = (p.selectedChoice - 1 + p.choices.length) % p.choices.length;
    } else if (e.key === 'ArrowDown' || e.key === 's') {
      p.selectedChoice = (p.selectedChoice + 1) % p.choices.length;
    } else if (e.key === 'Enter' || e.key === ' ') {
      const choice = p.choices[p.selectedChoice];
      if (choice.action) choice.action();
      this.popup = null;
    } else if (e.key >= '1' && e.key <= '9') {
      const idx = parseInt(e.key) - 1;
      if (idx < p.choices.length) {
        if (p.choices[idx].action) p.choices[idx].action();
        this.popup = null;
      }
    }
  },

  _dismissPopup() {
    if (this.popup && this.popup.onDismiss) this.popup.onDismiss();
    this.popup = null;
  },

  // =====================
  // MOVEMENT & EVENTS
  // =====================

  _tryMove(dx, dy) {
    const nx = this.partyX + dx;
    const ny = this.partyY + dy;

    if (nx < 0 || nx >= this.cols || ny < 0 || ny >= this.rows) return;

    const tile = this.tiles[ny][nx];
    if (tile === ExTile.FOG || tile === ExTile.WALL) return;

    if (tile === ExTile.DOOR) {
      this._triggerDoor(nx, ny);
      return;
    }

    this.partyX = nx;
    this.partyY = ny;
    this.moveCount++;
    this._revealFog(nx, ny, 2);
    this._centerCamera();
    this._triggerTileEvent(nx, ny);
  },

  _triggerTileEvent(x, y) {
    const tile = this.tiles[y][x];
    switch (tile) {
      case ExTile.LOOT: this._triggerLoot(x, y); break;
      case ExTile.HAZARD: this._triggerHazard(x, y); break;
      case ExTile.HEALING: this._triggerHealing(x, y); break;
      case ExTile.EXIT: this._triggerExit(); break;
    }
  },

  _triggerLoot(x, y) {
    this.itemsFound++;
    this.tiles[y][x] = ExTile.FLOOR;
    this.baseTiles[y][x] = ExTile.FLOOR;

    const roll = Math.random();
    if (roll < 0.4) {
      const injured = this.landingParty.filter(m => m.hp < m.maxHP);
      const target = injured.length > 0
        ? injured[Math.floor(Math.random() * injured.length)]
        : this.landingParty[0];
      const heal = Math.floor(Math.random() * 4) + 2;
      const actual = Math.min(heal, target.maxHP - target.hp);
      target.hp += actual;
      this.popup = {
        title: 'SUPPLY CACHE',
        text: `Found medical supplies! ${target.name} heals ${actual} HP.`,
        choices: null,
      };
    } else if (roll < 0.7) {
      if (typeof DialogEngine !== 'undefined' && DialogEngine.state) {
        DialogEngine._setCounter('intel', (DialogEngine._getCounter('intel') || 0) + 1);
        if (DialogEngine.state.resources) {
          DialogEngine.state.resources.intel = (DialogEngine.state.resources.intel || 0) + 1;
        }
      }
      this.popup = {
        title: 'DATA TERMINAL',
        text: 'Downloaded useful intel from a terminal.',
        resultText: '+1 Intel', resultColor: '#60a5fa', choices: null,
      };
    } else if (roll < 0.85) {
      if (typeof DialogEngine !== 'undefined' && DialogEngine.state?.resources) {
        DialogEngine.state.resources.fuel = (DialogEngine.state.resources.fuel || 0) + 1;
      }
      this.popup = {
        title: 'FUEL DEPOT',
        text: 'Found a cache of reactor fuel cells.',
        resultText: '+1 Fuel', resultColor: '#facc15', choices: null,
      };
    } else {
      if (typeof DialogEngine !== 'undefined' && DialogEngine.state?.resources) {
        DialogEngine.state.resources.supplies = (DialogEngine.state.resources.supplies || 0) + 1;
      }
      this.popup = {
        title: 'CARGO POD',
        text: 'Recovered a sealed supply container.',
        resultText: '+1 Supplies', resultColor: '#4ade80', choices: null,
      };
    }
    AudioManager.playSFX('menu_select');
  },

  _triggerHazard(x, y) {
    const target = this.landingParty[Math.floor(Math.random() * this.landingParty.length)];
    const dmg = Math.floor(Math.random() * 4) + 1;
    target.hp = Math.max(0, target.hp - dmg);

    if (typeof CrewRoster !== 'undefined') {
      const rm = CrewRoster.getMember(target.id);
      if (rm) rm.hp = target.hp;
    }

    this.popup = {
      title: 'HAZARD!',
      text: `${target.name} triggers a trap and takes ${dmg} damage!`,
      resultText: target.hp <= 0 ? `${target.name} is down!` : null,
      resultColor: '#f87171', choices: null,
    };
    AudioManager.playSFX('menu_beep');
  },

  _triggerDoor(x, y) {
    const dc = 12;
    const roll = Math.floor(Math.random() * 20) + 1;

    let bestMod = 0;
    let bestCrew = this.landingParty[0];
    for (const m of this.landingParty) {
      const intMod = Math.floor((m.intelligence - 10) / 2);
      const prof = Math.floor((m.level || 1) / 2) + 1;
      const total = intMod + prof;
      if (total > bestMod) { bestMod = total; bestCrew = m; }
    }

    const total = roll + bestMod;
    const success = total >= dc;

    if (success) {
      this.tiles[y][x] = ExTile.FLOOR;
      this.baseTiles[y][x] = ExTile.FLOOR;
      this.popup = {
        title: 'ENGINEERING CHECK — PASSED',
        text: `${bestCrew.name} bypasses the lock.`,
        resultText: `d20(${roll}) + ${bestMod} = ${total} vs DC ${dc}`,
        resultColor: '#4ade80', choices: null,
      };
    } else {
      this.popup = {
        title: 'ENGINEERING CHECK — FAILED',
        text: `${bestCrew.name} can't crack the lock.`,
        resultText: `d20(${roll}) + ${bestMod} = ${total} vs DC ${dc}`,
        resultColor: '#f87171',
        choices: [
          { text: 'Force it (take 1d4 damage)', action: () => {
            const dmg = Math.floor(Math.random() * 4) + 1;
            bestCrew.hp = Math.max(0, bestCrew.hp - dmg);
            this.tiles[y][x] = ExTile.FLOOR;
            this.baseTiles[y][x] = ExTile.FLOOR;
          }},
          { text: 'Leave it', action: () => {} },
        ],
        selectedChoice: 0,
      };
    }
    AudioManager.playSFX('menu_select');
  },

  _triggerHealing(x, y) {
    this.tiles[y][x] = ExTile.FLOOR;
    this.baseTiles[y][x] = ExTile.FLOOR;

    let totalHealed = 0;
    for (const m of this.landingParty) {
      if (m.hp < m.maxHP) {
        const heal = Math.floor(Math.random() * 4) + Math.floor(Math.random() * 4) + 2;
        const actual = Math.min(heal, m.maxHP - m.hp);
        m.hp += actual;
        totalHealed += actual;
      }
    }

    this.popup = {
      title: 'RESTORATIVE FIELD',
      text: totalHealed > 0
        ? `The party is bathed in healing energy. Total healed: ${totalHealed} HP.`
        : 'The field activates but the party is already healthy.',
      choices: null,
    };
    AudioManager.playSFX('menu_select');
  },

  _triggerExit() {
    this.popup = {
      title: 'HOSTILE CONTACT',
      text: 'Enemy forces detected ahead. Prepare for combat!',
      resultText: `Items found: ${this.itemsFound}`, resultColor: '#facc15',
      choices: [
        { text: 'Engage!', action: () => this._proceedToCombat() },
        { text: 'Keep exploring', action: () => {} },
      ],
      selectedChoice: 0,
    };
    AudioManager.playSFX('menu_select');
  },

  _proceedToCombat() {
    for (const m of this.landingParty) {
      if (typeof CrewRoster !== 'undefined') {
        const rm = CrewRoster.getMember(m.id);
        if (rm) rm.hp = m.hp;
      }
    }
    GameController.go(GameState.COMBAT, {
      landingParty: this.landingParty,
      systemId: this.systemId,
      systemName: this.systemName,
      threatLevel: this.threatLevel,
      faction: this.faction,
    });
  },
};
