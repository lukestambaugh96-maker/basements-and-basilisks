/**
 * acts-data.js — Full 3-Act campaign data (Act 2: White Plume Mountain, Act 3: The Hells)
 * Registers Act 2 & Act 3 enemies, abilities, battlemaps, bosses, and vendors cleanly
 * alongside the locked Act 1 testbench engine (zero drift on Act 1 / prototype2).
 */

const ACT_META = {
  1: {
    num: 1,
    name: 'Act 1 · Lost Mine of Phandelver',
    short: 'Act 1: Phandelver',
    sub: 'Frontier Roads, Goblin Caves & Wave Echo Cave',
    maxTier: 2,
    campfireArt: 'event_campfire',
    innkeepers: [
      { key: 'npc_toblen', name: 'Toblen Stonehill', place: 'Stonehill Inn', quip: 'Pull up a stool — fresh blades are always looking for coin.' },
    ],
    shopkeepers: [
      { key: 'npc_barthen', name: 'Elmar Barthen', place: "Barthen's Provisions", quip: 'Rope, rations, and a few relics left behind by old caravans.' },
      { key: 'npc_linene', name: 'Linene Graywind', place: 'Lionshield Coster', quip: "If you're marching on Cragmaw, bring proper steel." },
    ],
  },
  2: {
    num: 2,
    name: 'Act 2 · White Plume Mountain',
    short: 'Act 2: White Plume',
    sub: 'Boiling Geysers, Sunken Crypts & Keraptis Vaults',
    maxTier: 3,
    campfireArt: 'event_campfire_act2',
    rousingArt: 'event_rousing_act2',
    innkeepers: [
      { key: 'npc_turnkey', name: 'The Turnkey', place: 'Geyser Gatehouse', quip: 'Half the adventurers who enter White Plume never leave. Hire replacements.' },
    ],
    shopkeepers: [
      { key: 'npc_crypt_archivist', name: 'Crypt Archivist', place: 'Sunken Archive', quip: 'Forbidden wards and antique steel, catalogued in ash.' },
      { key: 'npc_vault_broker', name: 'Vault Broker', place: 'Vault of Whelm', quip: 'Gold opens every lock Keraptis ever forged.' },
    ],
  },
  3: {
    num: 3,
    name: 'Act 3 · The Nine Hells',
    short: 'Act 3: The Hells',
    sub: 'River Styx, Mephisto Forge & the Ninth Throne',
    maxTier: 4,
    campfireArt: 'event_campfire_act3',
    victoryArt: 'event_victory_act3',
    innkeepers: [
      { key: 'npc_ferryman', name: 'The Ferryman', place: 'Styx Crossing', quip: 'Souls cross both ways if you pay the toll.' },
    ],
    shopkeepers: [
      { key: 'npc_hell_smith', name: 'Hell Smith', place: 'Mephisto Forge', quip: 'Tempered in brimstone — built to slay archfiends.' },
      { key: 'npc_contract_devil', name: 'Contract Devil', place: 'Infernal Exchange', quip: 'Sign in ink, pay in gold, survive the Ninth Circle.' },
    ],
  },
};

