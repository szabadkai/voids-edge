// Portrait drawing utility - renders pixellab character portraits
const Portraits = {
  images: {},
  loaded: false,

  CREW_IDS: [
    'torres', 'kim', 'chen', 'vasquez', 'cole',
    'reeves', 'murphy', 'jackson', 'rodriguez', 'thompson'
  ],

  async loadAll() {
    const promises = this.CREW_IDS.map(id => this._loadOne(id));
    await Promise.all(promises);
    this.loaded = true;
    console.log(`Loaded ${Object.keys(this.images).length} portraits`);
  },

  _loadOne(id) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => { this.images[id] = img; resolve(); };
      img.onerror = () => { console.warn(`Missing portrait: ${id}`); resolve(); };
      img.src = `assets/portraits/${id}.png`;
    });
  },

  // Draw a character portrait at the given position
  // crewId: string matching crew member id (e.g. 'torres')
  // x, y: center position
  // size: display size (portrait will be drawn at this size)
  // options: { border, borderColor, bgColor, dead, glow, selected }
  draw(ctx, crewId, x, y, size, options = {}) {
    const img = this.images[crewId];
    const halfSize = size / 2;

    ctx.save();

    // Background
    ctx.fillStyle = options.bgColor || '#1a1a3e';
    ctx.beginPath();
    ctx.arc(x, y, halfSize + 2, 0, Math.PI * 2);
    ctx.fill();

    // Glow effect
    if (options.glow) {
      ctx.shadowColor = options.glow;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(x, y, halfSize + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Clip to rounded rect or circle
    ctx.beginPath();
    ctx.arc(x, y, halfSize, 0, Math.PI * 2);
    ctx.clip();

    if (img) {
      // Draw portrait image scaled to fill the circle
      ctx.imageSmoothingEnabled = false;
      const srcW = img.width;
      const srcH = img.height;
      // Draw the full image, fitting it to cover the circle area
      // Scale uniformly so the image fills the circle without distortion
      const aspect = srcW / srcH;
      let drawW, drawH;
      if (aspect >= 1) {
        // Wider than tall: fit height, overflow width
        drawH = size;
        drawW = size * aspect;
      } else {
        // Taller than wide: fit width, overflow height
        drawW = size;
        drawH = size / aspect;
      }
      ctx.drawImage(
        img,
        0, 0, srcW, srcH,
        x - drawW / 2, y - drawH / 2, drawW, drawH
      );
    } else {
      // Fallback: dark fill with ? mark
      ctx.fillStyle = '#2a2a4e';
      ctx.fillRect(x - halfSize, y - halfSize, size, size);
      ctx.fillStyle = '#666';
      ctx.font = `${Math.floor(size * 0.4)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', x, y);
    }

    // Dead/KO overlay
    if (options.dead) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.fillRect(x - halfSize, y - halfSize, size, size);
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - halfSize * 0.4, y - halfSize * 0.4);
      ctx.lineTo(x + halfSize * 0.4, y + halfSize * 0.4);
      ctx.moveTo(x + halfSize * 0.4, y - halfSize * 0.4);
      ctx.lineTo(x - halfSize * 0.4, y + halfSize * 0.4);
      ctx.stroke();
    }

    ctx.restore();

    // Border ring
    ctx.save();
    const borderColor = options.selected ? '#fbbf24'
      : options.borderColor || '#60a5fa';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = options.border || 2;
    ctx.beginPath();
    ctx.arc(x, y, halfSize + 1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  },

  // Draw portrait with name label below
  drawWithLabel(ctx, crewId, name, x, y, size, options = {}) {
    this.draw(ctx, crewId, x, y, size, options);

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = `${Math.max(9, Math.floor(size / 4))}px monospace`;
    ctx.fillStyle = options.labelColor || '#e2e8f0';
    ctx.fillText(name, x, y + halfSize(size) + 6);
    ctx.restore();

    function halfSize(s) { return s / 2; }
  },

  // Draw portrait with name + role labels
  drawCard(ctx, crew, x, y, size, options = {}) {
    this.draw(ctx, crew.id, x, y, size, options);
    const hs = size / 2;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    // Name
    ctx.font = `bold ${Math.max(10, Math.floor(size / 4))}px monospace`;
    ctx.fillStyle = options.labelColor || '#e2e8f0';
    ctx.fillText(crew.name, x, y + hs + 6);

    // Role
    ctx.font = `${Math.max(8, Math.floor(size / 5))}px monospace`;
    ctx.fillStyle = '#9ca3af';
    ctx.fillText(crew.role, x, y + hs + 20);

    ctx.restore();
  },
};
