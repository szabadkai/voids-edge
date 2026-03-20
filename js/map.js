// Tile map system with combat tile types and themed rendering
// Tile types: 0=floor, 1=wall, 2=cover, 3=hazard, 4=healing

const TileType = { FLOOR: 0, WALL: 1, COVER: 2, HAZARD: 3, HEALING: 4 };

const MapThemes = {
  ship:    { floor1: '#1a1a2e', floor2: '#1e1e34', wall: '#2a2a4a', wallDetail: '#3a3a5a', wallBrick: '#333355', cover: '#2a3a5a', hazard: '#4a1a1a', healing: '#1a3a2a' },
  ruins:   { floor1: '#2a2010', floor2: '#2e2414', wall: '#4a3a1a', wallDetail: '#5a4a2a', wallBrick: '#554433', cover: '#3a3020', hazard: '#4a2010', healing: '#2a3a10' },
  cargo:   { floor1: '#1a1a2a', floor2: '#1e1e2e', wall: '#3a3a4a', wallDetail: '#4a4a5a', wallBrick: '#444455', cover: '#2a3040', hazard: '#4a2020', healing: '#1a3a2a' },
  swarm:   { floor1: '#2a1010', floor2: '#2e1414', wall: '#4a1a1a', wallDetail: '#5a2a2a', wallBrick: '#553333', cover: '#3a2020', hazard: '#5a1010', healing: '#2a3a1a' },
  void:    { floor1: '#1a0a2e', floor2: '#1e0e34', wall: '#2a1a4a', wallDetail: '#3a2a5a', wallBrick: '#332255', cover: '#2a1a4a', hazard: '#4a0a2a', healing: '#1a2a3a' },
  crystal: { floor1: '#0a1a2e', floor2: '#0e1e34', wall: '#1a3a4a', wallDetail: '#2a4a5a', wallBrick: '#224455', cover: '#1a2a3a', hazard: '#2a1a3a', healing: '#0a3a3a' },
};

class GameMap {
  constructor(cols, rows) {
    this.cols = cols;
    this.rows = rows;
    this.theme = 'ship';
    this.tiles = [];
    for (let y = 0; y < rows; y++) {
      this.tiles[y] = [];
      for (let x = 0; x < cols; x++) {
        this.tiles[y][x] = TileType.FLOOR;
      }
    }
  }

  getTile(x, y) {
    if (x < 0 || x >= this.cols || y < 0 || y >= this.rows) return TileType.WALL;
    return this.tiles[y][x];
  }

  setTile(x, y, type) {
    if (x >= 0 && x < this.cols && y >= 0 && y < this.rows) {
      this.tiles[y][x] = type;
    }
  }

  isWall(x, y) {
    return this.getTile(x, y) === TileType.WALL;
  }

  isWalkable(x, y) {
    return this.getTile(x, y) !== TileType.WALL;
  }

  setWall(x, y) { this.setTile(x, y, TileType.WALL); }

  // Process tile effects when a character enters or starts turn on a tile
  processTileEffect(character) {
    const t = this.getTile(character.gridX, character.gridY);

    if (t === TileType.HAZARD) {
      const dmg = Math.floor(Math.random() * 4) + 1;
      character.takeDamage(dmg);
      CombatLog.add(`${character.name} takes ${dmg} hazard damage!`, 'effect');
      return { type: 'hazard', damage: dmg };
    }

    if (t === TileType.HEALING && character.hp < character.maxHP) {
      const heal = Math.floor(Math.random() * 4) + Math.floor(Math.random() * 4) + 2;
      const actual = Math.min(heal, character.maxHP - character.hp);
      character.hp += actual;
      CombatLog.add(`${character.name} heals ${actual} from restorative field!`, 'heal');
      this.setTile(character.gridX, character.gridY, TileType.FLOOR);
      return { type: 'healing', amount: actual };
    }

    return null;
  }

