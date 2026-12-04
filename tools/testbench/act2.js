'use strict';
// ===================== Act 2 (White Plume Mountain), Tier 3 Class Boons & Homebrew Rules =====================
// Loaded by bench.js after bots.js. Completely opt-in: Act 1 and prototype2 runs are unaffected.

const PROG = CFG.progression || {};
const ACT2_CFG = CFG.act2 || null;

// Register Legendary items into ITEMS / ITEM_LIST (Act 1 rarityWeights never roll Legendary)
if (PROG.legendaryItems) {
  for (const raw of PROG.legendaryItems) {
    const it = Object.assign({}, raw, { price: PROG.legendaryPrice || 34 });
    ITEMS[it.id] = it;
    if (!ITEM_LIST.some(x => x.id === it.id)) ITEM_LIST.push(it);
  }
}

const HOMEBREW_MAX = PROG.homebrewMaxSlots || 4;
const HOMEBREW_PRICE = PROG.homebrewPrices || { Uncommon: 10, Rare: 18, Epic: 28 };
const HOMEBREW_LIST = (PROG.homebrewRules || []).map(h => Object.assign({}, h, { price: HOMEBREW_PRICE[h.rar] || 18 }));
const HOMEBREWS = {};
for (const h of HOMEBREW_LIST) HOMEBREWS[h.id] = h;

const CLASS_BOONS_BY_CLS = PROG.classBoons || {};
const CLASS_BOONS = {};
for (const cls in CLASS_BOONS_BY_CLS) {
  for (const b of CLASS_BOONS_BY_CLS[cls]) CLASS_BOONS[b.id] = b;
}

// ---------------- Act 2 Enemy Kits & Registration ----------------
const ACT2_ENEMY_KITS = {
  steam_mephit: c => ({
    onDeath(F, u) {
      if (!c.deathBurst) return;
      const s = parseDice(c.deathBurst.dice);
      for (const h of adjUnits(F, u, 'H')) {
        dealDamage(F, u, h, rollDice(s.n, s.x) + s.flat, 'magic', { area: true });
        if (c.deathBurst.burn && h.alive) addBurn(F, u, h, c.deathBurst.burn);
      }
    }
  }),
  shadow_assassin: c => ({
    onStart(F, u) {
      if (!c.leapBackline) return;
      const h = rearmostHero(F, u);
      if (!h) return;
      const cl = freeCellNear(F, h.x, h.y, 'E', 1);
      if (cl && dist(cl, h) <= 1) { u.x = cl.x; u.y = cl.y; u.target = h; }
    }
  }),
  chain_devil: c => ({
    onStrike(F, u, t) {
      u.counters.cd = (u.counters.cd || 0) + 1;
      if (c.restrainEveryNthHit && u.counters.cd % c.restrainEveryNthHit === 0) applyControl(F, u, t, 'root', c.restrainSeconds || 1.5);
    }
  }),
  kelpie: c => ({
    onStart(F, u) {
      const h = farthestHero(F, u); if (!h) return;
      const cl = freeCellNear(F, u.x, u.y, 'H', 1);
      if (cl) moveTo(F, h, cl.x, cl.y);
      applyControl(F, u, h, 'root', c.pullAtStart ? c.pullAtStart.restrainSeconds : 2);
    },
    ab: {
      cast(F, u, r) {
        const A = c.ability;
        const hs = F.units.filter(o => o.alive && o.side === 'H' && !o.summon).sort((a, b) => dist(a, u) - dist(b, u)).slice(0, A.heroes || 2);
        const s = parseDice(byRoll(A.damage, r));
        for (const h of hs) {
          applyControl(F, u, h, 'root', byRoll(A.restrainSeconds, r));
          abHit(F, u, h, s.n, s.x, s.flat, 'magic', r, { area: true });
        }
      }
    }
  }),
  flesh_golem: c => ({
    ab: { job: 'attack', cast: crushingSwing(c) }
  }),
  efreeti: c => ({
    ab: {
      can: (F, u) => !!densestHero(F, u),
      cast(F, u, r) {
        const A = c.ability;
        const ce = densestHero(F, u); if (!ce) return;
        const s = parseDice(byRoll(A.damage, r));
        for (const h of clumpOf(F, ce)) {
          abHit(F, u, h, s.n, s.x, s.flat, 'magic', r, { area: true });
          if (h.alive && A.burn) addBurn(F, u, h, byRoll(A.burn, r));
        }
      }
    }
  }),
  ogre_mage: c => ({
    ab: {
      can: (F, u) => !!densestHero(F, u),
      cast(F, u, r) {
        const A = c.ability;
        const ce = densestHero(F, u); if (!ce) return;
        const s = parseDice(byRoll(A.damage, r));
        for (const h of clumpOf(F, ce)) {
          abHit(F, u, h, s.n, s.x, s.flat, 'magic', r, { area: true });
          if (h.alive && A.slow) applyControl(F, u, h, 'slow', 2.5, A.slow);
        }
        if (A.ward) { const w = parseDice(A.ward.dice); addWard(F, u, u, rollDice(w.n, w.x) + w.flat, false); }
      }
    }
  }),
  ctenmiir: c => ({
    ab: {
      cast(F, u, r) {
        const A = c.ability;
        const t = acquire(F, u); if (!t) return;
        const s = parseDice(byRoll(A.damage, r));
        const dealt = abHit(F, u, t, s.n, s.x, s.flat, 'magic', r);
        if (dealt > 0 && u.alive) heal(F, u, u, Math.round(dealt * (A.healShare || 0.6)));
        if (t.alive) applyControl(F, u, t, 'necrosis', 4);
      }
    }
  }),
  blackrazor: c => ({
    tick(F, u) {
      if (!u._halfBlade && u.hp < u.maxHp / 2 && c.halfHp) {
        u._halfBlade = true;
        u.enraged = true;
        cleanse1(u);
        if (c.halfHp.ward) { const w = parseDice(c.halfHp.ward); addWard(F, u, u, rollDice(w.n, w.x) + w.flat, false); }
      }
    },
    ab: {
      cast(F, u, r) {
        const A = c.ability;
        const t = acquire(F, u) || nearest(tfoes(F, u), u); if (!t) return;
        const targets = clumpOf(F, t);
        if (!targets.length) targets.push(t);
        const s = parseDice(byRoll(A.damage, r));
        const hSpec = A.healPerHero ? parseDice(A.healPerHero) : null;
        let hits = 0;
        for (const h of targets) {
          abHit(F, u, h, s.n, s.x, s.flat, 'magic', r, { area: true });
          if (h.alive && A.necrosisSeconds) applyControl(F, u, h, 'necrosis', A.necrosisSeconds);
          hits++;
        }
        if (hSpec && hits > 0 && u.alive) {
          let tot = 0; for (let i = 0; i < hits; i++) tot += rollDice(hSpec.n, hSpec.x) + hSpec.flat;
          heal(F, u, u, tot);
        }
      }
    }
  }),
};

const ACT2_BOSSES = {};
if (ACT2_CFG && ACT2_CFG.enemies) {
  for (const id in ACT2_CFG.enemies) {
    const c = ACT2_CFG.enemies[id];
    const k = ACT2_ENEMY_KITS[id] ? ACT2_ENEMY_KITS[id](c) : {};
    const p = parseDice(c.attack.dice);
    const atk = { n: p.n, x: p.x, iv: c.attack.interval };
    if (p.flat) atk.flat = p.flat;
    if (c.attack.strikes) atk.strikes = c.attack.strikes;
    if (c.attack.type === 'magic') atk.type = 'magic';
    const def = { id, cfg: c, act2: true, name: c.name, chassis: c.chassis, rank: c.rank, affix: c.affix, hp: c.hp, ac: c.ac, sr: c.sr, evasion: c.evasion || 0, pierce: c.pierce || 0, range: c.range, atk };
    if (c.abilityRollBonus) def.keyMod = c.abilityRollBonus;
    if (c.splash) def.splash = true;
    if (c.moveSeconds) def.move = c.moveSeconds;
    if (c.halfHp && c.halfHp.attackSpeedMultiplier) def.enrageMult = c.halfHp.attackSpeedMultiplier;
    for (const key of ['onStart', 'onStrike', 'onDeath', 'tick']) if (k[key]) def[key] = k[key];
    if (k.ab) { const A = c.ability; def.ab = Object.assign({ name: A.name, ct: A.castTime || 0, iv: A.castSeconds || 99 }, k.ab); if (A.chargePerAttack) def.ab.perAtk = A.chargePerAttack; }
    ENEMIES[id] = def;
  }
}

const ACT2_ASCII_TERR = Object.assign({}, ASCII_TERR, { s: 'steam' });
function parseAct2Map(mapId) {
  const m = ACT2_CFG && ACT2_CFG.maps && ACT2_CFG.maps[mapId];
  if (!m) return { mapId, mapName: '', biome: 'dungeon', terrain: [], deploy: [] };
  const terrain = [], deploy = [];
  m.grid.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === 'P') deploy.push({ x, y });
      else if (ch === 't') { terrain.push(['tower', x, y]); if (y >= 5) deploy.push({ x, y }); }
      else if (ACT2_ASCII_TERR[ch]) terrain.push([ACT2_ASCII_TERR[ch], x, y]);
    }
  });
  return { mapId, mapName: m.name, biome: m.biome, terrain, deploy };
}

