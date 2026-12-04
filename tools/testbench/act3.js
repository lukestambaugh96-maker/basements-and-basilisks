'use strict';
// ===================== Act 3 (The Hells), Tier 4 Epic Boons & 5-Hero Scaling =====================
// Loaded by bench.js after act2.js. Completely opt-in: Act 1, Act 2, and prototype2 runs are unaffected.

const ACT3_CFG = CFG.act3 || null;
const EPIC_BOON_LIST = (PROG.epicBoons || []).slice();
const EPIC_BOONS = {};
for (const b of EPIC_BOON_LIST) EPIC_BOONS[b.id] = b;

// ---------------- Act 3 Enemy Kits & Registration ----------------
const ACT3_ENEMY_KITS = {
  erinyes: c => ({
    ab: {
      cast(F, u, r) {
        const A = c.ability;
        const hs = F.units.filter(o => o.alive && o.side === 'H' && !o.summon)
          .sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))
          .slice(0, A.heroes || 3);
        const s = parseDice(byRoll(A.damage, r));
        for (const h of hs) {
          abHit(F, u, h, s.n, s.x, s.flat, 'phys', r, { area: true });
          if (h.alive && A.poison) addPoison(F, u, h, A.poison);
        }
      }
    }
  }),
  horned_devil: c => ({
    ab: {
      job: 'attack',
      cast(F, u, r) {
        const A = c.ability;
        const t = acquire(F, u); if (!t || !canHit(F, u, t)) return;
        const s = parseDice(byRoll(A.damage, r));
        const st = byRoll(A.stunSeconds, r);
        const targets = clumpOf(F, t);
        if (!targets.includes(t)) targets.unshift(t);
        for (const h of targets) {
          abHit(F, u, h, s.n, s.x, s.flat, 'phys', r, { area: h !== t });
          if (h.alive && st > 0 && (h === t || dist(h, t) <= 1)) applyControl(F, u, h, 'stun', h === t ? st : st * 0.6);
        }
      }
    }
  }),
  ice_devil: c => ({
    ab: {
      cast(F, u, r) {
        const A = c.ability;
        const hs = F.units.filter(o => o.alive && o.side === 'H' && !o.summon)
          .sort((a, b) => dist(a, u) - dist(b, u))
          .slice(0, A.heroes || 3);
        const s = parseDice(byRoll(A.damage, r));
        const rt = byRoll(A.restrainSeconds, r);
        for (const h of hs) {
          abHit(F, u, h, s.n, s.x, s.flat, 'magic', r, { area: true });
          if (h.alive && rt > 0) applyControl(F, u, h, 'root', rt);
        }
        if (A.ward) {
          const w = parseDice(A.ward.dice);
          addWard(F, u, u, rollDice(w.n, w.x) + w.flat, false);
        }
      }
    }
  }),
  pit_fiend: c => ({
    tick(F, u) {
      if (!u._halfPit && u.hp < u.maxHp / 2 && c.halfHp) {
        u._halfPit = true;
        if (c.halfHp.ward) {
          const w = parseDice(c.halfHp.ward);
          addWard(F, u, u, rollDice(w.n, w.x) + w.flat, false);
        }
        if (c.halfHp.summon && ENEMIES[c.halfHp.summon]) {
          const cell = freeCellNear(F, u.x, u.y, 'E', 2);
          if (cell) {
            const m = makeEnemyUnit(c.halfHp.summon, cell.x, cell.y);
            addUnit(F, m);
            startUnit(F, m);
          }
        }
      }
    },
    ab: {
      can: (F, u) => !!densestHero(F, u) || F.units.some(h => h.alive && h.side === 'H'),
      cast(F, u, r) {
        const A = c.ability;
        const ce = densestHero(F, u) || nearest(tfoes(F, u), u);
        if (!ce) return;
        const s = parseDice(byRoll(A.damage, r));
        for (const h of clumpOf(F, ce)) {
          abHit(F, u, h, s.n, s.x, s.flat, 'magic', r, { area: true });
          if (h.alive && A.burn) addBurn(F, u, h, A.burn);
        }
      }
    }
  }),
  orcus: c => ({
    tick(F, u) {
      if (!u._halfOrcus && u.hp < u.maxHp / 2 && c.halfHp) {
        u._halfOrcus = true;
        u.enraged = true;
        cleanse1(u); cleanse1(u);
        if (c.halfHp.ward) {
          const w = parseDice(c.halfHp.ward);
          addWard(F, u, u, rollDice(w.n, w.x) + w.flat, false);
        }
        const raiseId = (c.ability && c.ability.raiseId) || 'risen_thrall';
        const cnt = c.halfHp.raiseCount || 2;
        for (let i = 0; i < cnt; i++) {
          const cell = freeCellNear(F, u.x, Math.min(4, u.y + 1), 'E', 3);
          if (cell && ENEMIES[raiseId]) {
            const m = makeEnemyUnit(raiseId, cell.x, cell.y);
            m._orcusRaised = true;
            addUnit(F, m);
            startUnit(F, m);
          }
        }
      }
    },
    ab: {
      cast(F, u, r) {
        const A = c.ability;
        const hs = F.units.filter(o => o.alive && o.side === 'H' && !o.summon)
          .sort((a, b) => dist(a, u) - dist(b, u))
          .slice(0, A.heroes || 4);
        const s = parseDice(byRoll(A.damage, r));
        for (const h of hs) {
          abHit(F, u, h, s.n, s.x, s.flat, 'magic', r, { area: true });
          if (h.alive && A.necrosisSeconds) applyControl(F, u, h, 'necrosis', A.necrosisSeconds);
        }
        const raiseId = A.raiseId || 'risen_thrall';
        const aliveRaised = F.units.filter(o => o.alive && o.side === 'E' && o._orcusRaised).length;
        const totalRaised = u.counters.orcusRaises || 0;
        if (aliveRaised < (A.maxRaisedAlive || 2) && totalRaised < (A.maxRaisesTotal || 4) && ENEMIES[raiseId]) {
          const cell = freeCellNear(F, u.x, Math.min(4, u.y + 1), 'E', 3);
          if (cell) {
            u.counters.orcusRaises = totalRaised + 1;
            const m = makeEnemyUnit(raiseId, cell.x, cell.y);
            m._orcusRaised = true;
            addUnit(F, m);
            startUnit(F, m);
          }
        }
      }
    }
  }),
};