  // Get AC bonus from cover tile
  getCoverBonus(x, y) {
    return this.getTile(x, y) === TileType.COVER ? 2 : 0;
  }

  // --- Arena Generators ---

  static createArena(cols, rows) {
    return GameMap.createArenaForFaction(cols, rows, Faction.HUMAN);
  }

  static createArenaForFaction(cols, rows, faction) {
    const map = new GameMap(cols, rows);

    // Border walls
    for (let x = 0; x < cols; x++) {
      map.setWall(x, 0);
      map.setWall(x, rows - 1);
    }
    for (let y = 0; y < rows; y++) {
      map.setWall(0, y);
      map.setWall(cols - 1, y);
    }

    switch (faction) {
      case Faction.HUMAN:
        map.theme = 'ship';
        map.setWall(3, 3); map.setWall(4, 3);
        map.setWall(3, 6); map.setWall(4, 6);
        map.setWall(7, 3); map.setWall(8, 3);
        map.setWall(7, 6); map.setWall(8, 6);
        map.setTile(5, 3, TileType.COVER);
        map.setTile(5, 6, TileType.COVER);
        map.setTile(6, 4, TileType.COVER);
        map.setTile(6, 5, TileType.COVER);
        break;

      case Faction.KETHMORI:
        map.theme = 'ruins';
        map.setWall(3, 2); map.setWall(3, 3);
        map.setWall(7, 6); map.setWall(7, 7);
        map.setWall(5, 4); map.setWall(5, 5);
        map.setTile(4, 4, TileType.HAZARD);
        map.setTile(6, 5, TileType.HAZARD);
        map.setTile(2, 7, TileType.HEALING);
        break;

      case Faction.FREE_COLONIES:
        map.theme = 'cargo';
        map.setWall(3, 2); map.setWall(4, 2);
        map.setWall(7, 2); map.setWall(8, 2);
        map.setWall(3, 5); map.setWall(4, 5);
        map.setWall(7, 5); map.setWall(8, 5);
        map.setWall(3, 7); map.setWall(4, 7);
        map.setTile(5, 2, TileType.COVER);
        map.setTile(5, 5, TileType.COVER);
        map.setTile(2, 4, TileType.COVER);
        map.setTile(9, 4, TileType.COVER);
        break;

      case Faction.SWARM:
        map.theme = 'swarm';
        map.setWall(2, 3); map.setWall(3, 4);
        map.setWall(8, 3); map.setWall(9, 4);
        map.setWall(4, 7); map.setWall(7, 7);
        map.setTile(5, 3, TileType.HAZARD);
        map.setTile(6, 3, TileType.HAZARD);
        map.setTile(3, 6, TileType.HAZARD);
        map.setTile(8, 6, TileType.HAZARD);
        map.setTile(5, 5, TileType.HEALING);
        break;

      case Faction.WATCHERS:
        map.theme = 'crystal';
        map.setWall(3, 3); map.setWall(7, 3);
        map.setWall(3, 6); map.setWall(7, 6);
        map.setWall(5, 2); map.setWall(5, 7);
        map.setTile(4, 4, TileType.COVER);
        map.setTile(6, 4, TileType.COVER);
        map.setTile(4, 5, TileType.COVER);
        map.setTile(6, 5, TileType.COVER);
        map.setTile(5, 5, TileType.HEALING);
        break;

      case Faction.NEUTRAL:
      default:
        map.theme = 'void';
        map.setWall(5, 4); map.setWall(5, 5);
        map.setTile(3, 3, TileType.HAZARD);
        map.setTile(7, 3, TileType.HAZARD);
        map.setTile(3, 6, TileType.HAZARD);
        map.setTile(7, 6, TileType.HAZARD);
        map.setTile(2, 5, TileType.HEALING);
        map.setTile(9, 4, TileType.HEALING);
        break;
    }

    return map;
  }

  // --- Rendering ---

