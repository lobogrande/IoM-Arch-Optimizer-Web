import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { get, set, del } from 'idb-keyval';
import { EXTERNAL_UI_GROUPS, ASC1_LOCKED_UPGS, ASC2_LOCKED_UPGS, enforceAllUpgradeCaps, enforceUpgradeCap } from './game_data';

// Custom IndexedDB storage engine to bypass the 5MB localStorage limit
const idbStorage = {
  getItem: async (name) => {
    return (await get(name)) || null;
  },
  setItem: async (name, value) => {
    await set(name, value);
  },
  removeItem: async (name) => {
    await del(name);
  },
};

// Helper to reliably detect mobile devices via UserAgent or Touch + Screen Size
const isMobileDevice = () => {
  if (typeof window === 'undefined') return false;
  const isTouch = navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
  const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  return isMobileUA || (isTouch && window.innerWidth <= 768);
};

// Ascension 1 unlocks at Obelisk 66, so an Asc1 workspace has cleared at least Obelisk 66.
const OBELISK_ROW = 28;
const ASC1_MIN_OBELISK = 66;

const withAscensionObelisk = (data) => {
  if (!data || !data.asc1_unlocked) return data;
  const ext = data.external_levels || {};
  if ((parseInt(ext[OBELISK_ROW]) || 0) >= ASC1_MIN_OBELISK) return data;
  return { ...data, external_levels: { ...ext, [OBELISK_ROW]: ASC1_MIN_OBELISK } };
};

const getWorkspaceSnapshot = (state) => ({
  asc1_unlocked: state.asc1_unlocked,
  asc2_unlocked: state.asc2_unlocked,
  arch_level: state.arch_level,
  current_max_floor: state.current_max_floor,
  starting_speed_pool: state.starting_speed_pool,
  geoduck_unlocked: state.geoduck_unlocked,
  hades_unlocked: state.hades_unlocked,
  arch_ability_infernal_bonus: state.arch_ability_infernal_bonus,
  total_infernal_cards: state.total_infernal_cards,
  base_stats: { ...state.base_stats },
  upgrade_levels: { ...state.upgrade_levels },
  external_levels: { ...state.external_levels },
  cards: { ...state.cards },
  card_progress: { ...state.card_progress },
  frags: { ...state.frags }
});