const ACT3_BOSSES = {};
if (ACT3_CFG && ACT3_CFG.enemies) {
  for (const id in ACT3_CFG.enemies) {
    const c = ACT3_CFG.enemies[id];
    const k = ACT3_ENEMY_KITS[id] ? ACT3_ENEMY_KITS[id](c) : {};
    const p = parseDice(c.attack.dice);
    const atk = { n: p.n, x: p.x, iv: c.attack.interval };
    if (p.flat) atk.flat = p.flat;
    if (c.attack.strikes) atk.strikes = c.attack.strikes;
    if (c.attack.type === 'magic') atk.type = 'magic';
    const def = { id, cfg: c, act3: true, name: c.name, chassis: c.chassis, rank: c.rank, affix: c.affix, hp: c.hp, ac: c.ac, sr: c.sr, evasion: c.evasion || 0, pierce: c.pierce || 0, range: c.range, atk };
    if (c.abilityRollBonus) def.keyMod = c.abilityRollBonus;
    if (c.splash) def.splash = true;
    if (c.moveSeconds) def.move = c.moveSeconds;
    if (c.packAttackSpeed) { def.pack = true; def.packAttackSpeed = c.packAttackSpeed; }
    if (c.halfHp && c.halfHp.attackSpeedMultiplier) def.enrageMult = c.halfHp.attackSpeedMultiplier;
    for (const key of ['onStart', 'onStrike', 'onDeath', 'tick']) if (k[key]) def[key] = k[key];
    if (k.ab) {
      const A = c.ability;
      def.ab = Object.assign({ name: A.name, ct: A.castTime || 0, iv: A.castSeconds || 99 }, k.ab);
      if (A.chargePerAttack) def.ab.perAtk = A.chargePerAttack;
    }
    ENEMIES[id] = def;
  }
}

const ACT3_ASCII_TERR = Object.assign({}, ACT2_ASCII_TERR, { '^': 'lava' });
function parseAct3Map(mapId) {
  const m = ACT3_CFG && ACT3_CFG.maps && ACT3_CFG.maps[mapId];
  if (!m) return { mapId, mapName: '', biome: 'hells', terrain: [], deploy: [] };
  const terrain = [], deploy = [];
  m.grid.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === 'P') deploy.push({ x, y });
      else if (ch === 't') { terrain.push(['tower', x, y]); if (y >= 5) deploy.push({ x, y }); }
      else if (ACT3_ASCII_TERR[ch]) terrain.push([ACT3_ASCII_TERR[ch], x, y]);
    }
  });
  return { mapId, mapName: m.name, biome: m.biome, terrain, deploy };
}

if (ACT3_CFG && ACT3_CFG.bosses) {
  for (const bid in ACT3_CFG.bosses) {
    const bm = ACT3_CFG.bosses[bid];
    const parsed = parseAct3Map(bm.map);
    ACT3_BOSSES[bid] = {
      id: bid, name: bm.name, mapId: parsed.mapId, mapName: parsed.mapName, biome: parsed.biome,
      templateId: 'boss_' + bid,
      enemies: bm.enemies.map(([id, x, y]) => ({ id, x, y })),
      terrain: parsed.terrain, deploy: parsed.deploy,
    };
  }
}

function generateAct3Encounter(fightIdx, prevMapId) {
  const spec = ACT3_CFG.fights[fightIdx];
  const pool = ACT3_CFG.enemyPool;
  const mapChoices = spec.maps.filter(m => m !== prevMapId);
  const mapId = pick(mapChoices.length ? mapChoices : spec.maps);
  const parsed = parseAct3Map(mapId);
  const tmpl = pick(spec.templates);
  const minB = spec.budget[0], maxB = spec.budget[1], maxN = spec.maxEnemies || 6;
  const chosen = []; let spent = 0;
  const addId = id => { if (!id || !pool[id]) return false; chosen.push(id); spent += pool[id].cost; return true; };
  if (tmpl.elites && tmpl.elites.length) addId(pick(tmpl.elites));
  for (const id of (tmpl.front || [])) if (chosen.length < maxN && spent + pool[id].cost <= maxB) addId(id);
  for (const id of (tmpl.back || [])) if (chosen.length < maxN && spent + pool[id].cost <= maxB) addId(id);
  const fillers = (tmpl.fill && tmpl.fill.length) ? tmpl.fill : ['hell_hound', 'spined_devil'];
  let guard = 0;
  while (spent < minB && chosen.length < maxN && guard++ < 12) {
    const fit = fillers.filter(id => pool[id] && spent + pool[id].cost <= maxB);
    if (!fit.length) break;
    addId(pick(fit));
  }
  const enemies = placeProceduralEnemies(chosen, parsed.terrain);
  return {
    id: `a3_${tmpl.id}_${mapId}`, name: `${tmpl.name} · ${parsed.mapName}`,
    templateId: tmpl.id, templateName: tmpl.name, mapId: parsed.mapId, mapName: parsed.mapName,
    biome: parsed.biome, budget: spent, enemies, terrain: parsed.terrain, deploy: parsed.deploy,
  };
}
function generateAct3Encounters() {
  const list = []; let prev = null;
  for (let i = 0; i < 5; i++) { const e = generateAct3Encounter(i, prev); prev = e.mapId; list.push(e); }
  return list;
}