if (ACT2_CFG && ACT2_CFG.bosses) {
  for (const bid in ACT2_CFG.bosses) {
    const bm = ACT2_CFG.bosses[bid];
    const parsed = parseAct2Map(bm.map);
    ACT2_BOSSES[bid] = { id: bid, name: bm.name, mapId: parsed.mapId, mapName: parsed.mapName, biome: parsed.biome, templateId: 'boss_' + bid, enemies: bm.enemies.map(([id, x, y]) => ({ id, x, y })), terrain: parsed.terrain, deploy: parsed.deploy };
  }
}

function generateAct2Encounter(fightIdx, prevMapId) {
  const spec = ACT2_CFG.fights[fightIdx];
  const pool = ACT2_CFG.enemyPool;
  const mapChoices = spec.maps.filter(m => m !== prevMapId);
  const mapId = pick(mapChoices.length ? mapChoices : spec.maps);
  const parsed = parseAct2Map(mapId);
  const tmpl = pick(spec.templates);
  const minB = spec.budget[0], maxB = spec.budget[1], maxN = spec.maxEnemies || 6;
  const chosen = []; let spent = 0;
  const addId = id => { if (!id || !pool[id]) return false; chosen.push(id); spent += pool[id].cost; return true; };
  if (tmpl.elites && tmpl.elites.length) addId(pick(tmpl.elites));
  for (const id of (tmpl.front || [])) if (chosen.length < maxN && spent + pool[id].cost <= maxB) addId(id);
  for (const id of (tmpl.back || [])) if (chosen.length < maxN && spent + pool[id].cost <= maxB) addId(id);
  const fillers = (tmpl.fill && tmpl.fill.length) ? tmpl.fill : ['steam_mephit'];
  let guard = 0;
  while (spent < minB && chosen.length < maxN && guard++ < 12) {
    const fit = fillers.filter(id => pool[id] && spent + pool[id].cost <= maxB);
    if (!fit.length) break;
    addId(pick(fit));
  }
  const enemies = placeProceduralEnemies(chosen, parsed.terrain);
  return {
    id: `a2_${tmpl.id}_${mapId}`, name: `${tmpl.name} · ${parsed.mapName}`,
    templateId: tmpl.id, templateName: tmpl.name, mapId: parsed.mapId, mapName: parsed.mapName,
    biome: parsed.biome, budget: spent, enemies, terrain: parsed.terrain, deploy: parsed.deploy,
  };
}
function generateAct2Encounters() {
  const list = []; let prev = null;
  for (let i = 0; i < 5; i++) { const e = generateAct2Encounter(i, prev); prev = e.mapId; list.push(e); }
  return list;
}

// ===================== Runtime Engine Hooks: Class Boons, Homebrew Rules & Act 2 Mechanics =====================
const hasHb = (F, id) => F && F.homebrews && F.homebrews.some(h => h.id === id);
const getHb = (F, id) => F && F.homebrews ? F.homebrews.find(h => h.id === id) : null;

function onHeroUnitInitHook(u, rec) {
  const b = u.t3;
  if (!b) return;
  if (b === 'ftr_weapon_mastery') { u.dieUp += 1; u.as += 0.15; }
  if (b === 'ftr_indomitable') { u.ac += 2; u.sr += 2; }
  if (b === 'rog_opportunist') { u.eva += 0.15; u.pierce += 0.15; }
  if (b === 'rog_footwork') { u.eva += 0.15; }
  if (b === 'pal_aura_courage') { u.ac += 3; u.sr += 3; }
  if (b === 'wiz_signature') { u.cr += 0.2; }
  if (b === 'sor_font_magic') { u.cr += 0.2; }
  if (b === 'sor_empowered') { u.rollB += 2; }
  if (b === 'mnk_patient') { u.eva += 0.2; u.ac += 4; u.regen += 2; }
  if (b === 'rng_volley') { u.as += 0.2; }
  if (b === 'brb_frenzy') { u.as += 0.15; }
  if (b === 'brb_brutal_crit') { u.hpB += 40; }
  if (b === 'wlk_spear') { u.range += 1; u.pierce += 0.25; u.as += 0.15; }
  if (b === 'brd_jack') { for (const k of STATS) u.stats[k] += 3; u.as += 0.1; u.cr += 0.1; }
  if (b === 'brd_tempo') { u.cr += 0.2; }
  if (b === 'drd_thick_hide') { u.regen += 2; }
}

function onFightSetupHook(F, opts) {
  const heroes = F.units.filter(u => u.side === 'H' && !u.summon);
  const hbIron = getHb(F, 'hb_iron_con');
  const hbQuarter = getHb(F, 'hb_quartermaster');
  const hbUnderdog = getHb(F, 'hb_underdog_table');
  const hbBounty = getHb(F, 'hb_bounty_board');
  const hbHeavy = getHb(F, 'hb_heavy_metal');
  const hbQuick = getHb(F, 'hb_quickdraw');
  const hbKeen = getHb(F, 'hb_keen_mind');
  const hbLoaded = getHb(F, 'hb_loaded_dice');
  const hbGuild = getHb(F, 'hb_guild_discount');

  for (const u of heroes) {
    if (hbIron) {
      const bonus = Math.max(0, Math.round(u.m('CON') * 8)) + (hbIron.stacks || 0) * 4;
      u.maxHp += bonus; u.hp += bonus;
    }
    if (hbQuarter && u.rareCount > 0) {
      u.maxHp += 18 * u.rareCount; u.hp += 18 * u.rareCount;
      u.stats[u.key] += u.rareCount;
      u.pen = Math.max(0, u.m('STR'));
    }
    if (hbUnderdog && F.act >= 2 && heroes.length <= 3) {
      u.as += 0.25; u.cr += 0.2; u.maxHp += 40; u.hp += 40;
    }
    if (hbBounty) {
      u.flat += 2 + Math.min(8, Math.floor((F.runGold || 0) / 20) * 2);
    }
    if (hbHeavy && u.stats.STR >= 16) { u.ac += 3; u.flat += 2; }
    if (hbQuick && u.stats.CHA >= 14) { u.charge = Math.min(u.maxCharge, u.charge + 30); u.cr += 0.1; }
    if (hbKeen && (u.stats.INT >= 14 || u.stats.WIS >= 14)) { u.rollB += 3; u.cr += 0.2; u.castDie = Math.max(u.castDie || 0, 6); }
    if (hbLoaded) { u.rollB += 2; }
    if (hbGuild) { u.st.haste = Math.max(u.st.haste || 0, 0.15); u.st.hasteT = Math.max(u.st.hasteT || 0, 5); }
  }
}

function onUnitStartHook(F, u) {
  if (u.side !== 'H' || u.summon || u.tier < 3 || !u.t3) return;
  const b = u.t3;
  if (b === 'wiz_arcane_ward') addWard(F, u, u, rollDice(4, 8) + u.m('INT'), false);
  if (b === 'pal_aura_courage') addWard(F, u, u, rollDice(4, 8), false);
  if (b === 'sor_font_magic') { u.charge = Math.min(u.maxCharge, u.charge + 50); u.sp = Math.min(4, (u.sp || 0) + 2); }
  if (b === 'drd_recovery') { u.charge = Math.min(u.maxCharge, u.charge + 35); }
}

function onBeforeControlHook(F, src, t, kind, dur) {
  if (t.side === 'H' && t.tier >= 3 && t.t3 === 'ftr_indomitable' && (kind === 'stun' || kind === 'root') && (t.counters.indomUsed || 0) < 2) {
    t.counters.indomUsed = (t.counters.indomUsed || 0) + 1;
    t.st.haste = Math.max(t.st.haste || 0, 0.3);
    t.st.hasteT = Math.max(t.st.hasteT || 0, 5);
    return false;
  }
  return true;
}

function onAddBurnHook(F, src, t, v) {
  if (!src || src.side !== 'H' || !hasHb(F, 'hb_wildfire_pitch')) return;
  if (t.st.burns && t.st.burns.length) {
    const last = t.st.burns[t.st.burns.length - 1];
    last.v += 3;
    last.until += 1;
    t.st.burn = t.st.burns.reduce((a, b) => a + b.v, 0);
    t.st.burnT = Math.max(t.st.burnT || 0, last.until - F.t);
  } else {
    t.st.burn += 3;
    t.st.burnT += 1;
  }
  if (!F._wfTick) {
    F._wfTick = true;
    try { dealDamage(F, src, t, rollDice(2, 6), 'magic', { dot: 'burn' }); } finally { F._wfTick = false; }
  }
}

function onAllyHelpHook(F, src, t, amt) {
  if (src.tier >= 3 && src.t3 === 'clr_blessed_healer') {
    addWard(F, src, src, rollDice(2, 8) + src.m('WIS'), false);
    if (t && t.alive) { t.st.haste = Math.max(t.st.haste || 0, 0.15); t.st.hasteT = Math.max(t.st.hasteT || 0, 3); }
  }
}

