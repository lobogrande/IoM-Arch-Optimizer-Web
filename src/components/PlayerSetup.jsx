import { useState, useMemo, useEffect } from 'react';
import useStore from '../store';
import { 
  UI_STAT_IMG_WIDTH, UI_BLOCK_CARD_WIDTH, 
  UI_BLOCK_CARD_X_OFFSET, UI_BLOCK_CARD_Y_OFFSET, 
  UI_EXT_IMG_STD, UI_EXT_SKILL_ICON, UI_EXT_SKILL_TEXT,
  UI_EXT_CARD_CBLOCK_X_OFFSET, UI_EXT_CARD_CBLOCK_Y_OFFSET,
  UI_CARD_CBLOCK_SCALE
} from '../ui_config';
import { INTERNAL_UPGRADE_CAPS, UPGRADE_NAMES, ASC1_LOCKED_UPGS, ASC2_LOCKED_UPGS, CARD_TYPES, INFERNAL_CARD_BONUSES, EXTERNAL_UI_GROUPS, UPGRADE_LEVEL_REQS, calculateUpgradeCost, FRAG_ICONS } from '../game_data';

// Helper to parse and strip leading zeros from numeric inputs
const parseIntStrict = (value, defaultVal = 0) => {
  if (value === '' || value === null || value === undefined) return defaultVal;
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? defaultVal : parsed;
};