// ===================== Runtime Engine Hooks: Tier 4 Epic Boons & Act 3 Riders =====================
const _a2_onHeroUnitInitHook = onHeroUnitInitHook;
onHeroUnitInitHook = function (u, rec) {
  _a2_onHeroUnitInitHook(u, rec);
  if (u.tier < 4 || !u.t4) return;
  const e = u.t4;
  if (e === 'eb_fate') { u.rollB += 3; }
  if (e === 'eb_speed') { u.as += 0.4; u.cr += 0.3; }
  if (e === 'eb_fortitude') { u.hpB += 120; }
  if (e === 'eb_night_spirit') { u.eva += 0.25; }
};

const _a2_onUnitStartHook = onUnitStartHook;
onUnitStartHook = function (F, u) {
  _a2_onUnitStartHook(F, u);
  if (u.side !== 'H' || u.summon || u.tier < 4 || !u.t4) return;
  if (u.t4 === 'eb_fortitude') addWard(F, u, u, rollDice(6, 10), false);
  if (u.t4 === 'eb_dimensional') u.charge = Math.min(u.maxCharge, u.charge + 60);
};

const _a2_onAvoidHook = onAvoidHook;
onAvoidHook = function (F, t, src) {
  _a2_onAvoidHook(F, t, src);
  if (t.side === 'H' && !t.summon && t.tier >= 4 && t.t4 === 'eb_night_spirit') {
    addCharge(t, 20);
    const foe = (src && src.alive && src.side === 'E') ? src : nearest(tfoes(F, t), t);
    if (foe) dealDamage(F, t, foe, rollDice(3, 8), 'phys', {});
  }
};

const _a2_onStrikeBonusHook = onStrikeBonusHook;
onStrikeBonusHook = function (F, u, t, crit, o) {
  let extra = _a2_onStrikeBonusHook(F, u, t, crit, o);
  if (u.side === 'H' && !u.summon && u.tier >= 4 && u.t4 === 'eb_combat_prowess') {
    extra += rollDice(2, 8, crit);
  }
  return extra;
};

const _a2_onDealDamageHook = onDealDamageHook;
onDealDamageHook = function (F, src, t, dmg, type, o) {
  _a2_onDealDamageHook(F, src, t, dmg, type, o);
  // Boon of Combat Prowess: 30% basic-attack lifesteal
  if (src && src.side === 'H' && !src.summon && src.alive && src.tier >= 4 && src.t4 === 'eb_combat_prowess' && o.attack && dmg > 0) {
    heal(F, src, src, Math.round(dmg * 0.3));
  }
  // Boon of Dimensional Travel: first time below 50% HP, blink (ranged to safety, melee to lowest-HP foe) + 6d8 Ward + 2.5s Stealth + 30 Charge
  if (t && t.side === 'H' && !t.summon && t.alive && t.tier >= 4 && t.t4 === 'eb_dimensional' && t.hp < t.maxHp * 0.5 && !t.counters.ebDimUsed) {
    t.counters.ebDimUsed = 1;
    const foes = foesOf(F, t);
    if (t.range >= 2) {
      let best = null, bestScore = -1;
      for (let y = 5; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        if (!free(F, x, y)) continue;
        if (F.terr[y][x] === 'lava' || F.terr[y][x] === 'steam') continue;
        const minD = foes.length ? Math.min(...foes.map(f => Math.max(Math.abs(f.x - x), Math.abs(f.y - y)))) : 5;
        const sc = minD * 10 + y;
        if (sc > bestScore) { bestScore = sc; best = { x, y }; }
      }
      if (best) moveTo(F, t, best.x, best.y);
    } else if (foes.length) {
      const prey = lowestHp(foes);
      const cell = prey ? freeCellNear(F, prey.x, prey.y, 'H', 1) : null;
      if (cell) { moveTo(F, t, cell.x, cell.y); t.target = prey; }
    }
    addWard(F, t, t, rollDice(6, 8), false);
    addCharge(t, 30);
    t.st.stealth = Math.max(t.st.stealth, 2.5);
    fx(F, t, 'Blink', '#9ad');
  }
};

const _a2_onPostStrikeHook = onPostStrikeHook;
onPostStrikeHook = function (F, u, t, dmg, crit) {
  if (u.side === 'E' && u.def && u.def.cfg && t.alive) {
    const c = u.def.cfg;
    if (c.bleedOnHit) addBleed(F, u, t, c.bleedOnHit);
    if (c.weakenOnHit) {
      t.st.weaken = Math.max(t.st.weaken || 0, c.weakenOnHit);
      t.st.weakenT = Math.max(t.st.weakenT || 0, 2.5);
    }
  }
  _a2_onPostStrikeHook(F, u, t, dmg, crit);
};

// ===================== Act 3 Run Loop, Rousing 2, Tier 4 Epic Boons & 5-Hero Bots =====================
const act3EncOf = run => run.act === 3
  ? (run.fight < 5 ? run.act3Encounters[run.fight] : ACT3_BOSSES[run.act3BossId || 'orcus'])
  : act2EncOf(run);

function chooseEpicBoon(rec, mode, run) {
  if (!EPIC_BOON_LIST.length) return null;
  const offers = shuffle(EPIC_BOON_LIST).slice(0, 3);
  if (mode === 'random') return pick(offers).id;
  const job = jobOf(rec.id);
  const def = HEROES[rec.id];
  const score = b => {
    let s = 10;
    if (job === 'frontline') {
      if (b.id === 'eb_fortitude') s += 9;
      if (b.id === 'eb_recovery') s += 9;
      if (b.id === 'eb_combat_prowess') s += 7;
      if (b.id === 'eb_night_spirit') s += 6;
      if (b.id === 'eb_speed') s += 5;
    } else if (job === 'attacker' || job === 'brawler') {
      if (b.id === 'eb_irresistible') s += 10;
      if (b.id === 'eb_combat_prowess') s += 9;
      if (b.id === 'eb_speed') s += 8;
      if (b.id === 'eb_night_spirit') s += 6;
      if (b.id === 'eb_recovery') s += 6;
    } else if (job === 'caster') {
      if (b.id === 'eb_spell_recall') s += 10;
      if (b.id === 'eb_fate') s += 9;
      if (b.id === 'eb_irresistible') s += 8;
      if (b.id === 'eb_dimensional') s += 7;
      if (b.id === 'eb_speed') s += 6;
    } else if (job === 'support') {
      if (b.id === 'eb_spell_recall') s += 10;
      if (b.id === 'eb_fate') s += 8;
      if (b.id === 'eb_dimensional') s += 8;
      if (b.id === 'eb_recovery') s += 7;
      if (b.id === 'eb_fortitude') s += 6;
    }
    if (def.dmgAb && (b.id === 'eb_spell_recall' || b.id === 'eb_fate' || b.id === 'eb_irresistible')) s += 2;
    return s + RNG() * 1.5;
  };
  return offers.sort((a, b) => score(b) - score(a))[0].id;
}

