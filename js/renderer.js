// Rendering system
const Renderer = {
  canvas: null,
  ctx: null,

  init() {
    this.canvas = GameController.canvas || document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
  },

  clear() {
    this.ctx.fillStyle = '#0f0f1e';
    this.ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  },

  drawMap(map, time) {
    map.draw(this.ctx, time);
  },

  drawCharacter(char) {
    if (!char.alive && char.damageTextTimer <= 0) return;

    const x = char.getDisplayX();
    const y = char.getDisplayY();

    const ctx = this.ctx;

    // Active character highlight
    if (char.state === TURNSTATE.ACTIVE) {
      ctx.save();
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = char.isPlayer ? '#4ade80' : '#f87171';
      ctx.beginPath();
      ctx.ellipse(x + DISPLAY_SIZE / 2, y + DISPLAY_SIZE - 4, DISPLAY_SIZE / 2 - 4, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Frozen effect
    if (char.frozenTurns > 0) {
      ctx.save();
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = '#88ccff';
      ctx.fillRect(x + 4, y + 4, DISPLAY_SIZE - 8, DISPLAY_SIZE - 8);
      ctx.restore();
    }

    // Burn effect
    if (char.burnTurns > 0) {
      ctx.save();
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = '#ff6622';
      ctx.fillRect(x + 4, y + 4, DISPLAY_SIZE - 8, DISPLAY_SIZE - 8);
      ctx.restore();
    }

    // Draw sprite
    if (char.alive) {
      const spriteName = SpriteManager.getSpriteName(char.chrIndex, char.animState, char.direction);

      // Damage flash
      if (char.damageFlash > 0) {
        ctx.save();
        SpriteManager.drawFrame(ctx, spriteName, char.animFrame, x, y);
        ctx.globalCompositeOperation = 'source-atop';
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = char.flashColor;
        ctx.fillRect(x, y, DISPLAY_SIZE, DISPLAY_SIZE);
        ctx.restore();
      } else {
        SpriteManager.drawFrame(ctx, spriteName, char.animFrame, x, y);
      }
    } else {
      // Dead - draw faded
      ctx.save();
      ctx.globalAlpha = 0.3;
      const spriteName = SpriteManager.getSpriteName(char.chrIndex, State.IDLE, char.direction);
      SpriteManager.drawFrame(ctx, spriteName, 0, x, y);
      ctx.restore();

      // X mark
      ctx.save();
      ctx.strokeStyle = '#ff0000';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 12, y + 12);
      ctx.lineTo(x + DISPLAY_SIZE - 12, y + DISPLAY_SIZE - 12);
      ctx.moveTo(x + DISPLAY_SIZE - 12, y + 12);
      ctx.lineTo(x + 12, y + DISPLAY_SIZE - 12);
      ctx.stroke();
      ctx.restore();
    }

    // HP bar
    if (char.alive) {
      const barW = DISPLAY_SIZE - 8;
      const barH = 4;
      const barX = x + 4;
      const barY = y - 6;
      const hpPct = char.hp / char.maxHP;

      ctx.fillStyle = '#333';
      ctx.fillRect(barX, barY, barW, barH);

      ctx.fillStyle = hpPct > 0.5 ? '#4ade80' : hpPct > 0.25 ? '#facc15' : '#f87171';
      ctx.fillRect(barX, barY, barW * hpPct, barH);

      ctx.strokeStyle = '#555';
      ctx.lineWidth = 0.5;
      ctx.strokeRect(barX, barY, barW, barH);
    }

    // Name tag
    ctx.save();
    ctx.font = '9px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = char.isPlayer ? '#93c5fd' : '#fca5a5';
    ctx.fillText(char.name, x + DISPLAY_SIZE / 2, y - 10);
    ctx.restore();

    // Damage text
    if (char.showDamageText) {
      const floatOffset = (60 - char.damageTextTimer) * 0.5;
      ctx.save();
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff4444';
      ctx.globalAlpha = Math.min(1, char.damageTextTimer / 20);
      ctx.fillText(`-${char.damageTextValue}`, x + DISPLAY_SIZE / 2, y - 14 - floatOffset);
      ctx.restore();
    }
  },

  // Draw movement indicators for active player
  drawMoveIndicators(char, gameMap, characters) {
    if (!char.isPlayer || char.state !== TURNSTATE.ACTIVE || char.moves <= 0) return;

    const ctx = this.ctx;
    const range = getWeaponRange(char.weapon);

    // Movement indicators (adjacent tiles)
    for (let dir = 0; dir < 4; dir++) {
      const nx = char.gridX + DIR_DX[dir];
      const ny = char.gridY + DIR_DY[dir];

      if (char.canMoveTo(nx, ny, gameMap, characters)) {
        const px = nx * DISPLAY_SIZE + DISPLAY_SIZE / 2;
        const py = ny * DISPLAY_SIZE + DISPLAY_SIZE / 2;
        ctx.save();
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(px, py, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Attack indicators — show all enemies within weapon range
    for (const enemy of characters) {
      if (enemy.isPlayer || !enemy.alive) continue;
      const dist = Math.abs(enemy.gridX - char.gridX) + Math.abs(enemy.gridY - char.gridY);
      if (dist <= range) {
        const px = enemy.gridX * DISPLAY_SIZE + DISPLAY_SIZE / 2;
        const py = enemy.gridY * DISPLAY_SIZE + DISPLAY_SIZE / 2;
        ctx.save();
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = '#f87171';
        ctx.beginPath();
        ctx.arc(px, py, 14, 0, Math.PI * 2);
        ctx.fill();
        // Crosshair for ranged targets (not adjacent)
        if (dist > 1) {
          ctx.globalAlpha = 0.5;
          ctx.strokeStyle = '#f87171';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px - 8, py); ctx.lineTo(px + 8, py);
          ctx.moveTo(px, py - 8); ctx.lineTo(px, py + 8);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  },

  // Draw combat end overlay
  drawCombatOverlay(message) {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.font = 'bold 36px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = message === 'VICTORY!' ? '#4ade80' : '#f87171';
    ctx.fillText(message, CANVAS_W / 2, CANVAS_H / 2 - 20);

    ctx.font = '16px monospace';
    ctx.fillStyle = '#e0e0e0';
    ctx.fillText('Press R to restart', CANVAS_W / 2, CANVAS_H / 2 + 20);
    ctx.restore();
  },

  // Draw grid cursor on hover
  drawGridCursor(mouseX, mouseY) {
    const gx = Math.floor(mouseX / DISPLAY_SIZE);
    const gy = Math.floor(mouseY / DISPLAY_SIZE);
    if (gx < 0 || gx >= GRID_COLS || gy < 0 || gy >= GRID_ROWS) return;

    this.ctx.save();
    this.ctx.strokeStyle = '#ffffff22';
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(gx * DISPLAY_SIZE, gy * DISPLAY_SIZE, DISPLAY_SIZE, DISPLAY_SIZE);
    this.ctx.restore();
  }
};
