// Sprite loading and animation system
const SpriteManager = {
  sheets: {},
  manifest: null,
  loaded: false,

  async loadManifest() {
    const res = await fetch('assets/sheets/manifest.json');
    this.manifest = await res.json();
  },

  async loadAll() {
    await this.loadManifest();
    const promises = [];

    for (const [name, info] of Object.entries(this.manifest)) {
      promises.push(this.loadSheet(name));
    }

    await Promise.all(promises);
    this.loaded = true;
    console.log(`Loaded ${Object.keys(this.sheets).length} sprite sheets`);
  },

  loadSheet(name) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        this.sheets[name] = img;
        resolve();
      };
      img.onerror = () => {
        console.warn(`Failed to load sprite: ${name}`);
        resolve(); // Don't block on missing sprites
      };
      img.src = `assets/sheets/${name}.png`;
    });
  },

  getSpriteName(chrIndex, state, direction) {
    const dirName = DIR_NAMES[direction];

    if (state === State.IDLE) {
      // chr1 uses "idle", chr2+ uses "idle_sword" for sword variants
      let name = `chr${chrIndex}_idle_${dirName}`;
      if (this.sheets[name]) return name;
      // Try sword variant
      name = `chr${chrIndex}_idle_sword_${dirName}`;
      if (this.sheets[name]) return name;
      // Fallback to chr1
      name = `chr1_idle_${dirName}`;
      return name;
    }

    if (state === State.RUN) {
      let name = `chr${chrIndex}_run_sword_${dirName}`;
      if (this.sheets[name]) return name;
      return `chr1_run_sword_${dirName}`;
    }

    if (state === State.ATTACK) {
      let name = `chr${chrIndex}_attack_sword_${dirName}`;
      if (this.sheets[name]) return name;
      return `chr1_attack_sword_${dirName}`;
    }

    // Die fallback
    return `chr1_idle_${dirName}`;
  },

  getFrameCount(sheetName) {
    const info = this.manifest[sheetName];
    return info ? info.frames : 1;
  },

  drawFrame(ctx, sheetName, frameIndex, x, y, width, height) {
    const sheet = this.sheets[sheetName];
    if (!sheet) {
      // Draw placeholder
      ctx.fillStyle = '#666';
      ctx.fillRect(x, y, width || DISPLAY_SIZE, height || DISPLAY_SIZE);
      return;
    }

    const info = this.manifest[sheetName];
    const fw = info.width;
    const fh = info.height;
    const frame = Math.floor(frameIndex) % info.frames;

    ctx.drawImage(
      sheet,
      frame * fw, 0, fw, fh,
      x, y, width || DISPLAY_SIZE, height || DISPLAY_SIZE
    );
  }
};