export default function PlayerSetup() {
  const { asc1_unlocked, asc2_unlocked, arch_level, current_max_floor, starting_speed_pool, base_stats, upgrade_levels, external_levels, cards, arch_ability_infernal_bonus, total_infernal_cards, geoduck_unlocked, hades_unlocked, calculated_stats, setSetting, setBaseStat, setUpgradeLevel, setCardLevel, setExternalGroup, loadStateFromJson, setSandboxStat, hideMaxed, setHideMaxed, useGridLayout, setUseGridLayout, activeSubTab, setActiveSubTab, setActiveTab, setSimActiveSubTab, profiles, activeProfileId, createProfile, loadProfile, saveToProfile, renameProfile, deleteProfile, resetState } = useStore();
  const [isDragging, setIsDragging] = useState(false);
  const [showDiffModal, setShowDiffModal] = useState(false);
  const canAscend = asc1_unlocked || (parseInt(external_levels[28]) || 0) >= 66;

  const diffs = useMemo(() => {
    if (!showDiffModal || !activeProfileId) return [ ];
    const active = profiles.find(p => p.id === activeProfileId);
    if (!active) return [ ];
    const d = active.data;
    const res = [ ];

    const check = (cat, label, oldV, newV, undoFn) => {
      if (oldV !== newV) res.push({ cat, label, oldV: oldV ?? '-', newV: newV ?? '-', undoFn });
    };

    check('Global Settings', 'Ascension 1 Unlocked', d.asc1_unlocked, asc1_unlocked, () => setSetting('asc1_unlocked', !!d.asc1_unlocked));
    check('Global Settings', 'Ascension 2 Unlocked', d.asc2_unlocked, asc2_unlocked, () => setSetting('asc2_unlocked', !!d.asc2_unlocked));
    check('Global Settings', 'Arch Level', d.arch_level, arch_level, () => setSetting('arch_level', d.arch_level || 1));
    check('Global Settings', 'Max Floor', d.current_max_floor, current_max_floor, () => setSetting('current_max_floor', d.current_max_floor || 1));
    check('Global Settings', 'Starting Speed Pool', d.starting_speed_pool, starting_speed_pool, () => setSetting('starting_speed_pool', d.starting_speed_pool || 0));
    check('Global Settings', 'Geoduck Unlocked', !!d.geoduck_unlocked, !!geoduck_unlocked, () => setSetting('geoduck_unlocked', !!d.geoduck_unlocked));
    check('Global Settings', 'Hades Unlocked', !!d.hades_unlocked, !!hades_unlocked, () => setSetting('hades_unlocked', !!d.hades_unlocked));
    check('Global Settings', 'Infernal Arch Bonus %', parseFloat(d.arch_ability_infernal_bonus || 0), parseFloat(arch_ability_infernal_bonus || 0), () => setSetting('arch_ability_infernal_bonus', d.arch_ability_infernal_bonus || 0));
    check('Global Settings', 'Total Infernal Cards', d.total_infernal_cards || 0, total_infernal_cards || 0, () => setSetting('total_infernal_cards', d.total_infernal_cards || 0));[ 'Str', 'Agi', 'Per', 'Int', 'Luck', 'Div', 'Corr' ].forEach(s => {
      check('Base Stats', s, d.base_stats[s] || 0, base_stats[s] || 0, () => setBaseStat(s, d.base_stats[s] || 0));
    });

    Object.keys(INTERNAL_UPGRADE_CAPS).forEach(idStr => {
      const id = parseInt(idStr);
      const name = UPGRADE_NAMES[id] || `Upg ${id}`;
      check('Internal Upgrades', name, d.upgrade_levels[id] || 0, upgrade_levels[id] || 0, () => setUpgradeLevel(id, d.upgrade_levels[id] || 0));
    });

    EXTERNAL_UI_GROUPS.forEach(g => {
      const id = g.rows[0];
      const unset_val = g.id === 'founder' ? -1 : 0;
      const saved_val = (d.external_levels[id] ?? unset_val) || 0;
      // Ascension 1 unlocks at Obelisk 66; revert Ascension 1 first to restore a lower saved level.
      const revert_val = g.id === 'obelisk' && asc1_unlocked ? Math.max(66, saved_val) : saved_val;
      check('External Upgrades', g.name, saved_val, (external_levels[id] ?? unset_val) || 0, () => setExternalGroup(g.rows, revert_val));
    });

    const tierNames =[ 'None', 'Regular', 'Gilded', 'Poly', 'Infernal' ];
    CARD_TYPES.forEach(ot => {[ 1, 2, 3, 4 ].forEach(tier => {
        const cid = `${ot}${tier}`;
        const oldName = tierNames[d.cards[cid] || 0] || (d.cards[cid] || 0);
        const newName = tierNames[cards[cid] || 0] || (cards[cid] || 0);
        check('Block Cards', cid.toUpperCase(), oldName, newName, () => setCardLevel(cid, d.cards[cid] || 0));
      });
    });

    return res;
  },[ showDiffModal, activeProfileId, profiles, asc1_unlocked, asc2_unlocked, arch_level, current_max_floor, geoduck_unlocked, hades_unlocked, arch_ability_infernal_bonus, total_infernal_cards, base_stats, upgrade_levels, external_levels, cards ]);

  // Deep equality check: Compares the active workspace to the saved profile snapshot
  const hasUnsavedChanges = useMemo(() => {
    if (!activeProfileId || profiles.length === 0) return false;
    const active = profiles.find(p => p.id === activeProfileId);
    if (!active) return false;

    const isEq = (a, b) => {
      const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
      for (const k of keys) if (Number(a[k] || 0) !== Number(b[k] || 0)) return false;
      return true;
    };

    if (asc1_unlocked !== active.data.asc1_unlocked) return true;
    if (asc2_unlocked !== active.data.asc2_unlocked) return true;
    if (arch_level !== active.data.arch_level) return true;
    if (current_max_floor !== active.data.current_max_floor) return true;
    if ((starting_speed_pool || 0) !== (active.data.starting_speed_pool || 0)) return true;
    if (!!geoduck_unlocked !== !!active.data.geoduck_unlocked) return true;
    if (!!hades_unlocked !== !!active.data.hades_unlocked) return true;
    if (parseFloat(arch_ability_infernal_bonus || 0) !== parseFloat(active.data.arch_ability_infernal_bonus || 0)) return true;
    if ((total_infernal_cards || 0) !== (active.data.total_infernal_cards || 0)) return true;
    if (!isEq(base_stats, active.data.base_stats)) return true;
    if (!isEq(upgrade_levels, active.data.upgrade_levels)) return true;
    // A missing Founder Lounge Tier (row 29) means not purchased.
    if (!isEq({ 29: -1, ...external_levels }, { 29: -1, ...active.data.external_levels })) return true;
    if (!isEq(cards, active.data.cards)) return true;
    
    return false;
  },[ activeProfileId, profiles, asc1_unlocked, asc2_unlocked, arch_level, current_max_floor, geoduck_unlocked, hades_unlocked, arch_ability_infernal_bonus, total_infernal_cards, base_stats, upgrade_levels, external_levels, cards ]);

  useEffect(() => {
    if (showDiffModal && !hasUnsavedChanges) {
      setShowDiffModal(false);
    }
  },[showDiffModal, hasUnsavedChanges]);

  // Add Arch Level and Internal Upgrade #12 (Stat Points) to get total budget
  const total_allowed = (parseInt(arch_level) || 1) + (upgrade_levels[12] || 0); 
  const current_allocated = Object.values(base_stats).reduce((a, b) => a + b, 0);
  const remaining = total_allowed - current_allocated;

  const cap_inc = (parseInt(upgrade_levels[45]) || 0) * 5;
  const STAT_CAPS = { 
    Str: 50 + cap_inc, 
    Agi: 50 + cap_inc, 
    Per: 25 + cap_inc, 
    Int: 25 + cap_inc, 
    Luck: 25 + cap_inc, 
    Div: 10 + cap_inc, 
    Corr: 10 + cap_inc 
  };

  const processFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target.result);
        loadStateFromJson(json);
        console.log("✅ Player state loaded successfully!");
      } catch (err) {
        alert("❌ Error parsing JSON file.");
        console.error(err);
      }
    };
    reader.readAsText(file);
  };

  const handleFileUpload = (e) => {
    processFile(e.target.files[0]);
    e.target.value = null; 
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
      e.dataTransfer.clearData();
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleExport = () => {
    const state = useStore.getState();

    // 1. Format Internal Upgrades with full names (Export ALL, default to 0)
    const internal_upgrades = {};
    Object.keys(INTERNAL_UPGRADE_CAPS).forEach((idStr) => {
      const id = parseInt(idStr);
      const val = state.upgrade_levels[id] || 0;
      const name = UPGRADE_NAMES[id] || "Upg";
      internal_upgrades[`${id} - ${name}`] = val;
    });

    // 2. Format External Upgrades back to string keys
    const external_upgrades = {};
    EXTERNAL_UI_GROUPS.forEach(group => {
      // Special handling for Kromak which has two independent values
      if (group.id === 'kromak') {
        external_upgrades["Kromak Statue"] = state.external_levels[group.rows[0]] || 0;  // Row 23: toggle
        external_upgrades["W4 Statues Gilded"] = state.external_levels[group.rows[1]] || 0;  // Row 24: count
      } else {
        external_upgrades[group.name] = (state.external_levels[group.rows[0]] ?? (group.id === 'founder' ? -1 : 0)) || 0;
      }
    });
    external_upgrades["Geoduck Unlocked"] = !!state.geoduck_unlocked;
    external_upgrades["Hades Unlocked"] = !!state.hades_unlocked;
    external_upgrades["Arch Ability Infernal Bonus"] = parseFloat(state.arch_ability_infernal_bonus) / 100.0 || 0.0;

    // 3. Strictly Order Cards (Dirt1 -> Div4) (Export ALL, default to 0)
    const ordered_cards = {};
    CARD_TYPES.forEach(ot => {
      [1, 2, 3, 4].forEach(tier => {
        const cid = `${ot}${tier}`;
        ordered_cards[cid] = state.cards[cid] || 0;
      });
    });

    // 4. Sync profiles with missing external_levels (backwards compatibility)
    const syncedProfiles = (state.profiles || []).map(profile => {
      const syncedProfile = JSON.parse(JSON.stringify(profile)); // Deep clone
      if (syncedProfile.data && syncedProfile.data.external_levels) {
        // Add missing rows 22-29 with default value 0 (-1 for Founder: not purchased)
        if (syncedProfile.data.external_levels[22] === undefined) syncedProfile.data.external_levels[22] = 0;  // Lynx Star
        if (syncedProfile.data.external_levels[23] === undefined) syncedProfile.data.external_levels[23] = 0;  // Kromak Statue
        if (syncedProfile.data.external_levels[24] === undefined) syncedProfile.data.external_levels[24] = 0;  // W4 Statues Gilded
        if (syncedProfile.data.external_levels[25] === undefined) syncedProfile.data.external_levels[25] = 0;  // World Quest 22
        if (syncedProfile.data.external_levels[26] === undefined) syncedProfile.data.external_levels[26] = 0;  // Divine Challenge 14
        if (syncedProfile.data.external_levels[27] === undefined) syncedProfile.data.external_levels[27] = 0;  // Divine Challenge 17
        if (syncedProfile.data.external_levels[28] === undefined) syncedProfile.data.external_levels[28] = 0;  // Obelisk Level
        if (syncedProfile.data.external_levels[29] === undefined) syncedProfile.data.external_levels[29] = -1;  // Founder Lounge Tier
      }
      return syncedProfile;
    });

    const exportData = {
      settings: {
        asc1_unlocked: state.asc1_unlocked,
        asc2_unlocked: state.asc2_unlocked,
        arch_level: state.arch_level,
        current_max_floor: state.current_max_floor,
        starting_speed_pool: state.starting_speed_pool,
        total_infernal_cards: state.total_infernal_cards
      },
      base_stats: state.base_stats,
      internal_upgrades: internal_upgrades,
      external_upgrades: external_upgrades,
      cards: ordered_cards,
      profiles: syncedProfiles,
      activeProfileId: state.activeProfileId
    };

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(exportData, null, 4));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", "player_state.json");
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const renderStat = (label, statKey) => {
    if (statKey === 'Div' && !asc1_unlocked) return null;
    if (statKey === 'Corr' && !asc2_unlocked) return null;

    return (
      <div data-tour={`setup-stat-${statKey}`} id={`setup-stat-${statKey}`} className="st-container flex flex-col items-center justify-center p-4">
        <div className="text-center mb-2">
          <span className="font-bold">{label}</span><br/>
          <span className="text-sm text-st-text-light">(Max: {STAT_CAPS[statKey]})</span>
        </div>
        
        {/* Upscaled responsive sizing: 112px mobile, 128px tablet, 192px desktop, 224px large desktop (matches original 220px) */}
        <div className="w-28 sm:w-32 md:w-48 lg:w-56 flex items-center justify-center mb-4 mx-auto">
          <img 
            src={`/assets/stats/${statKey.toLowerCase()}.png`} 
            alt={label}
            className="w-full h-full object-contain"
            style={{ imageRendering: 'pixelated' }}
            onError={(e) => { e.target.style.display = 'none'; e.target.parentNode.innerHTML = '<span class="text-xs text-gray-400">No Img</span>'; }}
          />
        </div>

        <div className="relative">
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            className="st-input pr-16"
            value={base_stats[statKey] !== undefined ? base_stats[statKey] : 0}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setBaseStat(statKey, parseIntStrict(e.target.value, 0))}
            onBlur={(e) => setBaseStat(statKey, Math.min(STAT_CAPS[statKey], Math.max(0, parseIntStrict(e.target.value, 0))))}
          />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-st-text-light text-sm pointer-events-none select-none">
            / {STAT_CAPS[statKey]}
          </span>
        </div>
        <div className="flex gap-1 mt-2 w-full">
          <div className="flex flex-col gap-1 flex-1">
            <div className="flex gap-1">
              <button onClick={() => setBaseStat(statKey, Math.max(0, (base_stats[statKey] || 0) - 1))} className="flex-1 min-w-10 px-1 py-1 text-xs bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors">-1</button>
              <button onClick={() => setBaseStat(statKey, Math.min(STAT_CAPS[statKey], (base_stats[statKey] || 0) + 1))} className="flex-1 min-w-10 px-1 py-1 text-xs bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors">+1</button>
            </div>
            <div className="flex gap-1">
              <button onClick={() => setBaseStat(statKey, Math.max(0, (base_stats[statKey] || 0) - 5))} className="flex-1 min-w-10 px-1 py-1 text-xs bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors">-5</button>
              <button onClick={() => setBaseStat(statKey, Math.min(STAT_CAPS[statKey], (base_stats[statKey] || 0) + 5))} className="flex-1 min-w-10 px-1 py-1 text-xs bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors">+5</button>
            </div>
          </div>
          <button onClick={() => setBaseStat(statKey, STAT_CAPS[statKey])} className="flex-1 min-w-10 px-1 py-1 text-xs font-bold bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors">Max</button>
        </div>
      </div>
    );
  };

  // Scroll active tab into view when it changes (for URL navigation or programmatic changes)
  useEffect(() => {
    const activeTabButton = document.getElementById(`setup-tab-${activeSubTab}`);
    if (activeTabButton) {
      activeTabButton.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [activeSubTab]);

  return (
    <div className="flex flex-col md:flex-row gap-6">
      
      {/* LEFT COLUMN: Global Settings & Data Sync */}
      <div className="w-full md:w-1/4 flex flex-col gap-4">

        <div data-tour="setup-profiles" className="st-container">
          <h3 className="font-bold mb-4 flex items-center justify-between">
            <span className="flex items-center gap-2">👤 Player Profiles</span>
            {hasUnsavedChanges && <span className="text-[10px] bg-st-orange text-[#2b2b2b] px-2 py-0.5 rounded font-bold uppercase shadow-sm">Unsaved</span>}
          </h3>
          
          <div className="mb-4">
            <select
              className="w-full st-input font-bold"
              value={activeProfileId || ""}
              onChange={(e) => {
                if (e.target.value) loadProfile(e.target.value);
              }}
            >
              <option value="" disabled>{profiles.length === 0 ? "No profiles saved" : "Select a profile..."}</option>
              {profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            {hasUnsavedChanges && (
              <button 
                onClick={() => setShowDiffModal(true)} 
                className="w-full mt-2 py-1.5 bg-st-orange/20 border border-st-orange text-st-orange text-xs font-bold rounded hover:bg-st-orange hover:text-[#2b2b2b] transition-colors shadow-sm animate-fade-in flex justify-center items-center gap-1"
              >
                <span>🔍</span> View Unsaved Changes
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 mb-2">
            <button 
              onClick={() => {
                const name = window.prompt("Enter a name for this new profile:");
                if (name && name.trim()) createProfile(name.trim().substring(0, 40));
              }} 
              className="py-2 bg-st-secondary border border-st-border text-st-text text-xs font-bold rounded hover:border-st-orange transition-colors shadow-sm"
            >
              ➕ New Profile
            </button>
            
            <button 
              onClick={() => {
                if (!activeProfileId) return alert("Select a profile first!");
                if (window.confirm("Overwrite this profile with your current active setup?")) {
                  saveToProfile(activeProfileId);
                }
              }} 
              disabled={!activeProfileId || !hasUnsavedChanges} 
              className={`py-2 text-xs font-bold rounded transition-colors shadow-sm ${
                hasUnsavedChanges 
                  ? 'bg-[#2b2b2b] border border-st-orange text-st-orange hover:bg-st-orange hover:text-[#2b2b2b]' 
                  : 'bg-st-secondary border border-st-border text-st-text-light opacity-50 cursor-not-allowed'
              }`}
            >
              💾 Update Loadout
            </button>
          </div>

          <div className="mb-2">
            <select
              className="w-full st-input font-bold text-xs disabled:opacity-50 disabled:cursor-not-allowed"
              value=""
              disabled={profiles.filter(p => p.id !== activeProfileId).length === 0}
              onChange={(e) => {
                const targetId = e.target.value;
                if (!targetId) return;
                const targetProfile = profiles.find(p => p.id === targetId);
                if (!targetProfile) return;
                
                if (window.confirm(`Overwrite ${targetProfile.name}'s upgrades, cards, and settings with my current active setup? (Base stats will be preserved)`)) {
                  const updatedProfiles = profiles.map(p => {
                    if (p.id === targetId) {
                      return {
                        ...p,
                        data: {
                          ...p.data,
                          asc1_unlocked: asc1_unlocked,
                          asc2_unlocked: asc2_unlocked,
                          arch_level: arch_level,
                          current_max_floor: current_max_floor,
                          starting_speed_pool: starting_speed_pool,
                          geoduck_unlocked: geoduck_unlocked,
                          hades_unlocked: hades_unlocked,
                          arch_ability_infernal_bonus: arch_ability_infernal_bonus,
                          total_infernal_cards: total_infernal_cards,
                          upgrade_levels: { ...upgrade_levels },
                          external_levels: { ...external_levels },
                          cards: { ...cards }
                        }
                      };
                    }
                    return p;
                  });
                  setSetting('profiles', updatedProfiles);
                  alert(`Successfully synced to ${targetProfile.name}!`);
                }
                e.target.value = "";
              }}
            >
              <option value="">🔄 Sync Upgrades To...</option>
              {profiles.filter(p => p.id !== activeProfileId).map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          
          <div className="grid grid-cols-2 gap-2">
            <button 
              onClick={() => {
                if (!activeProfileId) return;
                const p = profiles.find(x => x.id === activeProfileId);
                const newName = window.prompt("Rename profile:", p.name);
                if (newName && newName.trim()) renameProfile(activeProfileId, newName.trim().substring(0, 40));
              }} 
              disabled={!activeProfileId} 
              className="py-2 bg-st-secondary border border-st-border text-st-text text-xs font-bold rounded hover:border-st-orange transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              ✏️ Rename
            </button>
            
            <button 
              onClick={() => {
                if (!activeProfileId) return;
                if (window.confirm("Delete this profile forever?")) deleteProfile(activeProfileId);
              }} 
              disabled={!activeProfileId} 
              className="py-2 bg-st-secondary border border-red-900 text-red-400 text-xs font-bold rounded hover:bg-red-900 hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              🗑️ Delete
            </button>
          </div>
        </div>
        
        <div className="st-container">
          <h3 className="font-bold mb-4 flex items-center gap-2">⚙️ Global Settings</h3>
          
          <label data-tour="setup-asc" className="flex items-center gap-2 mb-2 cursor-pointer">
            <input type="checkbox" disabled={!canAscend} checked={asc1_unlocked} onChange={(e) => {
              const isAscending = e.target.checked;
              setSetting('asc1_unlocked', isAscending);
              if (!isAscending) setSetting('asc2_unlocked', false);
              
              if (isAscending) {
                if (window.confirm("Simulate an Ascension? This will reset all Internal Upgrades to 0 to prevent phantom math pollution.")) {
                  Object.keys(INTERNAL_UPGRADE_CAPS).forEach(idStr => {
                    setUpgradeLevel(parseInt(idStr), 0);
                  });
                }
              }
            }} className="w-5 h-5 accent-st-orange" />
            <span className={!canAscend ? "opacity-50" : ""}>Ascension 1 Unlocked{!canAscend && " (requires Obelisk 66)"}</span>
          </label>

          <label className="flex items-center gap-2 mb-4 cursor-pointer text-st-text">
            <input type="checkbox" disabled={!asc1_unlocked} checked={asc2_unlocked} onChange={(e) => {
              const isAscending = e.target.checked;
              setSetting('asc2_unlocked', isAscending);
              
              if (isAscending) {
                if (window.confirm("Simulate an Ascension? This will reset all Internal Upgrades to 0 to prevent phantom math pollution.")) {
                  Object.keys(INTERNAL_UPGRADE_CAPS).forEach(idStr => {
                    setUpgradeLevel(parseInt(idStr), 0);
                  });
                }
              }
            }} className="w-5 h-5 accent-st-orange" />
            <span className={!asc1_unlocked ? "opacity-50" : ""}>Ascension 2 Unlocked</span>
          </label>

          <div data-tour="setup-arch-level" className="mb-4">
            <label className="text-sm text-st-text-light block mb-1">Arch Level</label>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              className="st-input"
              value={arch_level} 
              onFocus={(e) => e.target.select()}
              onChange={(e) => setSetting('arch_level', parseIntStrict(e.target.value, 1))}
              onBlur={(e) => setSetting('arch_level', Math.max(1, parseIntStrict(e.target.value, 1)))}
            />
            <div className="flex flex-wrap justify-center gap-1 mt-2 w-full">
              <button onClick={() => setSetting('arch_level', Math.max(1, arch_level - 1))} className="flex-1 min-w-10 px-1 py-1 text-xs bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors">-1</button>
              <button onClick={() => setSetting('arch_level', arch_level + 1)} className="flex-1 min-w-10 px-1 py-1 text-xs bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors">+1</button>
            </div>
          </div>

          <div data-tour="setup-max-floor" className="mb-4">
            <label className="text-sm text-st-text-light block mb-1">Max Floor Reached</label>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              className="st-input"
              value={current_max_floor}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setSetting('current_max_floor', parseIntStrict(e.target.value, 1))}
              onBlur={(e) => setSetting('current_max_floor', Math.max(1, parseIntStrict(e.target.value, 1)))}
            />
            <div className="flex flex-wrap justify-center gap-1 mt-2 w-full">
              <button onClick={() => setSetting('current_max_floor', Math.max(1, current_max_floor - 1))} className="flex-1 min-w-10 px-1 py-1 text-xs bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors">-1</button>
              <button onClick={() => setSetting('current_max_floor', current_max_floor + 1)} className="flex-1 min-w-10 px-1 py-1 text-xs bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors">+1</button>
            </div>
          </div>

          <div data-tour="setup-speed-pool">
            <label className="text-sm text-st-text-light block mb-1 flex items-center gap-2">
              Starting Speed Mod Hit Pool
              <div className="relative group">
                <svg className="w-4 h-4 text-st-text-light hover:text-st-orange cursor-help transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {/* Tooltip with image */}
                <div className="invisible group-hover:visible opacity-0 group-hover:opacity-100 transition-opacity duration-200 absolute left-6 top-0 z-50 bg-st-bg border-2 border-st-orange rounded-lg shadow-2xl p-3 w-auto min-w-[300px] max-w-[500px]">
                  <div className="flex flex-col gap-2">
                    <p className="text-xs text-st-text-light mb-2">Visual guide for Speed Mod Hit Pool:</p>
                    <img 
                      src="/assets/helper/speed_mod_hit_pool.png" 
                      alt="Speed Mod Hit Pool Helper" 
                      className="w-full h-auto rounded border border-st-border"
                      onError={(e) => e.target.style.display = 'none'}
                    />
                  </div>
                  {/* Arrow pointer */}
                  <div className="absolute left-0 top-2 -translate-x-1 w-3 h-3 bg-st-bg border-l-2 border-t-2 border-st-orange rotate-[-45deg]"></div>
                </div>
              </div>
            </label>
            <input 
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              className="st-input"
              value={starting_speed_pool || 0}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setSetting('starting_speed_pool', parseIntStrict(e.target.value, 0))}
              onBlur={(e) => setSetting('starting_speed_pool', Math.max(0, parseIntStrict(e.target.value, 0)))}
            />
          </div>
        </div>

        <div data-tour="setup-import" className="st-container">
          <h3 className="font-bold mb-4 flex items-center gap-2">📂 Import Data</h3>
          <p className="text-sm text-st-text-light mb-4">
            <span className="font-bold text-st-orange">⚠️ Note:</span> Do not use the in-game JSON export! This importer strictly requires save files generated by the <strong>Export Data</strong> button below.
          </p>
          
          <div 
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-lg p-6 flex flex-col items-center justify-center transition-colors duration-200 ${
              isDragging 
                ? 'border-st-orange bg-orange-50/50' 
                : 'border-gray-300 hover:border-st-orange bg-st-bg'
            }`}
          >
            <div className="text-4xl mb-2 opacity-50">📄</div>
            <p className="text-st-text font-medium mb-1">Drag and drop file here</p>
            <p className="text-st-text-light text-sm mb-4">Limit 200MB per file • JSON</p>
            
            <label className="cursor-pointer bg-st-bg text-st-text border border-st-border rounded px-4 py-2 hover:border-st-orange hover:text-st-orange transition-colors font-medium text-sm shadow-sm">
              Browse files
              <input 
                type="file" 
                accept=".json" 
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>

        <div data-tour="setup-export" className="st-container">
          <h3 className="font-bold mb-4 flex items-center gap-2">💾 Export Data</h3>
          <p className="text-sm text-st-text-light mb-4">Download your current Player Setup.</p>
          <button 
            onClick={handleExport}
            className="w-full px-4 py-2 bg-st-secondary text-st-text border border-st-border rounded hover:border-st-orange transition-colors font-medium shadow-sm cursor-pointer"
          >
            📥 Download JSON
          </button>
        </div>

        <div className="st-container border-red-900/50 bg-red-900/10">
          <h3 className="font-bold mb-2 flex items-center gap-2 text-red-500">⚠️ Danger Zone</h3>
          <p className="text-sm text-st-text-light mb-4">Wipe your active workspace back to default settings.</p>
          <button 
            onClick={() => { 
              if (window.confirm("Are you sure you want to wipe your current active setup?")) {
                resetState(); 
              }
            }}
            className="w-full px-4 py-2 border border-red-800 bg-red-900/40 hover:bg-red-800 hover:text-white transition-colors rounded text-red-400 font-bold shadow-sm"
          >
            🗑️ Factory Reset
          </button>
        </div>

      </div>

      {/* RIGHT COLUMN: Setup Data Sub-Tabs */}
      <div className="w-full md:w-3/4">
        
        <div data-tour="setup-tabs" className="flex flex-wrap items-center justify-between border-b border-st-border mb-6 md:mb-4">
          <div className="flex overflow-x-auto md:flex-wrap flex-1 scrollbar-thin">
            {[ '📊 Base Stats', '⬆️ Int. Upgrades', '🌟 Ext. Upgrades', '🎴 Block Cards', '🗿 Arch Idols' ].map((tab, idx) => {
              const tabId =[ 'stats', 'upgrades_int', 'upgrades_ext', 'cards', 'idols' ][idx];
              const isActive = activeSubTab === tabId;
              return (
                <button 
                  key={tabId} 
                  id={`setup-tab-${tabId}`} 
                  onClick={(e) => {
                    setActiveSubTab(tabId);
                    // Scroll the clicked tab button into view
                    e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
                  }}
                  className={`px-3 py-1.5 md:px-4 md:py-2 text-sm md:text-base font-medium border-b-2 transition-colors whitespace-nowrap flex-shrink-0 ${isActive ? 'border-st-orange text-st-text' : 'border-transparent text-st-text hover:text-st-orange hover:border-gray-300'}`}>
                  {tab}
                </button>
              )
            })}
          </div>
          <button 
            onClick={() => {
              // 🔄 Force a complete unmount of the tour before starting it again to guarantee repeatability
              useStore.getState().stopTour();
              setTimeout(() => {
                useStore.getState().startTour('setup');
              }, 50);
            }}
            className="mb-2 ml-2 md:ml-4 whitespace-nowrap text-xs md:text-sm bg-st-orange text-[#2b2b2b] px-2 py-1 md:px-3 md:py-1.5 rounded font-bold hover:bg-[#ffa229] transition-colors shadow-sm cursor-pointer"
          >
            ❓ Help / Tour
          </button>
        </div>

        {activeSubTab === 'stats' && (
          <div id="tour-setup-base-stats">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold">Base Stat Allocation</h3>
              <div className="text-right">
                <div className="text-sm text-st-text-light">Unallocated Points</div>
                <div className={`text-2xl font-bold ${remaining < 0 ? 'text-st-red' : 'text-st-text'}`}>{remaining}</div>
                <div className="text-xs text-st-text-light">{current_allocated} / {total_allowed} Used</div>
              </div>
            </div>
            <hr className="border-st-border mb-6" />

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {renderStat("Strength", "Str")}
              {renderStat("Agility", "Agi")}
              {renderStat("Perception", "Per")}
              {renderStat("Intelligence", "Int")}
              {renderStat("Luck", "Luck")}
              {renderStat("Divine", "Div")}
              {renderStat("Corruption", "Corr")}
            </div>

            <div className="flex flex-col md:flex-row gap-2 mt-6">
              <button 
                onClick={() => {
                  [ 'Str', 'Agi', 'Per', 'Int', 'Luck', 'Div', 'Corr' ].forEach(s => {
                    if (setSandboxStat) setSandboxStat(s, base_stats[s] || 0);
                  });
                  setActiveTab('simulations');
                  setSimActiveSubTab('sandbox');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="flex-1 py-2 bg-[#2b2b2b] border border-st-orange text-st-orange font-bold rounded hover:bg-st-orange hover:text-[#2b2b2b] transition-colors"
              >
                🧪 Send to Sandbox
              </button>
              
              <div className="flex flex-1 gap-2">
                <button 
                  onClick={() => {
                    const statsToTransfer = {};[ 'Str', 'Agi', 'Per', 'Int', 'Luck', 'Div', 'Corr' ].forEach(s => statsToTransfer[s] = base_stats[s] || 0);
                    setSetting('duelStatsA', statsToTransfer);
                    setActiveTab('simulations');
                    setSimActiveSubTab('duel');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="flex-1 py-2 bg-[#2b2b2b] border border-st-orange text-st-orange font-bold rounded hover:bg-st-orange hover:text-[#2b2b2b] transition-colors"
                >
                  ⚔️ Duel (A)
                </button>
                <button 
                  onClick={() => {
                    const statsToTransfer = {};[ 'Str', 'Agi', 'Per', 'Int', 'Luck', 'Div', 'Corr' ].forEach(s => statsToTransfer[s] = base_stats[s] || 0);
                    setSetting('duelStatsB', statsToTransfer);
                    setActiveTab('simulations');
                    setSimActiveSubTab('duel');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="flex-1 py-2 bg-[#2b2b2b] border border-st-orange text-st-orange font-bold rounded hover:bg-st-orange hover:text-[#2b2b2b] transition-colors"
                >
                  ⚔️ Duel (B)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* --- TAB: INTERNAL UPGRADES --- */}
        {activeSubTab === 'upgrades_int' && (
          <div id="tour-setup-int-upgrades">
            <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 mb-4">
              <div data-tour="setup-hide-maxed" className="flex items-center gap-3">
                <button 
                  onClick={() => setHideMaxed(!hideMaxed)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none ${hideMaxed ? 'bg-st-orange' : 'bg-gray-300'}`}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-200 shadow-sm ${hideMaxed ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
                <span 
                  className="text-sm font-medium cursor-pointer select-none" 
                  onClick={() => setHideMaxed(!hideMaxed)}
                >
                  👀 Hide Maxed Upgrades
                </span>
              </div>
              
              <div className="flex items-center gap-3 hidden md:flex">
                <button 
                  onClick={() => setUseGridLayout(!useGridLayout)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none ${useGridLayout ? 'bg-st-orange' : 'bg-gray-300'}`}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-200 shadow-sm ${useGridLayout ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
                <span 
                  className="text-sm font-medium cursor-pointer select-none" 
                  onClick={() => setUseGridLayout(!useGridLayout)}
                >
                  📊 Grid Layout
                </span>
              </div>
            </div>
            <hr className="border-st-border mb-6" />

            <div className={useGridLayout ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" : "w-full md:w-1/2 lg:w-1/3 mx-auto flex flex-col gap-4"}>
              {Object.entries(INTERNAL_UPGRADE_CAPS).map(([upg_id, default_max_lvl]) => {
                  const id = parseInt(upg_id);
                  if (!asc1_unlocked && ASC1_LOCKED_UPGS.includes(id)) return null;
                  if (!asc2_unlocked && ASC2_LOCKED_UPGS.includes(id)) return null;
                  
                  const currentFloor = Number(current_max_floor) || 1;
                  if (currentFloor < (UPGRADE_LEVEL_REQS[id] || 0)) return null;
                  
                  let max_lvl = default_max_lvl;
                  if (id === 3 || id === 4 || id === 5) {
                      // Gem upgrades have a base cap of 5, so formula is: base(5) + arch_level - 1 = arch_level + 4
                      max_lvl = Math.min(max_lvl, (parseInt(arch_level) || 1) + 4);
                  }
                  
                  const current_lvl = upgrade_levels[id] ?? 0;
                  if (hideMaxed && current_lvl >= max_lvl) return null;

                  const name = UPGRADE_NAMES[id] || `Upgrade ${id}`;
                  const ascTier = asc2_unlocked ? 2 : (asc1_unlocked ? 1 : 0);

                  let nextCostStr = "Maxed";
                  let totalCostStr = "-";
                  let costIcon = null;

                  if (current_lvl < max_lvl) {
                      const next = calculateUpgradeCost(id, current_lvl + 1, ascTier);
                      if (next) {
                          const formatCost = (val) => {
                              if (val >= 1000000000) return (val / 1000000000).toFixed(2) + "b";
                              if (val >= 1000000) return (val / 1000000).toFixed(2) + "m";
                              if (val >= 1000) return (val / 1000).toFixed(1) + "k";
                              return Number(val.toFixed(2)).toString();
                          };

                          // Map currency to fragment tier or gems
                          const fragMap = { com: 1, rare: 2, epic: 3, leg: 4, myth: 5, div: 6, gems: "gems" };
                          const fragTier = fragMap[next.currency];
                          if (fragTier !== undefined) {
                              costIcon = <img src={FRAG_ICONS[fragTier]} alt="" className="w-4 h-4 inline-block" style={{ imageRendering: 'pixelated' }} onError={(e) => e.target.style.display = 'none'} />;
                          }

                          const currUI = { gems: 'Gems', com: 'Com', rare: 'Rare', epic: 'Epic', leg: 'Leg', myth: 'Myth', div: 'Div' }[next.currency] || next.currency;
                          nextCostStr = `${formatCost(next.amount)} ${currUI}`;

                          let totalAmount = 0;
                          for (let lvl = current_lvl + 1; lvl <= max_lvl; lvl++) {
                              const c = calculateUpgradeCost(id, lvl, ascTier);
                              if (c) totalAmount += c.amount;
                          }
                          totalCostStr = `${formatCost(totalAmount)} ${currUI}`;
                      }
                  }

                  return (
                    <div key={id} id={`setup-upg-${id}`} className="st-container flex flex-col items-center justify-center p-4">
                      <div className="text-center mb-2 h-10">
                        <span className="font-bold text-sm">{name}</span><br/>
                        <span className="text-xs text-st-text-light">(Max: {max_lvl})</span>
                      </div>
                      
                      <div className="w-full flex justify-center mb-3 h-20">
                        <img 
                          src={`/assets/upgrades/internal/${id}.png`} 
                          alt={name}
                          className="h-full w-auto object-contain"
                          style={{ imageRendering: 'pixelated' }}
                          onError={(e) => { e.target.style.display = 'none'; }}
                        />
                      </div>

                      <div className="w-full mb-3 text-xs text-st-text-light flex flex-col gap-1 bg-[#0E1117] p-2 rounded border border-st-border">
                         <div className="flex justify-between items-center"><span>Next Lvl:</span> <span className="font-bold text-st-text flex items-center gap-1">{costIcon}{nextCostStr}</span></div>
                         <div className="flex justify-between items-center"><span>To Max:</span> <span className="font-bold text-st-orange flex items-center gap-1">{costIcon}{totalCostStr}</span></div>
                      </div>

                      <div className="relative">
                        <input 
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          className="st-input pr-14"
                          value={current_lvl}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => setUpgradeLevel(id, parseIntStrict(e.target.value, 0))}
                          onBlur={(e) => setUpgradeLevel(id, Math.min(max_lvl, Math.max(0, parseIntStrict(e.target.value, 0))))}
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-st-text-light text-sm pointer-events-none select-none">
                          / {max_lvl}
                        </span>
                      </div>
                      <div className="flex flex-wrap justify-center gap-1 mt-2 w-full">
                        <button onClick={() => setUpgradeLevel(id, Math.max(0, current_lvl - 5))} className="flex-1 min-w-10 px-1 py-1 text-xs bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors">-5</button>
                        <button onClick={() => setUpgradeLevel(id, Math.max(0, current_lvl - 1))} className="flex-1 min-w-10 px-1 py-1 text-xs bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors">-1</button>
                        <button onClick={() => setUpgradeLevel(id, Math.min(max_lvl, current_lvl + 1))} className="flex-1 min-w-10 px-1 py-1 text-xs bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors">+1</button>
                        <button onClick={() => setUpgradeLevel(id, Math.min(max_lvl, current_lvl + 5))} className="flex-1 min-w-10 px-1 py-1 text-xs bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors">+5</button>
                        <button onClick={() => setUpgradeLevel(id, max_lvl)} className="flex-1 min-w-10 px-1 py-1 text-xs font-bold bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors">Max</button>
                      </div>
                    </div>
                  );
                })}
              </div>
          </div>
        )}

        {/* --- TAB: EXTERNAL UPGRADES --- */}
        {activeSubTab === 'upgrades_ext' && (
          <div id="tour-setup-ext-upgrades">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {EXTERNAL_UI_GROUPS.map((group) => {
                  if (group.id === 'hestia' || group.id === 'hades') return null; 
                  const current_val = external_levels[group.rows[0]] ?? (group.id === 'founder' ? -1 : 0);
                  // Ascension 1 unlocks at Obelisk 66; applied on blur so typing a new level is not clamped per keystroke.
                  const min_val = group.id === 'obelisk' && asc1_unlocked ? 66 : (group.ui_type === 'pet' ? -1 : 0);
                  
                  return (
                    <div key={group.id} id={`setup-ext-${group.id}`} className="st-container flex flex-col items-center justify-between p-4 text-center">
                      <span className="font-bold text-sm mb-4">{group.name}</span>
                      
                      <div className="flex flex-col items-center justify-center flex-grow mb-4 gap-2">
                        {group.ui_type === 'skill' && group.imgs?.map((img, i) => (
                          <img key={i} src={`/assets/upgrades/external/${img}`} alt={group.name} style={{ imageRendering: 'pixelated', width: i === 0 ? UI_EXT_SKILL_ICON : UI_EXT_SKILL_TEXT }} onError={(e) => e.target.style.display = 'none'} />
                        ))}
                        {group.img && (
                          <img src={`/assets/upgrades/external/${group.img}`} alt={group.name} style={{ imageRendering: 'pixelated', width: UI_EXT_IMG_STD, maxHeight: group.img_max_height, objectFit: 'contain' }} onError={(e) => e.target.style.display = 'none'} />
                        )}
                        {group.ui_type === 'card' && current_val > 0 && (
                          <div className="relative flex items-center justify-center" style={{ width: UI_BLOCK_CARD_WIDTH * 0.8, height: UI_BLOCK_CARD_WIDTH * 1.0 }}>
                            <img src={`/assets/cards/backgrounds/${current_val}.png`} className="absolute inset-0 w-full h-full object-contain" style={{ imageRendering: 'pixelated' }} />
                            <img src={`/assets/cards/cores/20_Misc_Arch_Ability_face.png`} className="absolute inset-0 w-full h-full object-contain drop-shadow-md" style={{ imageRendering: 'pixelated', transform: `translate(${UI_EXT_CARD_CBLOCK_X_OFFSET}px, ${UI_EXT_CARD_CBLOCK_Y_OFFSET}px) scale(${UI_CARD_CBLOCK_SCALE})` }} onError={(e) => e.target.style.display = 'none'}/>
                          </div>
                        )}
                        {group.ui_type === 'card' && current_val === 0 && <span className="text-xs text-st-text-light">(Card Not Unlocked)</span>}
                        
                        {group.id === 'geoduck' && (
                          <>
                            <label className="flex items-start gap-2 cursor-pointer font-bold mb-1 text-xs mt-2 text-left leading-tight">
                              <input type="checkbox" checked={geoduck_unlocked} onChange={(e) => setSetting('geoduck_unlocked', e.target.checked)} className="w-5 h-5 accent-st-orange shrink-0 mt-0.5" />
                              <span>Geoduck Leg Fish T1 Tribute Completed</span>
                            </label>
                            <span className="text-xs text-st-text-light mt-1 text-center">Enter Number of Mythic Chests Owned</span>
                          </>
                        )}
                        
                        {(group.id === 'axolotl' || group.id === 'dino') && (
                          <label className="flex items-start gap-2 cursor-pointer font-bold mb-1 text-xs mt-2 text-left leading-tight">
                            <input 
                              type="checkbox" 
                              checked={current_val >= 0} 
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setExternalGroup(group.rows, 0);
                                } else {
                                  setExternalGroup(group.rows, -1);
                                }
                              }} 
                              className="w-5 h-5 accent-st-orange shrink-0 mt-0.5" 
                            />
                            <span>{group.id === 'axolotl' ? 'Axolotl Pet Unlocked' : 'Dino Pet Unlocked'}</span>
                          </label>
                        )}

                        {group.id === 'founder' && (
                          <label className="flex items-start gap-2 cursor-pointer font-bold mb-1 text-xs mt-2 text-left leading-tight">
                            <input
                              type="checkbox"
                              checked={current_val >= 0}
                              onChange={(e) => setExternalGroup(group.rows, e.target.checked ? 0 : -1)}
                              className="w-5 h-5 accent-st-orange shrink-0 mt-0.5"
                            />
                            <span>Founder Purchased</span>
                          </label>
                        )}
                      </div>

                      {(group.ui_type === 'number' || group.ui_type === 'pet' || group.ui_type === 'card') && (
                        <>
                          <input 
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9-]*"
                            className={`st-input ${(group.id === 'geoduck' && !geoduck_unlocked) || ((group.id === 'axolotl' || group.id === 'dino') && current_val < 0) || (group.id === 'founder' && current_val < 0) ? 'opacity-30 cursor-not-allowed' : ''}`} 
                            value={current_val >= 0 ? current_val : 0} 
                            disabled={(group.id === 'geoduck' && !geoduck_unlocked) || ((group.id === 'axolotl' || group.id === 'dino') && current_val < 0) || (group.id === 'founder' && current_val < 0)} 
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => {
                              const val = parseIntStrict(e.target.value, 0);
                              if (group.id === 'axolotl' || group.id === 'dino' || group.id === 'founder') {
                                setExternalGroup(group.rows, Math.max(0, val));
                              } else {
                                setExternalGroup(group.rows, val);
                              }
                            }} 
                            onBlur={(e) => {
                              const val = parseIntStrict(e.target.value, 0);
                              if (group.id === 'axolotl' || group.id === 'dino' || group.id === 'founder') {
                                setExternalGroup(group.rows, Math.min(group.max !== undefined ? group.max : 11, Math.max(0, val)));
                              } else {
                                setExternalGroup(group.rows, Math.min(group.max !== undefined ? group.max : 9999, Math.max(min_val, val)));
                              }
                            }}
                          />
                          <div className="flex flex-wrap justify-center gap-1 mt-2 w-full">
                            <button 
                              onClick={() => {
                                if (group.id === 'axolotl' || group.id === 'dino' || group.id === 'founder') {
                                  setExternalGroup(group.rows, Math.max(0, current_val - 1));
                                } else {
                                  setExternalGroup(group.rows, Math.max(min_val, current_val - 1));
                                }
                              }} 
                              disabled={(group.id === 'geoduck' && !geoduck_unlocked) || ((group.id === 'axolotl' || group.id === 'dino') && current_val < 0) || (group.id === 'founder' && current_val < 0)}
                              className="flex-1 min-w-10 px-1 py-1 text-xs bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                            >-1</button>
                            <button 
                              onClick={() => setExternalGroup(group.rows, Math.min(group.max !== undefined ? group.max : 9999, current_val + 1))} 
                              disabled={(group.id === 'geoduck' && !geoduck_unlocked) || ((group.id === 'axolotl' || group.id === 'dino') && current_val < 0) || (group.id === 'founder' && current_val < 0)}
                              className="flex-1 min-w-10 px-1 py-1 text-xs bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                            >+1</button>
                            {(group.id === 'axolotl' || group.id === 'dino') && (
                              <button 
                                onClick={() => setExternalGroup(group.rows, group.max)} 
                                disabled={current_val < 0}
                                className="flex-1 min-w-10 px-1 py-1 text-xs font-bold bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                              >Max</button>
                            )}
                          </div>
                        </>
                      )}
                      
                      {(group.ui_type === 'skill' || group.ui_type === 'bundle') && (
                        <label className="flex items-center gap-2 cursor-pointer font-medium mt-2">
                          <input type="checkbox" checked={current_val === 1} onChange={(e) => setExternalGroup(group.rows, e.target.checked ? 1 : 0)} className="w-4 h-4 accent-st-orange" />
                          Unlocked
                        </label>
                      )}

                      {/* Arch Ability Infernal Bonus Special UI */}
                      {group.id === 'arch_card' && current_val === 4 && (
                        <div className="mt-4 w-full">
                          <span className="text-xs font-bold text-st-red mb-1 block">Infernal Cooldown Bonus %</span>
                          <input 
                            type="text" 
                            className="st-input" 
                            value={arch_ability_infernal_bonus} 
                            onChange={(e) => {
                              let val = e.target.value.replace('+', '');
                              if (val !== "" && val !== "-" && !val.startsWith('-')) {
                                val = '-' + val;
                              }
                              setSetting('arch_ability_infernal_bonus', val);
                            }} 
                            onBlur={(e) => {
                              let val = parseFloat(e.target.value);
                              if (isNaN(val)) val = 0;
                              if (val > 0) val = -val;
                              setSetting('arch_ability_infernal_bonus', val.toString());
                            }}
                          />
                        </div>
                      )}

                      {/* Kromak Statue Special UI: Toggle + Gilded Count */}
                      {group.id === 'kromak' && (
                        <div className="w-full space-y-3 mt-2">
                          <label className="flex items-center gap-2 cursor-pointer font-medium">
                            <input 
                              type="checkbox" 
                              checked={current_val === 1} 
                              onChange={(e) => setExternalGroup([group.rows[0]], e.target.checked ? 1 : 0)} 
                              className="w-4 h-4 accent-st-orange" 
                            />
                            Kromak Statue Upgraded
                          </label>
                          <div className={`space-y-2 ${current_val === 0 ? 'opacity-30' : ''}`}>
                            <span className="text-xs text-st-text-light block text-center">W4 Statues Gilded (0-9)</span>
                            <input 
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              className="st-input"
                              value={external_levels[group.rows[1]] ?? 0} 
                              disabled={current_val === 0}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) => {
                                const val = parseIntStrict(e.target.value, 0);
                                setExternalGroup([group.rows[1]], val);
                              }} 
                              onBlur={(e) => {
                                const val = parseIntStrict(e.target.value, 0);
                                setExternalGroup([group.rows[1]], Math.min(group.max, Math.max(0, val)));
                              }}
                            />
                            <div className="flex gap-1 w-full">
                              <button 
                                onClick={() => {
                                  const gilded = external_levels[group.rows[1]] ?? 0;
                                  setExternalGroup([group.rows[1]], Math.max(0, gilded - 1));
                                }} 
                                disabled={current_val === 0}
                                className="flex-1 px-1 py-1 text-xs bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                              >-1</button>
                              <button 
                                onClick={() => {
                                  const gilded = external_levels[group.rows[1]] ?? 0;
                                  setExternalGroup([group.rows[1]], Math.min(group.max, gilded + 1));
                                }} 
                                disabled={current_val === 0}
                                className="flex-1 px-1 py-1 text-xs bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                              >+1</button>
                              <button 
                                onClick={() => setExternalGroup([group.rows[1]], group.max)} 
                                disabled={current_val === 0}
                                className="flex-1 px-1 py-1 text-xs font-bold bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                              >Max</button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {activeSubTab === 'cards' && (
          <div id="tour-setup-cards">
            
            {/* INFERNAL CARDS UI HEADER */}
            <div className="st-container mb-6 flex flex-col sm:flex-row gap-4 items-center bg-st-secondary/50">
              <div data-tour="setup-total-infernal" className="w-full sm:w-1/2">
                <label className="font-bold text-sm block mb-1">Total Infernal Cards (Global)</label>
                <span className="text-xs text-st-text-light block mb-2 leading-tight">Sum of all Infernal cards you own across all categories (Archaeology, Fishing, etc). Used for the Infernal Multiplier.</span>
                <input 
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  className="st-input bg-st-bg" 
                  value={total_infernal_cards} 
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setSetting('total_infernal_cards', parseIntStrict(e.target.value, 0))}
                  onBlur={(e) => setSetting('total_infernal_cards', Math.max(0, parseIntStrict(e.target.value, 0)))}
                />
                <div className="flex flex-wrap justify-center gap-1 mt-2 w-full">
                  <button onClick={() => setSetting('total_infernal_cards', Math.max(0, total_infernal_cards - 1))} className="flex-1 min-w-10 px-1 py-1 text-xs bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors">-1</button>
                  <button onClick={() => setSetting('total_infernal_cards', total_infernal_cards + 1)} className="flex-1 min-w-10 px-1 py-1 text-xs bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors">+1</button>
                </div>
              </div>
              <div className="w-full sm:w-1/2 sm:border-l border-st-border sm:pl-6">
                <div className="text-center sm:text-left mb-3">
                  <span className="text-sm font-bold block mb-1">🔥 Infernal Arch Card Bonus</span>
                  <span className="text-lg font-bold text-st-orange">
                    {calculated_stats?.infernal_multiplier 
                      ? `${Number(calculated_stats.infernal_multiplier).toLocaleString(undefined, {minimumFractionDigits: 4, maximumFractionDigits: 4})}x` 
                      : "(Syncing...)"}
                  </span>
                </div>
                <button
                  onClick={() => setActiveSubTab('idols')}
                  className="w-full px-3 py-2 bg-st-secondary border border-st-orange text-st-orange font-bold text-xs rounded hover:bg-st-orange hover:text-[#2b2b2b] transition-colors"
                >
                  🗿 Enable Infernal Cards (Go to Arch Idols)
                </button>
              </div>
            </div>

            <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
              <img src="/assets/cards/cores/div1.png" alt="icon" className="w-8 h-8" style={{ imageRendering: 'pixelated' }} onError={(e) => e.target.style.display = 'none'}/>
              Block Card Collection
            </h3>
            <hr className="border-st-border mb-6" />

            <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-9 gap-2">
              {CARD_TYPES.map(o_type => {
                return[1, 2, 3, 4].map(tier_num => {
                  const card_id = `${o_type}${tier_num}`;
                  let is_locked = false;
                  if (tier_num === 4 && !asc2_unlocked) is_locked = true;
                  if (o_type === 'div' && !asc1_unlocked) is_locked = true;

                  const user_tier = cards[card_id] ?? 0;
                  const max_card_level = hades_unlocked ? 4 : 3;
                  const infData = INFERNAL_CARD_BONUSES[card_id];
                  const infMult = calculated_stats?.infernal_multiplier || 1.0;

                  return (
                    <div key={card_id} id={`setup-card-${card_id}`} className={`st-container p-2 flex flex-col items-center justify-between h-full ${is_locked ? 'opacity-40' : ''}`}>
                      <div className="flex flex-col items-center w-full">
                        <div className="font-bold text-xs mb-2 capitalize">{card_id}</div>
                        
                        <div className="relative mb-3 flex items-center justify-center" style={{ width: UI_BLOCK_CARD_WIDTH * 0.6, height: UI_BLOCK_CARD_WIDTH * 0.8 }}>
                          {user_tier > 0 && !is_locked ? (
                            <>
                              <img src={`/assets/cards/backgrounds/${user_tier}.png`} className="absolute inset-0 w-full h-full object-contain" style={{ imageRendering: 'pixelated' }} />
                              <img src={`/assets/cards/cores/${card_id}.png`} className="absolute inset-0 w-full h-full object-contain drop-shadow-md" style={{ imageRendering: 'pixelated', transform: `translate(${UI_BLOCK_CARD_X_OFFSET}px, ${UI_BLOCK_CARD_Y_OFFSET}px) scale(${UI_CARD_CBLOCK_SCALE})` }} />
                            </>
                          ) : (
                            <div className="text-xs text-st-text-light mt-4">(Locked)</div>
                          )}
                        </div>

                        <select 
                          className="st-input p-1 text-sm w-full cursor-pointer disabled:opacity-50"
                          value={is_locked ? 0 : user_tier}
                          onChange={(e) => setCardLevel(card_id, parseInt(e.target.value) || 0)}
                          disabled={is_locked}
                        >
                          <option value={0}>None</option>
                          <option value={1}>Regular</option>
                          <option value={2}>Gilded</option>
                          {max_card_level >= 3 && <option value={3}>Poly</option>}
                          {hades_unlocked && <option value={4}>Infernal</option>}
                        </select>
                      </div>
                      
                      {infData && (
                        <div id={`setup-card-info-${card_id}`} className="h-10 mt-3 flex flex-col items-center justify-center w-full text-center border-t border-st-border/50 pt-2">
                          {user_tier >= 3 ? (() => {
                            // Override the legacy 1.126 reverse-engineering hack with the true 1.0 base
                            const trueBase = (card_id === 'div3' && infData.base === 1.126) ? 1.0 : infData.base;
                            const rawVal = trueBase * infMult;
                            const decMult = Math.pow(10, infData.dec);
                            const rounded = Math.floor(rawVal * decMult + 0.5) / decMult;
                            
                            let displayVal = "";
                            if (infData.isPct) {
                                // Number() naturally drops trailing zeroes off the toFixed string
                                displayVal = `+${Number((rounded * 100).toFixed(2))}%`;
                            } else {
                                displayVal = `+${rounded}`;
                            }

                            return (
                              <>
                                <span className="text-[10px] text-st-orange font-bold uppercase whitespace-nowrap">🔥 {displayVal}</span>
                                <span className="text-[9px] text-st-text-light leading-tight mt-0.5">{infData.text}</span>
                              </>
                            );
                          })() : (
                            <div className="opacity-30 select-none flex flex-col items-center">
                              <span className="text-[10px] font-bold">🔒 Infernal</span>
                              <span className="text-[9px]">Locked</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                });
              })}
            </div>
          </div>
        )}

        {activeSubTab === 'idols' && (
          <div>
            <div className="text-center mb-6">
              <h3 className="text-2xl font-bold mb-2">🗿 Arch Idols</h3>
              <p className="text-st-text-light">Manage your Early/Late-Game Asc1 Idols here.</p>
            </div>
            
            {!asc1_unlocked ? (
              <div id="setup-idols-locked" className="p-4 bg-yellow-50 dark:bg-yellow-900/20 dark:text-yellow-200 border-l-4 border-yellow-400 text-yellow-700 rounded mb-6">
                🔒 Arch Idols important for the simulator are locked until Ascension 1.
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-6 justify-start items-start">
                <div id="setup-ext-hestia" className="st-container flex flex-col items-center p-4 w-full sm:w-64">
                  <div className="text-center mb-4">
                    <span className="font-bold">Hestia Idol</span><br/>
                    <span className="text-xs text-st-text-light">(Max: 3000)</span>
                  </div>
                  <div className="w-full flex justify-center mb-4">
                    <img src="/assets/upgrades/idols/hestia_idol.png" alt="Hestia" className="h-auto object-contain" style={{ width: UI_EXT_IMG_STD, imageRendering: 'pixelated' }} onError={(e) => e.target.style.display = 'none'} />
                  </div>
                  <div className="w-full mt-auto">
                    <hr className="border-st-border mb-4"/>
                    <div className="relative">
                      <input 
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        className="st-input pr-16"
                        value={external_levels[4] !== undefined ? external_levels[4] : 0} 
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => setExternalGroup([4], parseIntStrict(e.target.value, 0))} 
                        onBlur={(e) => setExternalGroup([4], Math.min(3000, Math.max(0, parseIntStrict(e.target.value, 0))))}
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-st-text-light text-sm pointer-events-none select-none">
                        / 3000
                      </span>
                    </div>
                    <div className="flex flex-wrap justify-center gap-1 mt-2 w-full">
                      <button onClick={() => setExternalGroup([4], Math.max(0, (external_levels[4] || 0) - 1))} className="flex-1 min-w-10 px-1 py-1 text-xs bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors">-1</button>
                      <button onClick={() => setExternalGroup([4], Math.min(3000, (external_levels[4] || 0) + 1))} className="flex-1 min-w-10 px-1 py-1 text-xs bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors">+1</button>
                      <button onClick={() => setExternalGroup([4], 3000)} className="flex-1 min-w-10 px-1 py-1 text-xs font-bold bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors">Max</button>
                    </div>
                  </div>
                </div>

                <div id="setup-ext-hades" className="st-container flex flex-col items-center p-4 w-full sm:w-64">
                  <div className="text-center mb-4">
                    <span className="font-bold">Hades Idol</span><br/>
                    <span className="text-xs text-st-text-light">(Max: 6666)</span>
                  </div>
                  <div className="w-full flex justify-center mb-4">
                    <img src="/assets/upgrades/idols/hades_idol.png" alt="Hades" className="h-auto object-contain" style={{ width: UI_EXT_IMG_STD, imageRendering: 'pixelated' }} onError={(e) => e.target.style.display = 'none'} />
                  </div>
                  <div className="w-full mt-auto">
                    <hr className="border-st-border mb-4"/>
                    
                    <label className="flex items-start gap-2 cursor-pointer font-bold mb-2 text-xs text-left leading-tight">
                      <input 
                        type="checkbox" 
                        checked={hades_unlocked} 
                        onChange={(e) => setSetting('hades_unlocked', e.target.checked)} 
                        className="w-5 h-5 accent-st-orange shrink-0 mt-0.5" 
                      />
                      <span>
                        Hades Idol Unlocked
                        <span className="block text-st-text-light font-normal mt-1">
                          Prerequisites: Arch Lv 85 + Blackened Basker Legendary Fish T2
                        </span>
                      </span>
                    </label>
                    
                    <div className="bg-st-orange/10 border-l-4 border-st-orange p-2 rounded text-xs mb-3">
                      <span className="font-bold text-st-orange">🔥 Enables Infernal Cards</span>
                      <p className="text-st-text-light mt-1 leading-tight">
                        Checking this box unlocks the Infernal tier (tier 4) for all block cards in the Block Cards tab.
                      </p>
                    </div>
                    
                    <div className="relative">
                      <input 
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        className={`st-input pr-16 ${!hades_unlocked ? 'opacity-30 cursor-not-allowed' : ''}`}
                        value={external_levels[21] !== undefined ? external_levels[21] : 0} 
                        disabled={!hades_unlocked}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => setExternalGroup([21], parseIntStrict(e.target.value, 0))}
                        onBlur={(e) => setExternalGroup([21], Math.min(6666, Math.max(0, parseIntStrict(e.target.value, 0))))}
                      />
                      <span className={`absolute right-3 top-1/2 -translate-y-1/2 text-st-text-light text-sm pointer-events-none select-none ${!hades_unlocked ? 'opacity-30' : ''}`}>
                        / 6666
                      </span>
                    </div>
                    <div className="flex flex-wrap justify-center gap-1 mt-2 w-full">
                      <button onClick={() => setExternalGroup([21], Math.max(0, (external_levels[21] || 0) - 1))} disabled={!hades_unlocked} className="flex-1 min-w-10 px-1 py-1 text-xs bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors disabled:opacity-30 disabled:cursor-not-allowed">-1</button>
                      <button onClick={() => setExternalGroup([21], Math.min(6666, (external_levels[21] || 0) + 1))} disabled={!hades_unlocked} className="flex-1 min-w-10 px-1 py-1 text-xs bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors disabled:opacity-30 disabled:cursor-not-allowed">+1</button>
                      <button onClick={() => setExternalGroup([21], 6666)} disabled={!hades_unlocked} className="flex-1 min-w-10 px-1 py-1 text-xs font-bold bg-st-secondary text-st-text rounded border border-st-border hover:border-st-orange transition-colors disabled:opacity-30 disabled:cursor-not-allowed">Max</button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

      </div>

      {showDiffModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="st-container w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden bg-st-bg">
            <div className="flex justify-between items-center mb-4 border-b border-st-border pb-2 shrink-0">
              <h3 className="text-xl font-bold flex items-center gap-2"><span>🔍</span> Unsaved Changes</h3>
              <div className="flex items-center gap-4">
                <button 
                  onClick={() => {
                    loadProfile(activeProfileId);
                    setShowDiffModal(false);
                  }} 
                  className="text-sm text-red-400 hover:text-red-300 font-bold flex items-center gap-1 transition-colors"
                  title="Discard all unsaved changes"
                >
                  <span className="text-base">↩️</span> Undo All
                </button>
                <button onClick={() => setShowDiffModal(false)} className="text-st-text-light hover:text-red-500 font-bold text-2xl leading-none">&times;</button>
              </div>
            </div>
            
            <div className="overflow-y-auto flex-1 pr-2 space-y-6 min-h-[200px]">
              {diffs.length === 0 ? (
                <div className="text-st-text-light text-center py-8">No differences found!</div>
              ) : (
                Object.entries(
                  diffs.reduce((acc, curr) => {
                    if (!acc[curr.cat]) acc[curr.cat] = [ ];
                    acc[curr.cat].push(curr);
                    return acc;
                  }, {})
                ).map(([cat, items]) => (
                  <div key={cat}>
                    <h4 className="font-bold text-st-orange mb-2 border-b border-st-border/50 pb-1">{cat}</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                      {items.map((item, idx) => (
                        <div key={idx} className="flex justify-between items-center bg-st-secondary/50 p-2 rounded border border-st-border/50 shadow-sm hover:border-st-orange/50 transition-colors group">
                          <span className="font-medium truncate mr-2" title={item.label}>{item.label}</span>
                          <div className="flex items-center gap-3">
                            <div className="flex items-center gap-2 whitespace-nowrap font-mono text-xs">
                              <span className="text-red-400 line-through truncate max-w-[60px]" title={String(item.oldV)}>{String(item.oldV)}</span>
                              <span className="text-st-text-light">➔</span>
                              <span className="text-green-400 font-bold truncate max-w-[60px]" title={String(item.newV)}>{String(item.newV)}</span>
                            </div>
                            <button 
                              onClick={item.undoFn} 
                              className="text-st-text-light hover:text-red-400 transition-opacity opacity-50 hover:opacity-100 p-0.5" 
                              title="Revert to saved value"
                            >
                              ↩️
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
            
            <div className="mt-4 pt-4 border-t border-st-border flex gap-4 shrink-0">
              <button onClick={() => setShowDiffModal(false)} className="flex-1 py-2 bg-st-secondary border border-st-border text-st-text font-bold rounded hover:border-st-orange transition-colors">Close</button>
              <button 
                onClick={() => {
                  saveToProfile(activeProfileId);
                  setShowDiffModal(false);
                }} 
                className="flex-1 py-2 bg-[#2b2b2b] border border-st-orange text-st-orange font-bold rounded hover:bg-st-orange hover:text-[#2b2b2b] transition-colors"
              >
                💾 Update Loadout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}