const EXTRA_ENEMY_NOTES = {
  // Act 2
  steam_mephit: 'Boiling mist skirmisher that splashes steam damage on nearby heroes.',
  wight: 'Undead warrior with high AC and life-draining blade strikes.',
  kelpie: 'Aquatic ambusher that pulls and Restrains the farthest hero.',
  gargoyle: 'Armored stone guardian with heavy physical resistance.',
  mire_stalker: 'Venomous swamp lurker that poisons targets on hit.',
  shadow_assassin: 'High-evasion flanker striking rapidly from the shadows.',
  manticore: 'Ranged beast firing twin tail spikes across the battlefield.',
  flesh_golem: 'Relentless brute that slams and Stuns frontline heroes.',
  ctenmiir: 'Act 2 Elite Vampire: heals on hit and inflicts Necrosis.',
  efreeti: 'Act 2 Elite Fire Genie: blasts clumps of heroes with Flame Strike & Burn.',
  chain_devil: 'Act 2 Elite Fiend: lashes and Restrains heroes with hooked chains.',
  ogre_mage: 'Act 2 Elite Oni: casts Cone of Cold across clustered heroes.',
  blackrazor: 'Act 2 Boss: Soul-drinking blade champion that gains Ward & Haste whenever any unit dies!',
  // Act 3
  risen_thrall: 'Relentless undead footman marching in the vanguard.',
  spined_devil: 'Agile flying devil firing burning tail spines at range.',
  hell_hound: 'Pack hunter that breathes searing fire on nearby heroes.',
  bearded_devil: 'Infernal glaive warrior inflicting bleeding wounds.',
  cambion: 'Fiendish spellblade hurling fire rays from the backline.',
  bone_devil: 'Polearm fiend poisoning and staggering frontline tanks.',
  narzugon: 'Armored hell knight riding down heroes with heavy lance blows.',
  erinyes: 'Act 3 Elite: lethal armored archer raining venomous arrows.',
  horned_devil: 'Act 3 Elite: massive fiend hurling hellfire and stunning blows.',
  ice_devil: 'Act 3 Elite: high-SR frost fiend freezing and slowing the party.',
  pit_fiend: 'Act 3 Elite: towering infernal general igniting clustered heroes.',
  orcus: 'Act 3 Final Boss: Prince of Undeath unleashing Necrotic Waves and summoning Risen Thralls!',
};