function onAvoidHook(F, t, src) {
  if (t.side === 'H' && t.tier >= 3 && t.t3 === 'rog_footwork') {
    addCharge(t, 20);
    const foe = (src && src.alive && src.side === 'E') ? src : nearest(tfoes(F, t), t);
    if (foe) dealDamage(F, t, foe, rollDice(3, 6) + t.m('DEX'), 'phys', {});
  }
}

function onDealDamageHook(F, src, t, dmg, type, o) {
  // Act 2 enemy lifesteal (Ctenmiir)
  if (src && src.side === 'E' && src.def && src.def.cfg && src.def.cfg.lifesteal && src.alive && dmg > 0 && o.attack) {
    heal(F, src, src, Math.round(dmg * src.def.cfg.lifesteal));
  }
  // Paladin Smite detection for Homebrew & Vow of Enmity
  if (src && src.side === 'H' && !src.summon && src.def && src.def.cls === 'Paladin') {
    if (src.tier >= 3 && src.t3 === 'pal_vow_enmity' && o.attack && !src.counters['vow_' + t.fid]) {
      src.counters['vow_' + t.fid] = 1;
      src.advNext = true;
      src.st.haste = Math.max(src.st.haste || 0, 0.3);
      src.st.hasteT = Math.max(src.st.hasteT || 0, 5);
      dealDamage(F, src, t, rollDice(1, 8), 'radiant', { onhit: true });
    }
    if (type === 'radiant' && !o.onhit && !(src.counters._smiteCd > F.t)) {
      src.counters._smiteCd = F.t + 0.2;
      if (F.homebrews.length) onFeatureEvent(F, src, 'Smite', { target: t });
    }
  }
  // Rogue Sneak Attack detection for Homebrew (controlled OR every 3rd Rogue attack)
  if (src && src.side === 'H' && !src.summon && src.def && src.def.cls === 'Rogue' && o.attack && F.homebrews.length && hasHb(F, 'hb_thieves_cant')) {
    src.counters._tcAtk = (src.counters._tcAtk || 0) + 1;
    if ((controlled(t) || src.counters._tcAtk % 3 === 0) && !(src.counters._hbSaCd > F.t)) {
      src.counters._hbSaCd = F.t + 2.5;
      onFeatureEvent(F, src, 'Sneak Attack', { target: t });
    }
  }
}

function onHalfHook(F, t) {
  if (t.side !== 'H' || t.summon) return;
  if (t.tier >= 3 && t.t3 === 'ftr_second_wind' && !t.counters.swUsed) {
    t.counters.swUsed = 1;
    heal(F, t, t, rollDice(6, 8) + t.m('CON'));
    addWard(F, t, t, rollDice(4, 8), false);
    actionSurge(F, t);
  }
  // Cleric Divine Intervention
  for (const a of alliesOf(F, t)) {
    if (a.tier >= 3 && a.t3 === 'clr_intervention' && !a.counters.diUsed) {
      a.counters.diUsed = 1;
      heal(F, a, t, rollDice(6, 8) + a.m('WIS'));
      addWard(F, a, t, rollDice(3, 8), false);
      a.cdUsed = false;
      if (a.counters) a.counters.cd = 0;
      if (F.homebrews.length) onFeatureEvent(F, a, 'Channel Divinity', { target: t });
    }
  }
}

function onAnyDeathHook(F, t, src, type) {
  // Blackrazor Boss Passive: Devour Soul (triggers when ANY unit dies — ally, foe, or summon!)
  for (const u of F.units) {
    if (u.alive && u.side === 'E' && u.id === 'blackrazor' && u !== t) {
      const ds = u.def.cfg.devourSoul;
      if (ds && (u._devourStacks || 0) < (ds.maxStacks || 4)) {
        u._devourStacks = (u._devourStacks || 0) + 1;
        u._devourFlat = (u._devourFlat || 0) + (ds.flatPerStack || 4);
        const w = parseDice(ds.ward || '4d8+12');
        addWard(F, u, u, rollDice(w.n, w.x) + w.flat, false);
      }
    }
  }
  if (t.side !== 'E') return;

  // Bounty Board Homebrew
  if (hasHb(F, 'hb_bounty_board')) {
    if (t.boss) F.gold += 25;
    else if (t.elite) F.gold += 6;
  }
  // Thieves' Cant gold drop
  if (t._thievesMarked && hasHb(F, 'hb_thieves_cant') && (F.hbState.thievesGold || 0) < 4) {
    F.hbState.thievesGold = (F.hbState.thievesGold || 0) + 1;
    F.gold += 1;
    onGoldDrop(F);
  }
  // Caustic Brew Homebrew: spread full Poison/Burn (min 4) to all adjacent enemies (or nearest)
  if (hasHb(F, 'hb_caustic_brew') && (t.st.poison > 0 || (t.st.burnT > 0 && t.st.burn > 0))) {
    let targets = adjUnits(F, t, 'E');
    if (!targets.length) { const nxt = nearest(F.units.filter(o => o.alive && o.side === 'E' && o !== t), t); if (nxt) targets = [nxt]; }
    for (const nxt of targets) {
      if (t.st.poison > 0) addPoison(F, t.st.poisonSrc || src, nxt, Math.max(4, t.st.poison));
      if (t.st.burnT > 0 && t.st.burn > 0) addBurn(F, t.st.burnSrc || src, nxt, Math.max(4, t.st.burn));
    }
  }
  // Ranger Volley Readiness + Warlock Maddening Hex / Dark One's Blessing
  for (const h of F.units) {
    if (!h.alive || h.side !== 'H' || h.summon || h.tier < 3 || !h.t3) continue;
    if (h.t3 === 'rng_volley' && (t.st.marked || h.markT === t)) {
      for (let i = 0; i < 2; i++) {
        const nxt = nearest(tfoes(F, h), h);
        if (nxt && canHit(F, h, nxt)) strike(F, h, nxt, {});
      }
    }
    if ((h.t3 === 'wlk_maddening' || h.t3 === 'wlk_dark_blessing') && (t.st.hexed || h.hexT === t)) {
      if (h.t3 === 'wlk_maddening') {
        for (const o of adjUnits(F, t, 'E')) dealDamage(F, h, o, rollDice(3, 8) + h.m('CHA'), 'magic', { area: true });
        const nxt = nearest(F.units.filter(o => o.alive && o.side === 'E' && o !== t), t);
        if (nxt) applyHex(F, h, nxt);
      }
      if (h.t3 === 'wlk_dark_blessing') addWard(F, h, h, rollDice(3, 8) + h.m('CHA'), false);
    }
  }
}

function onWildShapeHook(F, u, phase) {
  if (phase === 'end' && u.tier >= 3 && u.t3 === 'drd_recovery' && u.alive) {
    addCharge(u, 60);
    heal(F, u, u, rollDice(4, 8) + u.m('WIS'));
  }
}

function onBonusAsHook(u) {
  let bonus = 0;
  if (u.side === 'E' && u._devourStacks && u.def && u.def.cfg && u.def.cfg.devourSoul) {
    bonus += u._devourStacks * (u.def.cfg.devourSoul.asPerStack || 0.12);
  }
  if (u.side !== 'H' || u.summon || !u.F) return bonus;
  if (hasHb(u.F, 'hb_pack_hunt') && u.target && u.target.alive && (u.target.st.marked || u.target.st.hexed)) bonus += 0.15;
  if (u.tier >= 3 && u.t3 === 'rng_prey_seeker') {
    const seen = new Set();
    for (const o of foesOf(u.F, u)) {
      const S = o.st;
      if (S.poison > 0) seen.add('p');
      if (S.burnT > 0 && S.burn > 0) seen.add('b');
      if (S.bleed > 0) seen.add('bl');
      if (S.slowT > 0) seen.add('sl');
      if (S.root > 0) seen.add('r');
      if (S.stun > 0) seen.add('st');
      if (S.marked) seen.add('m');
      if (S.hexed) seen.add('h');
      if (S.necrosis > 0) seen.add('n');
    }
    bonus += Math.min(0.6, seen.size * 0.12);
  }
  if (u.tier >= 3 && u.t3 === 'brb_frenzy' && u.rage > 0) {
    bonus += Math.min(0.5, u.rage * 0.05);
  }
  return bonus;
}

function onBasicAttackHook(F, u, t) {
  if (u.side !== 'H' || u.summon || u.tier < 3 || !u.t3) return;
  if (u.t3 === 'mnk_flurry' && u.atkCount % 3 === 0 && t.alive) strike(F, u, t, {});
  if (u.t3 === 'pal_improved_smite' && u.atkCount % 3 === 0 && t.alive) {
    dealDamage(F, u, t, rollDice(2, 8), 'radiant', {});
    if (F.homebrews.length) onFeatureEvent(F, u, 'Smite', { target: t });
  }
}

