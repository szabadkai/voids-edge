// Save/load system using localStorage
const SaveSystem = {
  SAVE_PREFIX: 'voids_edge_save_',
  META_KEY: 'voids_edge_meta',
  SAVE_VERSION: 1,

  hasSaveData(slot) {
    return localStorage.getItem(this.SAVE_PREFIX + slot) !== null;
  },

  hasAnySave() {
    for (let i = 1; i <= 3; i++) {
      if (this.hasSaveData(i)) return true;
    }
    return false;
  },

  save(slot) {
    const data = {
      save_version: this.SAVE_VERSION,
      save_time: Date.now(),
      crew_roster: CrewRoster.serialize(),
      star_map_state: StarMap ? StarMap.serialize() : null,
      dialog_state: DialogEngine ? DialogEngine.serialize() : null,
      inventory: typeof Inventory !== 'undefined' ? Inventory.serialize() : null,
      loop_count: this.getLoopCount(),
    };
    localStorage.setItem(this.SAVE_PREFIX + slot, JSON.stringify(data));
    console.log(`Game saved to slot ${slot}`);
  },

  load(slot) {
    const raw = localStorage.getItem(this.SAVE_PREFIX + slot);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (e) {
      console.error('Failed to parse save data:', e);
      return null;
    }
  },

  // Loop count persists across all saves (metaprogression)
  getLoopCount() {
    const meta = this._getMeta();
    return meta.loop_count || 0;
  },

  incrementLoopCount() {
    const meta = this._getMeta();
    meta.loop_count = (meta.loop_count || 0) + 1;
    this._setMeta(meta);
    return meta.loop_count;
  },

  getCompletedScenes() {
    const meta = this._getMeta();
    return meta.completed_scenes || [];
  },

  addCompletedScene(sceneId) {
    const meta = this._getMeta();
    if (!meta.completed_scenes) meta.completed_scenes = [];
    if (!meta.completed_scenes.includes(sceneId)) {
      meta.completed_scenes.push(sceneId);
    }
    this._setMeta(meta);
  },

  _getMeta() {
    const raw = localStorage.getItem(this.META_KEY);
    if (!raw) return {};
    try { return JSON.parse(raw); } catch { return {}; }
  },

  _setMeta(meta) {
    localStorage.setItem(this.META_KEY, JSON.stringify(meta));
  }
};
