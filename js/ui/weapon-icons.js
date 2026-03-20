// Weapon icon loader and renderer
const WeaponIcons = {
  images: {},
  loaded: false,

  // Map weapon index to icon filename
  ICON_MAP: {
    0: 'fists',
    1: 'monoblade',
    2: 'vibroknife',
    3: 'arc_projector',
    4: 'cryo_emitter',
    5: 'riot_shield',
    6: 'deflection_gauntlet',
    7: 'powered_sledge',
    8: 'plasma_blade',
    9: 'chain_axe',
    10: 'plasma_pistol',
  },

  async loadAll() {
    const promises = [];
    for (const [id, name] of Object.entries(this.ICON_MAP)) {
      promises.push(this._loadOne(id, name));
    }
    await Promise.all(promises);
    this.loaded = true;
    console.log(`Loaded ${Object.keys(this.images).length} weapon icons`);
  },

  _loadOne(id, name) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => { this.images[id] = img; resolve(); };
      img.onerror = () => { console.warn(`Missing weapon icon: ${name}`); resolve(); };
      img.src = `assets/weapons/${name}.png`;
    });
  },

  // Draw a weapon icon centered at x, y with given height
  draw(ctx, weaponId, x, y, height = 24) {
    const img = this.images[weaponId];
    if (!img) return;

    const aspect = img.width / img.height;
    const drawW = height * aspect;
    const drawH = height;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, x - drawW / 2, y - drawH / 2, drawW, drawH);
    ctx.restore();
  },

  // Draw with a dark background panel
  drawPanel(ctx, weaponId, x, y, height = 24) {
    const img = this.images[weaponId];
    if (!img) return;

    const aspect = img.width / img.height;
    const drawW = height * aspect;
    const drawH = height;
    const pad = 4;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 15, 35, 0.8)';
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x - drawW / 2 - pad, y - drawH / 2 - pad, drawW + pad * 2, drawH + pad * 2, 3);
    ctx.fill();
    ctx.stroke();

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, x - drawW / 2, y - drawH / 2, drawW, drawH);
    ctx.restore();
  },
};