// Register Act 2 & Act 3 enemies directly into ENEMIES
(function registerExtraActEnemies() {
  const specs = [
    // ---- Act 2: White Plume Mountain ----
    { id: 'steam_mephit', name: 'Steam Mephit', rank: 'Regular', hp: 155, ac: 13, sr: 14, range: 2, atk: { n: 2, x: 6, flat: 4, iv: 1.65, type: 'magic' }, splash: true },
    { id: 'wight', name: 'Crypt Wight', rank: 'Regular', hp: 235, ac: 16, sr: 14, range: 1, atk: { n: 2, x: 8, flat: 5, iv: 1.55 }, onStrike(F, u, t, dmg) { if (dmg > 0) heal(F, u, u, Math.round(dmg * 0.25)); } },
    { id: 'kelpie', name: 'Kelpie', rank: 'Regular', hp: 195, ac: 14, sr: 15, range: 2, atk: { n: 2, x: 6, flat: 4, iv: 1.6, type: 'magic' },
      onStrike(F, u, t) { u.counters.kr = (u.counters.kr || 0) + 1; if (u.counters.kr % 3 === 0) applyControl(F, u, t, 'root', 1.6); } },
    { id: 'gargoyle', name: 'Gargoyle', rank: 'Regular', hp: 270, ac: 18, sr: 14, range: 1, atk: { n: 2, x: 6, flat: 6, iv: 1.5, strikes: 2 } },
    { id: 'mire_stalker', name: 'Mire Stalker', rank: 'Regular', hp: 215, ac: 14, sr: 13, range: 1, atk: { n: 2, x: 8, flat: 5, iv: 1.45 },
      onStrike(F, u, t) { if (t.alive) addPoison(F, u, t, 3); } },
    { id: 'shadow_assassin', name: 'Shadow Assassin', rank: 'Regular', hp: 175, ac: 15, sr: 14, evasion: 0.22, range: 1, atk: { n: 3, x: 6, flat: 6, iv: 1.2 } },
    { id: 'manticore', name: 'Manticore', rank: 'Regular', hp: 210, ac: 15, sr: 13, range: 4, atk: { n: 2, x: 6, flat: 5, iv: 1.55, strikes: 2 } },
    { id: 'flesh_golem', name: 'Flesh Golem', rank: 'Regular', hp: 340, ac: 15, sr: 16, range: 1, atk: { n: 3, x: 8, flat: 8, iv: 1.85 },
      onStrike(F, u, t) { u.counters.fg = (u.counters.fg || 0) + 1; if (u.counters.fg % 3 === 0) applyControl(F, u, t, 'stun', 1.2); } },
    { id: 'ctenmiir', name: 'Ctenmiir', rank: 'Elite', hp: 420, ac: 17, sr: 16, range: 1, atk: { n: 3, x: 8, flat: 9, iv: 1.35 },
      onStrike(F, u, t, dmg) { if (dmg > 0) heal(F, u, u, Math.round(dmg * 0.35)); if (t.alive) t.st.necrosis = Math.max(t.st.necrosis || 0, 4); } },
    { id: 'efreeti', name: 'Efreeti', rank: 'Elite', hp: 440, ac: 17, sr: 17, range: 3, atk: { n: 3, x: 6, flat: 8, iv: 1.65, type: 'magic' },
      ab: { name: 'Flame Strike', ct: 0.4, iv: 6.5, cast(F, u, r) { const ce = densestHero(F, u) || nearest(tfoes(F, u), u); if (!ce) return; for (const h of clumpOf(F, ce)) { abHit(F, u, h, 5, 6, 8, 'magic', r, { area: true }); addBurn(F, u, h, 4); } } } },
    { id: 'chain_devil', name: 'Chain Devil', rank: 'Elite', hp: 450, ac: 18, sr: 16, range: 2, atk: { n: 3, x: 8, flat: 8, iv: 1.5 },
      ab: { name: 'Animate Chains', ct: 0.3, iv: 6.0, cast(F, u, r) { const hs = tfoes(F, u).slice(0, 2); for (const h of hs) { abHit(F, u, h, 4, 6, 6, 'phys', r); applyControl(F, u, h, 'root', 2.0); } } } },
    { id: 'ogre_mage', name: 'Ogre Mage', rank: 'Elite', hp: 430, ac: 16, sr: 18, range: 3, atk: { n: 3, x: 6, flat: 8, iv: 1.6, type: 'magic' },
      ab: { name: 'Cone of Cold', ct: 0.4, iv: 6.5, cast(F, u, r) { const ce = densestHero(F, u) || nearest(tfoes(F, u), u); if (!ce) return; for (const h of clumpOf(F, ce)) { abHit(F, u, h, 5, 6, 10, 'magic', r, { area: true }); applyControl(F, u, h, 'slow', 2.5, 0.35); } } } },
    { id: 'blackrazor', name: 'Blackrazor', rank: 'Boss', hp: 960, ac: 18, sr: 17, range: 1, atk: { n: 4, x: 8, flat: 12, iv: 1.25 },
      tick(F, u) {
        const dead = F.units.filter(o => !o.alive).length;
        if (u._seenDead === undefined) u._seenDead = dead;
        if (dead > u._seenDead) {
          const diff = dead - u._seenDead;
          u._seenDead = dead;
          addWard(F, u, u, 45 * diff, false);
          u.as += 0.12 * diff;
          fx(F, u, 'SOUL FEED!', '#c87cff', true);
        }
      },
      ab: { name: 'Soul Cleave', ct: 0.35, iv: 5.8, cast(F, u, r) {
        const hs = tfoes(F, u).sort((a, b) => dist(a, u) - dist(b, u)).slice(0, 3);
        for (const h of hs) { const d = abHit(F, u, h, 6, 8, 12, 'magic', r, { area: true }); if (d > 0) heal(F, u, u, Math.round(d * 0.25)); }
      } } },

    // ---- Act 3: The Nine Hells ----
    { id: 'risen_thrall', name: 'Risen Thrall', rank: 'Regular', hp: 240, ac: 15, sr: 14, range: 1, atk: { n: 3, x: 6, flat: 6, iv: 1.55 } },
    { id: 'spined_devil', name: 'Spined Devil', rank: 'Regular', hp: 230, ac: 16, sr: 16, range: 4, atk: { n: 3, x: 6, flat: 6, iv: 1.5, type: 'magic' },
      onStrike(F, u, t) { if (t.alive) addBurn(F, u, t, 3); } },
    { id: 'hell_hound', name: 'Hell Hound', rank: 'Regular', hp: 290, ac: 16, sr: 15, range: 1, atk: { n: 3, x: 8, flat: 7, iv: 1.35 }, splash: true },
    { id: 'bearded_devil', name: 'Bearded Devil', rank: 'Regular', hp: 330, ac: 17, sr: 16, range: 1, atk: { n: 3, x: 8, flat: 8, iv: 1.45 },
      onStrike(F, u, t) { if (t.alive) addBleed(F, u, t, 4); } },
    { id: 'cambion', name: 'Cambion', rank: 'Regular', hp: 280, ac: 17, sr: 18, range: 3, atk: { n: 3, x: 8, flat: 8, iv: 1.5, type: 'magic' } },
    { id: 'bone_devil', name: 'Bone Devil', rank: 'Regular', hp: 390, ac: 18, sr: 17, range: 2, atk: { n: 3, x: 8, flat: 9, iv: 1.5, strikes: 2 },
      onStrike(F, u, t) { if (t.alive) addPoison(F, u, t, 4); } },
    { id: 'narzugon', name: 'Narzugon', rank: 'Regular', hp: 440, ac: 20, sr: 17, range: 1, atk: { n: 4, x: 8, flat: 10, iv: 1.55 } },
    { id: 'erinyes', name: 'Erinyes', rank: 'Elite', hp: 520, ac: 19, sr: 18, range: 5, atk: { n: 4, x: 6, flat: 10, iv: 1.25, strikes: 2 },
      onStrike(F, u, t) { if (t.alive) addPoison(F, u, t, 4); } },
    { id: 'horned_devil', name: 'Horned Devil', rank: 'Elite', hp: 640, ac: 19, sr: 18, range: 2, atk: { n: 4, x: 8, flat: 12, iv: 1.5 },
      ab: { name: 'Hurl Flame', ct: 0.35, iv: 6.0, cast(F, u, r) { const ce = densestHero(F, u) || nearest(tfoes(F, u), u); if (!ce) return; for (const h of clumpOf(F, ce)) { abHit(F, u, h, 6, 8, 10, 'magic', r, { area: true }); addBurn(F, u, h, 5); } } } },
    { id: 'ice_devil', name: 'Ice Devil', rank: 'Elite', hp: 620, ac: 19, sr: 20, range: 2, atk: { n: 4, x: 8, flat: 10, iv: 1.55, type: 'magic' },
      ab: { name: 'Frost Nova', ct: 0.35, iv: 6.2, cast(F, u, r) { for (const h of tfoes(F, u).slice(0, 3)) { abHit(F, u, h, 6, 6, 10, 'magic', r, { area: true }); applyControl(F, u, h, 'slow', 3.0, 0.4); } } } },
    { id: 'pit_fiend', name: 'Pit Fiend', rank: 'Elite', hp: 720, ac: 20, sr: 19, range: 2, atk: { n: 4, x: 10, flat: 14, iv: 1.45 },
      ab: { name: 'Infernal Fireball', ct: 0.4, iv: 6.5, cast(F, u, r) { const ce = densestHero(F, u) || nearest(tfoes(F, u), u); if (!ce) return; for (const h of clumpOf(F, ce)) { abHit(F, u, h, 7, 8, 12, 'magic', r, { area: true }); addBurn(F, u, h, 6); } } } },
    { id: 'orcus', name: 'Orcus', rank: 'Boss', hp: 1450, ac: 20, sr: 20, range: 3, atk: { n: 5, x: 8, flat: 16, iv: 1.4, type: 'magic' },
      ab: { name: 'Wand of Orcus', ct: 0.45, iv: 6.0, cast(F, u, r) {
        const hs = tfoes(F, u).sort((a, b) => dist(a, u) - dist(b, u)).slice(0, 3);
        for (const h of hs) { abHit(F, u, h, 8, 8, 14, 'magic', r, { area: true }); h.st.necrosis = Math.max(h.st.necrosis || 0, 5); }
        const aliveThralls = F.units.filter(o => o.alive && o.side === 'E' && o.id === 'risen_thrall').length;
        if (aliveThralls < 2) {
          const cl = freeCellNear(F, u.x, u.y, 'E', 2);
          if (cl) {
            const th = makeEnemyUnit('risen_thrall', cl.x, cl.y);
            addUnit(F, th); startUnit(F, th);
            ev(F, { k: 'summon', s: u, t: th, tag: 'thrall' });
          }
        }
      } } },
  ];

  for (const s of specs) {
    ENEMIES[s.id] = {
      id: s.id, cfg: s, name: s.name, chassis: s.rank, rank: s.rank,
      hp: s.hp, ac: s.ac, sr: s.sr, evasion: s.evasion || 0, pierce: s.pierce || 0,
      range: s.range, atk: s.atk, splash: !!s.splash,
      onStrike: s.onStrike, tick: s.tick, ab: s.ab,
    };
  }
})();