function onStrikeBonusHook(F, u, t, crit, o) {
  if (u.side !== 'H' || u.summon) return 0;
  let extra = 0;
  // Homebrew: Surge Training
  const hbSurge = getHb(F, 'hb_surge_training');
  if (hbSurge && (u._inSurge || (u.id === 'arthur' && u.st && u.st.hasteT > 0))) {
    extra += rollDice(1, 6, crit) + 4 + (hbSurge.stacks || 0) * 4;
    u.st.haste = Math.max(u.st.haste || 0, 0.1);
    u.st.hasteT = Math.max(u.st.hasteT || 0, 3);
  }
  // Homebrew: Pack Hunt
  if (hasHb(F, 'hb_pack_hunt') && (t.st.marked || t.st.hexed)) extra += rollDice(1, 8, crit);
  // Homebrew: Blood & Thunder
  if (hasHb(F, 'hb_blood_thunder') && (F.hbState.btStacks || 0) > 0) extra += rollDice(F.hbState.btStacks, 8, crit);
  // Homebrew: Salt the Wound
  if (hasHb(F, 'hb_salt_wound') && controlled(t)) extra += rollDice(2, 6, crit);

  // Class Boons
  if (u.tier >= 3 && u.t3) {
    const b = u.t3;
    if (b === 'rng_colossus' && t.hp < t.maxHp * 0.75) extra += rollDice(2, 8, crit);
    if (b === 'rog_opportunist' && (controlled(t) || t.hp < t.maxHp * 0.6)) extra += rollDice(1, 8, crit);
    if (b === 'brb_reckless' && ((u.rage || 0) >= 1 || (u.st && u.st.rageT > 0))) extra += rollDice(2, 8, crit);
    if (b === 'brb_brutal_crit' && (crit || RNG() < 0.15)) { extra += rollDice(3, 8); u.rage = (u.rage || 0) + 2; if (F.homebrews.length) onFeatureEvent(F, u, 'Rage', {}); }
    if (b === 'rog_assassinate' && (u.counters.assassUsed || 0) < 2) { u.counters.assassUsed = (u.counters.assassUsed || 0) + 1; extra += rollDice(3, 6, true); }
  }
  return extra;
}

function onPostStrikeHook(F, u, t, dmg, crit) {
  // Act 2 enemy on-hit riders
  if (u.side === 'E' && u.def && u.def.cfg && t.alive) {
    const c = u.def.cfg;
    if (c.burnOnHit) addBurn(F, u, t, c.burnOnHit);
    if (c.poisonOnHit) addPoison(F, u, t, c.poisonOnHit);
    if (c.necrosisSeconds) applyControl(F, u, t, 'necrosis', c.necrosisSeconds);
    if (c.slowOnHit) applyControl(F, u, t, 'slow', 2, c.slowOnHit);
    return;
  }
  if (u.side !== 'H' || u.summon || !t.alive) return;
  // Homebrew: Caustic Brew first-hit 2 Poison on each new enemy
  if (hasHb(F, 'hb_caustic_brew') && !t._causticInit) {
    t._causticInit = true;
    addPoison(F, u, t, 2);
  }
  if (u.tier < 3 || !u.t3) return;
  const b = u.t3;
  if (b === 'clr_sacred_flame') {
    dealDamage(F, u, t, rollDice(1, 6, crit), 'radiant', { onhit: true });
    t.st.srMod = Math.min(t.st.srMod || 0, -2); t.st.srModT = Math.max(t.st.srModT || 0, 3);
  }
  if (b === 'sor_elemental') {
    dealDamage(F, u, t, rollDice(2, 6, crit), 'magic', { onhit: true });
    addBurn(F, u, t, 4);
  }
  if (b === 'mnk_stunning' && !u.counters['mst_' + t.fid]) {
    u.counters['mst_' + t.fid] = 1;
    dealDamage(F, u, t, rollDice(2, 8, crit), 'phys', { onhit: true });
    applyControl(F, u, t, 'stun', 1.0);
  }
  if (b === 'wlk_spear' && t.st.hexed) addCharge(u, 15);
  if (b === 'wlk_maddening' && t.st.hexed) {
    for (const o of adjUnits(F, t, 'E')) dealDamage(F, u, o, rollDice(1, 8), 'magic', { area: true });
  }
  if (b === 'drd_primal') {
    dealDamage(F, u, t, rollDice(2, 6, crit), 'radiant', { onhit: true });
    for (const o of adjUnits(F, t, 'E')) dealDamage(F, u, o, rollDice(1, 8), 'phys', { area: true });
  }
}

function onPerSecondHook(F, u) {
  if (u.side !== 'H' || u.summon) return;
  u._boonAc = 0; u._boonSr = 0; u._boonEva = 0; u._boonPierce = 0; u._boonCr = 0;
  if (u.tier >= 3 && u.t3) {
    if (u.t3 === 'pal_aura_courage') {
      const near = alliesOf(F, u).filter(a => a !== u && dist(a, u) <= 2).length;
      u._boonAc += near * 2; u._boonSr += near * 2;
    }
    if (u.t3 === 'wiz_arcane_ward' && u.ward > 0) u._boonCr += 0.25;
    if (u.t3 === 'brb_reckless' && (u.rage || 0) >= 1) u._boonPierce += 0.25;
  }
  if (hasHb(F, 'hb_primal_pack') && F.units.some(a => a.alive && a.side === 'H' && a.form && a.formHp > 0)) {
    u._boonAc += 2;
    if (u.hp < u.maxHp) heal(F, u, u, 2);
  }
}

function onResolveCastHook(F, u, r) {
  if (u.tier >= 3 && u.t3) {
    if (u.t3 === 'wiz_signature' && !u.counters.sigUsed) {
      u.counters.sigUsed = 1;
      addCharge(u, 55);
      if (F.homebrews.length) onFeatureEvent(F, u, 'Arcane Recovery', {});
    }
    if (u.t3 === 'brd_font' && !u.counters.bfontUsed) {
      u.counters.bfontUsed = 1;
      const a = nearest(alliesOf(F, u).filter(o => o !== u), u) || u;
      addWard(F, u, a, rollDice(1, 8), false);
      a.st.haste = Math.max(a.st.haste || 0, 0.2);
      a.st.hasteT = Math.max(a.st.hasteT || 0, 3);
    }
  }
  if (hasHb(F, 'hb_shared_leylines') && u.def && u.def.cls === 'Wizard') {
    onFeatureEvent(F, u, 'Arcane Recovery', {});
  }
  // Miracle Hour fires on a Cleric's first cast (or any Channel Divinity trigger)
  if (hasHb(F, 'hb_miracle_hour') && u.def && u.def.cls === 'Cleric' && !u.counters._mirCast) {
    u.counters._mirCast = 1;
    onFeatureEvent(F, u, 'Channel Divinity', {});
  }
}

function onFeatureEvent(F, u, feature, ctx) {
  if (!F || !u || u.side !== 'H') return;
  if (feature === 'Action Surge') {
    F.hbState.surgeTriggered = true;
    if (u.tier >= 3 && u.t3 === 'ftr_weapon_mastery') {
      u.counters.wm = (u.counters.wm || 0) + 1;
      if (u.counters.wm % 2 === 0) u._tempDieUp = Math.min(3, (u._tempDieUp || 0) + 1);
    }
  }
  if (feature === 'Sneak Attack' && hasHb(F, 'hb_thieves_cant') && ctx && ctx.target && ctx.target.alive) {
    ctx.target.st.acMod = Math.min(ctx.target.st.acMod || 0, -4);
    ctx.target.st.acModT = Math.max(ctx.target.st.acModT || 0, 4);
    ctx.target._thievesMarked = true;
    dealDamage(F, u, ctx.target, rollDice(2, 6), 'phys', { onhit: true });
  }
  if (feature === 'Smite' && hasHb(F, 'hb_crusade_banner') && !(F.hbState._crusCd > F.t)) {
    F.hbState._crusCd = F.t + 0.5;
    for (const a of alliesOf(F, u)) {
      addWard(F, u, a, rollDice(1, 6), false);
      a.st.haste = Math.max(a.st.haste || 0, 0.1);
      a.st.hasteT = Math.max(a.st.hasteT || 0, 3);
    }
  }
  if (feature === 'Arcane Recovery' && hasHb(F, 'hb_shared_leylines') && !(F.hbState._leyCd > F.t)) {
    F.hbState._leyCd = F.t + 0.5;
    for (const a of alliesOf(F, u)) if (a !== u) addCharge(a, 10);
  }
  if (feature === 'Rage' && hasHb(F, 'hb_blood_thunder')) {
    F.hbState.partyRage = (F.hbState.partyRage || 0) + 1;
    F.hbState.btStacks = Math.min(3, F.hbState.partyRage);
  }
  if (feature === 'Channel Divinity' && hasHb(F, 'hb_miracle_hour') && !(F.hbState._mirCd > F.t)) {
    F.hbState._mirCd = F.t + 1;
    for (const a of alliesOf(F, u)) {
      a.advNext = true;
      addWard(F, u, a, rollDice(3, 8), false);
      addCharge(a, 20);
    }
  }
}

function onFightEndHook(F, res) {
  if (res !== 'win' || !F.homebrews || !F.homebrews.length) return;
  for (const h of F.homebrews) {
    if (h.id === 'hb_surge_training' && F.hbState.surgeTriggered) h.stacks = (h.stacks || 0) + 1;
    if (h.id === 'hb_iron_con') h.stacks = (h.stacks || 0) + 1;
  }
}

