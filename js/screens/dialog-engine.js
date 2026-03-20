// Dialog engine - loads scenes, evaluates conditions, processes effects
const DialogEngine = {
  // Persistent dialog state across scenes
  state: null,

  // Current scene data
  scene: null,
  currentNode: null,
  availableChoices: [],

  // Landing party (set by dialog-screen before scene loads)
  landingParty: [],
  _lastSkillCrewMember: null, // Crew member who attempted last skill check

  // Scene cache
  sceneCache: {},

  initState() {
    this.state = {
      flags: {},          // Boolean flags (followed_protocol, loop_awareness, etc.)
      counters: {},       // Numeric counters (torres_trust, crew_morale, etc.)
      emotions: {},       // Emotion tracking
      resources: {},      // fuel, supplies, etc.
      background: null,   // Player background (void_touched, etc.)
      loop_count: 0,
      completed_scenes: [],
    };
    this.scene = null;
    this.currentNode = null;
    this.availableChoices = [];
  },

  // Load a scene JSON file
  async loadScene(sceneId) {
    if (this.sceneCache[sceneId]) {
      this.scene = this.sceneCache[sceneId];
    } else {
      try {
        const resp = await fetch(`assets/dialogs/${sceneId}.json`);
        if (!resp.ok) throw new Error(`Scene not found: ${sceneId}`);
        this.scene = await resp.json();
        this.sceneCache[sceneId] = this.scene;
      } catch (err) {
        console.error('Failed to load scene:', sceneId, err);
        return false;
      }
    }

    // Start at first node
    if (this.scene.nodes && this.scene.nodes.length > 0) {
      this.currentNode = this.scene.nodes[0];
      this._evaluateChoices();
    }
    return true;
  },

  // Advance to a specific node by ID
  advanceToNode(nodeId) {
    if (!this.scene) return false;

    if (nodeId === 'end_scene' || nodeId === 'END') {
      this._completeScene();
      return false; // Signal scene is done
    }

    const node = this.scene.nodes.find(n => n.id === nodeId);
    if (!node) {
      console.warn('Node not found:', nodeId);
      return false;
    }

    this.currentNode = node;

    // Process node-level effects
    if (node.effects) {
      this._processEffects(node.effects);
    }

    this._evaluateChoices();
    return true;
  },

  // Advance to next node (for nodes with "next" but no choices)
  advance() {
    if (!this.currentNode) return false;

    if (this.currentNode.next) {
      return this.advanceToNode(this.currentNode.next);
    }
    // No next and no choices = scene end
    this._completeScene();
    return false;
  },

  // Select a choice by index
  selectChoice(index) {
    if (index < 0 || index >= this.availableChoices.length) return false;

    const choice = this.availableChoices[index];

    // Process choice effects
    if (choice.effects) {
      this._processEffects(choice.effects);
    }

    // Handle skill check
    let skillResult = null;
    if (choice.skill_check) {
      skillResult = this._resolveSkillCheck(choice.skill_check);
      this._setCounter('last_skill_check_result', skillResult.success ? 1 : 0);
      this._setCounter('last_skill_roll', skillResult.roll);
    }

    // Advance to next node, handling skill check branching
    if (choice.next) {
      // If skill check failed, look for a fail variant of the target node
      if (skillResult && !skillResult.success) {
        const failNodeId = choice.next.replace('_success', '_fail');
        const failNode = this.scene.nodes.find(n => n.id === failNodeId);
        if (failNode && failNodeId !== choice.next) {
          return this.advanceToNode(failNodeId);
        }
      }
      return this.advanceToNode(choice.next);
    }
    return false;
  },

  // Get filtered choices for current node
  _evaluateChoices() {
    this.availableChoices = [];
    if (!this.currentNode || !this.currentNode.choices) return;

    for (const choice of this.currentNode.choices) {
      if (this._evaluateConditions(choice.conditions)) {
        this.availableChoices.push(choice);
      }
    }
  },

  // --- Condition Evaluation ---

  _evaluateConditions(conditions) {
    if (!conditions) return true;

    for (const [key, value] of Object.entries(conditions)) {
      switch (key) {
        case 'background':
          if (this.state.background !== value) return false;
          break;
        case 'loop_count':
          if (!this._checkComparison(this.state.loop_count, value)) return false;
          break;
        case 'intel':
        case 'crew_morale':
        case 'torres_trust':
        case 'chen_trust':
        case 'chen_fear':
        case 'void_awareness':
          if (!this._checkComparison(this._getCounter(key), value)) return false;
          break;
        case 'emotions':
          if (!this._checkEmotions(value)) return false;
          break;
        case 'resources':
          if (!this._checkResources(value)) return false;
          break;
        case 'remembered_event':
        case 'remembered_death':
          if (!this.state.flags[key]) return false;
          break;
        case 'crew_in_party': {
          const required = Array.isArray(value) ? value : [value];
          const partyIds = (this.landingParty || []).map(m => m.id);
          if (!required.every(id => partyIds.includes(id))) return false;
          break;
        }
        case 'skill_check_result': {
          const lastResult = this._getCounter('last_skill_check_result');
          if (value === 'success' && lastResult !== 1) return false;
          if (value === 'failure' && lastResult !== 0) return false;
          break;
        }
        case 'has_flag':
          if (!this.state.flags[value]) return false;
          break;
        case 'not_flag':
          if (this.state.flags[value]) return false;
          break;
        case 'counter_gte':
          for (const [k, v] of Object.entries(value)) {
            if ((this._getCounter(k) || 0) < v) return false;
          }
          break;
        case 'counter_lte':
          for (const [k, v] of Object.entries(value)) {
            if ((this._getCounter(k) || 0) > v) return false;
          }
          break;
        default:
          // Generic flag/counter check
          if (typeof value === 'boolean') {
            if (!!this.state.flags[key] !== value) return false;
          } else if (typeof value === 'string') {
            if (!this._checkComparison(this._getCounter(key), value)) return false;
          }
          break;
      }
    }
    return true;
  },

  _checkComparison(actual, expected) {
    if (typeof expected === 'number') return actual >= expected;
    if (typeof expected === 'string') {
      const match = expected.match(/^([<>=!]+)(\d+)$/);
      if (match) {
        const op = match[1];
        const val = parseInt(match[2]);
        switch (op) {
          case '>': return actual > val;
          case '>=': return actual >= val;
          case '<': return actual < val;
          case '<=': return actual <= val;
          case '==': return actual === val;
          case '!=': return actual !== val;
        }
      }
      // Try plain number
      const num = parseInt(expected);
      if (!isNaN(num)) return actual >= num;
    }
    return true;
  },

  _checkEmotions(emotionConditions) {
    for (const [emotion, value] of Object.entries(emotionConditions)) {
      if (!this._checkComparison(this.state.emotions[emotion] || 0, value)) return false;
    }
    return true;
  },

  _checkResources(resourceConditions) {
    for (const [resource, value] of Object.entries(resourceConditions)) {
      if (!this._checkComparison(this.state.resources[resource] || 0, value)) return false;
    }
    return true;
  },

  // --- Effect Processing ---

  _processEffects(effects) {
    if (!effects) return;

    // set_flag: "flag_name" or ["flag1", "flag2"]
    if (effects.set_flag) {
      const flags = Array.isArray(effects.set_flag) ? effects.set_flag : [effects.set_flag];
      for (const f of flags) this.state.flags[f] = true;
    }

    // set_counter: {"key": value}
    if (effects.set_counter) {
      for (const [key, value] of Object.entries(effects.set_counter)) {
        this._setCounter(key, value);
      }
    }

    if (effects.set) {
      for (const [key, value] of Object.entries(effects.set)) {
        if (typeof value === 'boolean') {
          this.state.flags[key] = value;
        } else {
          this._setCounter(key, value);
        }
      }
    }

    if (effects.inc) {
      for (const [key, value] of Object.entries(effects.inc)) {
        this._setCounter(key, this._getCounter(key) + value);
      }
    }

    if (effects.dec) {
      for (const [key, value] of Object.entries(effects.dec)) {
        this._setCounter(key, this._getCounter(key) - value);
      }
    }

    if (effects.effect_chance) {
      const ec = effects.effect_chance;
      if (Math.random() < ec.probability) {
        this.state.flags[ec.effect] = true;
      }
    }

    if (effects.effect_delayed || effects.delayed_effect) {
      const ed = effects.effect_delayed || effects.delayed_effect;
      this.state.flags[`delayed_${ed.type || ed.effect}`] = ed.turns || 1;
    }

    if (effects.scaling_effect) {
      const se = effects.scaling_effect;
      const current = this._getCounter(se.base_stat || 'scaling');
      this._setCounter(se.base_stat || 'scaling', current + (se.scale_factor || 1));
    }
  },

  // --- Skill Checks ---

  _resolveSkillCheck(skillCheck) {
    // Roll d20 + modifier vs difficulty
    const roll = Math.floor(Math.random() * 20) + 1;
    let modifier = 0;

    // Get modifier from skill type
    const type = skillCheck.type || '';
    const types = type.split('+');

    for (const t of types) {
      switch (t.trim()) {
        case 'intelligence':
        case 'engineering':
        case 'computer_science':
        case 'science':
        case 'lore':
          modifier += this._getAbilityMod('intelligence');
          break;
        case 'deception':
        case 'diplomacy':
        case 'leadership':
          modifier += this._getAbilityMod('charisma');
          break;
        case 'willpower':
        case 'perception':
        case 'survival':
        case 'medicine':
          modifier += this._getAbilityMod('wisdom');
          break;
        case 'athletics':
        case 'combat':
          modifier += this._getAbilityMod('strength');
          break;
        case 'stealth':
        case 'piloting':
          modifier += this._getAbilityMod('dexterity');
          break;
        case 'group_check':
          // Average of all party members' best stats
          if (this.landingParty && this.landingParty.length > 0) {
            let sum = 0;
            for (const m of this.landingParty) {
              const best = Math.max(m.strength || 10, m.dexterity || 10, m.intelligence || 10, m.wisdom || 10, m.charisma || 10);
              sum += Math.floor((best - 10) / 2);
            }
            modifier += Math.floor(sum / this.landingParty.length);
          }
          break;
        case 'void_touched':
          modifier += this.state.background === 'void_touched' ? 4 : 0;
          break;
        default:
          modifier += this._getCounter(t.trim());
          break;
      }
    }

    // Group modifiers from skill check data
    if (skillCheck.group_modifiers) {
      for (const gm of skillCheck.group_modifiers) {
        if (this._evaluateConditions(gm.conditions)) {
          modifier += gm.bonus || 0;
        }
      }
    }

    // Intel bonus
    const intel = (this.state.resources?.intel || 0);
    const intelBonus = intel >= 6 ? 2 : intel >= 3 ? 1 : 0;
    modifier += intelBonus;

    // Loop memory bonus: +1 per 5 loops (max +3)
    const loopBonus = Math.min(3, Math.floor((this.state.loop_count || 0) / 5));
    modifier += loopBonus;

    const total = roll + modifier;
    const dc = skillCheck.difficulty || 10;
    const success = total >= dc;
    const crewName = this._lastSkillCrewMember ? this._lastSkillCrewMember.name : null;

    return { roll, modifier, total, dc, success, crewName };
  },

  _getAbilityMod(ability) {
    // Map ability names to crew stat properties
    const abilityMap = {
      strength: 'strength', athletics: 'strength',
      dexterity: 'dexterity', stealth: 'dexterity',
      constitution: 'constitution',
      intelligence: 'intelligence', engineering: 'intelligence',
      wisdom: 'wisdom', perception: 'wisdom', willpower: 'wisdom',
      charisma: 'charisma', deception: 'charisma', diplomacy: 'charisma', leadership: 'charisma',
    };

    const stat = abilityMap[ability] || 'intelligence';

    // Find crew member with highest relevant modifier in the landing party
    if (this.landingParty && this.landingParty.length > 0) {
      let bestMod = -5;
      let bestCrew = null;
      for (const m of this.landingParty) {
        const val = m[stat] || 10;
        const mod = Math.floor((val - 10) / 2);
        // Add proficiency bonus from level
        const proficiency = Math.floor((m.level || 1) / 2) + 1;
        const total = mod + proficiency;
        if (total > bestMod) {
          bestMod = total;
          bestCrew = m;
        }
      }
      if (bestCrew) {
        this._lastSkillCrewMember = bestCrew;
        return bestMod;
      }
    }

    // Fallback if no landing party
    this._lastSkillCrewMember = null;
    return 2;
  },

  // --- Counter/Flag Helpers ---

  _getCounter(key) {
    return this.state.counters[key] || 0;
  },

  _setCounter(key, value) {
    this.state.counters[key] = value;
  },

  // --- Scene Completion ---

  _completeScene() {
    if (this.scene) {
      const sceneId = this.scene.id;
      if (!this.state.completed_scenes.includes(sceneId)) {
        this.state.completed_scenes.push(sceneId);
      }

      // Set progression flag based on scene
      this._setProgressionFlags(sceneId);
    }
    this.currentNode = null;
    this.availableChoices = [];
  },

  _setProgressionFlags(sceneId) {
    // Map scene completions to star map progression flags
    const progressionMap = {
      'scene_001_prometheus_discovery': 'prometheus_explored',
      'scene_002_keth_mori_threshold': 'kethmori_contact',
      'scene_003_pirate_ambush': 'pirate_encounter',
      'scene_004_alien_glyphs': 'ancient_ruins_explored',
      'scene_005_watchers_blockade': 'watcher_station_accessed',
      'scene_006_loop_discovery': 'loop_discovery',
    };

    const flag = progressionMap[sceneId];
    if (flag) {
      this.state.flags[flag] = true;
    }
  },

  // --- Serialization ---

  serialize() {
    return JSON.parse(JSON.stringify(this.state));
  },

  deserialize(data) {
    this.state = data;
  },
};