const EXTRA_ACT_ENCOUNTERS = {
  2: [
    {
      name: 'Geyser Approach', biome: 'plume',
      terrain: [['water', 1, 3], ['water', 6, 3], ['rock', 3, 4], ['rock', 4, 4]],
      enemies: [{ id: 'steam_mephit', x: 2, y: 1 }, { id: 'steam_mephit', x: 5, y: 1 }, { id: 'gargoyle', x: 3, y: 2 }, { id: 'wight', x: 4, y: 2 }],
    },
    {
      name: 'Sunken Kelpie Pool', biome: 'cave',
      terrain: [['water', 2, 2], ['water', 5, 2], ['water', 2, 3], ['water', 5, 3], ['rock', 3, 4]],
      enemies: [{ id: 'kelpie', x: 1, y: 1 }, { id: 'kelpie', x: 6, y: 1 }, { id: 'mire_stalker', x: 3, y: 2 }, { id: 'mire_stalker', x: 4, y: 2 }, { id: 'manticore', x: 4, y: 0 }],
    },
    {
      name: 'Crypt of Ctenmiir', biome: 'crypt',
      terrain: [['wall', 1, 2], ['wall', 6, 2], ['rock', 2, 4], ['rock', 5, 4]],
      enemies: [{ id: 'ctenmiir', x: 3, y: 1 }, { id: 'wight', x: 2, y: 2 }, { id: 'wight', x: 5, y: 2 }, { id: 'shadow_assassin', x: 4, y: 1 }],
    },
    {
      name: 'Boiling Bubble & Forge', biome: 'volcano',
      terrain: [['forge', 3, 3], ['forge', 4, 3], ['chasm', 0, 2], ['chasm', 7, 2]],
      enemies: [{ id: 'efreeti', x: 4, y: 1 }, { id: 'flesh_golem', x: 3, y: 2 }, { id: 'steam_mephit', x: 1, y: 1 }, { id: 'manticore', x: 6, y: 0 }],
    },
    {
      name: 'Keraptis Gauntlet', biome: 'crypt',
      terrain: [['rock', 2, 3], ['rock', 5, 3], ['tower', 1, 5], ['tower', 6, 5]],
      enemies: [{ id: 'chain_devil', x: 2, y: 2 }, { id: 'ogre_mage', x: 5, y: 1 }, { id: 'gargoyle', x: 4, y: 2 }, { id: 'shadow_assassin', x: 3, y: 1 }],
    },
  ],
  3: [
    {
      name: 'Shores of the Styx', biome: 'styx',
      terrain: [['water', 0, 3], ['water', 1, 3], ['water', 6, 3], ['water', 7, 3], ['rock', 3, 4]],
      enemies: [{ id: 'bearded_devil', x: 2, y: 2 }, { id: 'bearded_devil', x: 5, y: 2 }, { id: 'spined_devil', x: 1, y: 0 }, { id: 'spined_devil', x: 6, y: 0 }, { id: 'hell_hound', x: 4, y: 2 }],
    },
    {
      name: 'Blood War Vanguard', biome: 'hellfire',
      terrain: [['forge', 2, 3], ['forge', 5, 3], ['chasm', 3, 2], ['chasm', 4, 2]],
      enemies: [{ id: 'narzugon', x: 2, y: 2 }, { id: 'bone_devil', x: 5, y: 2 }, { id: 'cambion', x: 3, y: 0 }, { id: 'hell_hound', x: 4, y: 1 }],
    },
    {
      name: 'Aerie of the Erinyes', biome: 'hellfire',
      terrain: [['tower', 1, 1], ['tower', 6, 1], ['rock', 3, 4], ['rock', 4, 4]],
      enemies: [{ id: 'erinyes', x: 6, y: 1 }, { id: 'narzugon', x: 3, y: 2 }, { id: 'bearded_devil', x: 4, y: 2 }, { id: 'spined_devil', x: 1, y: 1 }],
    },
    {
      name: 'Frozen Spire of Cania', biome: 'styx',
      terrain: [['wall', 2, 2], ['wall', 5, 2], ['chasm', 0, 4], ['chasm', 7, 4]],
      enemies: [{ id: 'ice_devil', x: 3, y: 1 }, { id: 'horned_devil', x: 4, y: 2 }, { id: 'bone_devil', x: 2, y: 3 }, { id: 'cambion', x: 5, y: 0 }],
    },
    {
      name: 'Mephisto Crucible', biome: 'hellfire',
      terrain: [['forge', 3, 3], ['forge', 4, 3], ['rock', 1, 4], ['rock', 6, 4]],
      enemies: [{ id: 'pit_fiend', x: 3, y: 1 }, { id: 'erinyes', x: 6, y: 0 }, { id: 'narzugon', x: 4, y: 2 }, { id: 'hell_hound', x: 2, y: 2 }],
    },
  ],
};