function rollAct3HeroOffers(run, fightIdx, t3Override) {
  const w = (CFG.rules.shop && CFG.rules.shop.ownedHeroWeight != null) ? CFG.rules.shop.ownedHeroWeight : 1.65;
  const pool = Object.keys(HEROES).map(id => {
    const own = run.roster.find(r => r.id === id);
    return { id, w: (own && own.tier < 4) ? w * 1.1 : 1 };
  });
  const ids = [];
  for (let k = 0; k < 3 && pool.length; k++) {
    let t = pool.reduce((a, p) => a + p.w, 0) * RNG(); let i = 0;
    while (i < pool.length - 1 && (t -= pool[i].w) > 0) i++;
    ids.push(pool[i].id); pool.splice(i, 1);
  }
  const t3Chance = t3Override != null ? t3Override : (ACT3_CFG.economy.shopHeroT3Chance[Math.min(5, fightIdx)] || 0.65);
  return ids.map(id => {
    const own = run.roster.find(r => r.id === id);
    const offerTier = own ? Math.min(3, own.tier) : (RNG() < t3Chance ? 3 : 2);
    return { kind: 'hero', id, tier: offerTier, sale: RNG() < ECON.saleChance, sold: false };
  });
}

function act3OfferPrice(run, o) {
  let p = o.kind === 'hero' ? heroCost(o.tier || 1)
    : o.kind === 'item' ? ITEMS[o.id].price
    : o.kind === 'homebrew' ? HOMEBREWS[o.id].price
    : o.kind === 'slot5' ? (ACT3_CFG.economy.slot5 || 75) : 15;
  if (o.sale) p = Math.floor(p * (1 - ECON.saleOff));
  return p;
}

function rollAct3Shop(run) {
  const f = Math.min(5, run.fight);
  const heroes = rollAct3HeroOffers(run, f);
  const items = [];
  const iw = ACT3_CFG.economy.itemRarityWeights[f];
  for (let i = 0; i < 3; i++) {
    const rar = rollFromWeights(iw);
    const pool = ITEM_LIST.filter(it => it.rar === rar && !items.some(o => o.id === it.id));
    if (pool.length) items.push({ kind: 'item', id: pick(pool).id, sale: RNG() < ECON.saleChance, sold: false });
  }
  const hw = ACT3_CFG.economy.homebrewRarityWeights[f];
  const ownedHb = new Set((run.homebrews || []).map(h => h.id));
  const hRar = rollFromWeights(hw);
  let hPool = HOMEBREW_LIST.filter(h => h.rar === hRar && !ownedHb.has(h.id));
  if (!hPool.length) hPool = HOMEBREW_LIST.filter(h => !ownedHb.has(h.id));
  const homebrew = hPool.length ? { kind: 'homebrew', id: pick(hPool).id, sale: false, sold: false } : null;
  run.offers = { heroes, items, homebrew };
}

function rollRousing2Shop(run) {
  const heroes = rollAct3HeroOffers(run, 0, 0.7);
  const legPool = ITEM_LIST.filter(it => it.rar === 'Legendary');
  const rousingItem = { kind: 'item', id: pick(legPool.length ? legPool : ITEM_LIST).id, sale: false, sold: false };
  const ownedHb = new Set((run.homebrews || []).map(h => h.id));
  const epicHbPool = HOMEBREW_LIST.filter(h => h.rar === 'Epic' && !ownedHb.has(h.id));
  const anyHbPool = HOMEBREW_LIST.filter(h => !ownedHb.has(h.id));
  const hPool = epicHbPool.length ? epicHbPool : anyHbPool;
  const rousingHb = hPool.length ? { kind: 'homebrew', id: pick(hPool).id, sale: false, sold: false } : null;
  const slot5 = actBoardMax(run) < 5 ? { kind: 'slot5', sold: false } : null;
  run.rousingOffers = { slot5, item: rousingItem, homebrew: rousingHb, heroes };
}

function autoPlaceAct3(run, rec, forceBench) {
  const maxB = actBoardMax(run);
  const enc = act3EncOf(run);
  const cellOk = (x, y) => {
    if (SOUTH_NORTH && y < 5) return false;
    if (!SOUTH_NORTH && x > 3) return false;
    return !(enc.terrain || []).some(([k, tx, ty]) => tx === x && ty === y && ['wall', 'chasm', 'water', 'crates', 'forge', 'gate', 'rock', 'lava'].includes(k));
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

function buyAct3Offer(run, o, mode) {
  if (!o || o.sold) return { ok: false };
  const p = act3OfferPrice(run, o);
  if (run.gold < p) return { ok: false };
  if (o.kind === 'slot5') {
    run.gold -= p; o.sold = true; run.boardMax = 5;
    const b = onBench(run)[0];
    if (b) autoPlaceAct3(run, b, false);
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
        return { ok: true, rankUp: owned };
      }
      if (owned.tier === 2 && (o.tier || 1) === 2) {
        run.gold -= p; o.sold = true; owned.tier = 3; owned.copies = 4; owned.spent += p;
        if (!owned.t3) owned.t3 = chooseClassBoon(owned, mode);
        run.t3RankUps = (run.t3RankUps || 0) + 1;
        return { ok: true, rankUp: owned };
      }
      if (owned.tier === 3 && (o.tier || 1) === 3) {
        run.gold -= p; o.sold = true; owned.tier = 4; owned.copies = 8; owned.spent += p;
        if (!owned.t4) owned.t4 = chooseEpicBoon(owned, mode, run);
        run.t4RankUps = (run.t4RankUps || 0) + 1;
        return { ok: true, rankUp: owned };
      }
      return { ok: false };
    }
    if (run.roster.length >= actBoardMax(run) + ECON.benchMax) return { ok: false };
    run.gold -= p; o.sold = true;
    const tier = o.tier || 2;
    const rec = {
      uid: run.uid++, id: o.id, tier, copies: tier === 3 ? 4 : tier === 2 ? 2 : 1,
      items: [], t2: tier >= 2 ? Math.floor(RNG() * 2) : null, t3: null, t4: null, mc: null, train: {}, pos: null, spent: p,
    };
    if (tier >= 3) rec.t3 = chooseClassBoon(rec, mode);
    run.roster.push(rec);
    autoPlaceAct3(run, rec, false);
    return { ok: true };
  }
  return { ok: false };
}

