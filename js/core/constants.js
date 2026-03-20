// Core game constants
const TILE_SIZE = 48;
const GRID_SIZE = 16;
const SPRITE_SIZE = 48;
const DISPLAY_SIZE = 48;

// Canvas dimensions - set dynamically by GameController
let CANVAS_W = 960;
let CANVAS_H = 600;

// Combat grid (only used during combat)
const COMBAT_W = 528;
const COMBAT_H = 480;
const GRID_COLS = Math.floor(COMBAT_W / DISPLAY_SIZE);
const GRID_ROWS = Math.floor(COMBAT_H / DISPLAY_SIZE);

// Game states
const GameState = {
  MAIN_MENU: 'main_menu',
  STARMAP: 'starmap',
  CREW_SELECT: 'crew_select',
  DIALOG: 'dialog',
  COMBAT: 'combat',
  COMBAT_RESULTS: 'combat_results',
  SETTINGS: 'settings',
  LEVEL_UP: 'level_up',
  EXPLORATION: 'exploration',
  GAME_OVER: 'game_over',
};

// Dialog states
const DialogState = {
  INACTIVE: 0,
  ACTIVE: 1,
  CHOICE_SELECTION: 2,
  TRANSITIONING: 3,
  COMPLETED: 4,
};

// Directions
const Dir = { DOWN: 0, LEFT: 1, RIGHT: 2, UP: 3 };
const DIR_NAMES = ['down', 'left', 'right', 'up'];
const DIR_DX = [0, -1, 1, 0];
const DIR_DY = [1, 0, 0, -1];

// Animation states
const State = { IDLE: 0, RUN: 1, ATTACK: 2, DIE: 3 };
const STATE_NAMES = ['idle', 'run_sword', 'attack_sword', 'die'];

// Turn states
const TURNSTATE = { ACTIVE: 0, INACTIVE: 1, DEAD: 2 };

// Animation FPS
const ANIM_FPS = 10;

// Movement
const MOVEMENT_SPEED = 2;
const MAX_MOVES_PLAYER = 2;
const MAX_MOVES_ENEMY = 2;

// Factions
const Faction = {
  NEUTRAL: 0,
  HUMAN: 1,
  KETHMORI: 2,
  SWARM: 3,
  FREE_COLONIES: 4,
  WATCHERS: 5,
};

const FACTION_NAMES = ['Neutral', 'Human Coalition', "Keth'mori", 'Swarm Collective', 'Free Colonies', 'Watchers'];
const FACTION_COLORS = ['#9ca3af', '#60a5fa', '#a78bfa', '#f87171', '#4ade80', '#facc15'];

// Exploration tile types
const ExTile = { FLOOR: 0, WALL: 1, LOOT: 2, HAZARD: 3, DOOR: 4, HEALING: 5, EXIT: 6, FOG: 7 };