const EXTRA_ACT_BOSSES = {
  2: {
    name: 'Vault of Blackrazor', biome: 'boss',
    terrain: [['rock', 2, 3], ['rock', 5, 3], ['chasm', 0, 2], ['chasm', 7, 2]],
    enemies: [{ id: 'blackrazor', x: 3, y: 1 }, { id: 'wight', x: 2, y: 2 }, { id: 'wight', x: 5, y: 2 }, { id: 'shadow_assassin', x: 4, y: 1 }],
  },
  3: {
    name: 'The Ninth Throne · Orcus', biome: 'throne',
    terrain: [['forge', 1, 2], ['forge', 6, 2], ['rock', 2, 4], ['rock', 5, 4]],
    enemies: [{ id: 'orcus', x: 3, y: 1 }, { id: 'horned_devil', x: 2, y: 2 }, { id: 'bone_devil', x: 5, y: 2 }, { id: 'risen_thrall', x: 4, y: 2 }],
  },
};

function getActMeta(act) { return ACT_META[act || 1] || ACT_META[1]; }

function getRunEncounter(run) {
  const act = run.act || 1;
  if (act === 1) return encOf(run);
  if (run.fight < 5) return EXTRA_ACT_ENCOUNTERS[act][run.fight];
  return EXTRA_ACT_BOSSES[act];
}