function rerollAct3(run) {
  const hasGuild = (run.homebrews || []).some(h => h.id === 'hb_guild_discount');
  const freeLeft = hasGuild ? Math.max(0, 2 - (run.shopRerolls || 0)) : 0;
  const cost = freeLeft > 0 ? 0 : run.rerollCost;
  if (run.gold < cost) return false;
  run.gold -= cost;
  if (freeLeft <= 0) run.rerollCost++;
  run.shopRerolls = (run.shopRerolls || 0) + 1;
  run.rerolled = true;
  run.rerollsTotal = (run.rerollsTotal || 0) + 1;
  rollAct3Shop(run);
  return true;
}

function scoreHomebrewForAct3(run, hbId, mode) {
  let v = scoreHomebrewForRun(run, hbId, mode);
  if (mode !== 'engine') return v;
  const board = onBoard(run);
  const hb = HOMEBREWS[hbId];
  if (!hb) return 0;
  // In Act 3 with 5 heroes and 8-10 high-tier items, 5-hero global scalers beat 1-hero Feature rules
  if (hb.id === 'hb_quartermaster') v += 10;
  if (hb.id === 'hb_loaded_dice') v += 6;
  if (hb.id === 'hb_caustic_brew' || hb.id === 'hb_wildfire_pitch') v += 6;
  if (hb.id === 'hb_iron_con') v += 5;
  if (hb.cat === 'Feature') {
    const cnt = board.filter(r => CLASS_KW[HEROES[r.id].cls] === hb.kw || r.mc === hb.kw).length;
    if (cnt <= 1) v -= 6;
  }
  return v;
}

function considerHomebrewOfferAct3(run, hbOffer, mode) {
  if (!hbOffer || hbOffer.sold) return false;
  const price = act3OfferPrice(run, hbOffer);
  if (run.gold < price) return false;
  const sc = scoreHomebrewForAct3(run, hbOffer.id, mode);
  const minScore = mode === 'engine' ? 20 : 15;
  if (sc < minScore) return false;
  run.homebrews = run.homebrews || [];
  if (run.homebrews.length < HOMEBREW_MAX) {
    return buyAct3Offer(run, hbOffer, mode).ok;
  }
  let worstIdx = -1, worstSc = sc - 5;
  run.homebrews.forEach((h, i) => {
    const hs = scoreHomebrewForAct3(run, h.id, mode);
    if (hs < worstSc) { worstSc = hs; worstIdx = i; }
  });
  if (worstIdx >= 0) {
    sellHomebrew(run, worstIdx);
    return buyAct3Offer(run, hbOffer, mode).ok;
  }
  return false;
}

const ACT3_CHOICE_DECK = [
  { id: 'devils_bargain', name: "Devil's Bargain" },
  { id: 'devils_bargain', name: "Devil's Bargain" },
  { id: 'freeitem', name: 'Hellforge Relic' },
  { id: 'homebrew', name: 'Infernal Rule' },
  { id: 'training', name: 'Infernal Crucible' },
  { id: 'multiclass', name: 'Multiclass Trainer' },
  { id: 'purse', name: 'Soul Vault' },
  { id: 'bargain_elite', name: 'Bargain: Horned Devil' },
];

