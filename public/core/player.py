# ==============================================================================
# Script: core/player.py
# Version: 3.0.0 (Modular Architecture)
# Description: Pure mathematical engine for the Player. Takes base stats and 
#              upgrades, and dynamically calculates all combat and reward properties.
# ==============================================================================

import math
import struct

# Internal upgrade level caps
INTERNAL_UPGRADE_CAPS = {
    3: 50, 4: 25, 5: 25, 8: 3, 9: 25, 10: 25, 11: 25, 12: 5, 13: 25,
    14: 20, 15: 20, 16: 10, 17: 15, 18: 15, 19: 30, 20: 25, 21: 20,
    22: 10, 23: 5, 24: 30, 25: 5, 26: 5, 27: 30, 28: 15, 29: 10,
    30: 20, 31: 10, 32: 5, 33: 5, 34: 5, 35: 5, 36: 20, 37: 20,
    38: 20, 39: 20, 40: 20, 41: 1, 42: 1, 43: 1, 44: 1, 45: 1,
    46: 30, 47: 1, 48: 5, 49: 5, 50: 25, 51: 5, 52: 10, 53: 40,
    54: 50, 55: 10
}

class Player:
    UPGRADE_DEF = {
        3:  ("Gem Stamina", 2.0, 0.0005),
        4:  ("Gem Exp", 0.05, 0.0005),
        5:  ("Gem Loot", 0.02, 0.0005),
        9:  ("Flat Damage", 1.0, None),
        10: ("Armor Pen.", 1.0, None),
        11: ("Exp. Gain", 0.02, None),
        12: ("Stat Points", 1.0, None),
        13: ("Crit Chance/Damage", 0.0025, 0.01),
        14: ("Max Sta/Sta Mod Chance", 2.0, 0.0005),
        15: ("Flat Damage", 2.0, None),
        16: ("Loot Mod Gain", 0.3, None),
        17: ("Unlock Fairy/Armor Pen", 3.0, None), 
        18: ("Enrage&Crit Dmg/Enrage Cooldown", 0.02, -1.0),
        19: ("Gleaming Floor Chance", 0.001, None), 
        20: ("Flat Dmg/Super Crit Chance", 2.0, 0.0035),
        21: ("Exp Gain/Fragment Gain", 0.03, 0.02),
        22: ("Flurry Sta Gain/Flurr Cooldown", 1.0, -1.0),
        23: ("Max Sta/Sta Mod Gain", 4.0, 1.0),
        24: ("All Mod Chances", 0.0002, None),
        25: ("Flat Dmg/Damage Up", 0.2, 0.001),
        26: ("Max Sta/Mod Chance", 1.0, 0.0002),
        27: ("Unlock Ability Fairy/Loot Mod Gain", 0.05, None),
        28: ("Exp Gain/Max Sta", 0.05, 0.01),
        29: ("Armor Pen/Ability Cooldowns", 0.02, -1.0),
        30: ("Crit Dmg/Super Crit Dmg", 0.02, 0.02),
        31: ("Quake Atks/Cooldown", 1.0, -2.0),
        32: ("Flat Dmg/Enrage Cooldown", 3.0, -1.0),
        33: ("Mod Chance/Armor Pen", 0.0001, 1.0),
        34: ("Buff Divinity[Div Stats Up]", 0.2, None), 
        35: ("Exp Gain/Mod Ch.", 0.01, 0.0001),
        36: ("Damage Up/Armor Pen", 0.02, 3.0),
        37: ("Super Crit/Ultra Crit Chance", 0.0035, 0.01),
        38: ("Exp Mod Gain/Chance", 0.1, 0.001),
        39: ("Ability Insta Chance/Max Sta", 0.003, 4.0),
        40: ("Ultra Crit Dmg/Sta Mod Chance", 0.02, 0.0003),
        41: ("Poly Card Bonus", 0.15, None),
        42: ("Frag Gain Mult", None, None),
        43: ("Sta Mod Gain", 2.0, None),
        44: ("All Mod Chances", 0.015, None),
        45: ("Exp Gain/All Stat Cap Inc.", 2.0, 5.0),
        46: ("Gleaming Floor Multi", 0.03, None), 
        47: ("Damage Up/Crit Dmg Up", 0.01, 0.01),
        48: ("Gold Crosshair Chance/Auto-Tap Chance", 0.01, 0.01),
        49: ("Flat Dmg/Ultra Crit Chance", 3.0, 0.005),
        50: ("Ability Insta Chance/Sta Mod Chance", 0.001, 0.001),
        51: ("Dmg Up/Exp Gain", 0.1, 0.1),
        52: ("[Corruption Buff] Dmg Up / Mod Multi Up", 0.002, 0.0002), 
        53: ("Super Crit Dmg/Exp Mod Gain", 0.005, 0.02),
        54: ("Max Sta/Crosshair Auto-Tap Chance", 0.005, 0.002),
        55: ("All Mod Multipliers", 0.02, None) 
    }

    EXTERNAL_DEF = {
        4:  ("Idol", "Hestia (Fragment Gain)"),
        5:  ("Pet Skin", "Axolotl (Fragment Gain)"),
        6:  ("Pet Skin", "Dino (Astraeus&Chione Idol Cap)"),
        7:  ("Pet Skin", "Dino (Aphrodite&Tethys Idol Cap)"),
        8:  ("Leg Fish Tribute", "Geoduck (Frag Gain per Myth Chest Owned)"),
        9:  ("Skill Tree", "Avada Keda- Skill (Ability Duration)"),
        10: ("Skill Tree", "Avada Keda- Skill (Ability Cooldown)"),
        11: ("Skill Tree", "Avada Keda- Skill (Ability Instacharge Chance)"),
        12: ("Skill Tree", "Block Bonker (Dmg per Highest Floor)"),
        13: ("Skill Tree", "Block Bonker (Max Sta per Highest Floor)"),
        14: ("Skill Tree", "Block Bonker (Speed Mod Gain per Highest Floor)"),
        15: ("Store VPs", "Archaeology Bundle (Frag Gain)"),
        16: ("Store VPs", "Ascension Bundle VP (Exp Mult)"),
        17: ("Store VPs", "Ascension Bundle VP (Crosshair Auto-Tap Chance)"),
        18: ("Store VPs", "Ascension Bundle VP (Loot Mod Chance)"),
        19: ("Store VPs", "Ascension Bundle VP (Golden Crosshair Chance)"),
        20: ("Cards", "Arch Ability Misc Card (Ability Cooldown Reduction)"),
        21: ("Idol", "Hades Idol (Infernal Multiplier)"),
        22: ("Star", "Lynx Star (Infernal Card Multiplier)"),
        23: ("Statue", "Kromak Statue Upgraded (Infernal Card Multiplier)"),
        24: ("Statue Count", "W4 Statues Gilded (Infernal Card Multiplier)"),
        25: ("World Quest", "World Quest 22 (Infernal Card Multiplier)"),
        26: ("Divine Challenge", "Divine Challenge 14 (Fragment Gain)"),
        27: ("Divine Challenge", "Divine Challenge 17 (Infernal Card Multiplier)"),
        28: ("Obelisk", "Obelisk Level (Fragment Gain at 38, Loot Mod Chance at 66)"),
        29: ("Founder Lounge", "Founder Lounge Tier (Fragment Gain)")
    }

    def __init__(self):
        self.asc1_unlocked = False
        self.asc2_unlocked = False     
        self.arch_level = 1            
        self.current_max_floor = 100   
        self.base_damage_const = 10    
        
        self.hades_idol_level = 0
        self.total_infernal_cards = 0
        self.arch_ability_infernal_bonus = 0.0 
        self.starting_speed_pool = 0
        
        # ==============================================================================
        # PHASE 11 OPTIMIZATION: Infernal Bonus Cache
        # Pre-computed infernal bonuses for all 28 block types to eliminate repeated
        # dictionary creation and lookups in inf() method (called 39 times per property access)
        # ==============================================================================
        self._infernal_cache = None  # Populated by _cache_infernal_bonuses()
        
        self.base_stats = {
            'Str': 0, 'Agi': 0, 'Per': 0, 'Int': 0, 'Luck': 0, 'Div': 0, 'Corr': 0
        }

        self.upgrade_levels = {}
        self.upgrades = {}
        self.external_levels = {}
        self.external = {}
        
        for row in self.UPGRADE_DEF.keys(): self.set_upgrade_level(row, 0)
        for row in self.EXTERNAL_DEF.keys(): self.set_external_level(row, 0)
        self._init_cards()

    def fast_clone(self):
        # ~10x faster than copy.deepcopy: all dict values are primitives,
        # so shallow dict copies are correct. Used per-task in the worker
        # pool and per-iteration in the calc worker's full sim loop.
        p = Player.__new__(Player)
        p.asc1_unlocked = self.asc1_unlocked
        p.asc2_unlocked = self.asc2_unlocked
        p.arch_level = self.arch_level
        p.current_max_floor = self.current_max_floor
        p.base_damage_const = self.base_damage_const
        p.hades_idol_level = self.hades_idol_level
        p.total_infernal_cards = self.total_infernal_cards
        p.arch_ability_infernal_bonus = self.arch_ability_infernal_bonus
        p.starting_speed_pool = self.starting_speed_pool
        p._infernal_cache = None
        p.base_stats = dict(self.base_stats)
        p.upgrade_levels = dict(self.upgrade_levels)
        p.upgrades = dict(self.upgrades)
        p.external_levels = dict(self.external_levels)
        p.external = dict(self.external)
        p.cards = dict(self.cards)
        return p

    # --------------------------------------------------------------------------
    # ROUNDING HELPERS
    # --------------------------------------------------------------------------
    def _gm_int(self, val, drift=1):
        """
        Simulates GameMaker's rounding behavior (0.5 always rounds up, NOT banker's rounding).
        drift=0  : Standard GameMaker round (0.5 → up)
        drift=1  : Ceiling (always round up)
        drift=-1 : Floor (always round down)
        """
        import math
        if drift == 0:
            # GameMaker round: 0.5 always rounds up (NOT banker's rounding)
            return float(int(val + 0.5) if val >= 0 else int(val - 0.5))
        elif drift == 1:
            return float(math.ceil(val))
        else:  # drift == -1
            return float(math.floor(val))

    def _gm_mult(self, val, decimals=2):
        """Applies banker's rounding for GameMaker UI string formatting."""
        return round(val, decimals)

    # --------------------------------------------------------------------------
    # ENGINE VALUE SETTERS
    # --------------------------------------------------------------------------
    def set_upgrade_level(self, row, lvl):
        """Set upgrade level with automatic cap enforcement"""
        cap = INTERNAL_UPGRADE_CAPS.get(row)
        if cap is not None:
            # Gem upgrades (3, 4, 5) have dynamic cap: arch_level + 4
            if row in [3, 4, 5]:
                gem_cap = self.arch_level + 4
                cap = min(cap, gem_cap)
            lvl = max(0, min(lvl, cap))
        self.upgrade_levels[row] = lvl
        if row == 42:
            self.upgrades['F42'] = 1.0 if lvl == 0 else 1.25
            return
        if row in self.UPGRADE_DEF:
            name, f_mult, h_mult = self.UPGRADE_DEF[row]
            if f_mult is not None: self.upgrades[f'F{row}'] = lvl * f_mult
            if h_mult is not None: self.upgrades[f'H{row}'] = lvl * h_mult

    def set_external_level(self, row, lvl):
        self.external_levels[row] = lvl
        w = self.external
        if row == 4:  w['W4'] = lvl * 0.0001
        elif row == 5:  w['W5'] = (1.0 + lvl) * 0.03
        elif row == 6:  w['W6'] = (1.0 + lvl) * 50.0
        elif row == 7:  w['W7'] = (1.0 + lvl) * 30.0
        elif row == 8:  w['W8_raw'] = lvl * 0.0025
        elif row == 9:  w['W9'] = lvl * 5.0
        elif row == 10: w['W10'] = lvl * -10.0
        elif row == 11: w['W11'] = lvl * 0.03
        elif row == 12: w['W12'] = lvl * 0.01
        elif row == 13: w['W13'] = lvl * 0.01
        elif row == 14: w['W14'] = lvl * 1.0
        elif row == 15: w['W15'] = max(1.0, lvl * 1.25)
        elif row == 16: w['W16'] = max(1.0, lvl * 1.15)
        elif row == 17: w['W17'] = lvl * 0.05
        elif row == 18: w['W18'] = lvl * 0.02
        elif row == 19: w['W19'] = lvl * 0.02
        elif row == 20: 
            if lvl == 0:   w['W20'] = 0.0
            elif lvl == 1: w['W20'] = -0.03
            elif lvl == 2: w['W20'] = -0.06
            elif lvl == 3: w['W20'] = -0.10
            elif lvl == 4: w['W20'] = self.arch_ability_infernal_bonus
        elif row == 21:
            self.hades_idol_level = lvl
        elif row == 29: w['W29'] = 1.0 + lvl * 0.0075 if lvl >= 5 else 1.0  # unlocks at Founder tier 5

    def u(self, cell): 
        if not self.asc1_unlocked:
            locked_rows =[12, 17, 24, 32, 40, 47, 48, 49, 50, 51, 53, 54]
            try:
                if int(cell[1:]) in locked_rows: return 0.0
            except ValueError: pass
        if not self.asc2_unlocked:
            locked_rows =[19, 27, 34, 46, 52, 55]
            try:
                if int(cell[1:]) in locked_rows: return 0.0
            except ValueError: pass
        return self.upgrades.get(cell, 0.0)

    def w(self, cell, default=0.0): 
        if cell == 'W4' and not self.asc1_unlocked: return 0.0 
        if cell == 'W8':
            # TODO: Need accurate data for pre-Asc1 (A0) geoduck cap. Assuming 50% for now.
            cap = 0.75 if self.asc2_unlocked else 0.50
            return min(cap, self.external.get('W8_raw', 0.0))
        return self.external.get(cell, default)
    
    def stat(self, stat_name):
        if not self.asc1_unlocked and stat_name == 'Div': return 0.0
        if not self.asc2_unlocked and stat_name == 'Corr': return 0.0
        return self.base_stats.get(stat_name, 0.0)

    def _init_cards(self):
        self.cards = {}
        for ot in['dirt', 'com', 'rare', 'epic', 'leg', 'myth', 'div']:
            for tier in range(1, 5): self.cards[f"{ot}{tier}"] = 0

    def set_card_level(self, block_id, lvl): self.cards[block_id] = lvl

    def get_card_bonuses(self, block_id):
        if block_id.endswith('4') and not self.asc2_unlocked: return 1.0, 1.0, 1.0
        lvl = self.cards.get(block_id, 0)
        hp_mult, exp_mult, loot_mult = 1.0, 1.0, 1.0
        if lvl == 1: hp_mult, exp_mult, loot_mult = 0.90, 1.10, 1.10
        elif lvl == 2: hp_mult, exp_mult, loot_mult = 0.80, 1.20, 1.20
        elif lvl >= 3:
            poly_bonus = 0.35 + self.u('F41') 
            hp_mult, exp_mult, loot_mult = 1.0 - poly_bonus, 1.0 + poly_bonus, 1.0 + poly_bonus
        return hp_mult, exp_mult, loot_mult

    @property
    def arch_infernal_cards(self): 
        if not self.asc1_unlocked: return 0
        return sum(1 for lvl in self.cards.values() if lvl == 4)
    @property
    def infernal_multiplier(self):
        # Base arch bonus from cards
        arch_bonus = 1.0 + (0.04 * self.arch_infernal_cards) + (0.002 * self.total_infernal_cards)
        
        # Hades Idol (row 21): 0.0045% per level (max 6666 = 29.997% ≈ 30%)
        # FIX: Hades Idol applies if Asc1 is unlocked, not Asc2
        hades_bonus = (self.hades_idol_level * 0.000045) if self.asc1_unlocked else 0.0
        hades_mult = 1.0 + hades_bonus
        
        # Lynx Star (row 22): 0.25% per level, max 50 = 12.5% boost
        lynx_level = self.external_levels.get(22, 0)
        lynx_mult = 1.0 + (lynx_level * 0.0025)
        
        # Kromak Statue (rows 23 + 24): Kromak enabled (0/1) × (1% per W4 statue gilded)
        # Row 23: Kromak Statue upgrade status (the specific statue named "Kromak")
        # Row 24: Count of ALL W4 statues gilded across the game (each has different names, max 9)
        # If Kromak is not upgraded (row 23 = 0), bonus is 0%
        # If Kromak is upgraded (row 23 = 1), bonus is 1% per W4 statue gilded (row 24, max 9)
        kromak_enabled = self.external_levels.get(23, 0)
        w4_statues_gilded = self.external_levels.get(24, 0)
        kromak_bonus = (w4_statues_gilded * 0.01) if kromak_enabled else 0.0
        kromak_mult = 1.0 + kromak_bonus
        
        # World Quest 22 (row 25): 2% bonus (0 or 1)
        wq22_completed = self.external_levels.get(25, 0)
        wq22_mult = 1.02 if wq22_completed else 1.0
        
        # Divine Challenge 17 (row 27): 5% bonus (0 or 1)
        challenge17_completed = self.external_levels.get(27, 0)
        challenge17_mult = 1.05 if challenge17_completed else 1.0
        
        # Do NOT artificially round/ceil this to 4 decimal places! 
        # The game applies the raw floating point product directly to the card bases.
        return arch_bonus * hades_mult * lynx_mult * kromak_mult * wq22_mult * challenge17_mult

    # ==============================================================================
    # PHASE 11 OPTIMIZATION: Infernal Bonus Caching
    # Pre-computes all 28 possible infernal card bonuses once per simulation
    # to eliminate repeated dictionary creation and calculation overhead
    # ==============================================================================
    def _cache_infernal_bonuses(self):
        """
        Pre-compute all infernal bonuses for the 28 block types.
        Called once at simulation start to eliminate repeated calculations.
        """
        # Fast path: If no Asc1 unlock, all bonuses are 0
        if not self.asc1_unlocked:
            self._infernal_cache = {
                'dirt1': 0.0, 'dirt2': 0.0, 'dirt3': 0.0, 'dirt4': 0.0,
                'com1': 0.0, 'com2': 0.0, 'com3': 0.0, 'com4': 0.0,
                'rare1': 0.0, 'rare2': 0.0, 'rare3': 0.0, 'rare4': 0.0,
                'epic1': 0.0, 'epic2': 0.0, 'epic3': 0.0, 'epic4': 0.0,
                'leg1': 0.0, 'leg2': 0.0, 'leg3': 0.0, 'leg4': 0.0,
                'myth1': 0.0, 'myth2': 0.0, 'myth3': 0.0, 'myth4': 0.0,
                'div1': 0.0, 'div2': 0.0, 'div3': 0.0, 'div4': 0.0
            }
            return
        
        # Compute infernal multiplier once
        inf_mult = self.infernal_multiplier
        
        # Base values for all 28 block types (value, decimal_places)
        bases = {
            'dirt1': (0.1, 4), 'dirt2': (0.12, 4), 'dirt3': (0.08, 4), 'dirt4': (0.1, 4),
            'com1': (0.06, 4), 'com2': (0.07, 4), 'com3': (0.08, 4), 'com4': (0.015, 4),
            'rare1': (0.05, 4), 'rare2': (20.0, 0), 'rare3': (0.4, 4), 'rare4': (0.08, 4),
            'epic1': (0.3, 4), 'epic2': (0.04, 4), 'epic3': (0.05, 4), 'epic4': (0.1, 4),
            'leg1': (0.04, 4), 'leg2': (0.05, 4), 'leg3': (40.0, 0), 'leg4': (20.0, 0),
            'myth1': (0.013, 4), 'myth2': (0.008, 4), 'myth3': (0.007, 4), 'myth4': (0.01, 4),
            'div1': (0.1, 4), 'div2': (0.0125, 4), 'div3': (1.0, 0), 'div4': (0.005, 4)
        }
        
        # Pre-compute all 28 bonuses
        cached = {}
        for block_id, (base_val, dec) in bases.items():
            # Tier 4 blocks gated behind Asc2
            if block_id.endswith('4') and not self.asc2_unlocked:
                cached[block_id] = 0.0
            # Card at level 4 gives infernal bonus
            elif self.cards.get(block_id, 0) == 4:
                val = base_val * inf_mult
                # Keep full precision for calculations (display will floor for dec=0)
                cached[block_id] = val
            else:
                cached[block_id] = 0.0
        
        self._infernal_cache = cached

    def inf(self, block_id):
        """
        Get infernal bonus for a block type.
        Uses pre-computed cache if available, otherwise calculates on demand.
        """
        # Use cache if available
        if self._infernal_cache is not None:
            return self._infernal_cache.get(block_id, 0.0)
        
        # Fallback to original calculation (for backwards compatibility)
        if block_id.endswith('4') and not self.asc2_unlocked: return 0.0
        if self.cards.get(block_id, 0) == 4 and self.asc1_unlocked:
            inf_mult = self.infernal_multiplier
            bases = {
                'dirt1': (0.1, 4), 'dirt2': (0.12, 4), 'dirt3': (0.08, 4), 'dirt4': (0.1, 4), 'com1': (0.06, 4), 'com2': (0.07, 4), 'com3': (0.08, 4), 'com4': (0.015, 4),
                'rare1': (0.05, 4), 'rare2': (20.0, 0), 'rare3': (0.4, 4), 'rare4': (0.08, 4), 'epic1': (0.3, 4), 'epic2': (0.04, 4), 'epic3': (0.05, 4), 'epic4': (0.1, 4),
                'leg1': (0.04, 4), 'leg2': (0.05, 4), 'leg3': (40.0, 0), 'leg4': (20.0, 0), 'myth1': (0.013, 4), 'myth2': (0.008, 4), 'myth3': (0.007, 4), 'myth4': (0.01, 4),
                'div1': (0.1, 4), 'div2': (0.0125, 4), 'div3': (1.0, 0), 'div4': (0.005, 4)
            }
            if block_id in bases:
                base_val, dec = bases[block_id]
                val = base_val * inf_mult
                # Keep full precision for calculations (display will floor for dec=0)
                return val
                return val
        return 0.0

    # ==========================================================================
    # COMBAT CALCULATIONS
    # ==========================================================================
    @property
    def max_sta(self):
        # leg4 infernal bonus is ROUNDED (64.946 → 65), not full precision
        # epic3 uses FULL PRECISION as a multiplier
        # Final result rounding: Verified with 9 test points (no X.5 values hit)
        # Verified with 9 test points across Agi values 0-12
        base_calc = 100 + self.u('F14') + self.u('F23') + self.u('H39') + self.u('F3') + round(self.inf('leg4'))
        stat_calc = self.stat('Agi') * (5 + self.u('F26'))
        asc2_calc = (1 + self.u('H28') + self.u('F54')) * (1 - 0.03 * self.stat('Corr'))
        
        bb_mult = 1.0 + (self.w('W13') * min(100, self.current_max_floor))
        
        val = (base_calc + stat_calc) * asc2_calc * bb_mult * (1.0 + self.inf('epic3'))
        return float(round(val))

    @property
    def damage(self):
        # rare2 infernal bonus is ROUNDED (64.946 → 65), not full precision
        # div1 uses FULL PRECISION in multiplier
        # Final result uses BANKER'S ROUNDING (Python round(), 0.5 rounds to even)
        # Verified with 11 test points including 2502.5→2502 (empirical proof)
        base_calc = self.u('F9') + self.u('F15') + self.u('F20') + self.u('F32') + self.u('F49') + round(self.inf('rare2'))
        stat_calc1 = self.stat('Str') * (1 + self.u('F25'))
        stat_calc2 = self.stat('Div') * (2 + self.u('F34'))
        mult1 = 1 + self.u('F51') + self.u('F36') + (self.stat('Str') * (0.01 + self.u('F47') + self.u('H25'))) + self.inf('div1')
        mult2 = (0.06 + self.u('F52')) * self.stat('Corr')
        
        bb_mult = 1.0 + (self.w('W12') * min(100, self.current_max_floor))
        
        val = (base_calc + stat_calc1 + stat_calc2 + self.base_damage_const) * (mult1 + mult2) * bb_mult
        return float(round(val))

    @property
    def enraged_damage(self):
        # rare2 infernal bonus is ROUNDED (64.946 → 65), not full precision
        # div1 uses FULL PRECISION in multiplier
        # Final result: Same pattern as damage (banker's rounding)
        base_calc = self.u('F9') + self.u('F15') + self.u('F20') + self.u('F32') + self.u('F49') + round(self.inf('rare2'))
        stat_calc1 = self.stat('Str') * (1 + self.u('F25'))
        stat_calc2 = self.stat('Div') * (2 + self.u('F34'))
        mult1 = 1 + self.u('F51') + self.u('F36') + (self.stat('Str') * (0.01 + self.u('F47') + self.u('H25'))) + self.inf('div1')
        mult2 = (0.06 + self.u('F52')) * self.stat('Corr')
        enrage_mult = 0.2 + self.u('F18')
        
        bb_mult = 1.0 + (self.w('W12') * min(100, self.current_max_floor))
        
        val = (base_calc + stat_calc1 + stat_calc2 + self.base_damage_const) * (mult1 + mult2 + enrage_mult) * bb_mult
        return float(round(val))
    
    @property
    def armor_pen(self):
        stat_calc = self.stat('Per') * (2 + self.u('H33'))
        # leg3 infernal bonus is ROUNDED (129.893 → 130)
        # rare3 uses FULL PRECISION as multiplier
        # Final result rounding: Verified with 8 test points (no X.5 values hit)
        base_ap = self.u('F10') + self.u('F17') + self.u('H36') + stat_calc + round(self.inf('leg3'))
        
        upg_mult = 1.0 + (0.03 * self.stat('Int')) + self.u('F29')
        card_mult = 1.0 + self.inf('rare3')
        
        val = base_ap * upg_mult * card_mult
        return round(val)

    @property
    def atk_spd(self): return 1.0

    @property
    def crit_chance(self): return self.u('F13') + (0.02 * self.stat('Luck')) + (0.01 * self.stat('Agi')) + self.inf('com4')
    
    @property
    def crit_dmg_mult(self): 
        inner = 1.0 + self.u('H13') + self.u('F30') + (0.03 + self.u('H47')) * self.stat('Str')
        val = 1.5 * inner * (1.0 + self.inf('com1')) * (1.0 + self.inf('epic4'))
        return self._gm_mult(val, 2)
        
    @property
    def enraged_crit_dmg_mult(self): 
        inner = 1.0 + self.u('H13') + self.u('F30') + (0.03 + self.u('H47')) * self.stat('Str')
        val = 1.5 * (inner * (1.0 + self.inf('com1')) * (1.0 + self.inf('epic4')) + (1.0 + self.u('F18')))
        return self._gm_mult(val, 2)
        
    @property
    def super_crit_chance(self): return self.u('H20') + self.u('F37') + ((0.02 + 0.01 * self.u('F34')) * self.stat('Div')) + self.inf('epic2') + self.inf('com4')
    
    @property
    def super_crit_dmg_mult(self): 
        if self.super_crit_chance <= 0: return 0.0
        inner = 1.0 + self.u('H30') + self.u('F53')
        val = 2.0 * inner * (1.0 + self.inf('com2'))
        return self._gm_mult(val, 2)
        
    @property
    def ultra_crit_chance(self): return self.u('H37') + self.u('H49') + self.inf('com4')
    
    @property
    def ultra_crit_dmg_mult(self): 
        if self.ultra_crit_chance <= 0: return 0.0
        inner = (1.0 + self.u('F40')) * (1.0 + self.inf('com3'))
        return self._gm_mult(3.0 * inner, 2)

    @property
    def ability_insta_charge(self): return self.w('W11') + self.u('F39') + self.u('F50') + self.inf('myth4')
    @property
    def crosshair_auto_tap(self): return self.w('W17') + self.u('H48') + self.u('H54') + ((0.02 + 0.01 * self.u('F34')) * self.stat('Div')) + self.inf('rare1')
    @property
    def gold_crosshair_chance(self): return self.w('W19') + self.u('F48') + (0.005 * self.stat('Luck')) + self.inf('leg2')
    @property
    def gold_crosshair_mult(self): return self._gm_mult(3.0 * (1.0 + self.inf('epic1')), 2)

    @property
    def exp_gain_mult(self):
        stat_calc = self.stat('Int') * (0.05 + self.u('F35'))
        val = (1 + self.u('F4') + self.u('F11') + self.u('F21') + self.u('F28') + self.u('H51') + stat_calc)
        val *= max(1.0, self.u('F45')) * self.w('W16', default=1.0) * (1.0 + self.inf('dirt2'))
        return self._gm_mult(val, 2)

    @property
    def frag_loot_gain_mult(self):
        stat_calc = self.stat('Per') * 0.04
        val = (1 + self.u('F5') + self.u('H21') + stat_calc)
        # The cap for W8 (Geoduck) is handled natively inside the self.w() method based on ascension
        val *= (1 + self.w('W4')) * (1 + self.w('W5')) * (1 + self.w('W8'))
        
        # Divine Challenge 14 (row 26): 10% bonus to fragment gain (0 or 1)
        challenge14_completed = self.external_levels.get(26, 0)
        challenge14_mult = 1.1 if challenge14_completed else 1.0
        
        val *= self.u('F42') * self.w('W15', default=1.0) * challenge14_mult * (1.0 + self.inf('dirt3')) * (1.0 + self.inf('leg1'))
        obelisk38_mult = 1.05 if self.external_levels.get(28, 0) >= 38 else 1.0
        val *= obelisk38_mult * self.w('W29', default=1.0)
        return self._gm_mult(val, 2)

    @property
    def exp_mod_chance(self): return self.u('H38') + self.u('H4') + (0.002 * self.stat('Luck')) + ((0.003 + self.u('H35')) * self.stat('Int')) + self.u('F24') + self.u('F44') + self.inf('div4')
    @property
    def exp_mod_gain(self): return (3.0 + self.u('F38') + self.u('H53')) * (1.0 + self.u('F55') + self.stat('Corr') * (0.01 + self.u('H52')))
    @property
    def loot_mod_chance(self):
        obelisk66_bonus = 0.02 if self.external_levels.get(28, 0) >= 66 else 0.0
        return self.u('H5') + self.u('F24') + self.u('F44') + self.w('W18') + obelisk66_bonus + ((0.003 + self.u('F33')) * self.stat('Per')) + (0.002 * self.stat('Luck')) + self.inf('myth2') + self.inf('div4')
    @property
    def loot_mod_gain(self): return (2.0 + self.u('F16') + self.u('F27')) * (1.0 + self.u('F55') + self.stat('Corr') * (0.01 + self.u('H52'))) * (1.0 + self.inf('dirt1')) * (1.0 + self.inf('rare4'))
    @property
    def speed_mod_chance(self): return self.u('F24') + self.u('F44') + ((0.002 + self.u('H26')) * self.stat('Agi')) + (0.002 * self.stat('Luck')) + self.inf('div4')
    @property
    def speed_mod_gain(self): 
        # Final result uses GM ROUNDING (0.5 rounds up, NOT banker's rounding)
        # Empirically proven: Corr=15 gives 34.5 → 35 (banker's would give 34)
        # Verified with 5 test points across Corr values
        base_val = (10.0 + (15.0 * self.w('W14'))) * (1.0 + self.u('F55') + self.stat('Corr') * (0.01 + self.u('H52')))
        return self._gm_int(base_val, drift=0)
    @property
    def speed_mod_attack_rate(self): return 2.0
    @property
    def stamina_mod_chance(self): return self.u('H3') + self.u('H14') + self.u('F24') + self.u('F44') + self.u('H40') + self.u('H50') + (0.002 * self.stat('Luck')) + self.inf('myth3') + self.inf('div4')
    @property
    def stamina_mod_gain(self):
        # div3 infernal bonus is ROUNDED (3.247 → 3, or 1.6 → 2), then included in base, then multiplied
        # This matches the card UI display which shows the rounded value
        # Final result rounding: Verified with 10 test points (no X.5 values hit)
        val = (3.0 + self.u('F43') + self.u('H23') + round(self.inf('div3'))) * (1.0 + self.u('F55') + self.stat('Corr') * (0.01 + self.u('H52')))
        return float(round(val))

    @property
    def gleaming_floor_chance(self): return (self.u('F19') + self.inf('myth1') + self.inf('div2')) if self.asc2_unlocked else 0.0
    @property
    def gleaming_floor_multi(self): return (3.0 + self.u('F46')) * (1.0 + self.inf('dirt4')) if self.asc2_unlocked else 1.0

    @property
    def enrage_charges(self): return 5 + self.w('W9')
    @property
    def enrage_cooldown(self): 
        val = (60 + self.u('H18') + self.u('H29') + self.u('H32') + self.w('W10')) * (1 + self.w('W20'))
        return self._gm_int(val, drift=0)
        
    @property
    def enrage_bonus_dmg(self): return 0.2 + self.u('F18')
    @property
    def enrage_bonus_crit_dmg(self): return 1.0 + self.u('F18')
    
    @property
    def flurry_duration(self): return 5 + self.w('W9')
    @property
    def flurry_cooldown(self): 
        # GAME BUG (v0.6.2+): Upgrade 32 (H32) is only supposed to apply to Enrage, but currently applies to Flurry too.
        val = (120 + self.u('H22') + self.u('H29') + self.u('H32') + self.w('W10')) * (1 + self.w('W20'))
        return self._gm_int(val, drift=0)
        
    @property
    def flurry_bonus_atk_spd(self): return 1.0
    @property
    def flurry_sta_on_cast(self): return 5 + self.u('F22')
    
    @property
    def quake_attacks(self): return 5 + self.u('F31') + self.w('W9')
    @property
    def quake_cooldown(self): 
        # GAME BUG (v0.6.2+): Upgrade 32 (H32) is only supposed to apply to Enrage, but currently applies to Quake too.
        val = (180 + self.u('H29') + self.u('H31') + self.u('H32') + self.w('W10')) * (1 + self.w('W20'))
        return self._gm_int(val, drift=0)
    @property
    def quake_dmg_to_all(self): return 0.2