// ===================== Act 2 Run Loop, Rousing, Selling & Tier 3 Upgrades =====================
const actBoardMax = run => run.boardMax || ECON.boardMax;
const act2EncOf = run => run.act === 2
  ? (run.fight < 5 ? run.act2Encounters[run.fight] : ACT2_BOSSES[run.act2BossId || 'blackrazor'])
  : encOf(run);

function sellRate(run) {
  return (run.homebrews || []).some(h => h.id === 'hb_guild_discount') ? 0.85 : ECON.sellBack;
}
function sellEquippedItem(run, rec, idx) {
  const ir = rec.items[idx]; if (!ir) return 0;
  const it = ITEMS[ir.id];
  const base = ir.paid || (it ? it.price : 8);
  const refund = Math.max(1, Math.floor(base * sellRate(run)));
  rec.items.splice(idx, 1);
  run.gold += refund;
  return refund;
}
function sellHomebrew(run, idx) {
  if (!run.homebrews || !run.homebrews[idx]) return 0;
  const hb = run.homebrews[idx];
  const def = HOMEBREWS[hb.id];
  const refund = Math.max(1, Math.floor((hb.paid || (def ? def.price : 18)) * sellRate(run)));
  run.homebrews.splice(idx, 1);
  run.gold += refund;
  return refund;
}
function addHomebrew(run, id, paid = 0) {
  run.homebrews = run.homebrews || [];
  if (run.homebrews.some(h => h.id === id) || run.homebrews.length >= HOMEBREW_MAX) return false;
  run.homebrews.push({ id, stacks: 0, paid });
  return true;
}

function rollFromWeights(w) {
  let tot = 0; for (const k in w) tot += w[k];
  let r = RNG() * tot;
  for (const k in w) { r -= w[k]; if (r <= 0) return k; }
  return Object.keys(w)[0];
}
function rollAct2HeroOffers(run, fightIdx, t2Override) {
  const w = (CFG.rules.shop && CFG.rules.shop.ownedHeroWeight != null) ? CFG.rules.shop.ownedHeroWeight : 1.65;
  const pool = Object.keys(HEROES).map(id => {
    const own = run.roster.find(r => r.id === id);
    // Owned heroes below T3 keep duplicate weight; T3 heroes drop to normal weight
    return { id, w: (own && own.tier < 3) ? w : 1 };
  });
  const ids = [];
  for (let k = 0; k < 3 && pool.length; k++) {
    let t = pool.reduce((a, p) => a + p.w, 0) * RNG(); let i = 0;
    while (i < pool.length - 1 && (t -= pool[i].w) > 0) i++;
    ids.push(pool[i].id); pool.splice(i, 1);
  }
  const t2Chance = t2Override != null ? t2Override : (ACT2_CFG.economy.shopHeroT2Chance[Math.min(5, fightIdx)] || 0.65);
  return ids.map(id => {
    const own = run.roster.find(r => r.id === id);
    // Owned T2 heroes always roll as T2 (25g) so buying them cleanly upgrades T2 -> T3!
    const offerTier = (own && own.tier === 2) ? 2 : (own && own.tier === 1) ? 1 : (RNG() < t2Chance ? 2 : 1);
    return { kind: 'hero', id, tier: offerTier, sale: RNG() < ECON.saleChance, sold: false };
  });
}
function act2OfferPrice(run, o) {
  let p = o.kind === 'hero' ? heroCost(o.tier || 1)
    : o.kind === 'item' ? ITEMS[o.id].price
    : o.kind === 'homebrew' ? HOMEBREWS[o.id].price
    : o.kind === 'slot4' ? (ACT2_CFG.economy.slot4 || 55) : 15;
  if (o.sale) p = Math.floor(p * (1 - ECON.saleOff));
  return p;
}
function rollAct2Shop(run) {
  const f = Math.min(5, run.fight);
  const heroes = rollAct2HeroOffers(run, f);
  const items = [];
  const iw = ACT2_CFG.economy.itemRarityWeights[f];
  for (let i = 0; i < 3; i++) {
    const rar = rollFromWeights(iw);
    const pool = ITEM_LIST.filter(it => it.rar === rar && !items.some(o => o.id === it.id));
    if (pool.length) items.push({ kind: 'item', id: pick(pool).id, sale: RNG() < ECON.saleChance, sold: false });
  }
  // 1 Homebrew offer per Act 2 shop
  const hw = ACT2_CFG.economy.homebrewRarityWeights[f];
  const ownedHb = new Set((run.homebrews || []).map(h => h.id));
  const hRar = rollFromWeights(hw);
  let hPool = HOMEBREW_LIST.filter(h => h.rar === hRar && !ownedHb.has(h.id));
  if (!hPool.length) hPool = HOMEBREW_LIST.filter(h => !ownedHb.has(h.id));
  const homebrew = hPool.length ? { kind: 'homebrew', id: pick(hPool).id, sale: false, sold: false } : null;
  run.offers = { heroes, items, homebrew };
}
function rollRousingShop(run) {
  const heroes = rollAct2HeroOffers(run, 0, 0.5);
  const bigItemPool = ITEM_LIST.filter(it => it.rar === 'Legendary' || it.rar === 'Epic');
  const rousingItem = { kind: 'item', id: pick(bigItemPool).id, sale: false, sold: false };
  const ownedHb = new Set((run.homebrews || []).map(h => h.id));
  const bigHbPool = HOMEBREW_LIST.filter(h => (h.rar === 'Epic' || h.rar === 'Rare') && !ownedHb.has(h.id));
  const rousingHb = bigHbPool.length ? { kind: 'homebrew', id: pick(bigHbPool).id, sale: false, sold: false } : null;
  const slot4 = actBoardMax(run) < 4 ? { kind: 'slot4', sold: false } : null;
  run.rousingOffers = { slot4, item: rousingItem, homebrew: rousingHb, heroes };
}

function autoPlaceAct2(run, rec, forceBench) {
  const maxB = actBoardMax(run);
  const enc = act2EncOf(run);
  const cellOk = (x, y) => {
    if (SOUTH_NORTH && y < 5) return false;
    if (!SOUTH_NORTH && x > 3) return false;
    return !(enc.terrain || []).some(([k, tx, ty]) => tx === x && ty === y && ['wall', 'chasm', 'water', 'crates', 'forge', 'gate', 'rock'].includes(k));
  };
  if (forceBench || onBoard(run).length >= maxB) { rec.pos = null; return; }
  const def = HEROES[rec.id]; const front = def.range <= 1 && !def.noMove;
  const rows = front ? [5, 6, 7] : [7, 6, 5];
  const cols = [3, 4, 2, 5, 1, 6, 0, 7];
  for (const y of rows) for (const x of cols) {
    if (!run.roster.some(r => r.pos && r.pos.x === x && r.pos.y === y) && cellOk(x, y)) { rec.pos = { x, y }; return; }
  }
  rec.pos = null;
}

function chooseClassBoon(rec, mode) {
  const cls = HEROES[rec.id].cls;
  let pool = (CLASS_BOONS_BY_CLS[cls] || []).slice();
  // Multiclass adds that second class's boons to the pool
  if (rec.mc) {
    const mcCls = Object.keys(CLASS_KW).find(c => CLASS_KW[c] === rec.mc);
    if (mcCls && mcCls !== cls && CLASS_BOONS_BY_CLS[mcCls]) pool = pool.concat(CLASS_BOONS_BY_CLS[mcCls]);
  }
  if (!pool.length) return null;
  const offers = shuffle(pool).slice(0, 3);
  if (mode === 'random') return pick(offers).id;
  const job = jobOf(rec.id);
  const score = b => {
    let s = 10;
    if (b.cls === cls) s += 3;
    if (job === 'frontline' && ['ftr_second_wind', 'ftr_indomitable', 'clr_blessed_healer', 'pal_aura_courage', 'brb_brutal_crit', 'drd_thick_hide', 'mnk_patient'].includes(b.id)) s += 5;
    if ((job === 'attacker' || job === 'brawler') && ['ftr_weapon_mastery', 'rog_assassinate', 'pal_improved_smite', 'mnk_flurry', 'rng_colossus', 'rng_prey_seeker', 'brb_frenzy', 'brb_reckless', 'drd_primal'].includes(b.id)) s += 5;
    if (job === 'caster' && ['wiz_sculpting', 'wiz_signature', 'sor_empowered', 'sor_font_magic', 'wlk_maddening', 'wlk_spear'].includes(b.id)) s += 5;
    if (job === 'support' && ['clr_intervention', 'clr_blessed_healer', 'brd_font', 'brd_tempo', 'wiz_arcane_ward'].includes(b.id)) s += 5;
    return s + RNG() * 1.5;
  };
  return offers.sort((a, b) => score(b) - score(a))[0].id;
}