function applyAct3Choice(run, cards, mode) {
  if (mode === 'frozen') return;
  const order = mode === 'engine'
    ? ['devils_bargain', 'freeitem', 'training', 'homebrew', 'purse', 'multiclass', 'bargain_elite']
    : ['devils_bargain', 'freeitem', 'training', 'homebrew', 'purse', 'multiclass', 'bargain_elite'];
  const c = order.map(id => cards.find(x => x.id === id)).find(Boolean) || cards[0];
  if (c.id === 'devils_bargain') {
    const t3s = onBoard(run).filter(r => r.tier === 3);
    const target = (mode === 'engine' ? t3s.find(r => isDmg(r.id)) : null) || t3s.find(r => isFront(r.id)) || t3s[0];
    if (target && run.gold >= 20) {
      run.gold -= 20;
      target.tier = 4; target.copies = 8; target.t4 = chooseEpicBoon(target, mode, run);
      run.t4RankUps = (run.t4RankUps || 0) + 1;
      return;
    }
    const legPool = ITEM_LIST.filter(i => i.rar === 'Legendary');
    if (legPool.length && run.gold >= 16) {
      run.gold -= 16;
      run.stash.push({ id: pick(legPool).id, wins: 0, paid: 16 });
      return;
    }
    run.gold += ACT3_CFG.economy.purse || 30;
  } else if (c.id === 'homebrew') {
    const owned = new Set((run.homebrews || []).map(h => h.id));
    const pool = shuffle(HOMEBREW_LIST.filter(h => (h.rar === 'Epic' || h.rar === 'Rare') && !owned.has(h.id))).slice(0, 3);
    if (!pool.length) { run.gold += ACT3_CFG.economy.purse || 30; return; }
    const best = pool.sort((a, b) => scoreHomebrewForAct3(run, b.id, mode) - scoreHomebrewForAct3(run, a.id, mode))[0];
    if ((run.homebrews || []).length < HOMEBREW_MAX) addHomebrew(run, best.id, 0);
    else {
      const bsc = scoreHomebrewForAct3(run, best.id, mode);
      let wi = -1, ws = bsc - 4;
      run.homebrews.forEach((h, i) => { const s = scoreHomebrewForAct3(run, h.id, mode); if (s < ws) { ws = s; wi = i; } });
      if (wi >= 0) { sellHomebrew(run, wi); addHomebrew(run, best.id, 0); }
      else run.gold += 20;
    }
  } else if (c.id === 'freeitem') {
    const pool = ITEM_LIST.filter(i => i.rar === 'Legendary' || i.rar === 'Epic');
    run.stash.push({ id: pick(pool).id, wins: 0, paid: 0 });
  } else if (c.id === 'purse') {
    run.gold += ACT3_CFG.economy.purse || 30;
  } else if (c.id === 'training') {
    const r = pickTrainee(run, x => isDmg(x.id) ? 2 : isFront(x.id) ? 1.5 : 1);
    if (r) r.train[HEROES[r.id].key] = (r.train[HEROES[r.id].key] || 0) + (ACT3_CFG.economy.trainingPts || 4);
  } else if (c.id === 'multiclass') {
    const hbKws = (run.homebrews || []).map(h => HOMEBREWS[h.id] && HOMEBREWS[h.id].kw).filter(Boolean);
    const r = onBoard(run).find(x => !x.mc && isDmg(x.id)) || onBoard(run).find(x => !x.mc);
    if (r) {
      const opts = mcOptions(r);
      const match = mode === 'engine' ? opts.filter(k => hbKws.includes(k)) : [];
      const dmg = opts.filter(k => DAMAGE_KW.includes(k));
      r.mc = pick(match.length ? match : dmg.length ? dmg : opts);
    }
  } else if (c.id === 'bargain_elite') run.bargainElite = true;
}

function engineAct3Weight(run) {
  const carry = BOTS.engine.carry(run);
  return (r, it) => {
    let w = r === carry ? 1.15 : isFront(r.id) ? 1.1 : 1.0;
    if ((it.onHit || it.arachnida || it.pierce) && r === carry) w *= 1.15;
    if ((it.eva || it.regen || it.hp >= 25 || it.ac >= 2) && isFront(r.id)) w *= 1.15;
    if (it.rar === 'Legendary') w *= 1.2;
    return w;
  };
}

function pickAct3Recruit(run, offers, mode) {
  const fit = offers.filter(h => !h.sold && !run.roster.some(r => r.id === h.id) && run.gold >= act3OfferPrice(run, h));
  if (!fit.length) return null;
  const hbKws = (run.homebrews || []).map(h => HOMEBREWS[h.id] && HOMEBREWS[h.id].kw).filter(Boolean);
  const board = onBoard(run);
  const fronts = board.filter(r => isFront(r.id)).length;
  const needFront = fronts < 2;
  const needSup = !board.some(r => isSupport(r.id));
  const needRanged = board.filter(r => HEROES[r.id].range >= 2).length < 2;
  if (mode === 'engine') {
    return (needFront && fit.find(h => h.tier === 3 && isFront(h.id)))
      || (needSup && fit.find(h => h.tier === 3 && isSupport(h.id)))
      || fit.find(h => h.tier === 3 && hbKws.includes(CLASS_KW[HEROES[h.id].cls]))
      || (needRanged && fit.find(h => h.tier === 3 && HEROES[h.id].range >= 2))
      || fit.find(h => h.tier === 3 && isDmg(h.id))
      || fit.find(h => h.tier === 3)
      || (needFront && fit.find(h => isFront(h.id)))
      || fit[0];
  }
  return (needFront && fit.find(h => h.tier === 3 && isFront(h.id)))
    || fit.find(h => h.tier === 3 && (isDmg(h.id) || isFront(h.id)))
    || fit.find(h => h.tier === 3)
    || fit[0];
}

function act3BotRousing(run, mode) {
  if (mode === 'frozen') return;
  const R = run.rousingOffers;
  const weightFn = mode === 'engine' ? engineAct3Weight(run) : null;
  const hasUnderdog = (run.homebrews || []).some(h => h.id === 'hb_underdog_table');
  // 1. Buy Slot 5 (75g) if affordable with enough left to recruit (or fill from bench)
  const slotPrice = R.slot5 ? act3OfferPrice(run, R.slot5) : 999;
  const canFillSlot5 = onBench(run).length > 0 || run.gold >= slotPrice + 25;
  if (R.slot5 && !R.slot5.sold && !hasUnderdog && run.gold >= slotPrice && canFillSlot5) {
    buyAct3Offer(run, R.slot5, mode);
    if (onBoard(run).length < actBoardMax(run)) {
      const h = pickAct3Recruit(run, R.heroes, mode);
      if (h) buyAct3Offer(run, h, mode);
    }
  }
  // 2. Buy any T3->T4 or T2->T3 rank-up sitting in Rousing offers
  for (const h of R.heroes) {
    if (h.sold) continue;
    const own = run.roster.find(r => r.id === h.id && r.pos);
    if (own && own.tier === (h.tier || 1) && own.tier < 4 && run.gold >= act3OfferPrice(run, h)) {
      buyAct3Offer(run, h, mode);
    }
  }
  // 3. Buy Legendary Item if affordable & an upgrade
  if (R.item && !R.item.sold && run.gold >= act3OfferPrice(run, R.item)) {
    const { rec, gain } = bestItemUpgradeGain(run, ITEMS[R.item.id], weightFn);
    if (rec && gain >= 5) buyAct3Offer(run, R.item, mode);
  }
  // 4. Buy Epic Homebrew if strong
  if (R.homebrew && !R.homebrew.sold) considerHomebrewOfferAct3(run, R.homebrew, mode);
  equipOrUpgradeStash(run, weightFn);
}

