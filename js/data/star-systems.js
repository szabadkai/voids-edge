// Star system definitions - ported from starmap_system.gml
const StarSystemData = [
  {
    id: 'system_001', name: 'Sol Approach', type: 'Deep Space',
    x: 0.15, y: 0.45, // Normalized 0-1 positions
    sceneId: 'scene_001_prometheus_discovery', threat: 1,
    faction: Faction.HUMAN, unlockHint: 'Starting location',
    connections: ['system_002', 'system_003'],
  },
  {
    id: 'system_002', name: "Keth'mori Threshold", type: 'Boundary Space',
    x: 0.30, y: 0.30,
    sceneId: 'scene_002_keth_mori_threshold', threat: 2,
    faction: Faction.KETHMORI, unlockHint: 'Complete Sol Approach',
    connections: ['system_001', 'system_004', 'system_005'],
  },
  {
    id: 'system_003', name: 'Pirate Sector', type: 'Contested Zone',
    x: 0.30, y: 0.65,
    sceneId: 'scene_003_pirate_ambush', threat: 3,
    faction: Faction.FREE_COLONIES, unlockHint: 'Complete Sol Approach',
    connections: ['system_001', 'system_009'],
  },
  {
    id: 'system_004', name: 'Ancient Ruins', type: 'Archaeological Site',
    x: 0.50, y: 0.20,
    sceneId: 'scene_004_alien_glyphs', threat: 2,
    faction: Faction.KETHMORI, unlockHint: 'Explore Keth\'mori space',
    connections: ['system_002', 'system_006'],
  },
  {
    id: 'system_005', name: 'Watcher Station', type: 'Observation Post',
    x: 0.50, y: 0.50,
    sceneId: 'scene_005_watchers_blockade', threat: 4,
    faction: Faction.WATCHERS, unlockHint: 'Explore Keth\'mori space',
    connections: ['system_002', 'system_006', 'system_007'],
  },
  {
    id: 'system_006', name: 'Loop Nexus', type: 'Anomaly',
    x: 0.65, y: 0.35,
    sceneId: 'scene_006_loop_discovery', threat: 5,
    faction: Faction.NEUTRAL, unlockHint: 'Discover the anomaly',
    connections: ['system_004', 'system_005', 'system_008', 'system_010'],
  },
  {
    id: 'system_007', name: 'Crystal Fields', type: 'Resource Zone',
    x: 0.65, y: 0.65,
    sceneId: 'scene_007_crystal_guardian', threat: 3,
    faction: Faction.NEUTRAL, unlockHint: 'Explore Watcher territory',
    connections: ['system_005', 'system_009'],
  },
  {
    id: 'system_008', name: 'Earth Command', type: 'Military Base',
    x: 0.82, y: 0.25,
    sceneId: 'scene_008_earth_debrief_victory', threat: 2,
    faction: Faction.HUMAN, unlockHint: 'Reach the Loop Nexus',
    connections: ['system_006', 'system_010'],
  },
  {
    id: 'system_009', name: 'Broken Worlds', type: 'Devastated System',
    x: 0.50, y: 0.80,
    sceneId: 'scene_015_derelict_satellite', threat: 4,
    faction: Faction.SWARM, unlockHint: 'Explore the frontier',
    connections: ['system_003', 'system_007', 'system_010'],
  },
  {
    id: 'system_010', name: 'Final Gateway', type: 'Terminus',
    x: 0.88, y: 0.55,
    sceneId: 'scene_035_retribution_echoes', threat: 5,
    faction: Faction.NEUTRAL, unlockHint: 'Converge all paths',
    connections: ['system_006', 'system_008', 'system_009'],
  },
];

// Progression rules: which dialog flags unlock which systems
const StarProgressionRules = {
  'prometheus_explored': ['system_002', 'system_003'],
  'kethmori_contact': ['system_004', 'system_005'],
  'pirate_encounter': ['system_009'],
  'ancient_ruins_explored': ['system_006'],
  'watcher_station_accessed': ['system_006', 'system_007'],
  'loop_discovery': ['system_008', 'system_010'],
};