function buyAct2Offer(run, o, mode) {
  if (!o || o.sold) return { ok: false };
  const p = act2OfferPrice(run, o);
  if (run.gold < p) return { ok: false };
  if (o.kind === 'slot4') {
    run.gold -= p; o.sold = true; run.boardMax = 4;
    // Move a bench hero onto the board if one exists
    const b = onBench(run)[0];
    if (b) autoPlaceAct2(run, b, false);
    return { ok: true };
  }
  if (o.kind === 'homebrew') {
    if ((run.homebrews || []).length >= HOMEBREW_MAX || (run.homebrews || []).some(h => h.id === o.id)) return { ok: false };
    run.gold -= p; o.sold = true; addHomebrew(run, o.id, p);
    return { ok: true };
  }
  if (o.kind === 'item') {
    run.gold -= p; o.sold = true; run.stash.push({ id: o.id, wins: 0, paid: p });
    return { ok: true };
  }
  if (o.kind === 'hero') {
    const owned = run.roster.find(r => r.id === o.id);
    if (owned) {
      if (owned.tier === 1 && (o.tier || 1) === 1) {
        run.gold -= p; o.sold = true; owned.tier = 2; owned.copies = 2; owned.spent += p;
        if (owned.t2 == null) owned.t2 = Math.floor(RNG() * 2);
        run.rankUps = (run.rankUps || 0) + 1;
        return { ok: true, rankUp: owned };
      }
      if (owned.tier === 2 && (o.tier || 1) === 2) {
        run.gold -= p; o.sold = true; owned.tier = 3; owned.copies = 4; owned.spent += p;
        if (!owned.t3) owned.t3 = chooseClassBoon(owned, mode);
        run.t3RankUps = (run.t3RankUps || 0) + 1;
        return { ok: true, rankUp: owned };
      }
      return { ok: false };
    }
    if (run.roster.length >= actBoardMax(run) + ECON.benchMax) return { ok: false };
    run.gold -= p; o.sold = true;
    const rec = { uid: run.uid++, id: o.id, tier: o.tier || 1, copies: (o.tier || 1) === 2 ? 2 : 1, items: [], t2: (o.tier || 1) >= 2 ? Math.floor(RNG() * 2) : null, t3: null, mc: null, train: {}, pos: null, spent: p };
    run.roster.push(rec);
    autoPlaceAct2(run, rec, false);
    return { ok: true };
  }
  return { ok: false };
}

function rerollAct2(run) {
  const hasGuild = (run.homebrews || []).some(h => h.id === 'hb_guild_discount');
  const freeLeft = hasGuild ? Math.max(0, 2 - (run.shopRerolls || 0)) : 0;
  const cost = freeLeft > 0 ? 0 : run.rerollCost;
  if (run.gold < cost) return false;
  run.gold -= cost;
  if (freeLeft <= 0) run.rerollCost++;
  run.shopRerolls = (run.shopRerolls || 0) + 1;
  run.rerolled = true;
  run.rerollsTotal = (run.rerollsTotal || 0) + 1;
  rollAct2Shop(run);
  return true;
}

// ===================== Act 2 Bot Scoring & Policies (frozen / sensible / engine) =====================
function scoreHomebrewForRun(run, hbId, mode) {
  const hb = HOMEBREWS[hbId]; if (!hb) return 0;
  const board = onBoard(run);
  const hasKw = kw => board.filter(r => CLASS_KW[HEROES[r.id].cls] === kw || r.mc === kw).length;
  let v = hb.rar === 'Epic' ? 14 : hb.rar === 'Rare' ? 10 : 7;
  if (hb.cat === 'Feature') {
    const cnt = hasKw(hb.kw) + (hb.id === 'hb_pack_hunt' ? hasKw('Pact') : 0);
    if (cnt === 0) v = mode === 'engine' ? 4 : 1; // weak unless party uses the feature
    else v += cnt * (mode === 'engine' ? 9 : 6);
  } else if (hb.id === 'hb_heavy_metal') {
    v += board.filter(r => HEROES[r.id].stats[0] >= 16).length * 6;
  } else if (hb.id === 'hb_quickdraw') {
    v += board.filter(r => HEROES[r.id].stats[5] >= 14).length * 5;
  } else if (hb.id === 'hb_keen_mind') {
    v += board.filter(r => HEROES[r.id].stats[3] >= 14 || HEROES[r.id].stats[4] >= 14).length * 6;
  } else if (hb.id === 'hb_iron_con') {
    v += board.length * 4;
  } else if (hb.id === 'hb_quartermaster') {
    const rares = board.reduce((a, r) => a + r.items.filter(ir => ['Rare', 'Epic', 'Legendary'].includes(ITEMS[ir.id].rar)).length, 0);
    v += rares * 3;
  } else if (hb.id === 'hb_underdog_table') {
    v = actBoardMax(run) <= 3 ? (mode === 'engine' ? 24 : 18) : 0;
  } else if (hb.id === 'hb_loaded_dice') {
    v += 8;
  } else if (hb.id === 'hb_salt_wound') {
    v += 7;
  } else if (hb.id === 'hb_bounty_board' || hb.id === 'hb_guild_discount') {
    v += mode === 'engine' ? 7 : 5;
  } else if (hb.id === 'hb_caustic_brew' || hb.id === 'hb_wildfire_pitch') {
    const dotters = board.filter(r => ['cinder', 'thia', 'morel', 'velith', 'nettle', 'vela', 'malthrax'].includes(r.id)).length;
    v += dotters * 7 + (board.some(r => r.items.some(ir => ir.id === 'flame_tongue' || ir.id === 'arachnida')) ? 6 : 0);
  }
  return v;
}

// Equip stash items, replacing weaker equipped items (e.g. Act 1 Uncommons) when an upgrade arrives!
function equipOrUpgradeStash(run, weightFn) {
  for (const ir of run.stash.slice()) {
    const it = ITEMS[ir.id]; if (!it) continue;
    const { rec } = bestHolder(run, it, weightFn);
    if (rec) { equip(run, ir, rec); continue; }
    // Look for a strict upgrade over an equipped item on the board
    let bestSwap = null, bestGain = 3.5;
    for (const r of onBoard(run)) {
      const nv = itemValue(it, r) * (weightFn ? weightFn(r, it) : 1);
      for (let idx = 0; idx < r.items.length; idx++) {
        const curIt = ITEMS[r.items[idx].id];
        const ov = itemValue(curIt, r) * (weightFn ? weightFn(r, curIt) : 1);
        if (nv - ov > bestGain) { bestGain = nv - ov; bestSwap = { rec: r, idx }; }
      }
    }
    if (bestSwap) {
      sellEquippedItem(run, bestSwap.rec, bestSwap.idx);
      equip(run, ir, bestSwap.rec);
    }
  }
}

function bestItemUpgradeGain(run, it, weightFn) {
  const free = bestHolder(run, it, weightFn);
  if (free.rec) return { rec: free.rec, gain: free.v, swapIdx: -1 };
  let best = null, bestGain = 0, swapIdx = -1;
  for (const r of onBoard(run)) {
    const nv = itemValue(it, r) * (weightFn ? weightFn(r, it) : 1);
    for (let idx = 0; idx < r.items.length; idx++) {
      const curIt = ITEMS[r.items[idx].id];
      const ov = itemValue(curIt, r) * (weightFn ? weightFn(r, curIt) : 1);
      if (nv - ov > bestGain) { bestGain = nv - ov; best = r; swapIdx = idx; }
    }
  }
  return { rec: best, gain: bestGain, swapIdx };
}

function considerHomebrewOffer(run, hbOffer, mode) {
  if (!hbOffer || hbOffer.sold) return false;
  const price = act2OfferPrice(run, hbOffer);
  if (run.gold < price) return false;
  const sc = scoreHomebrewForRun(run, hbOffer.id, mode);
  const minScore = mode === 'engine' ? 14 : 13;
  if (sc < minScore) return false;
  run.homebrews = run.homebrews || [];
  if (run.homebrews.length < HOMEBREW_MAX) {
    return buyAct2Offer(run, hbOffer, mode).ok;
  }
  // Pivot: sell weakest owned Homebrew if new one is clearly stronger (+6 pts)
  let worstIdx = -1, worstSc = sc - 6;
  run.homebrews.forEach((h, i) => {
    const hs = scoreHomebrewForRun(run, h.id, mode);
    if (hs < worstSc) { worstSc = hs; worstIdx = i; }
  });
  if (worstIdx >= 0) {
    sellHomebrew(run, worstIdx);
    return buyAct2Offer(run, hbOffer, mode).ok;
  }
  return false;
}

const ACT2_CHOICE_DECK = [
  { id: 'homebrew', name: 'Homebrew Rule' },
  { id: 'homebrew', name: 'Homebrew Rule' },
  { id: 'freeitem', name: 'Vault Relic' },
  { id: 'multiclass', name: 'Multiclass Trainer' },
  { id: 'training', name: 'Veteran Training' },
  { id: 'purse', name: 'Vault Purse' },
  { id: 'bargain_elite', name: 'Bargain: Elite' },
  { id: 'bargain_more', name: 'Bargain: Patience' },
];