function act3BotShop(run, mode) {
  if (mode === 'frozen') return;
  const weightFn = mode === 'engine' ? engineAct3Weight(run) : null;
  let g = 0, rerolls = 0;
  const maxRerolls = mode === 'engine' ? 3 : 2;
  while (g++ < 28) {
    const o = run.offers; let bought = false;
    // 1. Fill empty 5th board slot if open
    if (onBoard(run).length < actBoardMax(run)) {
      const h = pickAct3Recruit(run, o.heroes, mode);
      if (h) { buyAct3Offer(run, h, mode); bought = true; }
    }
    // 2. Buy T3->T4 or T2->T3 rank-ups (highest priority!)
    if (!bought) {
      const dups = o.heroes.filter(h => {
        if (h.sold) return false;
        const own = run.roster.find(r => r.id === h.id && r.pos);
        return own && own.tier === (h.tier || 1) && own.tier < 4;
      }).sort((a, b) => (b.tier || 1) - (a.tier || 1));
      for (const dup of dups) {
        const price = act3OfferPrice(run, dup);
        // Engine bot liquidates bench heroes or obsolete Uncommon items when just short of a T3->T4 upgrade
        if (mode === 'engine' && dup.tier === 3 && run.gold < price && run.gold + 14 >= price) {
          const b = onBench(run)[0];
          if (b) { run.gold += Math.max(5, Math.floor((b.spent || 15) * sellRate(run))); run.roster = run.roster.filter(x => x !== b); }
          if (run.gold < price && run.stash.length) {
            const st = run.stash.shift();
            run.gold += Math.max(1, Math.floor((st.paid || ITEMS[st.id].price) * sellRate(run)));
          }
        }
        if (run.gold >= price) { buyAct3Offer(run, dup, mode); bought = true; break; }
      }
    }
    // 3. Buy Legendary / Epic item upgrade (engine keeps 35g T4 reserve unless filling an empty slot or buying a Legendary!)
    if (!bought) {
      const hasT3 = onBoard(run).some(r => r.tier === 3);
      let best = null, bv = 0;
      for (const io of o.items) {
        const price = act3OfferPrice(run, io);
        if (io.sold || run.gold < price) continue;
        const it = ITEMS[io.id];
        const { rec, gain } = bestItemUpgradeGain(run, it, weightFn);
        const isEmpty = rec && freeSlots(rec) > 0;
        if (mode === 'engine' && hasT3 && !isEmpty && it.rar !== 'Legendary' && run.gold - price < 35) continue;
        const minGain = isEmpty ? 4 : 5.5;
        const sc = gain / Math.pow(price, 0.6);
        if (rec && gain >= minGain && sc > bv) { bv = sc; best = io; }
      }
      if (best) { buyAct3Offer(run, best, mode); bought = true; }
    }
    // 4. Consider shop Homebrew rule
    if (!bought && o.homebrew && !o.homebrew.sold) {
      if (considerHomebrewOfferAct3(run, o.homebrew, mode)) bought = true;
    }
    // 5. Reroll hunting T4 upgrades / Legendaries (keep 35g buffer for a T3 copy; always use Guild Discount free rerolls)
    const freeRoll = (run.homebrews || []).some(h => h.id === 'hb_guild_discount') && (run.shopRerolls || 0) < 2;
    const needUp = onBoard(run).some(r => r.tier < 4) || onBoard(run).some(r => freeSlots(r) > 0);
    if (!bought && (freeRoll || (rerolls < maxRerolls && run.gold >= run.rerollCost + 38)) && needUp) {
      if (rerollAct3(run)) { rerolls++; continue; }
    }
    equipOrUpgradeStash(run, weightFn);
    if (!bought) break;
  }
  equipOrUpgradeStash(run, weightFn);
}

function act3BotCampfire(run, mode) {
  if (mode === 'frozen') { run.campWard = true; return; }
  const board = onBoard(run);
  // Rank up T3 -> T4 (+ Epic Boon) first, else T2 -> T3, else Piggy Refresh, else 8d10 Campfire Ward
  const t3 = board.filter(r => r.tier === 3);
  const target4 = (mode === 'engine' ? t3.find(r => isDmg(r.id)) : null) || t3.find(r => isFront(r.id)) || t3[0];
  if (target4) {
    target4.tier = 4; target4.copies = 8; target4.t4 = chooseEpicBoon(target4, mode, run);
    run.t4RankUps = (run.t4RankUps || 0) + 1;
    return;
  }
  const t2 = board.filter(r => r.tier === 2);
  if (t2[0]) { t2[0].tier = 3; t2[0].copies = 4; t2[0].t3 = chooseClassBoon(t2[0], mode); return; }
  if (run.piggy.broken) { run.piggy.broken = false; run.piggy.amt = 20; return; }
  run.campWard = true;
}