// ---------------- Homebrew / House Rules (Unlocked at Act 1 Rousing Shop) ----------------
const HOMEBREW_MAX = 6;
const HOMEBREW_RARITY = {
  Common:    { cost: 6,  col: '#5a5042' },
  Uncommon:  { cost: 9,  col: '#226d3a' },
  Rare:      { cost: 14, col: '#185694' },
  Legendary: { cost: 20, col: '#9c5610' },
};

const HOMEBREW_RULES = {
  hb_shieldwall:      { name: 'Shieldwall Doctrine',  rar: 'Uncommon',  glyph: '🛡', text: 'Every hero starts combat with a Ward equal to 30% of their Max HP.' },
  hb_hot_dice:        { name: 'Hot Dice Rule',        rar: 'Rare',      glyph: '🎲', text: 'All heroes gain +2 to every ability d20 roll.' },
  hb_loaded_twenty:   { name: 'Loaded Twenty',        rar: 'Legendary', glyph: '✦',  text: 'All heroes start combat with +35 ability charge and +2 to d20 ability rolls.' },
  hb_bloodfury:       { name: 'Bloodfury Pact',       rar: 'Uncommon',  glyph: '🔥', text: 'All heroes gain +22% attack speed and +2 flat damage on basic attacks.' },
  hb_arcane_leyline:  { name: 'Leyline Overcharge',   rar: 'Rare',      glyph: '◈',  text: 'All heroes gain +25% ability charge rate and +4 Spell Resistance.' },
  hb_exposed_flanks:  { name: 'Exposed Flanks',       rar: 'Uncommon',  glyph: '🗡', text: 'All heroes gain +3 Armor Penetration and +3 Spell Penetration.' },
  hb_hold_the_line:   { name: 'Hold the Line',        rar: 'Uncommon',  glyph: '⛨',  text: 'Melee heroes gain +4 AC, +3 SR, and +25% Max HP.' },
  hb_motley_crew:     { name: 'Motley Crew',          rar: 'Common',    glyph: '★',  text: 'If all deployed heroes have different classes, the whole party gains +20% attack speed & +15% Max HP.' },
  hb_compound_coffers:{ name: 'Compound Coffers',     rar: 'Legendary', glyph: '👑', text: 'Every 10g held (up to 40g) grants all heroes +2 flat attack damage & +6% attack speed.' },
  hb_magic_hoard:     { name: 'Magic Item Hoard',     rar: 'Rare',      glyph: '💎', text: 'Every equipped item across your party grants all heroes +3% attack speed & +8 Max HP.' },
  hb_gestalt:         { name: 'Gestalt Characters',   rar: 'Legendary', glyph: '✧',  text: 'Each Multiclass hero in your party grants the entire party +15% Max HP & +10% attack speed.' },
  hb_death_saves_off: { name: 'Death Saves Off',      rar: 'Legendary', glyph: '☥',  text: 'Grants every hero Last Stand (once per fight, survive lethal damage at 1 HP with brief invulnerability).' },
  hb_guild_treasury:  { name: 'Guild Treasury',       rar: 'Common',    glyph: '💰', text: 'Earn +3g bonus gold after every combat victory.' },
  hb_quartermaster:   { name: "Quartermaster's Tab",  rar: 'Common',    glyph: '📜', text: 'Your first shop reroll each visit is free (0g).' },
  hb_golden_aegis:    { name: 'Golden Aegis',         rar: 'Rare',      glyph: '🪙', text: 'Every hero starts combat with a Ward equal to 3× your current gold.' },
  hb_bounty_board:    { name: 'Double Bounties',      rar: 'Uncommon',  glyph: '🎯', text: 'Earn +4g bonus gold after every victory.' },
  hb_titanic_vanguard:{ name: 'Titanic Endurance',    rar: 'Rare',      glyph: '⛰', text: 'All heroes gain +30% Max HP and +3 HP/s regeneration.' },
  hb_action_economy:  { name: 'Action Economy',       rar: 'Rare',      glyph: '♟',  text: 'All heroes gain +15% attack speed and +25 starting ability charge.' },
};