function applyAct2Choice(run, cards, mode) {
  if (mode === 'frozen') return;
  const order = mode === 'engine'
    ? ['homebrew', 'multiclass', 'freeitem', 'training', 'purse', 'bargain_more', 'bargain_elite']
    : ['homebrew', 'freeitem', 'training', 'purse', 'multiclass', 'bargain_more', 'bargain_elite'];
  const c = order.map(id => cards.find(x => x.id === id)).find(Boolean) || cards[0];
  if (c.id === 'homebrew') {
    const owned = new Set((run.homebrews || []).map(h => h.id));
    const pool = shuffle(HOMEBREW_LIST.filter(h => !owned.has(h.id))).slice(0, 3);
    if (!pool.length) { run.gold += ACT2_CFG.economy.purse; return; }
    const best = pool.sort((a, b) => scoreHomebrewForRun(run, b.id, mode) - scoreHomebrewForRun(run, a.id, mode))[0];
    if ((run.homebrews || []).length < HOMEBREW_MAX) addHomebrew(run, best.id, 0);
    else {
      const bsc = scoreHomebrewForRun(run, best.id, mode);
      let wi = -1, ws = bsc - 4;
      run.homebrews.forEach((h, i) => { const s = scoreHomebrewForRun(run, h.id, mode); if (s < ws) { ws = s; wi = i; } });
      if (wi >= 0) { sellHomebrew(run, wi); addHomebrew(run, best.id, 0); }
      else run.gold += 14;
    }
  } else if (c.id === 'freeitem') {
    const pool = ITEM_LIST.filter(i => i.rar === 'Rare' || i.rar === 'Epic');
    run.stash.push({ id: pick(pool).id, wins: 0, paid: 0 });
  } else if (c.id === 'purse') {
    run.gold += ACT2_CFG.economy.purse || 22;
  } else if (c.id === 'training') {
    const r = pickTrainee(run, x => isDmg(x.id) ? 2 : isFront(x.id) ? 1.5 : 1);
    if (r) r.train[HEROES[r.id].key] = (r.train[HEROES[r.id].key] || 0) + (ACT2_CFG.economy.trainingPts || 3);
  } else if (c.id === 'multiclass') {
    // Engine bot aligns Multiclass to an active Feature Homebrew if possible!
    const hbKws = (run.homebrews || []).map(h => HOMEBREWS[h.id] && HOMEBREWS[h.id].kw).filter(Boolean);
    const r = onBoard(run).find(x => !x.mc && isDmg(x.id)) || onBoard(run).find(x => !x.mc);
    if (r) {
      const opts = mcOptions(r);
      const match = mode === 'engine' ? opts.filter(k => hbKws.includes(k)) : [];
      const dmg = opts.filter(k => DAMAGE_KW.includes(k));
      r.mc = pick(match.length ? match : dmg.length ? dmg : opts);
    }
  } else if (c.id === 'bargain_elite') run.bargainElite = true;
  else if (c.id === 'bargain_more') run.extraCard = true;
}

function engineAct2Weight(run) {
  const carry = BOTS.engine.carry(run);
  return (r, it) => {
    let w = r === carry ? 1.25 : isFront(r.id) ? 1.1 : 1.0;
    if ((it.onHit || it.arachnida) && r === carry) w *= 1.25;
    if ((it.eva || it.regen || it.hp >= 20) && isFront(r.id)) w *= 1.2;
    if (it.rar === 'Legendary') w *= 1.25;
    return w;
  };
}

function act2BotRousing(run, mode) {
  if (mode === 'frozen') return;
  const R = run.rousingOffers;
  const weightFn = mode === 'engine' ? engineAct2Weight(run) : null;
  // 1. Check if 4th slot is affordable (prefer Slot 4 when gold >= 70, unless we already grabbed Underdog Table)
  const hasUnderdog = (run.homebrews || []).some(h => h.id === 'hb_underdog_table');
  if (R.slot4 && !R.slot4.sold && !hasUnderdog && run.gold >= act2OfferPrice(run, R.slot4) + 15) {
    buyAct2Offer(run, R.slot4, mode);
    // Immediately recruit best T2 hero to fill 4th slot (engine adapts for missing role / ranged / Homebrew synergy)
    const fit = R.heroes.filter(h => !h.sold && !run.roster.some(r => r.id === h.id) && run.gold >= act2OfferPrice(run, h));
    const hbKws = (run.homebrews || []).map(h => HOMEBREWS[h.id] && HOMEBREWS[h.id].kw).filter(Boolean);
    const board = onBoard(run);
    const needFront = !board.some(r => isFront(r.id));
    const needSup = !board.some(r => isSupport(r.id));
    const needRanged = !board.some(r => HEROES[r.id].range >= 2);
    const pickH = (mode === 'engine' ? (
        fit.find(h => h.tier === 2 && hbKws.includes(CLASS_KW[HEROES[h.id].cls]))
        || (needFront && fit.find(h => h.tier === 2 && isFront(h.id)))
        || (needRanged && fit.find(h => h.tier === 2 && HEROES[h.id].range >= 2))
        || (needSup && fit.find(h => h.tier === 2 && isSupport(h.id)))
      ) : null)
      || fit.find(h => h.tier === 2 && needFront && isFront(h.id))
      || fit.find(h => h.tier === 2 && (isDmg(h.id) || isFront(h.id)))
      || fit.find(h => h.tier === 2) || fit[0];
    if (pickH) buyAct2Offer(run, pickH, mode);
  }
  // 2. Buy Big Homebrew if strong and affordable
  if (R.homebrew && !R.homebrew.sold) considerHomebrewOffer(run, R.homebrew, mode);
  // 3. Buy Big Item if affordable & an upgrade
  if (R.item && !R.item.sold && run.gold >= act2OfferPrice(run, R.item)) {
    const { rec, gain } = bestItemUpgradeGain(run, ITEMS[R.item.id], weightFn);
    if (rec && gain >= 5) buyAct2Offer(run, R.item, mode);
  }
  // 4. Buy any T2->T3 upgrade sitting in Rousing hero offers
  for (const h of R.heroes) {
    if (h.sold) continue;
    const own = run.roster.find(r => r.id === h.id && r.pos);
    if (own && own.tier === (h.tier || 1) && own.tier < 3 && run.gold >= act2OfferPrice(run, h)) {
      buyAct2Offer(run, h, mode);
    }
  }
  equipOrUpgradeStash(run, weightFn);
}

function act2BotShop(run, mode) {
  if (mode === 'frozen') return;
  const weightFn = mode === 'engine' ? engineAct2Weight(run) : null;
  const hbKws = () => (run.homebrews || []).map(h => HOMEBREWS[h.id] && HOMEBREWS[h.id].kw).filter(Boolean);
  let g = 0, rerolls = 0;
  const maxRerolls = mode === 'engine' ? 2 : 2;
  while (g++ < 25) {
    const o = run.offers; let bought = false;
    // 1. Fill empty board slot (e.g. 4th slot) — prefer T2 heroes and Homebrew-matching classes / missing roles
    if (onBoard(run).length < actBoardMax(run)) {
      const fit = o.heroes.filter(h => !h.sold && !run.roster.some(r => r.id === h.id) && run.gold >= act2OfferPrice(run, h));
      const kws = hbKws();
      const board = onBoard(run);
      const needFront = !board.some(r => isFront(r.id));
      const needRanged = !board.some(r => HEROES[r.id].range >= 2);
      const pickH = (mode === 'engine' ? (
          fit.find(h => kws.includes(CLASS_KW[HEROES[h.id].cls]) && h.tier === 2)
          || (needFront && fit.find(h => h.tier === 2 && isFront(h.id)))
          || (needRanged && fit.find(h => h.tier === 2 && HEROES[h.id].range >= 2))
        ) : null)
        || fit.find(h => needFront && isFront(h.id) && h.tier === 2)
        || fit.find(h => h.tier === 2 && isDmg(h.id))
        || fit.find(h => h.tier === 2) || fit[0];
      if (pickH) { buyAct2Offer(run, pickH, mode); bought = true; }
    }
    // 2. Buy T2->T3 or T1->T2 rank-ups (huge power jump!)
    if (!bought) {
      const dup = o.heroes.find(h => {
        if (h.sold || run.gold < act2OfferPrice(run, h)) return false;
        const own = run.roster.find(r => r.id === h.id && r.pos);
        return own && own.tier === (h.tier || 1) && own.tier < 3;
      });
      if (dup) { buyAct2Offer(run, dup, mode); bought = true; }
    }
    // 3. Consider shop Homebrew rule
    if (!bought && o.homebrew && !o.homebrew.sold) {
      if (considerHomebrewOffer(run, o.homebrew, mode)) bought = true;
    }
    // 4. Buy best item (into empty slot OR upgrading weak Act 1 Uncommons)
    if (!bought) {
      let best = null, bv = 0;
      for (const io of o.items) {
        if (io.sold || run.gold < act2OfferPrice(run, io)) continue;
        const { rec, gain } = bestItemUpgradeGain(run, ITEMS[io.id], weightFn);
        const minGain = freeSlots(rec || { items: [1, 2] }) > 0 ? 4 : 5.5;
        const sc = gain / Math.pow(act2OfferPrice(run, io), 0.65);
        if (rec && gain >= minGain && sc > bv) { bv = sc; best = io; }
      }
      if (best) { buyAct2Offer(run, best, mode); bought = true; }
    }
    // 5. Reroll for T3 copies / Legendary gear / Homebrew (keep gold buffer for 25g T2 copy; always take free Guild Discount rerolls!)
    const freeRoll = (run.homebrews || []).some(h => h.id === 'hb_guild_discount') && (run.shopRerolls || 0) < 2;
    if (!bought && (freeRoll || (rerolls < maxRerolls && run.gold >= run.rerollCost + 34)) && onBoard(run).some(r => r.tier < 3)) {
      if (rerollAct2(run)) { rerolls++; continue; }
    }
    equipOrUpgradeStash(run, weightFn);
    if (!bought) break;
  }
  equipOrUpgradeStash(run, weightFn);
}