  draw(ctx, time) {
    const t = MapThemes[this.theme] || MapThemes.ship;
    time = time || 0;

    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const px = x * DISPLAY_SIZE;
        const py = y * DISPLAY_SIZE;
        const tile = this.tiles[y][x];

        switch (tile) {
          case TileType.WALL:
            ctx.fillStyle = t.wall;
            ctx.fillRect(px, py, DISPLAY_SIZE, DISPLAY_SIZE);
            ctx.strokeStyle = t.wallDetail;
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 1, py + 1, DISPLAY_SIZE - 2, DISPLAY_SIZE - 2);
            ctx.fillStyle = t.wallBrick;
            ctx.fillRect(px + 2, py + 2, DISPLAY_SIZE / 2 - 3, DISPLAY_SIZE / 2 - 3);
            ctx.fillRect(px + DISPLAY_SIZE / 2 + 1, py + DISPLAY_SIZE / 2 + 1, DISPLAY_SIZE / 2 - 3, DISPLAY_SIZE / 2 - 3);
            break;

          case TileType.COVER:
            ctx.fillStyle = ((x + y) % 2 === 0) ? t.floor1 : t.floor2;
            ctx.fillRect(px, py, DISPLAY_SIZE, DISPLAY_SIZE);
            ctx.fillStyle = t.cover;
            ctx.globalAlpha = 0.3;
            ctx.fillRect(px, py, DISPLAY_SIZE, DISPLAY_SIZE);
            ctx.globalAlpha = 1;
            ctx.save();
            ctx.setLineDash([3, 3]);
            ctx.strokeStyle = '#60a5fa';
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 2, py + 2, DISPLAY_SIZE - 4, DISPLAY_SIZE - 4);
            ctx.restore();
            // Shield icon
            ctx.font = '14px monospace';
            ctx.fillStyle = 'rgba(96, 165, 250, 0.5)';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🛡', px + DISPLAY_SIZE / 2, py + DISPLAY_SIZE / 2);
            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';
            break;

          case TileType.HAZARD: {
            ctx.fillStyle = ((x + y) % 2 === 0) ? t.floor1 : t.floor2;
            ctx.fillRect(px, py, DISPLAY_SIZE, DISPLAY_SIZE);
            const pulse = 0.2 + 0.15 * Math.sin(time * 3 + x * 2 + y);
            ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
            ctx.fillRect(px, py, DISPLAY_SIZE, DISPLAY_SIZE);
            ctx.font = '14px monospace';
            ctx.fillStyle = `rgba(251, 146, 60, ${0.5 + 0.3 * Math.sin(time * 4)})`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('⚠', px + DISPLAY_SIZE / 2, py + DISPLAY_SIZE / 2);
            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';
            break;
          }

          case TileType.HEALING: {
            ctx.fillStyle = ((x + y) % 2 === 0) ? t.floor1 : t.floor2;
            ctx.fillRect(px, py, DISPLAY_SIZE, DISPLAY_SIZE);
            const glow = 0.15 + 0.1 * Math.sin(time * 2 + x + y * 3);
            ctx.fillStyle = `rgba(74, 222, 128, ${glow})`;
            ctx.fillRect(px, py, DISPLAY_SIZE, DISPLAY_SIZE);
            ctx.font = '14px monospace';
            ctx.fillStyle = `rgba(74, 222, 128, ${0.5 + 0.2 * Math.sin(time * 2.5)})`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('✚', px + DISPLAY_SIZE / 2, py + DISPLAY_SIZE / 2);
            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';
            break;
          }

          default:
            ctx.fillStyle = ((x + y) % 2 === 0) ? t.floor1 : t.floor2;
            ctx.fillRect(px, py, DISPLAY_SIZE, DISPLAY_SIZE);
            ctx.strokeStyle = `${t.floor2}80`;
            ctx.lineWidth = 0.5;
            ctx.strokeRect(px, py, DISPLAY_SIZE, DISPLAY_SIZE);
            break;
        }
      }
    }
  }
}