function placeBoardAct3(run, mode) {
  const enc = act3EncOf(run);
  const blocked = new Set((enc.terrain || []).filter(([k]) => ['wall', 'chasm', 'water', 'crates', 'forge', 'gate', 'rock', 'lava'].includes(k)).map(([, x, y]) => x + ',' + y));
  const used = new Set();
  const hasAoe = (enc.enemies || []).some(e => ['horned_devil', 'ice_devil', 'pit_fiend', 'orcus'].includes(e.id));
  const board = onBoard(run).slice().sort((a, b) => (isFront(b.id) - isFront(a.id)) || ((HEROES[b.id].range <= 1) - (HEROES[a.id].range <= 1)));
  const take = (r, rows, cols) => {
    for (const y of rows) for (const x of cols) {
      const k = x + ',' + y;
      if (!blocked.has(k) && !used.has(k)) { used.add(k); r.pos = { x, y }; return true; }
    }
    return false;
  };
  if (mode === 'engine' && hasAoe) {
    // Keep frontliners cohesive on row 5 (protecting auras/screen) while staggering ranged across row 7 (avoiding 3-hero AoE clumps without stranding in far corners)
    const rangedCols = [2, 5, 1, 6, 3, 4, 0, 7];
    for (const r of board) {
      const melee = HEROES[r.id].range <= 1;
      if (melee) take(r, [5, 6, 7], isFront(r.id) ? [3, 4, 2, 5, 1, 6, 0, 7] : [2, 5, 3, 4, 1, 6, 0, 7]);
      else take(r, [7, 6, 5], rangedCols);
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

function snapAct3Fight(run, seed) {
  return {
    act: 3, fight: run.fight, bossId: run.act3BossId || 'orcus', enc: act3EncOf(run), seed,
    gold: run.gold, extraElite: run.bargainElite && run.fight < 5, extraEliteId: 'horned_devil',
    campWard: run.fight === 5 && run.campWard,
    homebrews: JSON.parse(JSON.stringify(run.homebrews || [])),
    recs: JSON.parse(JSON.stringify(onBoard(run))),
  };
}

function replayAct3Fight(snap, mod = {}) {
  const recs = JSON.parse(JSON.stringify(snap.recs));
  let homebrews = JSON.parse(JSON.stringify(snap.homebrews || []));
  if (mod.noHomebrews) homebrews = [];
  if (mod.dropHomebrew) homebrews = homebrews.filter(h => h.id !== mod.dropHomebrew);
  for (const r of recs) {
    if (mod.noItems) r.items = [];
    if (mod.noBoons) r.t3 = null;
    if (mod.noEpicBoons) r.t4 = null;
    if (mod.dropEpicBoonUid != null && r.uid === mod.dropEpicBoonUid) r.t4 = null;
    if (mod.pos && mod.pos[r.uid]) r.pos = mod.pos[r.uid];
  }
  seedRng(snap.seed);
  const units = recs.map(r => makeHeroUnit(r));
  const F = makeFight(snap.enc, units, {
    headless: true, act: 3, homebrews, extraElite: snap.extraElite,
    extraEliteId: snap.extraEliteId || 'horned_devil', campWard: snap.campWard, runGold: snap.gold,
  });
  while (!F.over) stepFight(F);
  const hp = units.reduce((a, u) => a + Math.max(0, u.hp), 0), mx = units.reduce((a, u) => a + u.maxHp, 0);
  return { win: F.result === 'win', hpLost: 1 - hp / mx, t: F.t, dead: units.filter(u => !u.alive).map(u => u.rec.uid) };
}

function runAct3From(act2Run, seed, mode) {
  seedRng(seed + 900000);
  const run = JSON.parse(JSON.stringify(act2Run));
  run.act = 3; run.fight = 0; run.over = false; run.won = false;
  run.boardMax = run.boardMax || 4;
  run.homebrews = run.homebrews || [];
  run.act3BossId = 'orcus';
  run.act3Encounters = generateAct3Encounters();
  run.campWard = false; run.bargainElite = false; run.extraCard = false;
  run.act3FreeLossUsed = false;
  run.t4RankUps = 0;

  // Rousing 2 (post-Blackrazor premium shop with Slot 5 = 75g)
  rollRousing2Shop(run);
  act3BotRousing(run, mode);

  const fights = [];
  let guard = 0;
  run.phase = 'shop';
  while (!run.over && guard++ < 12) {
    if (run.phase === 'shop' || run.phase === 'shop-retry') {
      run.rerollCost = 1; run.rerolled = false; run.shopRerolls = 0;
      rollAct3Shop(run);
      act3BotShop(run, mode);
    }
    if (typeof hoardFeed === 'function') { hoardFeed(run); } // Gilthrax's Delicious Hoard (bench feeding rule)
    placeBoardAct3(run, mode);
    const snap = snapAct3Fight(run, seed * 37 + 1300 + fights.length);
    const units = onBoard(run).map(r => makeHeroUnit(r));
    const enc = act3EncOf(run);
    const F = makeFight(enc, units, {
      headless: true, act: 3, homebrews: run.homebrews,
      extraElite: run.bargainElite && run.fight < 5, extraEliteId: 'horned_devil',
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
      t4: onBoard(run).filter(r => r.tier >= 4).length,
      items: onBoard(run).reduce((a, r) => a + r.items.length, 0),
      hbs: (run.homebrews || []).length,
    };

    if (F.result === 'win') {
      const interest = Math.floor(Math.min(run.gold, ECON.interestCap) / ECON.interestPer);
      const payout = (F.isBoss ? ACT3_CFG.economy.boss : ACT3_CFG.economy.win) * (F.doubleGold ? 2 : 1);
      run.gold += payout + interest;
      if (!run.piggy.broken) run.piggy.amt += ECON.piggyPerWin;
      for (const r of onBoard(run)) for (const ir of r.items) ir.wins = (ir.wins || 0) + 1;
      run.bargainElite = false;
      run.fight++;
      if (F.isBoss) { run.won = true; run.over = true; run.phase = 'victory'; }
      else if (run.fight === 5) run.phase = 'campfire';
      else run.phase = 'choice';
    } else {
      if (!run.piggy.broken) {
        run.piggy.broken = true; run.gold += run.piggy.amt; run.piggy.amt = 0;
        run.act3FreeLossUsed = true; run.bargainElite = false; run.phase = 'shop-retry';
      } else {
        run.over = true; run.phase = 'defeat';
      }
    }
    fights.push(res);
    if (run.over) break;
    if (run.phase === 'choice') {
      const n = run.extraCard ? 3 : 2; run.extraCard = false;
      applyAct3Choice(run, shuffle(ACT3_CHOICE_DECK).slice(0, n), mode);
      run.phase = 'shop';
    } else if (run.phase === 'campfire') {
      act3BotCampfire(run, mode);
      run.phase = 'shop';
    }
  }
  return { run, fights };
}