function act2BotCampfire(run, mode) {
  if (mode === 'frozen') { run.campWard = true; return; }
  const board = onBoard(run);
  // Rank up T2 -> T3 (+ Class Boon) first, else T1 -> T2, else Piggy Bank refresh or Campfire Ward
  const t2 = board.filter(r => r.tier === 2);
  const target = (mode === 'engine' ? t2.find(r => isDmg(r.id)) : null) || t2.find(r => isFront(r.id)) || t2[0];
  if (target) { target.tier = 3; target.copies = 4; target.t3 = chooseClassBoon(target, mode); run.t3RankUps = (run.t3RankUps || 0) + 1; return; }
  const t1 = board.filter(r => r.tier === 1);
  if (t1[0]) { t1[0].tier = 2; t1[0].t2 = Math.floor(RNG() * 2); return; }
  if (run.piggy.broken) { run.piggy.broken = false; run.piggy.amt = 15; return; }
  run.campWard = true;
}

function placeBoardAct2(run, mode) {
  const enc = act2EncOf(run);
  const blocked = new Set((enc.terrain || []).filter(([k]) => ['wall', 'chasm', 'water', 'crates', 'forge', 'gate', 'rock'].includes(k)).map(([, x, y]) => x + ',' + y));
  const used = new Set();
  const hasAoe = (enc.enemies || []).some(e => ['efreeti', 'ogre_mage', 'flesh_golem', 'blackrazor', 'kelpie'].includes(e.id));
  const board = onBoard(run).slice().sort((a, b) => (isFront(b.id) - isFront(a.id)) || ((HEROES[b.id].range <= 1) - (HEROES[a.id].range <= 1)));
  const take = (r, rows, cols) => {
    for (const y of rows) for (const x of cols) {
      const k = x + ',' + y;
      if (!blocked.has(k) && !used.has(k)) { used.add(k); r.pos = { x, y }; return true; }
    }
    return false;
  };
  if (mode === 'engine' && hasAoe) {
    // Keep melee frontliners centered on row 5 (slight 1-tile spacing) while spreading ranged backline on row 7 to avoid AoE clumps
    const meleeCols = [3, 5, 2, 6, 4, 1, 0, 7];
    const rangedCols = [[1, 0, 2], [6, 7, 5], [3, 4, 2], [5, 2, 4]];
    let rIdx = 0;
    for (const r of board) {
      const melee = HEROES[r.id].range <= 1;
      if (melee) take(r, [5, 6, 7], meleeCols);
      else take(r, [7, 6, 5], rangedCols[rIdx++ % rangedCols.length].concat([1, 6, 3, 4, 0, 7]));
    }
    return;
  }
  for (const r of board) {
    const melee = HEROES[r.id].range <= 1;
    const rows = melee ? [5, 6, 7] : [7, 6, 5];
    const cols = isFront(r.id) ? [3, 4, 2, 5, 1, 6, 0, 7] : [2, 5, 3, 4, 1, 6, 0, 7];
    take(r, rows, cols);
  }
}

function snapAct2Fight(run, seed) {
  return {
    act: 2, fight: run.fight, bossId: run.act2BossId || 'blackrazor', enc: act2EncOf(run), seed,
    gold: run.gold, extraElite: run.bargainElite && run.fight < 5, extraEliteId: 'flesh_golem',
    campWard: run.fight === 5 && run.campWard,
    homebrews: JSON.parse(JSON.stringify(run.homebrews || [])),
    recs: JSON.parse(JSON.stringify(onBoard(run))),
  };
}

function replayAct2Fight(snap, mod = {}) {
  const recs = JSON.parse(JSON.stringify(snap.recs));
  let homebrews = JSON.parse(JSON.stringify(snap.homebrews || []));
  if (mod.noHomebrews) homebrews = [];
  if (mod.dropHomebrew) homebrews = homebrews.filter(h => h.id !== mod.dropHomebrew);
  for (const r of recs) {
    if (mod.noItems) r.items = [];
    if (mod.noBoons) r.t3 = null;
    if (mod.dropBoonUid != null && r.uid === mod.dropBoonUid) r.t3 = null;
    if (mod.pos && mod.pos[r.uid]) r.pos = mod.pos[r.uid];
  }
  seedRng(snap.seed);
  const units = recs.map(r => makeHeroUnit(r));
  const F = makeFight(snap.enc, units, {
    headless: true, act: 2, homebrews, extraElite: snap.extraElite,
    extraEliteId: snap.extraEliteId || 'flesh_golem', campWard: snap.campWard, runGold: snap.gold
  });
  while (!F.over) stepFight(F);
  const hp = units.reduce((a, u) => a + Math.max(0, u.hp), 0), mx = units.reduce((a, u) => a + u.maxHp, 0);
  return { win: F.result === 'win', hpLost: 1 - hp / mx, t: F.t, dead: units.filter(u => !u.alive).map(u => u.rec.uid) };
}

function runAct2From(act1Run, seed, mode) {
  seedRng(seed + 500000);
  const run = JSON.parse(JSON.stringify(act1Run));
  run.act = 2; run.fight = 0; run.over = false; run.won = false;
  run.boardMax = run.boardMax || ECON.boardMax;
  run.homebrews = run.homebrews || [];
  run.act2BossId = 'blackrazor';
  run.act2Encounters = generateAct2Encounters();
  run.campWard = false; run.bargainElite = false; run.extraCard = false;
  run.act2FreeLossUsed = false;
  run.t3RankUps = 0;

  // Rousing (gold-dependent post-Act 1 premium shop)
  rollRousingShop(run);
  act2BotRousing(run, mode);

  const fights = [];
  let guard = 0;
  run.phase = 'shop';
  while (!run.over && guard++ < 12) {
    if (run.phase === 'shop' || run.phase === 'shop-retry') {
      run.rerollCost = 1; run.rerolled = false; run.shopRerolls = 0;
      rollAct2Shop(run);
      act2BotShop(run, mode);
    }
    if (typeof hoardFeed === 'function') { hoardFeed(run); } // Gilthrax's Delicious Hoard (bench feeding rule)
    placeBoardAct2(run, mode);
    const snap = snapAct2Fight(run, seed * 31 + 700 + fights.length);
    const units = onBoard(run).map(r => makeHeroUnit(r));
    const enc = act2EncOf(run);
    const F = makeFight(enc, units, {
      headless: true, act: 2, homebrews: run.homebrews,
      extraElite: run.bargainElite && run.fight < 5, extraEliteId: 'flesh_golem',
      campWard: run.fight === 5 && run.campWard, runGold: run.gold,
    });
    F.isBoss = run.fight === 5;
    F.doubleGold = run.bargainElite && run.fight < 5;
    while (!F.over) stepFight(F);
    carryBack(F);

    const heroesRes = F.units.filter(u => u.side === 'H' && !u.summon);
    const hpLeft = heroesRes.reduce((a, h) => a + Math.max(0, h.hp), 0);
    const hpMax = heroesRes.reduce((a, h) => a + h.maxHp, 0);
    run.gold += F.gold;
    const res = {
      fight: run.fight, name: enc.name, result: F.result, t: F.t,
      hpLostPct: hpMax ? 1 - hpLeft / hpMax : 1, snap,
      partySize: onBoard(run).length,
      t3: onBoard(run).filter(r => r.tier >= 3).length,
      items: onBoard(run).reduce((a, r) => a + r.items.length, 0),
      hbs: (run.homebrews || []).length,
    };

    if (F.result === 'win') {
      const interest = Math.floor(Math.min(run.gold, ECON.interestCap) / ECON.interestPer);
      const payout = (F.isBoss ? ACT2_CFG.economy.boss : ACT2_CFG.economy.win) * (F.doubleGold ? 2 : 1);
      run.gold += payout + interest;
      if (!run.piggy.broken) run.piggy.amt += ECON.piggyPerWin;
      for (const r of onBoard(run)) for (const ir of r.items) ir.wins = (ir.wins || 0) + 1;
      run.bargainElite = false;
      run.fight++;
      if (F.isBoss) { run.won = true; run.over = true; run.phase = 'rousing2'; }
      else if (run.fight === 5) run.phase = 'campfire';
      else run.phase = 'choice';
    } else {
      if (!run.piggy.broken) {
        run.piggy.broken = true; run.gold += run.piggy.amt; run.piggy.amt = 0;
        run.act2FreeLossUsed = true; run.bargainElite = false; run.phase = 'shop-retry';
      } else {
        run.over = true; run.phase = 'defeat';
      }
    }
    fights.push(res);
    if (run.over) break;
    if (run.phase === 'choice') {
      const n = run.extraCard ? 3 : 2; run.extraCard = false;
      applyAct2Choice(run, shuffle(ACT2_CHOICE_DECK).slice(0, n), mode);
      run.phase = 'shop';
    } else if (run.phase === 'campfire') {
      act2BotCampfire(run, mode);
      run.phase = 'shop';
    }
  }
  return { run, fights };
}