const useStore = create(
  persist(
    (set) => ({
      // Global Settings
  theme: 'dark',
  hideMaxed: false,
  useGridLayout: false,
  activeTab: 'welcome',
  activeSubTab: 'stats',
  simActiveSubTab: 'optimizer',
  simResTab: 'build',
  simDataTab: 'performance',
  sandboxMinHits: 1,
  sandboxShowUnreachable: false,
  sandboxShowCrits: false,
  sandboxBlockFilters: [ ],
  
  // Profiles System
  profiles: [ ],
  activeProfileId: null,

  asc1_unlocked: true,
  asc2_unlocked: false,
  arch_level: 45,
  current_max_floor: 40,
  starting_speed_pool: 0,
  geoduck_unlocked: false,
  hades_unlocked: false,
  
  // Base Stats
  base_stats: {
    Str: 0, Agi: 0, Per: 0, Int: 0, Luck: 0, Div: 0, Corr: 0
  },
  
  // Upgrades & Cards
  upgrade_levels: {},
  external_levels: { [OBELISK_ROW]: ASC1_MIN_OBELISK },
  cards: {},
  card_progress: {},
  frags: { com: 0, rare: 0, epic: 0, leg: 0, myth: 0, div: 0 },
  arch_ability_infernal_bonus: "0",
  total_infernal_cards: 0,

  // Stores the live output from Pyodide (damage, crit_chance, etc.)
  calculated_stats: {},
  compendium_target_floor: null,
  opt_results: null,
  run_history: [ ],
  synth_history: [ ],
  synthesis_result: null,
  
  // Duel State
  duelStatsA: { Str: 0, Agi: 0, Per: 0, Int: 0, Luck: 0, Div: 0, Corr: 0 },
  duelStatsB: { Str: 0, Agi: 0, Per: 0, Int: 0, Luck: 0, Div: 0, Corr: 0 },

  // Sandbox State
  sandbox_stats: { Str: 0, Agi: 0, Per: 0, Int: 0, Luck: 0, Div: 0, Corr: 0 },
  sandbox_floor: 100,
  sandbox_calculated_stats: null,
  sandbox_baseline: null,
  sandbox_baseline_stats: null,

  // Simulation Tab State Persistence
  optGoal: "Max Floor Push",
  targetFrag: 0,
  targetBlock: "myth3",
  timeLimit: 60,
  lockedStats: { },
  simsPerSec: 15,
  cpuProfile: isMobileDevice() ? 'eco' : 'balanced',
  forecaster_simPrecision: 100,
  roi_precision: 15,

  // Deterministic RNG seed for testing/validation. null = entropy (default Monte
  // Carlo behavior). Set to an integer to seed Python's Mersenne Twister so runs
  // reproduce exactly — used to compare current Python output against a future
  // JS-ported combat kernel. Toggle via devtools: useStore.setState({ debugRngSeed: 42 })
  debugRngSeed: null,
  setDebugRngSeed: (seed) => set({ debugRngSeed: seed }),

  // Dev-only toggle: when true, the engine worker routes the inner combat
  // micro-tick through public/combat_kernel.js instead of the Python implementation.
  // Off by default. Same use-pattern as debugRngSeed — set from devtools.
  useJsKernel: false,
  setUseJsKernel: (v) => set({ useJsKernel: !!v }),

  // Dev-only toggle: when true, the engine worker routes the ENTIRE simulation
  // through the Rust-compiled WASM module (public/engine.wasm) instead of
  // Pyodide. Off by default. Takes precedence over useJsKernel — when both
  // are set, WASM wins (it's the more complete replacement).
  useWasmEngine: false,
  numOptimizerRuns: 1,
  setUseWasmEngine: (v) => set({ useWasmEngine: !!v }),
  setNumOptimizerRuns: (v) => set({ numOptimizerRuns: Math.max(1, Math.min(10, parseInt(v) || 1)) }),

  // Ephemeral Tour State
  tourActive: false,
  activeTourId: null,
  tourStepIndex: 0,

  pathfinder_data: null,

  // Actions (Equivalent to updating st.session_state)
  setPathfinderData: (data) => set({ pathfinder_data: data }),
  setSetting: (key, value) => set((state) => {
    let updates = { [key]: value };

    // --- TYPE COERCION & VALIDATION ---
    // Numeric fields: parse and clamp to minimum
    if (key === 'arch_level') {
      const num = parseInt(value);
      updates[key] = isNaN(num) ? 1 : Math.max(1, num);
    }
    
    if (key === 'current_max_floor') {
      const num = parseInt(value);
      updates[key] = isNaN(num) ? 1 : Math.max(1, num);
    }
    
    if (key === 'starting_speed_pool') {
      const num = parseInt(value);
      updates[key] = isNaN(num) ? 0 : Math.max(0, num);
    }
    
    // Boolean fields: ensure boolean type
    if (['asc1_unlocked', 'asc2_unlocked', 'geoduck_unlocked', 'hades_unlocked'].includes(key)) {
      updates[key] = Boolean(value);
    }

    // --- ENFORCE SANITIZATION FOR ASCENSION 2 ---
    if (key === 'asc2_unlocked' && value === false) {
      updates.base_stats = { ...state.base_stats, Corr: 0 };
      updates.sandbox_stats = { ...state.sandbox_stats, Corr: 0 };
      if (state.duelStatsA) updates.duelStatsA = { ...state.duelStatsA, Corr: 0 };
      if (state.duelStatsB) updates.duelStatsB = { ...state.duelStatsB, Corr: 0 };
      
      const newCards = { ...state.cards };
      Object.keys(newCards).forEach(c => {
        if (c.endsWith('4')) newCards[c] = 0;
      });
      updates.cards = newCards;

      const newUpgs = { ...state.upgrade_levels };
      ASC2_LOCKED_UPGS.forEach(id => newUpgs[id] = 0);
      updates.upgrade_levels = newUpgs;
    }

    if (key === 'asc1_unlocked' && value) {
      updates.external_levels = withAscensionObelisk({ asc1_unlocked: true, external_levels: state.external_levels }).external_levels;
    }

    // --- ENFORCE SANITIZATION FOR ASCENSION 1 ---
    if (key === 'asc1_unlocked' && value === false) {
      updates.asc2_unlocked = false; // Cascading lock
      updates.base_stats = { ...state.base_stats, Div: 0, Corr: 0 };
      updates.sandbox_stats = { ...state.sandbox_stats, Div: 0, Corr: 0 };
      if (state.duelStatsA) updates.duelStatsA = { ...state.duelStatsA, Div: 0, Corr: 0 };
      if (state.duelStatsB) updates.duelStatsB = { ...state.duelStatsB, Div: 0, Corr: 0 };
      
      const newCards = { ...state.cards };
      Object.keys(newCards).forEach(c => {
        if (c.startsWith('div') || c.endsWith('4')) newCards[c] = 0;
      });
      updates.cards = newCards;

      const newUpgs = { ...state.upgrade_levels };
      ASC1_LOCKED_UPGS.forEach(id => newUpgs[id] = 0);
      ASC2_LOCKED_UPGS.forEach(id => newUpgs[id] = 0);
      updates.upgrade_levels = newUpgs;
    }

    return updates;
  }),
  setBaseStat: (stat, value) => set((state) => ({
    base_stats: { ...state.base_stats, [stat]: value === '' ? '' : (parseInt(value) || 0) }
  })),
  setBaseStats: (newStats) => set((state) => ({
    base_stats: { ...state.base_stats, ...newStats }
  })),
  setUpgradeLevel: (id, value) => set((state) => {
    const numValue = value === '' ? '' : (parseInt(value) || 0);
    const enforcedValue = numValue === '' ? '' : enforceUpgradeCap(parseInt(id), numValue, state.arch_level);
    return {
      upgrade_levels: { ...state.upgrade_levels, [id]: enforcedValue }
    };
  }),
  setCardLevel: (id, value) => set((state) => {
    const oldValue = state.cards[id] || 0;
    const newValue = value === '' ? 0 : (parseInt(value) || 0);
    
    // Auto-adjust total_infernal_cards when upgrading to/from Infernal (tier 4)
    let newTotalInfernal = state.total_infernal_cards || 0;
    const wasInfernal = oldValue === 4;
    const isInfernal = newValue === 4;
    
    if (!wasInfernal && isInfernal) {
      // Upgraded to Infernal
      newTotalInfernal = newTotalInfernal + 1;
    } else if (wasInfernal && !isInfernal) {
      // Downgraded from Infernal
      newTotalInfernal = Math.max(0, newTotalInfernal - 1);
    }
    
    return {
      cards: { ...state.cards, [id]: newValue },
      total_infernal_cards: newTotalInfernal
    };
  }),
  setExternalGroup: (rows, value) => set((state) => {
    const newExt = { ...state.external_levels };
    rows.forEach(r => newExt[r] = value === '' ? '' : (parseInt(value) || 0));
    return { external_levels: newExt };
  }),
  setCalculatedStats: (stats) => set({ calculated_stats: stats }),
  setCompendiumTargetFloor: (val) => set({ compendium_target_floor: parseInt(val) || 1 }),
  setOptResults: (res) => set({ opt_results: res }),
  addRunHistory: (run) => set((state) => ({ run_history:[ ...state.run_history, run ] })),
  setSimsState: (key, val) => set({ [key]: val }),
  setSandboxStat: (stat, value) => set((state) => ({ sandbox_stats: { ...state.sandbox_stats, [stat]: value === '' ? '' : (parseInt(value) || 0) } })),
  setSandboxStats: (newStats) => set((state) => ({ sandbox_stats: { ...state.sandbox_stats, ...newStats } })),
  setSandboxCalculatedStats: (stats) => set({ sandbox_calculated_stats: stats }),
  setSandboxBaseline: (data, stats) => set({ sandbox_baseline: data, sandbox_baseline_stats: stats || null }),
  toggleTheme: () => set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' })),
  
  // Profiles Actions
  createProfile: (name) => set((state) => {
    const newId = 'prof_' + Date.now();
    return {
      profiles:[ ...state.profiles, { id: newId, name, data: getWorkspaceSnapshot(state) } ],
      activeProfileId: newId
    };
  }),
  saveToProfile: (id) => set((state) => ({
    profiles: state.profiles.map(p => p.id === id ? { ...p, data: getWorkspaceSnapshot(state) } : p)
  })),
  loadProfile: (id) => set((state) => {
    const prof = state.profiles.find(p => p.id === id);
    if (!prof) return { };
    return { ...withAscensionObelisk(prof.data), activeProfileId: id }; // Dumps snapshot back into the workspace
  }),
  renameProfile: (id, newName) => set((state) => ({
    profiles: state.profiles.map(p => p.id === id ? { ...p, name: newName } : p)
  })),
  deleteProfile: (id) => set((state) => {
    const newProfiles = state.profiles.filter(p => p.id !== id);
    return {
      profiles: newProfiles,
      activeProfileId: state.activeProfileId === id ? (newProfiles.length > 0 ? newProfiles[0].id : null) : state.activeProfileId
    };
  }),

  setHideMaxed: (val) => set({ hideMaxed: val }),
  setUseGridLayout: (val) => set({ useGridLayout: val }),
  setActiveTab: (val) => set({ activeTab: val }),
  setActiveSubTab: (val) => set({ activeSubTab: val }),
  setSimActiveSubTab: (val) => set({ simActiveSubTab: val }),
  setSimResTab: (val) => set({ simResTab: val }),
  setSimDataTab: (val) => set({ simDataTab: val }),
  setSandboxMinHits: (val) => set({ sandboxMinHits: val }),
  setSandboxShowUnreachable: (val) => set({ sandboxShowUnreachable: val }),
  setSandboxShowCrits: (val) => set({ sandboxShowCrits: val }),
  setSandboxBlockFilters: (val) => set({ sandboxBlockFilters: val }),

  // Tour Actions
  startTour: (id) => set({ tourActive: true, activeTourId: id, tourStepIndex: 0 }),
  stopTour: () => set({ tourActive: false, activeTourId: null, tourStepIndex: 0 }),
  setTourStepIndex: (index) => set({ tourStepIndex: index }),

  saveRoiToCurrentRun: (context, category, data) => set((state) => {
    if (!state.opt_results) return state;
    // Bind a unique ID so we can flawlessly find it in the history arrays
    const targetId = state.opt_results.run_id || Date.now();
    const newOptResults = { ...state.opt_results, run_id: targetId, [category]: data };
    const newState = { opt_results: newOptResults };

    if (context === 'optimizer') {
      newState.run_history = state.run_history.map(r => {
        const restOpt = r._restore_state?.opt_results || (r._restore_state?.best_final ? r._restore_state : null);
        if (restOpt && (restOpt.run_id === targetId || restOpt === state.opt_results)) {
          if (r._restore_state.opt_results) {
            return { ...r, _restore_state: { ...r._restore_state, opt_results: { ...r._restore_state.opt_results, run_id: targetId, [category]: data } } };
          } else {
            return { ...r, _restore_state: { ...r._restore_state, run_id: targetId, [category]: data } };
          }
        }
        return r;
      });
    } else {
      newState.synth_history = state.synth_history.map(r => {
        const restOpt = r._restore_state?.opt_results;
        if (restOpt && (restOpt.run_id === targetId || restOpt === state.opt_results)) {
          return { ...r, _restore_state: { ...r._restore_state, opt_results: { ...r._restore_state.opt_results, run_id: targetId, [category]: data } } };
        }
        return r;
      });
    }
    return newState;
  }),
  
  // Wipe all data to default baseline
  resetState: () => set((_state) => {
    const defaultExt = { };
    EXTERNAL_UI_GROUPS.forEach(g => {
      if (g.ui_type === 'pet' || g.id === 'founder') {
        defaultExt[ g.rows[ 0 ] ] = -1;
      }
    });

    return {
      asc1_unlocked: false,
      asc2_unlocked: false,
      arch_level: 1,
      current_max_floor: 1,
      starting_speed_pool: 0,
      geoduck_unlocked: false,
      hades_unlocked: false,
      base_stats: { Str: 0, Agi: 0, Per: 0, Int: 0, Luck: 0, Div: 0, Corr: 0 },
      upgrade_levels: { },
      external_levels: defaultExt,
      cards: { },
      card_progress: { },
      frags: { com: 0, rare: 0, epic: 0, leg: 0, myth: 0, div: 0 },
      arch_ability_infernal_bonus: "0",
      total_infernal_cards: 0,
      sandbox_stats: { Str: 0, Agi: 0, Per: 0, Int: 0, Luck: 0, Div: 0, Corr: 0 },
      sandbox_floor: 1,
      duelStatsA: { Str: 0, Agi: 0, Per: 0, Int: 0, Luck: 0, Div: 0, Corr: 0 },
      duelStatsB: { Str: 0, Agi: 0, Per: 0, Int: 0, Luck: 0, Div: 0, Corr: 0 },
      activeProfileId: null,
      profiles: [ ],
      opt_results: null,
      // Clear Forecaster state to prevent stale data after reset/import
      forecaster_targetFloor: undefined,
      forecaster_pushBudget: undefined,
      forecaster_simPrecision: undefined,
      forecaster_pivotRoiPrecision: undefined,
      forecaster_cartItems: undefined,
      forecaster_devMode: undefined,
      forecaster_pivotTargetFrag: undefined,
      forecaster_hasPivotAnalyzed: undefined,
      forecaster_pivotResults: undefined,
      forecaster_hasAnalyzed: undefined,
      forecaster_results: undefined,
      run_history: [ ],
      synth_history: [ ],
      synthesis_result: null,
      lockedStats: { },
      optGoal: "Max Floor Push",
      targetFrag: 0,
      targetBlock: "myth3",
      timeLimit: 60,
      simsPerSec: 15,
      cpuProfile: isMobileDevice() ? 'eco' : 'balanced',
      allowUnspent: false,
      pathfinder_data: null
    };
  }),

  // Bulk load from JSON file
  loadStateFromJson: (data) => set((state) => {
    const newState = { ...state };
    
    // 🕵️‍♂️ RECURSIVE HYBRID-KEY PARSER
    // Mimics verify_player.py to support legacy JSON files from Streamlit
    let foundInfernalRaw = null;
    const legacyKeys =[
      "Arch Ability Infernal Bonus", 
      "arch_ability_infernal_bonus", 
      "infernal_bonus", 
      "Arch_Ability_Infernal_Bonus",
      "Infernal Bonus"
    ];

    const searchJson = (obj) => {
      if (foundInfernalRaw !== null) return; // Stop if already found
      if (!obj || typeof obj !== 'object') return;
      for (const [k, v] of Object.entries(obj)) {
        if (k === 'profiles') continue; // DO NOT dig into V2 profiles!
        if (legacyKeys.includes(k)) {
          foundInfernalRaw = v;
          return;
        }
        if (typeof v === 'object') {
          searchJson(v);
        }
      }
    };
    
    searchJson(data);

    if (foundInfernalRaw !== null) {
      let rawFloat = parseFloat(foundInfernalRaw);
      if (!isNaN(rawFloat)) {
        newState.arch_ability_infernal_bonus = Number((rawFloat * 100).toFixed(4)).toString();
      }
    }

    // Parse Settings
    if (data.settings) {
      if (data.settings.asc1_unlocked !== undefined) newState.asc1_unlocked = data.settings.asc1_unlocked;
      if (data.settings.asc2_unlocked !== undefined) newState.asc2_unlocked = data.settings.asc2_unlocked;
      if (data.settings.arch_level !== undefined) newState.arch_level = data.settings.arch_level;
      if (data.settings.current_max_floor !== undefined) newState.current_max_floor = data.settings.current_max_floor;
      if (data.settings.starting_speed_pool !== undefined) newState.starting_speed_pool = data.settings.starting_speed_pool;
      if (data.settings.total_infernal_cards !== undefined) newState.total_infernal_cards = data.settings.total_infernal_cards;
      
      }

    // Parse Base Stats
    if (data.base_stats) {
      newState.base_stats = { ...state.base_stats, ...data.base_stats };
    }
    
    // Parse Upgrades (Map strings like "3 - Gem Stamina" to integer ID 3)
    if (data.internal_upgrades) {
      const parsedUpgs = {};
      Object.entries(data.internal_upgrades).forEach(([k, v]) => {
        const id = parseInt(k.split(" - ")[0]);
        if (!isNaN(id)) parsedUpgs[id] = v;
      });
      // Enforce upgrade level caps on imported data (including gem upgrade dynamic caps)
      newState.upgrade_levels = enforceAllUpgradeCaps(parsedUpgs, newState.arch_level);
    }
    
    // Parse Cards
    if (data.cards) {
      newState.cards = { ...data.cards };
    }
    
    // Parse External (Idols/Pets)
    if (data.external_upgrades) {
      // --- BACKWARDS COMPATIBILITY INTERCEPTORS ---
      if (data.external_upgrades["Axolotl Skin"] !== undefined) {
        data.external_upgrades["Axolotl Pet Quest Rank"] = data.external_upgrades["Axolotl Skin"];
      }
      if (data.external_upgrades["Dino Skin"] !== undefined) {
        data.external_upgrades["Dino Pet Quest Rank"] = data.external_upgrades["Dino Skin"];
      }

      const newExt = {};
      EXTERNAL_UI_GROUPS.forEach(group => {
        if (data.external_upgrades[group.name] !== undefined) {
          // Special handling for Kromak which has two independent values
          if (group.id === 'kromak') {
            // Row 23: Kromak Statue toggle
            newExt[group.rows[0]] = data.external_upgrades["Kromak Statue"] !== undefined 
              ? data.external_upgrades["Kromak Statue"] 
              : 0;
            // Row 24: W4 Statues Gilded count
            newExt[group.rows[1]] = data.external_upgrades["W4 Statues Gilded"] !== undefined 
              ? data.external_upgrades["W4 Statues Gilded"] 
              : 0;
          } else {
            group.rows.forEach(r => newExt[r] = data.external_upgrades[group.name]);
          }
        } else {
          // Default to 0 for missing groups (-1 for Founder: not purchased)
          const missing_val = group.id === 'founder' ? -1 : 0;
          group.rows.forEach(r => newExt[r] = missing_val);
        }
      });
      
      // Explicit defaults for new infernal multiplier upgrades (backwards compatibility)
      // Ensure these are set to 0 if not present in imported player state
      if (newExt[22] === undefined) newExt[22] = 0;  // Lynx Star
      if (newExt[23] === undefined) newExt[23] = 0;  // Kromak Statue (toggle OFF)
      if (newExt[24] === undefined) newExt[24] = 0;  // W4 Statues Gilded
      if (newExt[25] === undefined) newExt[25] = 0;  // World Quest 22
      if (newExt[26] === undefined) newExt[26] = 0;  // Divine Challenge 14
      if (newExt[27] === undefined) newExt[27] = 0;  // Divine Challenge 17
      if (newExt[28] === undefined) newExt[28] = 0;  // Obelisk Level

      // Legacy Fallback for very old Streamlit JSON files where Hades was inside settings
      if (data.settings && data.settings.hades_idol_level !== undefined && newExt[21] === undefined) {
        newExt[21] = parseInt(data.settings.hades_idol_level) || 0;
      }

      // Parse Geoduck Unlock from external block, with legacy fallback
      if (data.external_upgrades["Geoduck Unlocked"] !== undefined) {
        newState.geoduck_unlocked = !!data.external_upgrades["Geoduck Unlocked"];
      } else if (data.external_upgrades["Geoduck Tribute"] !== undefined && parseInt(data.external_upgrades["Geoduck Tribute"]) > 0) {
        newState.geoduck_unlocked = true;
      }

      // Parse Hades Unlock from external block, with legacy fallback
      if (data.external_upgrades["Hades Unlocked"] !== undefined) {
        newState.hades_unlocked = !!data.external_upgrades["Hades Unlocked"];
      } else if (data.external_upgrades["Hades Idol"] !== undefined && parseInt(data.external_upgrades["Hades Idol"]) > 0) {
        newState.hades_unlocked = true;
      }
      
      // Target the Infernal Bonus from the External dictionary
      newState.external_levels = newExt;
    }
    
    // --- ENFORCE SANITIZATION AFTER JSON LOAD ---
    if (!newState.asc2_unlocked) {
      if (newState.base_stats) newState.base_stats.Corr = 0;
      if (newState.sandbox_stats) newState.sandbox_stats.Corr = 0;
      if (newState.duelStatsA) newState.duelStatsA.Corr = 0;
      if (newState.duelStatsB) newState.duelStatsB.Corr = 0;
      if (newState.cards) {
        Object.keys(newState.cards).forEach(c => {
          if (c.endsWith('4')) newState.cards[c] = 0;
        });
      }
      if (newState.upgrade_levels) {
        ASC2_LOCKED_UPGS.forEach(id => newState.upgrade_levels[id] = 0);
      }
    }

    // --- BACKWARDS COMPATIBILITY & SANITIZATION FOR HADES UNLOCK ---
    // If JSON has Infernal cards but no "Hades Unlocked" field, assume legacy file
    // and auto-enable hades_unlocked to preserve existing player state
    const hasHadesUnlockedField = data.external_upgrades && 
                                   data.external_upgrades["Hades Unlocked"] !== undefined;
    
    if (!hasHadesUnlockedField && newState.cards) {
      const hasInfernalCards = Object.keys(newState.cards).some(c => newState.cards[c] === 4);
      if (hasInfernalCards) {
        newState.hades_unlocked = true; // Auto-enable for legacy files with Infernal cards
      }
    }
    
    // Sanitize Infernal cards if Hades not unlocked (only for files with explicit flag)
    if (!newState.hades_unlocked && hasHadesUnlockedField) {
      if (newState.cards) {
        Object.keys(newState.cards).forEach(c => {
          if (newState.cards[c] === 4) newState.cards[c] = 3; // Downgrade Infernal to Poly
        });
      }
      if (newState.total_infernal_cards > 0) newState.total_infernal_cards = 0;
    }

    if (!newState.asc1_unlocked) {
      if (newState.base_stats) {
        newState.base_stats.Div = 0;
        newState.base_stats.Corr = 0;
      }
      if (newState.sandbox_stats) {
        newState.sandbox_stats.Div = 0;
        newState.sandbox_stats.Corr = 0;
      }
      if (newState.duelStatsA) {
        newState.duelStatsA.Div = 0;
        newState.duelStatsA.Corr = 0;
      }
      if (newState.duelStatsB) {
        newState.duelStatsB.Div = 0;
        newState.duelStatsB.Corr = 0;
      }
      if (newState.cards) {
        Object.keys(newState.cards).forEach(c => {
          if (c.startsWith('div') || c.endsWith('4')) newState.cards[c] = 0;
        });
      }
      if (newState.upgrade_levels) {
        ASC1_LOCKED_UPGS.forEach(id => newState.upgrade_levels[id] = 0);
        ASC2_LOCKED_UPGS.forEach(id => newState.upgrade_levels[id] = 0);
      }
    }

    newState.external_levels = withAscensionObelisk(newState).external_levels;

    // Profile Injection: Legacy Auto-Migration vs V2 Import
    if (data.profiles) {
      newState.profiles = data.profiles.map(p => ({ ...p, data: withAscensionObelisk(p.data) }));
      newState.activeProfileId = data.activeProfileId !== undefined ? data.activeProfileId : null;

      // Smart Auto-Matcher: Perform a semantic comparison to heal the workspace if it mathematically matches a profile!
      const isEq = (a, b) => {
        const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
        for (const k of keys) {
          if (Number(a[k] || 0) !== Number(b[k] || 0)) return false;
        }
        return true;
      };

      let matchedProfile = null;
      for (const p of newState.profiles) {
        const snap = p.data;
        if (
          newState.asc1_unlocked === snap.asc1_unlocked &&
          newState.asc2_unlocked === snap.asc2_unlocked &&
          newState.arch_level === snap.arch_level &&
          newState.current_max_floor === snap.current_max_floor &&
          (newState.starting_speed_pool || 0) === (snap.starting_speed_pool || 0) &&
          !!newState.geoduck_unlocked === !!snap.geoduck_unlocked &&
          !!newState.hades_unlocked === !!snap.hades_unlocked &&
          parseFloat(newState.arch_ability_infernal_bonus || 0) === parseFloat(snap.arch_ability_infernal_bonus || 0) &&
          (newState.total_infernal_cards || 0) === (snap.total_infernal_cards || 0) &&
          isEq(newState.base_stats, snap.base_stats) &&
          isEq(newState.upgrade_levels, snap.upgrade_levels) &&
          // A missing Founder Lounge Tier (row 29) means not purchased.
          isEq({ 29: -1, ...newState.external_levels }, { 29: -1, ...snap.external_levels }) &&
          isEq(newState.cards, snap.cards)
        ) {
          matchedProfile = p;
          // If this semantic match also matches the previously active profile ID, prioritize it
          if (p.id === newState.activeProfileId) break;
        }
      }

      if (matchedProfile) {
        // Heal the workspace by explicitly mapping the profile's exact data references.
        // This guarantees strict equality across the app and clears false-positive badges!
        newState.activeProfileId = matchedProfile.id;
        newState.asc1_unlocked = matchedProfile.data.asc1_unlocked;
        newState.asc2_unlocked = matchedProfile.data.asc2_unlocked;
        newState.arch_level = matchedProfile.data.arch_level;
        newState.current_max_floor = matchedProfile.data.current_max_floor;
        newState.starting_speed_pool = matchedProfile.data.starting_speed_pool;
        newState.geoduck_unlocked = matchedProfile.data.geoduck_unlocked;
        newState.hades_unlocked = matchedProfile.data.hades_unlocked;
        newState.arch_ability_infernal_bonus = matchedProfile.data.arch_ability_infernal_bonus;
        newState.total_infernal_cards = matchedProfile.data.total_infernal_cards;
        newState.base_stats = { ...matchedProfile.data.base_stats };
        newState.upgrade_levels = { ...matchedProfile.data.upgrade_levels };
        newState.external_levels = { ...matchedProfile.data.external_levels };
        newState.cards = { ...matchedProfile.data.cards };
      }
    } else {
      const legacyId = 'prof_' + Date.now();
      const presetName = data._presetName || "Imported Legacy Save";
      // Append the legacy import or template to the existing profiles array to prevent wiping!
      newState.profiles = [ ...(state.profiles || []), { id: legacyId, name: presetName, data: getWorkspaceSnapshot(newState) } ];
      newState.activeProfileId = legacyId;
    }

    // Clear Forecaster state on JSON import to prevent stale data
    // Forecaster results are tied to specific player state and should not carry over
    newState.forecaster_targetFloor = undefined;
    newState.forecaster_pushBudget = undefined;
    newState.forecaster_cartItems = undefined;
    newState.forecaster_hasAnalyzed = undefined;
    newState.forecaster_results = undefined;
    newState.forecaster_hasPivotAnalyzed = undefined;
    newState.forecaster_pivotResults = undefined;

    return newState;
  }),
    }),
    {
      name: 'iom-optimizer-storage', // The unique key used in the browser's IndexedDB
      storage: createJSONStorage(() => idbStorage),
      version: 1,
      migrate: (persisted, version) => {
        if (version >= 1) return persisted;
        return {
          ...withAscensionObelisk(persisted),
          profiles: (persisted.profiles || []).map(p => ({ ...p, data: withAscensionObelisk(p.data) })),
        };
      },
      partialize: (state) => {
        // Prevent ephemeral states (like the active tour) from saving to IndexedDB.
        // debugRngSeed and useJsKernel intentionally excluded: developer-only
        // toggles that would silently change engine behavior across sessions.
        const { tourActive, activeTourId, tourStepIndex, pathfinder_data, debugRngSeed, useJsKernel, useWasmEngine, ...rest } = state;
        return rest;
      },
    }
  )
);

// Expose the store on window in dev so debug toggles (e.g. debugRngSeed) are
// reachable from the browser devtools console. Stripped from production builds.
if (typeof window !== 'undefined' && import.meta.env.DEV) {
  window.useStore = useStore;
}

export default useStore;