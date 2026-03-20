// Audio manager - handles music and SFX with volume controls
const AudioManager = {
  music: {},        // { name: HTMLAudioElement }
  sfx: {},          // { name: HTMLAudioElement }
  currentMusic: null,
  currentMusicName: null,
  musicVolume: 0.5,
  sfxVolume: 0.7,
  masterVolume: 0.8,
  muted: false,

  // Track definitions
  MUSIC_TRACKS: {
    main_theme: 'assets/audio/music/observing_the_star.ogg',
  },

  SFX_TRACKS: {
    menu_beep:     'assets/audio/sfx/menu_beep.mp3',
    menu_select:   'assets/audio/sfx/menu_select.mp3',
    menu_error:    'assets/audio/sfx/menu_error.mp3',
    beep:          'assets/audio/sfx/beep.mp3',
    block:         'assets/audio/sfx/block.mp3',
    gun_shot:      'assets/audio/sfx/gun_shot.mp3',
    gun_critical:  'assets/audio/sfx/gun_critical_hit.mp3',
    sword_swoosh:  'assets/audio/sfx/sword_swoosh.mp3',
    sword_critical:'assets/audio/sfx/sword_critical.mp3',
  },

  init() {
    // Load saved preferences
    this._loadPrefs();

    // Pre-create audio elements for music
    for (const [name, src] of Object.entries(this.MUSIC_TRACKS)) {
      const audio = new Audio();
      audio.src = src;
      audio.loop = true;
      audio.preload = 'auto';
      this.music[name] = audio;
    }

    // Pre-create audio elements for SFX
    for (const [name, src] of Object.entries(this.SFX_TRACKS)) {
      const audio = new Audio();
      audio.src = src;
      audio.preload = 'auto';
      this.sfx[name] = audio;
    }

    this._applyVolumes();
    console.log('AudioManager initialized');
  },

  // Play a music track (crossfade if something already playing)
  playMusic(name) {
    if (this.currentMusicName === name) return;

    // Stop current
    if (this.currentMusic) {
      this.currentMusic.pause();
      this.currentMusic.currentTime = 0;
    }

    const track = this.music[name];
    if (!track) {
      console.warn(`Music track not found: ${name}`);
      return;
    }

    track.volume = this._effectiveMusicVolume();
    track.currentTime = 0;
    track.play().catch(() => {
      // Autoplay blocked - will retry on user interaction
      this._pendingMusic = name;
    });

    this.currentMusic = track;
    this.currentMusicName = name;
  },

  stopMusic() {
    if (this.currentMusic) {
      this.currentMusic.pause();
      this.currentMusic.currentTime = 0;
      this.currentMusic = null;
      this.currentMusicName = null;
    }
  },

  pauseMusic() {
    if (this.currentMusic) this.currentMusic.pause();
  },

  resumeMusic() {
    if (this.currentMusic && this.currentMusic.paused) {
      this.currentMusic.play().catch(() => {});
    }
  },

  // Play a sound effect (can overlap)
  playSFX(name) {
    const template = this.sfx[name];
    if (!template) return;

    // Clone so overlapping plays work
    const sound = template.cloneNode();
    sound.volume = this._effectiveSFXVolume();
    sound.play().catch(() => {});
  },

  // Volume setters
  setMasterVolume(v) {
    this.masterVolume = Math.max(0, Math.min(1, v));
    this._applyVolumes();
    this._savePrefs();
  },

  setMusicVolume(v) {
    this.musicVolume = Math.max(0, Math.min(1, v));
    this._applyVolumes();
    this._savePrefs();
  },

  setSFXVolume(v) {
    this.sfxVolume = Math.max(0, Math.min(1, v));
    this._applyVolumes();
    this._savePrefs();
  },

  toggleMute() {
    this.muted = !this.muted;
    this._applyVolumes();
    this._savePrefs();
    return this.muted;
  },

  _effectiveMusicVolume() {
    return this.muted ? 0 : this.masterVolume * this.musicVolume;
  },

  _effectiveSFXVolume() {
    return this.muted ? 0 : this.masterVolume * this.sfxVolume;
  },

  _applyVolumes() {
    if (this.currentMusic) {
      this.currentMusic.volume = this._effectiveMusicVolume();
    }
  },

  // Try to resume music after user interaction (autoplay policy)
  tryResumePending() {
    if (this._pendingMusic) {
      this.playMusic(this._pendingMusic);
      this._pendingMusic = null;
    }
  },

  _savePrefs() {
    try {
      localStorage.setItem('voids_edge_audio', JSON.stringify({
        masterVolume: this.masterVolume,
        musicVolume: this.musicVolume,
        sfxVolume: this.sfxVolume,
        muted: this.muted,
      }));
    } catch (e) { /* ignore */ }
  },

  _loadPrefs() {
    try {
      const data = localStorage.getItem('voids_edge_audio');
      if (data) {
        const prefs = JSON.parse(data);
        this.masterVolume = prefs.masterVolume ?? 0.8;
        this.musicVolume = prefs.musicVolume ?? 0.5;
        this.sfxVolume = prefs.sfxVolume ?? 0.7;
        this.muted = prefs.muted ?? false;
      }
    } catch (e) { /* ignore */ }
  },
};