function hasHomebrew(run, key) {
  return !!(run && Array.isArray(run.houseRules) && run.houseRules.includes(key));
}

function rollHomebrewOffers(run, count = 2) {
  const owned = new Set((run && run.houseRules) || []);
  const pool = Object.keys(HOMEBREW_RULES).filter(k => !owned.has(k));
  return shuffle(pool).slice(0, count).map(id => ({ kind: 'homebrew', id, sold: false }));
}

function applyHomebrewToFight(run, F) {
  const rules = (run && run.houseRules) || [];
  if (!rules.length) return;
  const heroes = F.units.filter(u => u.side === 'H' && !u.summon);
  const allDiffClasses = new Set(heroes.map(u => u.def.cls)).size === heroes.length;
  const totalItems = (run.roster || []).reduce((a, r) => a + (r.items ? r.items.length : 0), 0);
  const mcCount = (run.roster || []).filter(r => r.mc).length;

  for (const k of rules) {
    if (k === 'hb_shieldwall') {
      for (const u of heroes) addWard(F, u, u, Math.round(u.maxHp * 0.30), false);
    } else if (k === 'hb_hot_dice') {
      for (const u of heroes) u.rollB = (u.rollB || 0) + 2;
    } else if (k === 'hb_loaded_twenty') {
      for (const u of heroes) { u.charge = Math.min(u.maxCharge, u.charge + 35); u.rollB = (u.rollB || 0) + 2; }
    } else if (k === 'hb_bloodfury') {
      for (const u of heroes) { u.as += 0.22; u.flat = (u.flat || 0) + 2; }
    } else if (k === 'hb_arcane_leyline') {
      for (const u of heroes) { u.cr = (u.cr || 0) + 0.25; u.sr += 4; }
    } else if (k === 'hb_exposed_flanks') {
      for (const u of heroes) { u.pen = (u.pen || 0) + 3; u.spen = (u.spen || 0) + 3; }
    } else if (k === 'hb_hold_the_line') {
      for (const u of heroes) if (u.range <= 1) { u.ac += 4; u.sr += 3; const add = Math.round(u.maxHp * 0.25); u.maxHp += add; u.hp += add; }
    } else if (k === 'hb_motley_crew' && allDiffClasses) {
      for (const u of heroes) { u.as += 0.20; const add = Math.round(u.maxHp * 0.15); u.maxHp += add; u.hp += add; }
    } else if (k === 'hb_compound_coffers') {
      const steps = Math.min(4, Math.floor((run.gold || 0) / 10));
      for (const u of heroes) { u.flat = (u.flat || 0) + 2 * steps; u.as += 0.06 * steps; }
    } else if (k === 'hb_magic_hoard' && totalItems > 0) {
      for (const u of heroes) { u.as += 0.03 * totalItems; const add = 8 * totalItems; u.maxHp += add; u.hp += add; }
    } else if (k === 'hb_gestalt' && mcCount > 0) {
      for (const u of heroes) { u.as += 0.10 * mcCount; const add = Math.round(u.maxHp * 0.15 * mcCount); u.maxHp += add; u.hp += add; }
    } else if (k === 'hb_death_saves_off') {
      for (const u of heroes) { u.def = Object.assign({}, u.def, { lastStand: true }); }
    } else if (k === 'hb_golden_aegis') {
      const w = Math.max(5, (run.gold || 0) * 3);
      for (const u of heroes) addWard(F, u, u, w, false);
    } else if (k === 'hb_titanic_vanguard') {
      for (const u of heroes) { const add = Math.round(u.maxHp * 0.30); u.maxHp += add; u.hp += add; u.regen = (u.regen || 0) + 3; }
    } else if (k === 'hb_action_economy') {
      for (const u of heroes) { u.as += 0.15; u.charge = Math.min(u.maxCharge, u.charge + 25); }
    }
  }
}
