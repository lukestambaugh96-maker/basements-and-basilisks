'use strict';
// Test bench engine: prototype 2's fight logic; every constant comes from config/rules.config.json (CFG.rules).
// ===================== Basements & Basilisks v0.25 — Act 1 prototype: engine =====================
const RULES = CFG.rules;
const ROWS = RULES.map.rows, COLS = RULES.map.columns, DT = RULES.fight.tickSeconds, FIGHT_TIMEOUT = RULES.fight.timeoutSeconds;
const STATS = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];
const STAT_NAME = { STR: 'Strength', DEX: 'Dexterity', CON: 'Constitution', INT: 'Intelligence', WIS: 'Wisdom', CHA: 'Charisma' };
const HIT_DIE = RULES.hp.hitDie;
const BASE_HP = RULES.hp.base;

let RNG = Math.random;
function seedRng(seed) { let s = seed >>> 0; RNG = function () { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// Dice mode (rules.config.json "dice.mode"): random (normal play); average = every damage, heal, Ward and bonus die rolls its average,
// the d20 ability roll stays random; average-all = the d20 rolls its average too (10.5; with Advantage 13.825, with Disadvantage 7.175).
const DICE_MODE = (RULES.dice && RULES.dice.mode) || 'random';
const d = x => DICE_MODE === 'random' || (x === 20 && DICE_MODE === 'average') ? 1 + Math.floor(RNG() * x) : (x + 1) / 2;
// "2d8+3" -> { n: 2, x: 8, flat: 3 }
function parseDice(s) { const m = /^(\d+)d(\d+)([+-]\d+)?$/.exec(String(s).replace(/\s/g, '')); if (!m) throw new Error('Bad dice: ' + s); return { n: +m[1], x: +m[2], flat: m[3] ? +m[3] : 0 }; }
// Ability modifier (rules.config.json abilityScores.modifier): "floor" = D&D's (score - 10) / 2 rounded down; "half" = every point is worth half a modifier point (Luke, 26 Nov), so 15 gives +2.5.
const MOD_HALF = !!(RULES.abilityScores && RULES.abilityScores.modifier === 'half');
const mod = s => MOD_HALF ? (s - 10) / 2 : Math.floor((s - 10) / 2);
// Rounding a damage, heal or Ward amount to a whole number. With half modifiers a .5 rounds up or down at random, so half a point is worth half on average.
const roundAmt = x => (!MOD_HALF || Number.isInteger(x)) ? Math.round(x) : Math.floor(x) + (RNG() < x - Math.floor(x) ? 1 : 0);
function rollDice(n, x, crit, emp) { n = Math.max(0, n | 0); const c = crit ? n * 2 : n; if (DICE_MODE !== 'random') return c * (emp ? (x + 1 + x * (x + 1) / 2 - 3) / x : (x + 1) / 2); let t = 0; for (let i = 0; i < c; i++) { let r = d(x); if (emp && r <= 2) r = d(x); t += r; } return t; }
const RESIST_K = RULES.resistance.K;
const resist = R => { R = Math.max(0, R); return R / (R + RESIST_K); };
const SETTINGS = { atkDiv: RULES.charge.attackerSecondsPerCast, restrain: RULES.statuses.restrained.attackSlow };
const pick = a => a[Math.floor(RNG() * a.length)];
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(RNG() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const inb = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const DIE_UP = { 4: 6, 6: 8, 8: 10, 10: 12, 12: 12 };
const upDie = (x, k) => { for (let i = 0; i < k; i++) x = DIE_UP[x] || x; return x; };

// ---------------- fight setup ----------------
function makeFight(enc, heroUnits, opts = {}) {
  const F = { t: 0, ev: [], units: [], enc, act: opts.act || 1, homebrews: opts.homebrews || [], hbState: {}, campWard: !!opts.campWard, runGold: opts.runGold || 0, terr: [], fx: [], log: [], headless: !!opts.headless, over: false, result: null, gold: 0, uidc: 1, flood: enc.flood ? { t: enc.flood.t, row: enc.flood.row, done: false } : null, fireTiles: null, fireT: 0, pods: null };
  for (let y = 0; y < ROWS; y++) { F.terr.push(new Array(COLS).fill(null)); }
  for (const [kind, x, y] of (enc.terrain || [])) F.terr[y][x] = kind;
  for (const u of heroUnits) addUnit(F, u);
  for (const e of enc.enemies) addUnit(F, makeEnemyUnit(e.id, e.x, e.y));
  if (opts.extraElite) { const c = freeCellNear(F, 6, 2, 'E') || { x: 7, y: 0 }; addUnit(F, makeEnemyUnit(opts.extraEliteId || 'bugbear', c.x, c.y)); }
  for (const u of F.units) startUnit(F, u);
  if (typeof onFightSetupHook === 'function' && (F.homebrews.length || F.act >= 2)) onFightSetupHook(F, opts);
  return F;
}
function addUnit(F, u) { u.F = F; u.fid = F.uidc++; F.units.push(u); return u; }

function baseUnit() {
  return {
    alive: true, charge: 0, atkT: 0, moveT: 0, castT: 0, casting: false, lastCast: -9, target: null, pend: [], dotT: 0,
    ward: 0, wardAbs: 0, st: { root: 0, stun: 0, stunImm: 0, taunt: 0, tauntSrc: null, stealth: 0, slow: 0, slowT: 0, burn: 0, burnT: 0, burnSrc: null, burns: null, poison: 0, poisonSrc: null, bleed: 0, bleedSrc: null, bleedFloor1: false, necrosis: 0, disadv: 0, airborne: 0, reverb: 0, reverbSrc: null, invuln: 0, dodge: 0, dark: 0, inspired: 0, bond: 0, haste: 0, hasteT: 0, marked: false, hexed: false, evaBuff: 0, evaT: 0, twincast: 0, statBuff: null, statBuffT: 0, acMod: 0, acModT: 0, srMod: 0, srModT: 0, weaken: 0, weakenT: 0, noFizzle: 0, petraAura: 0 },
    stat: { dmg: 0, heal: 0, ward: 0, taken: 0, abDmg: 0 }, gk: new Set(), counters: {}, it: {}, onHitItems: [], lastHitBy: null,
  };
}

function makeHeroUnit(rec) {
  const def = HEROES[rec.id];
  const u = Object.assign(baseUnit(), { side: 'H', def, id: rec.id, name: def.name, rec, tier: rec.tier, t2: rec.t2, t3: rec.t3 || null, t4: rec.t4 || null, x: rec.pos ? rec.pos.x : 0, y: rec.pos ? rec.pos.y : 0 });
  u.stats = {}; STATS.forEach((k, i) => u.stats[k] = def.stats[i] + ((rec.train || {})[k] || 0));
  u.ac = def.ac; u.sr = def.sr; u.eva = def.evasion || 0; u.pierce = 0; u.as = 0; u.cr = 0; u.sc = def.startCharge || 0; u.rollB = 0; u.dieUp = 0; u.flat = 0; u.pen = 0; u.spen = 0; u.hpB = 0; u.regen = 0;
  u.range = def.range; u.atk = Object.assign({}, def.atk); u.ab = def.ab; u.key = def.key;
  if (rec.carry) Object.assign(u, rec.carry); // run-long state (scaling features, 27 Nov), copied back to the rec after each fight
  let rareCount = 0;
  for (const ir of (rec.items || [])) {
    const it = ITEMS[ir.id]; if (!it) continue; u.it[it.id] = ir;
    if (['Rare', 'Epic', 'Very Rare', 'Legendary'].includes(it.rar)) rareCount++;
    for (const k in (it.stats || {})) u.stats[k] += it.stats[k];
    u.ac += it.ac || 0; u.sr += it.sr || 0; u.eva += it.eva || 0; u.pierce += it.pierce || 0; u.as += it.as || 0; u.cr += it.cr || 0; u.sc += it.sc || 0; u.rollB += it.rollB || 0;
    u.dieUp += it.dieUp || 0; u.flat += it.flat || 0; u.hpB += it.hp || 0; u.regen += it.regen || 0; u.spen += it.spen || 0;
    if (it.stealthStart) u.stealthStart = Math.max(u.stealthStart || 0, it.stealthStart);
    if (it.displace) u.displaceStart = (u.displaceStart || 0) + it.displace;
    if (it.arachnida) u.arachnida = (u.arachnida || 0) + it.arachnida;
    if (it.castDie) u.castDie = Math.max(u.castDie || 0, it.castDie);
    if (it.scale) { const v = Math.min(it.scale.cap, it.scale.per * (ir.wins || 0)); if (it.scale.f === 'flat') u.flat += v; if (it.scale.f === 'as') u.as += v; }
    if (it.onHit) u.onHitItems.push(it.onHit);
    if (it.onHitStatus) { u.onHitStatusItems = u.onHitStatusItems || []; u.onHitStatusItems.push(it.onHitStatus); }
    if (it.castHealPct) u.castHealPct = (u.castHealPct || 0) + it.castHealPct;
    if (it.castWardPct) u.castWardPct = (u.castWardPct || 0) + it.castWardPct;
    if (it.castHaste) u.castHaste = Math.max(u.castHaste || 0, it.castHaste);
    if (it.healAmp) u.healAmp = (u.healAmp || 0) + it.healAmp;
    if (it.halfHealPct) u.halfHealPct = Math.max(u.halfHealPct || 0, it.halfHealPct);
    if (it.halfCharge) u.halfCharge = (u.halfCharge || 0) + it.halfCharge;
    if (it.firstCastAdv) u.advNext = true;
    if (it.allCastAdv) u.allCastAdv = true;
    if (it.critEveryN) u.critEveryN = u.critEveryN ? Math.min(u.critEveryN, it.critEveryN) : it.critEveryN;
    if (it.shredEveryN) { u.shredEveryN = u.shredEveryN ? Math.min(u.shredEveryN, it.shredEveryN) : it.shredEveryN; u.shredAmt = Math.max(u.shredAmt || 0, it.shredAmt || 2); }
    if (it.atkChargeMult) u.atkChargeMult = (u.atkChargeMult || 0) + it.atkChargeMult;
    if (it.hitChargeBonus) u.hitChargeBonus = (u.hitChargeBonus || 0) + it.hitChargeBonus;
    if (it.cleavePct) { u.cleavePct = Math.max(u.cleavePct || 0, it.cleavePct); u.cleaveAll = u.cleaveAll || !!it.cleaveAll; }
    if (it.radiantAttacks) u.radiantAttacks = true;
    if (it.killCharge) u.killCharge = (u.killCharge || 0) + it.killCharge;
    if (it.vsControlledDmg) u.vsControlledDmg = (u.vsControlledDmg || 0) + it.vsControlledDmg;
    if (it.drainHp) u.drainHp = (u.drainHp || 0) + it.drainHp;
    if (it.burnAmp) u.burnAmp = (u.burnAmp || 0) + it.burnAmp;
    if (it.dotAmp) u.dotAmp = (u.dotAmp || 0) + it.dotAmp;
    if (it.summonHpMult) {
      u.summonHpMult = (u.summonHpMult || 0) + it.summonHpMult;
      u.summonAsBonus = (u.summonAsBonus || 0) + (it.summonAsBonus || 0);
      if (!['bellin', 'morel', 'toot', 'tova', 'saint', 'father_gorr'].includes(u.id)) u.stats[u.key] += 2;
    }
    if (it.allyHelpCharge) u.allyHelpCharge = (u.allyHelpCharge || 0) + it.allyHelpCharge;
    if (it.holyAura) u.holyAura = true;
    if (it.kw) u.gk.add(it.kw);
    if (it.rangedAs && def.range >= 2) u.as += it.rangedAs;
    if (it.meleeFlat && def.range <= 1) u.flat += it.meleeFlat;
  }
  if (rec.hoard) { for (const k in (rec.hoard.stats || {})) u.stats[k] += rec.hoard.stats[k]; u.hpB += rec.hoard.hp || 0; } // Delicious Hoard (Gilthrax): devoured items, kept for the run
  if (rec.mc) u.gk.add(rec.mc);
  if (rec.mcMeta) u.meta = rec.mcMeta;
  u.itemCount = (rec.items || []).length; u.rareCount = rareCount;
  if (((u.tier >= 3 && u.t3) || (u.tier >= 4 && u.t4)) && typeof onHeroUnitInitHook === 'function') onHeroUnitInitHook(u, rec);
  u.m = k => mod(u.stats[k] + (u.st.statBuffT > 0 && u.st.statBuff && u.st.statBuff.key === k ? u.st.statBuff.amt : 0));
  u.pen = Math.max(0, u.m('STR'));
  const hd = HIT_DIE[def.cls], dice = RULES.hp.hitDiceAtTier * u.tier;
  u.maxHp = BASE_HP + Math.floor(dice * (hd + 1) / 2) + u.m('CON') * dice + u.hpB;
  u.hp = u.maxHp;
  u.atkIvBase = def.atk.iv; u.ratio = def.atk.ratio || 1;
  u.job = def.job || 'time';
  u.cAtk = def.cAtk !== undefined ? def.cAtk : Math.round(100 * def.atk.iv / SETTINGS.atkDiv);
  u.cHit = def.cHit || RULES.charge.perHitTaken;
  u.cTime = def.cTime || RULES.charge.casterBaseSeconds;
  u.maxCharge = def.chargeToCast || 100; // charge needed to cast: set per hero (ability size)
  if (rec.mc === 'Metamagic' && rec.mcMeta === 'Empowered') u.empower = true;
  if (rec.mc === 'Metamagic' && rec.mcMeta === 'Quickened') u.quick = true;
  return u;
}

function makeEnemyUnit(id, x, y) {
  const def = ENEMIES[id];
  const u = Object.assign(baseUnit(), { side: 'E', def, id, name: def.name, x, y, tier: 1, boss: def.rank === 'Boss', elite: def.rank === 'Elite' });
  const ES = (def.act3 && CFG.act3 && CFG.act3.enemyScale) ? CFG.act3.enemyScale : (def.act2 && CFG.act2 && CFG.act2.enemyScale) ? CFG.act2.enemyScale : (RULES.enemyScale || {});
  u.maxHp = Math.round(def.hp * (ES.hp || 1)); u.hp = u.maxHp; u.ac = def.ac; u.sr = def.sr; u.eva = def.evasion || 0; u.pierce = def.pierce || 0; u.range = def.range || 1;
  u.atk = Object.assign({}, def.atk); u.ab = def.ab || null; u.as = ES.attackSpeed || 0; u.cr = 0; u.rollB = 0; u.dieUp = 0; u.flat = def.atk.flat || 0; u.pen = 0; u.spen = 0; u.regen = 0;
  u.atkIvBase = def.atk.iv; u.ratio = 1; u.job = def.ab ? (def.ab.job || 'time') : 'none'; u.cAtk = def.ab && def.ab.perAtk || 0; u.cHit = 0; u.cTime = def.ab ? def.ab.iv : 99; u.stats = { STR: 10, DEX: 10, CON: 10, INT: 10, WIS: 10, CHA: 10 }; u.m = () => 0; u.maxCharge = 100; u.keyMod = def.keyMod || 0;
  return u;
}

function startUnit(F, u) {
  u.charge = Math.min(u.maxCharge, (u.sc || 0) + (u.side === 'H' ? Math.min(RULES.charge.chaStartChargeMax, Math.max(0, RULES.charge.chaStartChargePerModifier * u.m('CHA'))) : 0));
  u.atkT = atkIv(u) * 0.5;
  if (u.side === 'H') {
    if (u.it.boots_elvenkind || u.it.glamoured) u.st.stealth = 2.5;
    if (u.stealthStart) u.st.stealth = Math.max(u.st.stealth, u.stealthStart);
    if (u.it.displacement) u.counters.displace = 2;
    if (u.displaceStart) u.counters.displace = (u.counters.displace || 0) + u.displaceStart;
    if (u.it.ring_evasion) u.counters.evasion = 1;
    if (u.def.onStart) u.def.onStart(F, u);
  } else if (u.def.onStart) u.def.onStart(F, u);
  if (u.side === 'H' && F.campWard) addWard(F, u, u, rollDice(F.act >= 3 ? 8 : F.act >= 2 ? 6 : 4, 10) + u.m('CON'), false);
  if (typeof onUnitStartHook === 'function' && (u.t3 || u.t4 || F.homebrews.length)) onUnitStartHook(F, u);
}

// ---------------- helpers ----------------
const alive = F => F.units.filter(u => u.alive);
const foesOf = (F, u) => F.units.filter(o => o.alive && o.side !== u.side);
const alliesOf = (F, u, inclSummon) => F.units.filter(o => o.alive && o.side === u.side && (inclSummon || !o.summon));
function targetable(F, u, o) { if (!o.alive || o.side === u.side) return false; if (o.st.stealth > 0 || o.st.airborne > 0) return false; if (o.st.dark > 0 && u.range > 1) return false; if (o.untargetable) return false; return true; }
const tfoes = (F, u) => F.units.filter(o => targetable(F, u, o));
function nearest(list, u) { let b = null, bd = 1e9; for (const o of list) { const dd = dist(u, o) * 10 + o.y * 0.01; if (dd < bd) { bd = dd; b = o; } } return b; }
const pct = u => u.hp / u.maxHp;
function lowestPct(list) { let b = null; for (const o of list) if (!b || pct(o) < pct(b)) b = o; return b; }
function lowestHp(list) { let b = null; for (const o of list) if (!b || o.hp < b.hp) b = o; return b; }
function highestHp(list) { let b = null; for (const o of list) if (!b || o.hp > b.hp) b = o; return b; }
function unitAt(F, x, y) { return F.units.find(u => u.alive && !u.ghost && u.x === x && u.y === y); }
function passable(F, x, y) { if (!inb(x, y)) return false; if (F.tentSet && F.tentSet.has(x + ',' + y)) return false; const t = F.terr[y][x]; return !(t === 'wall' || t === 'chasm' || t === 'water' || t === 'crates' || t === 'forge' || t === 'gate' || t === 'rock'); }
function free(F, x, y) { return passable(F, x, y) && !unitAt(F, x, y); }
function freeCellNear(F, x, y, side, maxR = 3) {
  const sn = !!(RULES.map && RULES.map.southNorth);
  for (let r = 0; r <= maxR; r++) {
    const c = [];
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r && free(F, x + dx, y + dy)) c.push({ x: x + dx, y: y + dy });
    if (c.length) {
      if (sn) c.sort((a, b) => (side === 'E' ? a.y - b.y : b.y - a.y) || a.x - b.x);
      else c.sort((a, b) => (side === 'E' ? b.x - a.x : a.x - b.x) || a.y - b.y);
      return c[0];
    }
  }
  return null;
}
function adjUnits(F, c, side) { return F.units.filter(o => o.alive && (!side || o.side === side) && o !== c && dist(o, c) === 1); }
function los(F, a, b) {
  const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 4;
  for (let i = 1; i < steps; i++) {
    const fx = a.x + (b.x - a.x) * i / steps, fy = a.y + (b.y - a.y) * i / steps;
    const cx = Math.round(fx), cy = Math.round(fy);
    if ((cx === a.x && cy === a.y) || (cx === b.x && cy === b.y)) continue;
    if (inb(cx, cy) && (F.terr[cy][cx] === 'wall' || (RULES.map && RULES.map.southNorth && (F.terr[cy][cx] === 'rock' || F.terr[cy][cx] === 'forge')))) return false;
  }
  return true;
}
function rangeOf(F, u) { return u.range + (inb(u.x, u.y) && F.terr[u.y][u.x] === 'tower' ? 1 : 0); }
function canHit(F, u, t, from) { const p = from || u; const r = rangeOf(F, u); if (dist(p, t) > r) return false; if (r > 1 && !los(F, p, t)) return false; return true; }
function moveTo(F, u, x, y) {
  u.x = x; u.y = y;
  if (u.side === 'H' && F.terr[y][x] === 'web' && !(u.counters.webCd > F.t)) { u.counters.webCd = F.t + 2.5; applyControl(F, null, u, 'root', 1); }
}
function fx(F, u, text, color, big) { if (!F.headless && u) F.fx.push({ x: u.x, y: u.y, text, color, big: !!big, t: 0, id: Math.random() }); }
function logF(F, s) { if (!F.headless) { F.log.push(`[${F.t.toFixed(1)}s] ${s}`); if (F.log.length > 200) F.log.shift(); } }

// ---------------- statuses ----------------
function applyControl(F, src, t, kind, dur, extra) {
  if (!t.alive) return false;
  if (t.def && t.def.immune && t.def.immune.includes(kind)) return false;
  if (typeof onBeforeControlHook === 'function' && (t.t3 || F.homebrews.length) && onBeforeControlHook(F, src, t, kind, dur) === false) return false;
  if (src && src.side === 'H' && t.side === 'E' && F.homebrews.length && F.homebrews.some(h => h.id === 'hb_salt_wound')) dur *= 1.35;
  if (t.boss) dur *= RULES.statuses.bossControlShare;
  if (src && t.side !== src.side && RULES.resistance.controlReadsSr) dur *= (1 - resist(t.sr));
  if (kind === 'stun') { if (t.st.stunImm > 0) return false; t.st.stun = Math.max(t.st.stun, dur); t.st.stunImm = dur + RULES.statuses.stunImmunityAfter; if (t.casting) { t.casting = false; t.charge = Math.max(t.charge, t.maxCharge * RULES.charge.refundShare); } fx(F, t, 'stun', '#ffd75e'); }
  else if (kind === 'stagger') { t.st.stun = Math.max(t.st.stun, dur); t.st.stagger = Math.max(t.st.stagger || 0, dur); if (t.casting) { t.casting = false; t.charge = Math.max(t.charge, t.maxCharge * RULES.charge.refundShare); } fx(F, t, 'Stagger', '#ffb347'); ev(F, { k: 'stagger', t, s: src }); } // Stagger (cast pass 2, Luke 1 Dec): a brief can't-act that interrupts a cast; uses no Stun immunity
  else if (kind === 'root') { t.st.root = Math.max(t.st.root, dur); }
  else if (kind === 'taunt') { t.st.taunt = dur; t.st.tauntSrc = src; t.target = src; }
  else if (kind === 'slow') { if (extra >= t.st.slow || t.st.slowT <= 0) { t.st.slow = extra; t.st.slowT = dur; } else t.st.slowT = Math.max(t.st.slowT, dur); }
  else if (kind === 'necrosis') { t.st.necrosis = Math.max(t.st.necrosis, dur); }
  else if (kind === 'disadv') { t.st.disadv = Math.max(t.st.disadv, dur); }
  if (src && src.side === 'H') src.stat.ctrl = (src.stat.ctrl || 0) + dur;
  return true;
}
const controlled = t => t.st.root > 0 || t.st.stun > 0 || t.st.taunt > 0 || t.st.slowT > 0 || t.st.disadv > 0;
function addPoison(F, src, t, v) { if (!t.alive || v <= 0) return; t.st.poison += v; t.st.poisonSrc = src; }
function addBurn(F, src, t, v) { if (!t.alive || v <= 0) return;
  if (RULES.statuses.burnStacks) { const S = t.st; S.burns = (S.burns || []).filter(b => b.until > F.t); S.burns.push({ v, until: F.t + RULES.statuses.burnSeconds, src }); S.burn = S.burns.reduce((a, b) => a + b.v, 0); S.burnT = RULES.statuses.burnSeconds; S.burnSrc = src; if (typeof onAddBurnHook === 'function' && F.homebrews.length) onAddBurnHook(F, src, t, v); return; } // Burn stacks (cast pass 2): each application lasts its own 3s and they add up
  t.st.burn = v; t.st.burnT = RULES.statuses.burnSeconds; t.st.burnSrc = src; if (typeof onAddBurnHook === 'function' && F.homebrews.length) onAddBurnHook(F, src, t, v); }
function addBleed(F, src, t, v, floor1 = false) { if (!t.alive || v <= 0) return; t.st.bleed += v; t.st.bleedSrc = src; if (floor1) t.st.bleedFloor1 = true; }
function addWard(F, src, t, amt, replaceIfBigger = true) {
  if (src && src._castingAb && src.castDie && !F._bondSharing && amt > 0) amt += rollDice(1, src.castDie, src._castCrit);
  amt = Math.max(0, roundAmt(amt)); if (!t.alive) return;
  if (replaceIfBigger) { if (amt > t.ward) { const gain = amt - t.ward; t.ward = amt; t.wardAbs = 0; t.wardSrc = src; if (src) src.stat.ward += gain; } }
  else { t.ward += amt; t.wardSrc = src; if (src) src.stat.ward += amt; }
  ev(F, { k: 'ward', s: src, t, v: amt });
  if (src && src !== t && src.allyHelpCharge > 0 && amt > 0 && !F._helpChargeLock) { F._helpChargeLock = true; try { addCharge(t, src.allyHelpCharge); } finally { F._helpChargeLock = false; } }
  if (typeof onAllyHelpHook === 'function' && src && src.side === 'H' && t !== src && src.t3 && amt > 0 && !F._helpHook) { F._helpHook = true; try { onAllyHelpHook(F, src, t, amt); } finally { F._helpHook = false; } }
  if (t.st.bond > 0 && t.bondShare > 0 && !F._bondSharing && amt > 0) {
    F._bondSharing = true;
    const shared = Math.floor(amt * t.bondShare);
    if (shared > 0) for (const o of alliesOf(F, t)) if (o !== t && o.st.bond > 0) addWard(F, t.bondBy || src, o, shared, false);
    F._bondSharing = false;
  }
}
function heal(F, src, t, amt) {
  if (!t.alive || amt <= 0) return 0;
  if (src && src._castingAb && src.castDie && !F._bondSharing) amt += rollDice(1, src.castDie, src._castCrit);
  if (t.healAmp > 0) amt = Math.round(amt * (1 + t.healAmp));
  amt = roundAmt(amt);
  if (t.st.necrosis > 0) amt = Math.floor(amt * 0.5);
  if (t.counters && t.counters.pRage && t.def.cfg.cast2 && t.def.cfg.cast2.rage && t.def.cfg.cast2.rage.healRefills) { t.ward += amt; if (src) src.stat.heal += amt; return amt; } // Pillar: healing during his Rage refills the Ward
  if (src && src.side === 'H' && src.it && src.it.holy_symbol && src !== t) amt += d(8);
  if (t.rageBar > 0) { t.rageBar += amt; if (src) src.stat.heal += amt; return amt; }
  const real = Math.min(amt, t.maxHp - t.hp); t.hp += real; if (src) src.stat.heal += real;
  if (real > 0) ev(F, { k: 'heal', s: src, t, v: real });
  if (src && src !== t && src.allyHelpCharge > 0 && amt > 0 && !F._helpChargeLock) { F._helpChargeLock = true; try { addCharge(t, src.allyHelpCharge); } finally { F._helpChargeLock = false; } }
  if (typeof onAllyHelpHook === 'function' && src && src.side === 'H' && t !== src && src.t3 && real > 0 && !F._helpHook) { F._helpHook = true; try { onAllyHelpHook(F, src, t, real); } finally { F._helpHook = false; } }
  if (t.st.bond > 0 && t.bondShare > 0 && !F._bondSharing && amt > 0) {
    F._bondSharing = true;
    const shared = Math.floor(amt * t.bondShare);
    if (shared > 0) for (const o of alliesOf(F, t)) if (o !== t && o.st.bond > 0) heal(F, t.bondBy || src, o, shared);
    F._bondSharing = false;
  }
  return real;
}

// ---------------- damage ----------------
function dealDamage(F, src, t, raw, type, o = {}) {
  if (!t || !t.alive || raw <= 0) return 0;
  raw = roundAmt(raw);
  if (t.st.bond > 0 && t.bondBy && t.bondBy !== t && t.bondBy.alive && !t.bondBy.def.cfg.kit2 && t.bondBy.t2 === 1 && raw >= t.bondBy.def.cfg.t2.protectiveBond.redirectHitsOf && src && src.side !== t.side) t = t.bondBy;
  if (src && src !== t) t.lastHitBy = src;
  if (o.attack) {
    if (t.st.dodge > 0) { t.dodged = (t.dodged || 0) + 1; hitCharge(t); ev(F, { k: 'dodge', t }); if (t.def.onAvoid) t.def.onAvoid(F, t, src, 'dodge'); if (typeof onAvoidHook === 'function' && (t.t3 || t.t4)) onAvoidHook(F, t, src); if (t.side === 'H') for (const a of alliesOf(F, t)) if (a.def.onAllyAvoid) a.def.onAllyAvoid(F, a, t, src, 'dodge'); return 0; }
    if (t.counters.displace > 0) { t.counters.displace--; hitCharge(t); ev(F, { k: 'dodge', t }); if (t.def.onAvoid) t.def.onAvoid(F, t, src, 'dodge'); if (typeof onAvoidHook === 'function' && (t.t3 || t.t4)) onAvoidHook(F, t, src); if (t.side === 'H') for (const a of alliesOf(F, t)) if (a.def.onAllyAvoid) a.def.onAllyAvoid(F, a, t, src, 'dodge'); return 0; }
    const eva = o.ignoreEvasion ? 0 : Math.min(RULES.evasion ? RULES.evasion.cap : 0.5, (t.eva || 0) + (t.st.evaT > 0 ? (t.st.evaBuff || 0) : 0) + (t._boonEva || 0) - (src ? (src.pierce || 0) + (src._boonPierce || 0) : 0)); // Evasion (26 Nov): attacks only
    if (eva > 0 && RNG() < eva) { t.evaded = (t.evaded || 0) + 1; hitCharge(t); ev(F, { k: 'evade', t }); fx(F, t, 'Evaded', '#9ad'); if (t.def.onAvoid) t.def.onAvoid(F, t, src, 'evade'); if (typeof onAvoidHook === 'function' && (t.t3 || t.t4)) onAvoidHook(F, t, src); if (t.side === 'H') for (const a of alliesOf(F, t)) if (a.def.onAllyAvoid) a.def.onAllyAvoid(F, a, t, src, 'evade'); return 0; }
  }
  if (o.ability && src && src.side !== t.side && t.counters.evasion > 0) { t.counters.evasion--; raw = Math.floor(raw / 2); }
  if (t.st.invuln > 0) return 0;
  if (src && src !== t && src.st.weakenT > 0 && src.st.weaken > 0) raw = Math.max(1, roundAmt(raw * (1 - src.st.weaken)));
  if (o.attack && t.bardDie && t.bardDie.onDefend) { const bd = t.bardDie; t.bardDie = null; bd.onDefend(F, bd.src, t, src); }
  let R = 0;
  const holyB = (t.side === 'H' && F.units.some(a => a.alive && a.side === 'H' && a.holyAura && dist(a, t) <= 2)) ? 2 : 0;
  if (type === 'phys') R = t.ac + holyB + (t.st.acModT > 0 ? t.st.acMod : 0) + (t._boonAc || 0) - (src ? src.pen || 0 : 0);
  else if (type === 'magic') R = t.sr + holyB + (t.st.srModT > 0 ? t.st.srMod : 0) + (t._boonSr || 0) - (src ? src.spen || 0 : 0);
  if (src && src.side === 'E' && src !== t) {
    const ES = (src.def.act3 && CFG.act3 && CFG.act3.enemyScale) ? CFG.act3.enemyScale : (src.def.act2 && CFG.act2 && CFG.act2.enemyScale) ? CFG.act2.enemyScale : RULES.enemyScale;
    if (ES && ES.damage !== 1) raw = roundAmt(raw * ES.damage);
  }
  const ignoreRes = type === 'radiant' || type === 'true' || (src && src.side === 'H' && src.tier >= 4 && src.t4 === 'eb_irresistible');
  let amt = ignoreRes ? raw : Math.max(RULES.resistance.minimumDamage, Math.round(raw * (1 - resist(R))));
  if (o.self) amt = raw;
  if (src && src.st && src.st.rageT > 0 && src.st.rageDmgUp && !o.self && !o.dot) amt = Math.round(amt * (1 + src.st.rageDmgUp)); // Rage damage boost (Falcorn)
  if (t.st.rageT > 0 && t.st.rageDr && !o.self && type !== 'psychic') amt = Math.max(1, Math.round(amt * (1 - t.st.rageDr))); // Rage (Zark, cast pass 2): half damage while raging
  if (t.st.drT > 0 && t.st.dr > 0 && !o.self) amt = Math.max(1, Math.round(amt * (1 - t.st.dr))); // Sanctuary / aura DR
  if (t.def && t.def.incomingDr && !o.self) { const dr = t.def.incomingDr(F, t, src, type); if (dr > 0) amt = Math.max(1, Math.round(amt * (1 - dr))); }
  if (t.formHp > 0) { const a = Math.min(t.formHp, amt); t.formHp -= a; amt -= a; if (t.formHp <= 0) endForm(F, t); }
  if (!o.dot) hitCharge(t);
  if (t.side === 'H' || t.def.rageOnHit) onHitTaken(F, t, src, raw);
  let absorbed = 0;
  if (t.ward > 0 && amt > 0) { absorbed = Math.min(t.ward, amt); t.ward -= absorbed; amt -= absorbed; t.wardAbs += absorbed; onWardAbsorb(F, t, absorbed); if (t.ward <= 0) onWardBreak(F, t); }
  if (o.floor1 && t.hp - amt < 1) amt = Math.max(0, t.hp - 1);
  if (src && src !== t) {
    src.stat.dmg += amt + absorbed;
    if (o.ability) src.stat.abDmg += amt + absorbed;
    if (src.creditOwner && src.owner && src.owner !== t) {
      src.owner.stat.dmg += amt + absorbed;
      if (o.ability || src.creditAsAb) src.owner.stat.abDmg += amt + absorbed;
    }
  }
  t.stat.taken += amt + absorbed;
  if (amt > 0) {
    if (t.rageBar > 0) { t.rageBar -= amt; if (t.rageBar <= 0) { t.rageBar = 0; die(F, t, src, type); } }
    else {
      t.hp -= amt;
      if (t.hp <= 0) {
        if (t.side === 'H' && !t.summon && t.def.onLethal && !t.counters.lethalUsed) { t.counters.lethalUsed = 1; t.hp = 1; t.def.onLethal(F, t); } // cast pass 2: Pillar's Rage
        else if (t.side === 'H' && !t.summon && t.def.rageBar && t.t2 != null && !t.rageCashed) { t.hp = 0; startRageBar(F, t); }
        else if (t.side === 'H' && !t.summon && !t.lastStand && t.def.lastStand) { t.lastStand = true; t.hp = 1; t.st.invuln = RULES.statuses.lastStandSeconds + (t.it.periapt ? 0.5 : 0); fx(F, t, 'Last Stand', '#ffd75e'); logF(F, `${t.name} makes a Last Stand.`); if (t.counters.halfFired === undefined) fireHalf(F, t); }
        else if (t.side === 'H' && !t.summon && t.tier >= 4 && t.t4 === 'eb_recovery' && !t.counters.ebRecUsed) { t.counters.ebRecUsed = 1; t.hp = Math.round(t.maxHp * 0.5); t.st.invuln = 0.5; addWard(F, t, t, rollDice(5, 8), false); fx(F, t, 'Revive', '#ffd75e'); }
        else { t.hp = 0; die(F, t, src, type); }
      } else if (t.side === 'H' && !t.summon && t.hp < t.maxHp / 2 && !t.counters.halfFired) fireHalf(F, t);
    }
  }
  if (amt + absorbed > 0) {
    ev(F, { k: 'hit', s: src, t, v: amt + absorbed, type, attack: !!o.attack, ability: !!o.ability, dot: o.dot || null, crit: !!o.crit, area: !!o.area, onhit: !!o.onhit });
    if (src && src.side === 'H' && t.side === 'E' && t.st.hexed && src.def.onHexedDamage) src.def.onHexedDamage(F, src, t, amt + absorbed, type, o);
    if (t.side === 'H' && !t.summon && src && src.side === 'E') for (const a of alliesOf(F, t)) if (a.def.onAllyDamaged) a.def.onAllyDamaged(F, a, t, src, amt + absorbed);
    if (t.side === 'E' && t.alive && t.st.reverb > 0 && t.st.reverbSrc && t.st.reverbSrc.alive && t.st.reverbSrc.def.onReverbDamaged) t.st.reverbSrc.def.onReverbDamaged(F, t.st.reverbSrc, t, amt + absorbed);
    if (typeof onDealDamageHook === 'function' && (F.homebrews.length || (src && (src.t3 || src.t4)) || (t && t.t4) || (src && src.def && (src.def.act2 || src.def.act3)))) onDealDamageHook(F, src, t, amt + absorbed, type, o);
  }
  if (src && src !== t && t.alive === false && src.alive) onKill(F, src, t, type);
  return amt + absorbed;
}
function addCharge(u, amt) { if (!u.ab || u.st.stun > 0 || u.casting) return; const m = (1 + (u.cr || 0) + (u._boonCr || 0) + (u.st.rageT > 0 ? u.st.rageCr || 0 : 0)) * (u.encore > 0 && u.st.inspired > 0 ? 1 + u.encore : 1); u.charge = Math.min(u.maxCharge, u.charge + amt * m); }
function hitCharge(t) { if (t.job === 'hit') addCharge(t, t.cHit); }
function ev(F, e) { if (!F.headless) { e.t0 = F.t; F.ev.push(e); } }
function fireHalf(F, t) {
  t.counters.halfFired = true;
  if (t.halfHealPct > 0 && !t.counters.used_halfHeal) { t.counters.used_halfHeal = 1; heal(F, t, t, Math.round(t.maxHp * t.halfHealPct)); if (t.halfCharge > 0) addCharge(t, t.halfCharge); }
  for (const k of Object.keys(t.it || {})) { const it = ITEMS[k]; if (it && it.potion && !t.counters['used_' + k]) { t.counters['used_' + k] = 1; heal(F, t, t, rollDice(it.potion[0], it.potion[1]) + it.potion[2]); break; } }
  if (t.def.onHalf) t.def.onHalf(F, t);
  if (t.gk && t.gk.has('Rage') && RULES.items && RULES.items.useConfig && !t.counters.mcRage) {
    t.counters.mcRage = 1;
    t.st.rageT = Math.max(t.st.rageT || 0, 4);
    t.st.rageDr = Math.max(t.st.rageDr || 0, 0.25);
    t.st.rageDmgUp = Math.max(t.st.rageDmgUp || 0, 0.25);
    ev(F, { k: 'rage', t }); fx(F, t, 'Rage', '#ff5a3c');
    if (typeof onFeatureEvent === 'function' && F.homebrews.length) onFeatureEvent(F, t, 'Rage', {});
  }
  for (const a of alliesOf(F, t)) { if (a.def.onAllyHalf) a.def.onAllyHalf(F, a, t); if (a.gk.has('Channel Divinity') && !a.counters.gcd) { a.counters.gcd = 1; heal(F, a, t, rollDice(2, 8) + a.m('WIS')); if (typeof onFeatureEvent === 'function' && F.homebrews.length) onFeatureEvent(F, a, 'Channel Divinity', { target: t }); } }
  if (typeof onHalfHook === 'function' && (F.homebrews.length || t.t3 || t.t4 || F.units.some(u => u.alive && u.side === 'H' && (u.t3 || u.t4)))) onHalfHook(F, t);
}
function die(F, t, src, type) {
  ev(F, { k: 'die', t }); t.alive = false; t.killedBy = src ? src.name : (t.lastHitBy ? t.lastHitBy.name : 'effects'); t.diedAt = F.t;
  logF(F, `${t.name} falls${src ? ' to ' + src.name : ''}.`);
  if (t.def.onDeath) t.def.onDeath(F, t, src, type);
  if (typeof onAnyDeathHook === 'function' && (F.act >= 2 || F.homebrews.length || F.units.some(u => u.alive && u.side === 'H' && (u.t3 || u.t4)))) onAnyDeathHook(F, t, src, type);
  if (t.side === 'H' && !t.summon) {
    for (const s of F.units) if (s.alive && s.summon && s.owner === t && s.vanishWithOwner) { s.alive = false; if (s.onGone) s.onGone(F, s, true); }
  }
  if (t.side === 'E') {
    if (t.gilded) { const g = t.gildedGold || 1; F.gold += g; fx(F, t, `+${g}g`, '#ffd75e'); for (let i = 0; i < g; i++) onGoldDrop(F); }
    for (const h of F.units) if (h.alive && h.hexT === t) { h.hexT = null; if (h.def.onHexDeath) h.def.onHexDeath(F, h, t); }
    for (const h of F.units) if (h.alive && h.markT === t) { h.markT = null; h.counters.markJump = true; }
    if (t.st.hexed) for (const h of F.units) if (h.alive && h.side === 'H' && h.def.onHexedDeath) h.def.onHexedDeath(F, h, t);
    if (t.st.marked) for (const h of F.units) if (h.alive && h.side === 'H' && h.def.onMarkedDeath) h.def.onMarkedDeath(F, h, t);
    for (const h of F.units) if (h.alive && h.side === 'H' && !h.summon && h.def.onAnyEnemyDeath) h.def.onAnyEnemyDeath(F, h, t, src, type);
  }
  if (t.onGone) t.onGone(F, t, true);
}
function onGoldDrop(F) {
  for (const h of F.units) if (h.alive && h.side === 'H') {
    if (h.def.onGoldDrop) { h.def.onGoldDrop(F, h); continue; }
    if (h.id === 'gains' && h.t2 != null) { const g = h.def.cfg.t2; h.charge = Math.min(h.maxCharge, h.charge + g.chargePerGoldDrop); if (h.t2 === 1) for (const a of alliesOf(F, h)) if (a !== h) a.charge = Math.min(a.maxCharge, a.charge + g.liquidAssets.allyCharge); }
  }
}
function onKill(F, u, t, type) {
  if (u.killCharge > 0) addCharge(u, u.killCharge);
  if (u.def.onKill) u.def.onKill(F, u, t, type);
  if (t.side === 'E' && t.pickpocket) { F.gold++; fx(F, t, '+1g', '#ffd75e'); onGoldDrop(F); }
}
function onHitTaken(F, t, src, raw) {
  if (t.hitChargeBonus > 0) addCharge(t, t.hitChargeBonus);
  const legacyMcRage = !(RULES.items && RULES.items.useConfig);
  if (t.gk && ((legacyMcRage && t.gk.has('Rage')) || (t.def.kwRage && t.t2 != null))) { const cap = ((t.def.cfg && t.def.cfg.t2 && t.def.cfg.t2.rageCapBase) || 2) + t.tier; if ((t.rage || 0) < cap) { t.rage = (t.rage || 0) + 1; if (t.def.onRage) t.def.onRage(F, t); if (typeof onFeatureEvent === 'function' && F.homebrews.length) onFeatureEvent(F, t, 'Rage', {}); } }
  if (t.def.onHitTaken) t.def.onHitTaken(F, t, src, raw);
  if (src && t.formThorns) { const th = t.formThorns; dealDamage(F, t, src, rollDice(th.n, th.x) + th.flat, 'phys', {}); }
}
function onWardAbsorb(F, t, a) { const s = t.wardSrc; if (s && s.alive && s.def.onWardAbsorb) s.def.onWardAbsorb(F, s, t, a); }
function onWardBreak(F, t) { if (t.def.onWardBreak) t.def.onWardBreak(F, t); }
function startRageBar(F, t) {
  t.rageCashed = true; const r = Math.max(1, t.rage || 0);
  const RB = t.def.cfg.t2, rb = RB.rageBar, rd = parseDice(rb.dicePerRage);
  let bar = 0; for (let i = 0; i < r; i++) bar += rollDice(rd.n * (rb.perTier ? t.tier : 1), rd.x) + t.m(rb.bonus);
  if (t.t2 === 0) bar = Math.round(bar * RB.unbreakable.barMultiplier);
  t.rageBar = bar; t.rageBar0 = bar; t.as += rb.attackSpeed; t.ward = 0; t.st.invuln = 0.3;
  fx(F, t, 'RAGE', '#ff6b4d', true); logF(F, `${t.name} refuses to fall: Rage bar ${bar}.`);
}
// Generalized Wild Shape (Druid rule, 27 Nov): bonus health bar; form ends when depleted (no timer); transforms stats/attack and reverts on endForm.
function enterWildShape(F, u, hp, opts = {}) {
  if (u && u._castingAb && u.castDie && hp > 0) hp += rollDice(1, u.castDie, u._castCrit);
  if (u && u.tier >= 3 && u.t3 === 'drd_thick_hide') { hp += rollDice(4, 8) + u.m('CON'); opts = Object.assign({}, opts, { acBonus: (opts.acBonus || 0) + 4 }); }
  hp = Math.max(1, roundAmt(hp));
  const prevHp = u.formHp || 0;
  if (!u.form) {
    u._baseForm = { ac: u.ac, sr: u.sr, atk: Object.assign({}, u.atk) };
    u.formAcB = 0; u.formSrB = 0;
  } else {
    // Revert old form modifiers before re-applying (safe on refresh)
    if (u.formAcB) { u.ac -= u.formAcB; u.formAcB = 0; }
    if (u.formSrB) { u.sr -= u.formSrB; u.formSrB = 0; }
    if (u._baseForm) u.atk = Object.assign({}, u._baseForm.atk);
  }
  u.form = opts.kind || 'beast';
  u.formHp = Math.max(prevHp, hp);
  u.formT = opts.dur || 0; // 0 = no timer, ends only when formHp is depleted
  const gain = Math.max(0, u.formHp - prevHp);
  if (gain > 0) {
    u.selfSus = (u.selfSus || 0) + gain;
    if (u._inCast) u.abVal = (u.abVal || 0) + gain;
    u.stat.ward += gain;
  }
  if (opts.acBonus) { u.ac += opts.acBonus; u.formAcB = opts.acBonus; }
  if (opts.srBonus) { u.sr += opts.srBonus; u.formSrB = opts.srBonus; }
  u.formAs = opts.asBonus || 0;
  u.formThorns = opts.thorns || false;
  u.formPoison = opts.poisonOnHit || 0;
  u.formHealHit = opts.healOnHit || null; u.formHealSelf = !!opts.healSelf;
  u.formCleave = opts.cleaveOnHit || null;
  u.formHealPounce = opts.healPounce || false;
  if (opts.atkDice) { const p = parseDice(opts.atkDice); u.atk.n = p.n; u.atk.x = p.x; if (p.flat) u.atk.flat = p.flat; }
  ev(F, { k: 'ward', t: u, v: gain });
  if (typeof onWildShapeHook === 'function' && (F.homebrews.length || u.t3)) onWildShapeHook(F, u, 'enter');
}
function endForm(F, t) {
  if (t.formAcB) { t.ac -= t.formAcB; t.formAcB = 0; }
  if (t.formSrB) { t.sr -= t.formSrB; t.formSrB = 0; }
  if (t._baseForm) { t.atk = Object.assign({}, t._baseForm.atk); t._baseForm = null; }
  t.formHp = 0; t.formT = 0; t.form = null; t.formThorns = false; t.formAs = 0;
  t.formPoison = 0; t.formHealHit = null; t.formCleave = null; t.formHealPounce = false;
  if (typeof onWildShapeHook === 'function' && (F.homebrews.length || t.t3)) onWildShapeHook(F, t, 'end');
}

// ---------------- the d20 ability roll ----------------
function abilityRoll(F, u) {
  let adv = !!u.advNext || !!u.allCastAdv || !!u.def.abAdv || !!(u.it && u.it.ioun_mastery);
  if (u.firstBlood && !u.counters.fbUsed) { adv = true; u.counters.fbUsed = 1; }
  u.advNext = false;
  let dis = u.st.root > 0 || u.st.disadv > 0 || (u.hexedBy && u.hexedBy.alive);
  if (u.boss && (adv || dis)) { u.counters.halfToggle = !u.counters.halfToggle; if (!u.counters.halfToggle) { adv = false; dis = false; } }
  const a = d(20), b = d(20);
  let nat = a; if (adv && !dis) nat = Math.max(a, b); else if (dis && !adv) nat = Math.min(a, b);
  if (DICE_MODE === 'average-all') nat = adv && !dis ? 13.825 : dis && !adv ? 7.175 : 10.5;
  if (u.def && u.def.modifyRoll) nat = u.def.modifyRoll(F, u, nat);
  if (u.side === 'H' && (nat === 18 || nat === 19) && ((F.homebrews.length && F.homebrews.some(h => h.id === 'hb_loaded_dice')) || (u.tier >= 4 && u.t4 === 'eb_fate'))) nat = 20;
  const r = { nat, xd: 0, crit: false, fizzle: false, adv: adv && !dis, dis: dis && !adv };
  const noFiz = !!(u.st.noFizzle > 0 || (u.tier >= 3 && u.t3 === 'sor_empowered') || (u.def && u.def.noLow && u.def.noLow(u)));
  if (nat === 1 && !noFiz) { r.fizzle = true; return r; }
  if (nat === 1 && noFiz) { nat = 10; r.nat = 10; }
  let bonus = (u.side === 'H' ? u.m(u.key) : u.keyMod) + (u.rollB || 0);
  if (u.inspireDie) { bonus += d(u.inspireDie); u.inspireDie = 0; }
  if (u.st.bond > 0) bonus += d(4);
  if (u.mote && u.mote.d20) bonus += d(6);
  if (u.id === 'gains' && u.t2 === 0 && !u.def.cfg.kit2) { const ci = u.def.cfg.t2.compoundInterest; bonus += Math.min(ci.max, ci.rollBonusPer10Gold * Math.floor((F.runGold || 0) / 10)); }
  r.total = nat + bonus;
  r.band = nat === 20 ? 'High' : r.total <= RULES.abilityRoll.lowAtOrBelow ? 'Low' : r.total >= RULES.abilityRoll.highAtOrAbove ? 'High' : 'Mid';
  if (r.band === 'Low' && u.def && u.def.noLow && u.def.noLow(u)) r.band = 'Mid';
  r.crit = nat === 20;
  if (u.side === 'H' && F.terr && nearTerr(F, u, 'forge')) r.xd += 1;
  if (u.gk.has('Ki') && u.ki > 0) {
    if (RULES.items && RULES.items.useConfig) { if (u.ki >= 4) r.xd += 1; }
    else { r.xd += u.ki; u.ki = 0; }
  }
  if (u.def.kwKi && u.t2 != null && u.ki > 0) { r.kiSpent = u.ki; r.xd += u.ki; u.ki = 0; }
  return r;
}
function nearTerr(F, u, kind) { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = u.x + dx, y = u.y + dy; if (inb(x, y) && F.terr[y][x] === kind) return true; } return false; }
function abHit(F, u, t, n, x, flat, type, r, o = {}) {
  if (!t || !t.alive) return 0;
  let nn = n; if (!r.xdUsed) { nn += r.xd; r.xdUsed = true; }
  const crit = r.crit || !!o.crit;
  let amt = rollDice(nn, x, crit, u.empower) + (flat || 0);
  if (u.castDie) amt += rollDice(1, u.castDie, crit); // test buff: an extra die on every hit of the ability (bench `buffs`)
  if (u.side === 'H' && u.tier >= 3 && u.t3 === 'wiz_sculpting') amt += rollDice(2, 8, crit);
  if (u.side === 'H' && u.tier >= 3 && u.t3 === 'sor_empowered' && r.band !== 'Low') amt += rollDice(3, 6, crit);
  if (u.mote && !o.noMote) { amt += rollDice(u.mote.n, u.mote.x || 8, crit) + u.mote.flat; motePop(F, u, r); u.mote = null; }
  if (u.st.stealth > 0 || u.stealthStrike) { u.st.stealth = 0; u.stealthStrike = false; }
  const dmg = dealDamage(F, u, t, amt, type, { ability: true, crit, area: o.area });
  if (u.side === 'H' && t.alive && ((u.tier >= 3 && u.t3 === 'sor_elemental') || (F.homebrews.length && F.homebrews.some(h => h.id === 'hb_wildfire_pitch')))) addBurn(F, u, t, 3);
  if (!o.area) itemOnHit(F, u, t, crit);
  return dmg;
}
function motePop(F, u, r) { const toot = u.mote && u.mote.src; if (toot && toot.alive && toot.t2 === 1 && r.band === 'High') { F.gold++; fx(F, u, '+1g', '#ffd75e'); onGoldDrop(F); } }

// ---------------- basic attacks ----------------
function atkIv(u) {
  let buffAs = (u.st.inspired > 0 ? (u.inspAs || 0) : 0) + (u.st.hasteT > 0 ? u.st.haste : 0);
  if (u.st.bond > 0 && u.bondShare > 0 && u.F) {
    for (const o of alliesOf(u.F, u)) if (o !== u && o.st.bond > 0) {
      const oAs = (o.st.inspired > 0 ? (o.inspAs || 0) : 0) + (o.st.hasteT > 0 ? o.st.haste : 0);
      if (oAs > buffAs) buffAs = oAs;
    }
  }
  const dynAs = (typeof onBonusAsHook === 'function' && (u.t3 || u.t4 || (u.F && u.F.homebrews.length) || u._devourStacks)) ? onBonusAsHook(u) : 0;
  let as = u.as + buffAs + (u.formAs || 0) + dynAs;
  let iv = u.atkIvBase / (1 + u.ratio * as);
  const sl = Math.max(u.st.slowT > 0 ? u.st.slow : 0, u.st.root > 0 ? (SETTINGS.restrain || 0) : 0); // Restrained: also slows attacks
  if (sl > 0) iv /= Math.max(0.2, 1 - sl);
  if (u.boss && u.enraged) iv *= u.def.enrageMult;
  if (u.side === 'E' && u.F && u.F.units.some(o => o !== u && o.alive && o.side === 'E' && o.def.pack && dist(o, u) === 1)) iv /= 1 + u.F.units.find(o => o !== u && o.alive && o.side === 'E' && o.def.pack && dist(o, u) === 1).def.packAttackSpeed;
  return Math.max(0.3, iv);
}
function basicAttack(F, u, t) {
  const a = u.atk; const strikes = u.def.strikesVs ? u.def.strikesVs(F, u, t) : (a.strikes || 1);
  if (u.st.stealth > 0) { u.st.stealth = 0; u.stealthStrike = true; }
  u.atkCount = (u.atkCount || 0) + 1;
  for (let i = 0; i < strikes; i++) { if (!t.alive) break; strike(F, u, t, {}); }
  if (typeof onBasicAttackHook === 'function' && (u.t3 || u.t4 || F.homebrews.length) && t.alive) onBasicAttackHook(F, u, t);
  if (u.def.onAttack) u.def.onAttack(F, u, t);
  if (u.side === 'E' && u.st.hexed) for (const h of F.units) if (h.alive && h.side === 'H' && !h.summon && h.def.onHexedAttack) h.def.onHexedAttack(F, h, u, t);
  if (u.job === 'attack') addCharge(u, u.cAtk * (1 + (u.atkChargeMult || 0)));
  if (u.gk.has('Action Surge') || (u.it && u.it.bm_gauntlet)) { u.counters.gas = (u.counters.gas || 0) + 1; const every = u.it.bm_gauntlet && !u.gk.has('Action Surge') ? 4 : (u.it.bm_gauntlet ? 4 : 5); if (u.counters.gas % every === 0 && t.alive) { u._inSurge = true; if (typeof onFeatureEvent === 'function' && F.homebrews.length) onFeatureEvent(F, u, 'Action Surge', { target: t }); strike(F, u, t, {}); u._inSurge = false; } }
  if (u.arachnida && t.alive) addPoison(F, u, t, u.arachnida);
}
function strike(F, u, t, o) {
  const a = u.atk; const melee = u.range <= 1;
  u.counters.strk = (u.counters.strk || 0) + 1;
  const itemCrit = !!(u.critEveryN && u.counters.strk % u.critEveryN === 0);
  const forcedCrit = !!u.nextStrikeCrit || itemCrit; if (u.nextStrikeCrit) u.nextStrikeCrit = false;
  const ignoreEva = !!o.ignoreEvasion || !!a.ignoreEvasion || !!u.nextStrikeTrue; if (u.nextStrikeTrue) u.nextStrikeTrue = false;
  let crit = !!o.crit || forcedCrit || !!u.stealthStrike || (melee && t.st.stun > 0 && !(t.st.stagger >= t.st.stun)); // a Stagger alone gives no free crits
  u.stealthStrike = false;
  let n = (a.n || 1) * (a.tierDice ? u.tier : 1) + (u.side === 'H' && !u.summon && !a.tierDice && RULES.attackGrowth ? RULES.attackGrowth.extraDicePerTier * (u.tier - 1) : 0); let x = upDie(a.x, u.dieUp + (u._tempDieUp || 0));
  if (a.woundedX && t.hp < t.maxHp) x = a.woundedX;
  let flat = (a.stat ? (a.half ? Math.floor(u.m(a.stat) / 2) : u.m(a.stat)) : 0) + (a.flat || 0) + (u.flat || 0);
  if (u.side === 'E') flat = (a.flat || 0) + (u._devourFlat || 0);
  let amt = rollDice(n, x, crit) + flat;
  if (u.whet > 0) { amt += rollDice(u.whetN || u.tier, 6, crit); u.whet--; }
  amt += hitRiders(F, u, t, crit, melee);
  if (typeof onStrikeBonusHook === 'function' && (u.t3 || u.t4 || F.homebrews.length)) amt += onStrikeBonusHook(F, u, t, crit, o);
  if (u.vsControlledDmg > 0 && controlled(t)) amt = Math.round(amt * (1 + u.vsControlledDmg));
  const type = (u.radiantAttacks || (u.side === 'H' && F.units.some(al => al.alive && al.side === 'H' && al.holyAura && dist(al, u) <= 2))) ? 'radiant' : (a.type || 'phys');
  const dmg = dealDamage(F, u, t, amt, type, { attack: true, crit, melee, ignoreEvasion: ignoreEva });
  if (u.drainHp > 0 && dmg > 0 && u.alive) heal(F, u, u, u.drainHp);
  if (u.shredEveryN && u.counters.strk % u.shredEveryN === 0 && t.alive) {
    const cur = t.st.acModT > 0 ? t.st.acMod : 0;
    t.st.acMod = Math.max(-8, cur - (u.shredAmt || 2));
    t.st.acModT = Math.max(t.st.acModT || 0, 4);
  }
  if (melee && u.cleavePct > 0 && dmg > 0) {
    const adj = adjUnits(F, t, t.side);
    const list = u.cleaveAll ? adj : adj.slice(0, 1);
    for (const o2 of list) dealDamage(F, u, o2, Math.max(1, Math.round(dmg * u.cleavePct)), type, { area: true });
  }
  if (u.side === 'H' && !u.summon && u.st.petraAura > 0 && dmg > 0 && t.alive) dealDamage(F, u, t, rollDice(1, 4, crit), 'radiant', { onhit: true });
  if (u.def.splash) for (const o of adjUnits(F, t, t.side)) dealDamage(F, u, o, rollDice(n, x, false) + flat, type, { area: true });
  itemOnHit(F, u, t, crit);
  if (u.side === 'H' && t.marks && t.alive) applyMarks(F, u, t, crit); // Hunter's Mark (27 Nov): any hero's attack on a marked foe triggers each mark's effect
  if (u.def.onStrike) u.def.onStrike(F, u, t, dmg, crit);
  if (typeof onPostStrikeHook === 'function' && (u.t3 || u.t4 || F.homebrews.length || (u.def && (u.def.act2 || u.def.act3)))) onPostStrikeHook(F, u, t, dmg, crit);
  if (u.form && u.formHp > 0) {
    if (u.formPoison && t.alive) addPoison(F, u, t, u.formPoison);
    if (u.formHealHit && dmg > 0) { const a2 = u.formHealSelf ? u : lowestPct(alliesOf(F, u)); if (a2) heal(F, u, a2, rollDice(u.formHealHit.n, u.formHealHit.x) + (u.formHealHit.flat || 0)); }
    if (u.formCleave) for (const o of adjUnits(F, t, 'E')) dealDamage(F, u, o, rollDice(u.formCleave.n, u.formCleave.x) + (u.formCleave.flat || 0), 'phys', { area: true });
  }
  if (u.formHealPounce && dmg > 0) { const a2 = lowestPct(alliesOf(F, u)); if (a2) heal(F, u, a2, Math.floor(dmg * u.formHealPounce)); }
  return dmg;
}
function hitRiders(F, u, t, crit, melee) {
  let extra = 0;
  if (u.side !== 'H') return 0;
  if (u.hexT === t) extra += rollDice(1, 6, crit);
  if (u.markT === t) extra += rollDice(1, u.markDie || 6, crit) + (u.markFlat || 0);
  if ((u.gk.has('Hex') || u.gk.has('Pact')) && !u.def.kwHex) { if (!u.hexT || !u.hexT.alive) { u.hexT = t; t.hexedBy = u; } }
  if ((u.gk.has("Hunter's Mark") || u.gk.has('Favored Foe')) && !u.def.kwMark) { if (!u.markT || !u.markT.alive) { u.markT = t; u.markDie = 6; } }
  if (u.it && u.it.hunters_quiver && u.target === t) extra += rollDice(1, 4, crit);
  if (melee && (u.gk.has('Smite') || (u.it && u.it.devotion_brand))) { u.counters.gsm = (u.counters.gsm || 0) + 1; if (u.counters.gsm % 3 === 0) { dealDamage(F, u, t, rollDice(2, 8, crit), 'radiant', { crit }); if (typeof onFeatureEvent === 'function' && F.homebrews.length) onFeatureEvent(F, u, 'Smite', { target: t }); } }
  if ((u.gk.has('Sneak Attack') || (u.it && u.it.cutpurse_cloak)) && !(u.counters.gsa > F.t)) {
    const liveSa = !!(RULES.items && RULES.items.useConfig);
    const allyOn = liveSa && alliesOf(F, u).some(a => a !== u && a.target === t);
    if (controlled(t) || allyOn) { u.counters.gsa = F.t + (liveSa ? 2.5 : 3); dealDamage(F, u, t, rollDice(2, 6, crit), 'phys', { crit }); if (typeof onFeatureEvent === 'function' && F.homebrews.length) onFeatureEvent(F, u, 'Sneak Attack', { target: t }); }
  }
  if (u.gk.has('Ki') && !u.def.kwKi) { const prev = u.ki || 0; u.ki = Math.min(4, prev + 1); if (RULES.items && RULES.items.useConfig && u.ki > prev) u.as += 0.05; }
  return extra;
}
function itemOnHit(F, u, t, crit) {
  for (const oh of u.onHitItems) { if (!t.alive) break; dealDamage(F, u, t, rollDice(oh.n, oh.x, crit) + (oh.flat || 0), oh.type, { onhit: true }); if (oh.slow && t.alive) applyControl(F, u, t, 'slow', 1, oh.slow); if (oh.burn && t.alive && (RULES.statuses.burnStacks || !(t.st.burnT > 0 && t.st.burn > oh.burn))) addBurn(F, u, t, oh.burn); if (oh.poison && t.alive) addPoison(F, u, t, oh.poison); if (oh.necrosis && t.alive) applyControl(F, u, t, 'necrosis', oh.necrosis); if (oh.heal) heal(F, u, u, oh.heal); }
  for (const os of (u.onHitStatusItems || [])) { if (!t.alive) break; if (os.slow) applyControl(F, u, t, 'slow', os.slowSec || 1.5, os.slow); if (os.burn) addBurn(F, u, t, os.burn); if (os.poison) addPoison(F, u, t, os.poison); if (os.necrosis) applyControl(F, u, t, 'necrosis', os.necrosis); }
}

// ---------------- movement (BFS) ----------------
function stepToward(F, u, t) {
  if (u.st.root > 0 || u.st.stun > 0 || u.noMove) return false;
  const key = (x, y) => y * COLS + x;
  const start = key(u.x, u.y); const prev = new Map([[start, -1]]); const q = [[u.x, u.y]]; let goal = null;
  const isGoal = (x, y) => canHit(F, u, t, { x, y });
  while (q.length) {
    const [x, y] = q.shift();
    if (!(x === u.x && y === u.y) && isGoal(x, y)) { goal = [x, y]; break; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + dx, ny = y + dy; const k = key(nx, ny);
      if (prev.has(k) || !free(F, nx, ny)) continue;
      prev.set(k, key(x, y)); q.push([nx, ny]);
    }
  }
  let next = null;
  if (goal) { let k = key(goal[0], goal[1]); while (prev.get(k) !== start) k = prev.get(k); next = { x: k % COLS, y: Math.floor(k / COLS) }; }
  else {
    let best = null, bd = dist(u, t);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const nx = u.x + dx, ny = u.y + dy; if (free(F, nx, ny)) { const dd = Math.max(Math.abs(nx - t.x), Math.abs(ny - t.y)); if (dd < bd) { bd = dd; best = { x: nx, y: ny }; } } }
    next = best;
  }
  if (!next) return false;
  moveTo(F, u, next.x, next.y); return true;
}

function acquire(F, u) {
  if (u.st.taunt > 0 && u.st.tauntSrc && u.st.tauntSrc.alive && targetable(F, u, u.st.tauntSrc)) return u.st.tauntSrc;
  if (u.lockT && u.lockT.alive && targetable(F, u, u.lockT)) return u.lockT;
  let list = tfoes(F, u); if (!list.length) return null;
  if (u.preferMarked) { const mk = list.filter(o => o.st.marked); if (mk.length) list = mk; }
  if (u.preferHexed) { const hx = list.filter(o => o.st.hexed && canHit(F, u, o)); if (hx.length) list = hx; } // e.g. Leagues with tentacles focuses his Hexed foe
  if (u.target && u.target.alive && targetable(F, u, u.target) && canHit(F, u, u.target) && (!u.preferMarked || u.target.st.marked || !list.some(o => o.st.marked)) && (!u.preferHexed || u.target.st.hexed || !list.some(o => o.st.hexed))) return u.target;
  const inReach = list.filter(o => canHit(F, u, o));
  return nearest(inReach.length ? inReach : list, u);
}

// ---------------- main tick ----------------
function stepFight(F) {
  if (F.over) return;
  F.t += DT;
  if (F.flood && !F.flood.done && F.t >= F.flood.t) {
    F.flood.done = true; F.floodFx = 1.2;
    for (const u of alive(F)) if (u.y === F.flood.row) { for (let i = 0; i < 2; i++) if (free(F, u.x - 1, u.y)) moveTo(F, u, u.x - 1, u.y); }
  }
  if (F.floodFx > 0) F.floodFx -= DT;
  if (F.fireTiles) {
    for (const k of Object.keys(F.fireTiles)) { F.fireTiles[k].t -= DT; if (F.fireTiles[k].t <= 0) delete F.fireTiles[k]; }
    F.fireT += DT;
    if (F.fireT >= 1) {
      F.fireT -= 1;
      for (const u of F.units.slice()) {
        if (!u.alive || u.side !== 'E') continue;
        const ft = F.fireTiles[u.y * COLS + u.x];
        if (ft) dealDamage(F, ft.src, u, rollDice(ft.n, ft.x) + ft.flat, 'magic', { ability: true, area: true, dot: 'fire' });
      }
    }
  }
  if (F.pods && F.pods.length) {
    for (let i = F.pods.length - 1; i >= 0; i--) {
      const p = F.pods[i];
      if (!p.owner || !p.owner.alive) { F.pods.splice(i, 1); continue; }
      if (p.life !== undefined) { p.life -= DT; if (p.life <= 0) { F.pods.splice(i, 1); continue; } }
      const rate = p.getRate ? p.getRate(F, p) : 1;
      p.tickT += DT * rate;
      if (p.tickT >= p.interval) { p.tickT -= p.interval; if (p.onPulse) p.onPulse(F, p); }
    }
  }
  for (const u of F.units.slice()) if (u.alive) tickUnit(F, u);
  for (const e of F.fx) e.t += DT; F.fx = F.fx.filter(e => e.t < 1.1);
  const h = F.units.some(u => u.alive && u.side === 'H' && !u.summon), e = F.units.some(u => u.alive && u.side === 'E');
  if (!e) end(F, 'win'); else if (!h) end(F, 'loss'); else if (F.t >= FIGHT_TIMEOUT) { end(F, 'loss'); }
}
function end(F, res) {
  F.over = true; F.result = res;
  for (const u of F.units) if (u.alive && u.def && u.def.onFightEnd) u.def.onFightEnd(F, u, res);
  if (typeof onFightEndHook === 'function' && (F.homebrews.length || F.act >= 2)) onFightEndHook(F, res);
}

function tickUnit(F, u) {
  const S = u.st;
  for (const k of ['root', 'stun', 'stunImm', 'taunt', 'stealth', 'invuln', 'dodge', 'dark', 'inspired', 'bond', 'hasteT', 'evaT', 'necrosis', 'disadv', 'airborne', 'reverb', 'statBuffT', 'acModT', 'srModT', 'weakenT', 'noFizzle', 'petraAura', 'rageT', 'sprintT', 'stagger', 'drT']) if (S[k] > 0) S[k] -= DT;
  if (S.slowT > 0) S.slowT -= DT;
  if (S.burnT > 0) S.burnT -= DT;
  if (u.life !== undefined) { u.life -= DT; if (u.life <= 0) { u.alive = false; if (u.onGone) u.onGone(F, u, false); return; } }
  if (u.formT > 0) { u.formT -= DT; if (u.formT <= 0) endForm(F, u); }
  if (u.rageBar > 0) { u.rageBar -= u.rageBar0 * (u.t2 === 0 ? u.def.cfg.t2.unbreakable.drainPerSecond : u.def.cfg.t2.avalanche.drainPerSecond) * DT; if (u.rageBar <= 0) { u.rageBar = 0; die(F, u, null); return; } }
  u.dotT += DT;
  if (u.dotT >= 1) {
    u.dotT -= 1;
    if (S.burns) { S.burns = S.burns.filter(b => b.until > F.t - 1e-6); S.burn = S.burns.reduce((a, b) => a + b.v, 0); if (!S.burns.length) S.burnT = 0;
      const bySrc = new Map(); for (const b of S.burns) bySrc.set(b.src, (bySrc.get(b.src) || 0) + b.v); for (const [src, v] of bySrc) if (u.alive) dealDamage(F, src, u, v + (src ? (src.burnAmp || 0) + (src.dotAmp || 0) : 0), 'magic', { dot: 'burn' }); } // each source is credited its own stacks
    else if (S.burnT > 0 && S.burn > 0) dealDamage(F, S.burnSrc, u, S.burn + (S.burnSrc ? (S.burnSrc.burnAmp || 0) + (S.burnSrc.dotAmp || 0) : 0), 'magic', { dot: 'burn' });
    if (u.alive && S.poison > 0) { dealDamage(F, S.poisonSrc, u, S.poison + (S.poisonSrc ? S.poisonSrc.dotAmp || 0 : 0), 'magic', { dot: 'poison' }); S.poison = Math.max(0, S.poison - 1); }
    if (u.alive && S.bleed > 0) { dealDamage(F, S.bleedSrc, u, S.bleed + (S.bleedSrc ? S.bleedSrc.dotAmp || 0 : 0), 'phys', { dot: 'bleed', floor1: !!S.bleedFloor1 }); S.bleed = Math.max(0, S.bleed - 1); if (S.bleed === 0) S.bleedFloor1 = false; }
    if (u.alive && F.terr[u.y] && F.terr[u.y][u.x] === 'steam') dealDamage(F, null, u, 3, 'magic', { dot: 'fire' });
    if (u.alive && F.terr[u.y] && F.terr[u.y][u.x] === 'lava') dealDamage(F, null, u, 4, 'magic', { dot: 'fire' });
    if (u.alive) { let rg = u.regen || 0; if (u.rage > 0) { let per = Math.max(1, Math.floor(u.m('CON') / 2)); if (u.id === 'zark' && u.t2 === 0) per *= u.def.cfg.t2.bearTotem.regenMultiplier; if (u.gk.has('Rage') || u.id === 'zark') rg += per * u.rage; } if (rg > 0 && u.hp < u.maxHp) heal(F, u, u, rg); }
    if (u.def.perSecond && u.alive) u.def.perSecond(F, u);
    if (u.alive && typeof onPerSecondHook === 'function' && (u.t3 || u.t4 || F.homebrews.length)) onPerSecondHook(F, u);
  }
  if (!u.alive) return;
  for (const p of u.pend.slice()) { p.t -= DT; if (p.t <= 0) { let done; if (p.ab) { u._abPend = true; try { done = p.fn(F, u); } finally { u._abPend = false; } } else done = p.fn(F, u); if (done !== false || p.t < -4) u.pend.splice(u.pend.indexOf(p), 1); } }
  if (u.def.tick) u.def.tick(F, u);
  if (u.channelT > 0) { u.channelT -= DT; return; } // channel (e.g. Lady Maim's spin): no attacks, moves or new casts until it ends; the kit's tick does the work
  if (u.def.inert) return;
  if (S.stun > 0 || S.airborne > 0) return;
  if (u.ab && !u.casting && u.job === 'time') {
    const intMod = u.side === 'H' ? u.m('INT') : 0;
    addCharge(u, (100 / u.cTime) * Math.max(0.5, 1 + RULES.charge.casterIntPerModifier * intMod) * DT);
  }
  if (u.casting) { u.castT -= DT; if (u.castT <= 0) { u.casting = false; resolveCast(F, u); } return; }
  if (u.ab && u.charge >= u.maxCharge && F.t - u.lastCast >= RULES.charge.minSecondsBetweenCasts && (!u.ab.can || u.ab.can(F, u))) {
    u.charge = 0; u.lastCast = F.t; if (S.stealth > 0 && !u.ab.keepStealth) { S.stealth = 0; u.stealthStrike = true; }
    const ct = u.quick ? 0 : (u.ab.ct || 0);
    if (ct > 0) { u.casting = true; u.castT = ct; u.castT0 = ct; } else resolveCast(F, u);
    return;
  }
  if (u.atk.pulse) {
    u.atkT -= DT; if (u.atkT <= 0) { u.atkT = atkIv(u); const hits = foesOf(F, u).filter(o => dist(o, u) <= 1); for (const o of hits) dealDamage(F, u, o, rollDice((u.atk.n || 1) * (u.atk.tierDice ? u.tier : 1), u.atk.x), u.atk.type || 'magic', { attack: true, area: true }); if (hits.length) ev(F, { k: 'pulse', u }); }
    return;
  }
  const t = acquire(F, u); u.target = t;
  if (!t) return;
  if (canHit(F, u, t)) {
    u.atkT -= DT;
    if (u.atkT <= 0) { u.atkT = atkIv(u); basicAttack(F, u, t); }
  } else {
    u.moveT -= DT;
    if (u.moveT <= 0) { const sp = (u.def.move || 0.5) / Math.max(0.2, S.slowT > 0 ? 1 - S.slow : 1) / (S.sprintT > 0 ? 1 + (S.sprint || 0) : 1); u.moveT = sp; stepToward(F, u, t); }
  }
}

function resolveCast(F, u) {
  const r = abilityRoll(F, u);
  // Casting pauses the attack timer; it no longer restarts it (Luke, 30 Nov). The wind-up (castT) already freezes the timer above.
  if (RULES.charge.castResetsAttack) u.atkT = atkIv(u);
  ev(F, { k: 'd20', u, nat: r.nat, band: r.band, fizzle: !!r.fizzle, crit: !!r.crit, target: u.target || null });
  if (u.def.onSelfRoll) u.def.onSelfRoll(F, u, r);
  if (u.side === 'H' && !u.summon) for (const h of F.units) if (h.alive && h.side === 'H' && !h.summon && h !== u && h.def.onAllyRoll) h.def.onAllyRoll(F, h, u, r);
  if (u.side === 'E') for (const h of F.units) if (h.alive && h.side === 'H' && !h.summon && h.def.onEnemyRoll) h.def.onEnemyRoll(F, h, u, r);
  if (r.fizzle) { const share = (u.side === 'H' && F.homebrews.length && F.homebrews.some(h => h.id === 'hb_loaded_dice')) ? 0.75 : RULES.charge.refundShare; u.charge = u.maxCharge * share; u.fizzles = (u.fizzles || 0) + 1; return; }
  u.casts = (u.casts || 0) + 1;
  ev(F, { k: 'cast', u, nat: r.nat, band: r.band, crit: !!r.crit, target: u.target || null });
  if (u.mote && !u.def.dmgAb) { const t = acquire(F, u) || nearest(tfoes(F, u), u); if (t) { dealDamage(F, u, t, rollDice(u.mote.n, u.mote.x || 8, r.crit) + u.mote.flat, 'magic', { ability: true, crit: r.crit }); motePop(F, u, r); } u.mote = null; }
  u._castingAb = true; u._castCrit = r.crit; const pend0 = u.pend.length;
  try { u.ab.cast(F, u, r); } finally { u._castingAb = false; u._castCrit = false; for (let i = pend0; i < u.pend.length; i++) u.pend[i].ab = true; }
  if (u.alive && u.castHealPct > 0) heal(F, u, u, Math.round(u.maxHp * u.castHealPct));
  if (u.alive && u.castWardPct > 0) addWard(F, u, u, Math.round(u.maxHp * u.castWardPct), false);
  if (u.alive && u.castHaste > 0) { u.st.haste = Math.max(u.st.hasteT > 0 ? u.st.haste : 0, u.castHaste); u.st.hasteT = Math.max(u.st.hasteT || 0, 3); }
  if (u.side === 'H' && u.tier >= 4 && u.t4 === 'eb_spell_recall' && (r.band === 'High' || r.crit) && !u._inTwincast) u.st.twincast = 1;
  if (u.st.twincast > 0 && !u._inTwincast) {
    u.st.twincast = 0;
    const onTw = u._onTwincast; u._onTwincast = null;
    u.pend.push({ t: 0.25, fn(F2, u2) { if (!u2.alive || !u2.ab) return true; u2._inTwincast = true; try { u2.ab.cast(F2, u2, r); } finally { u2._inTwincast = false; } if (onTw) onTw(F2, u2); return true; } });
  }
  if (u.bardDie && !u.bardDie.onDefend) {
    const bd = u.bardDie; u.bardDie = null;
    if (!bd.noDefault) {
      const val = rollDice(bd.n, bd.x, r.crit) + (bd.flat || 0);
      if (u.def.dmgAb) { const tg = acquire(F, u) || nearest(tfoes(F, u), u); if (tg) dealDamage(F, bd.src || u, tg, val, 'magic', { ability: true }); }
      else addWard(F, bd.src || u, u, val, false);
      if (bd.onSpend) bd.onSpend(F, bd.src, u, val);
    } else if (bd.onSpend) {
      bd.onSpend(F, bd.src, u, 0);
    }
    if (bd.src && bd.src.alive && bd.src.tier >= 3 && bd.src.t3 === 'brd_tempo') { addCharge(bd.src, 30); addWard(F, bd.src, bd.src, rollDice(2, 6), false); }
  }
  if (u.mote && r) u.mote = null;
  if (u.gk.has('Arcane Recovery') || (u.it && u.it.grimoire)) { u.charge = Math.min(u.maxCharge, u.charge + 15); if (typeof onFeatureEvent === 'function' && F.homebrews.length) onFeatureEvent(F, u, 'Arcane Recovery', {}); }
  if (u.gk.has('Bardic Inspiration') || (u.it && u.it.bard_instrument)) {
    const a = nearest(alliesOf(F, u).filter(o => o !== u && o.ab), u);
    if (a) {
      if (RULES.items && RULES.items.useConfig) { if (!a.bardDie || a.bardDie.x < 6) a.bardDie = { n: 1, x: 6, flat: 0, src: u }; }
      else a.inspireDie = 6;
    }
  }
  if (u.side === 'H') for (const a of alliesOf(F, u)) if (a.def.onAllyCast) a.def.onAllyCast(F, a, u, r);
  if (typeof onResolveCastHook === 'function' && u.side === 'H' && (u.t3 || u.t4 || F.homebrews.length)) onResolveCastHook(F, u, r);
}
function cleanse1(t) {
  if (!t || !t.alive) return false;
  const S = t.st;
  for (const k of ['stun', 'root', 'disadv', 'necrosis', 'slowT', 'burnT', 'weakenT']) { if (S[k] > 0) { S[k] = 0; return true; } }
  if (S.poison > 0) { S.poison = 0; return true; }
  if (S.bleed > 0) { S.bleed = 0; return true; }
  return false;
}

// ---------------- summons & Phase 2 shared primitives ----------------
function summonDouble(F, src, ally, life, hpShare = 0.2) {
  const c = freeCellNear(F, ally.x, ally.y, 'H', 2); if (!c) return null;
  const dbl = Object.assign(baseUnit(), { side: 'H', def: ally.def, id: ally.id, name: ally.name + "'s Double", summon: true, isDouble: true, tier: ally.tier, x: c.x, y: c.y, life });
  dbl.stats = Object.assign({}, ally.stats); dbl.m = k => mod(dbl.stats[k]); dbl.ac = ally.ac; dbl.sr = ally.sr; dbl.as = ally.as; dbl.cr = 0; dbl.rollB = 0; dbl.dieUp = ally.dieUp; dbl.flat = ally.flat; dbl.pen = ally.pen; dbl.spen = 0; dbl.regen = 0;
  dbl.range = ally.range; dbl.atk = Object.assign({}, ally.atk); dbl.ab = null; dbl.atkIvBase = ally.atkIvBase; dbl.ratio = ally.ratio; dbl.key = ally.key;
  dbl.maxCharge = 100; dbl.maxHp = Math.max(5, Math.floor(ally.maxHp * hpShare * (1 + (src && src.summonHpMult ? src.summonHpMult : 0)))); dbl.hp = dbl.maxHp; dbl.as += (src && src.summonAsBonus ? src.summonAsBonus : 0); dbl.lastStand = true; dbl.atkT = 0.3; dbl.onHitItems = [];
  addUnit(F, dbl);
  ev(F, { k: 'summon', s: src, t: dbl, tag: 'double' });
  return dbl;
}
function summonMinion(F, owner, opts) {
  const anchor = opts.near || owner;
  const c = freeCellNear(F, anchor.x, anchor.y, 'H', opts.maxR || 3); if (!c) return null;
  const def = Object.assign({ name: opts.name || 'Minion', move: opts.move || 0.45 }, opts.def || {});
  const atkP = typeof opts.atk.dice === 'string' ? parseDice(opts.atk.dice) : { n: opts.atk.n || 1, x: opts.atk.x || 6, flat: opts.atk.flat || 0 };
  const atk = { name: opts.atk.name || 'Strike', n: atkP.n, x: atkP.x, flat: (atkP.flat || 0) + (opts.atk.flat || 0), type: opts.atk.type || 'phys', iv: opts.atk.iv || 1.5, stat: opts.atk.stat || null, half: !!opts.atk.half };
  const m = Object.assign(baseUnit(), {
    side: 'H', def, id: (opts.tag || 'minion') + '_' + owner.id, name: opts.name || 'Minion',
    summon: true, owner, minionTag: opts.tag || 'minion', creditOwner: opts.creditOwner !== false, creditAsAb: !!opts.creditAsAb,
    vanishWithOwner: opts.vanishWithOwner !== false, preferMarked: !!opts.preferMarked,
    untargetable: !!opts.untargetable, ghost: !!opts.ghost,
    tier: owner.tier, x: c.x, y: c.y, life: opts.life,
  });
  m.stats = Object.assign({}, owner.stats); m.m = k => mod(m.stats[k]);
  m.ac = opts.ac != null ? opts.ac : owner.ac; m.sr = opts.sr != null ? opts.sr : owner.sr; m.eva = opts.evasion || 0;
  m.as = (opts.as || 0) + (owner.summonAsBonus || 0); m.cr = 0; m.rollB = 0; m.dieUp = 0; m.flat = 0; m.pen = 0; m.spen = 0; m.regen = 0;
  m.range = opts.range || 1; m.atk = atk; m.ab = null; m.atkIvBase = atk.iv; m.ratio = 1; m.key = owner.key;
  m.maxCharge = 100; m.maxHp = Math.max(5, roundAmt(opts.hp * (1 + (owner.summonHpMult || 0)))); m.hp = m.maxHp; m.lastStand = true; m.atkT = opts.firstAtkT != null ? opts.firstAtkT : 0.35; m.onHitItems = [];
  if (opts.onGone) m.onGone = opts.onGone;
  addUnit(F, m);
  ev(F, { k: 'summon', s: owner, t: m, tag: m.minionTag });
  return m;
}
function addPod(F, owner, x, y, opts) {
  if (!F.pods) F.pods = [];
  const tag = opts.tag || 'pod';
  const mine = F.pods.filter(p => p.owner === owner && p.tag === tag);
  if (opts.maxPods && mine.length >= opts.maxPods) {
    const oldest = mine[0];
    const idx = F.pods.indexOf(oldest);
    if (idx >= 0) F.pods.splice(idx, 1);
    if (oldest.onDetonate) oldest.onDetonate(F, oldest);
  }
  const pod = Object.assign({ owner, x, y, tag, tickT: 0, interval: opts.interval || 2 }, opts);
  F.pods.push(pod);
  ev(F, { k: 'pod', s: owner, x, y, tag });
  return pod;
}
function pushUnit(F, from, t, steps = 1) {
  if (!t || !t.alive || steps === 0) return { moved: 0, blocked: false, collidedWith: null };
  const dir = steps > 0 ? 1 : -1;
  const count = Math.abs(steps);
  const dx = Math.sign(t.x - from.x) * dir, dy = Math.sign(t.y - from.y) * dir;
  if (dx === 0 && dy === 0) return { moved: 0, blocked: false, collidedWith: null };
  let moved = 0;
  for (let i = 0; i < count; i++) {
    const nx = t.x + dx, ny = t.y + dy;
    if (!inb(nx, ny) || !passable(F, nx, ny)) { if (moved > 0) ev(F, { k: 'push', s: from, t, moved }); return { moved, blocked: true, collidedWith: null }; }
    const occ = unitAt(F, nx, ny);
    if (occ) { if (moved > 0) ev(F, { k: 'push', s: from, t, moved }); return { moved, blocked: true, collidedWith: occ }; }
    moveTo(F, t, nx, ny); moved++;
  }
  if (moved > 0) ev(F, { k: 'push', s: from, t, moved });
  return { moved, blocked: false, collidedWith: null };
}
function stealCharge(F, src, t, amt, ally) {
  if (!t || !t.alive || amt <= 0) return 0;
  if (t.boss) amt = Math.round(amt * RULES.statuses.bossControlShare);
  const taken = Math.min(t.charge || 0, amt);
  t.charge = Math.max(0, (t.charge || 0) - taken);
  if (ally && ally.alive && taken > 0) addCharge(ally, taken);
  if (taken > 0) ev(F, { k: 'steal', s: src, t, ally, v: taken });
  return taken;
}
// Copy each hero's run-long state (def.carryKeys) back to their rec after a fight.
function carryBack(F) { for (const u of F.units) if (u.side === 'H' && !u.summon && u.rec && u.def.carryKeys) { u.rec.carry = u.rec.carry || {}; for (const k of u.def.carryKeys) u.rec.carry[k] = u[k] || 0; } }
// Pure tag conditions (Luke, 27 Nov): Hunter's Mark and Hex do not stack, last until death, and carry no hidden debuff.
function applyHuntersMark(F, src, t) { if (!t || !t.alive) return; t.st.marked = true; }
function applyHex(F, src, t) { if (!t || !t.alive) return; t.st.hexed = true; }
// Burning ground tile (Cinder Path A, 27 Nov): non-stacking; refreshes duration and keeps stronger damage.
function igniteTile(F, src, x, y, dur, s) {
  if (!inb(x, y)) return;
  if (!F.fireTiles) F.fireTiles = {};
  const k = y * COLS + x, cur = F.fireTiles[k];
  const avg = s.n * (s.x + 1) / 2 + (s.flat || 0);
  if (!cur) F.fireTiles[k] = { tx: x, ty: y, t: dur, src, n: s.n, x: s.x, flat: s.flat || 0, avg };
  else { cur.t = Math.max(cur.t, dur); if (avg > cur.avg) { cur.n = s.n; cur.x = s.x; cur.flat = s.flat || 0; cur.avg = avg; cur.src = src; } }
}
// Legacy multi-source mark helpers (kept unused if needed for older references)
function setMark(F, src, t, m) { if (!t || !t.alive) return; for (const o of F.units) if (o.marks) o.marks = o.marks.filter(k => k.src !== src); t.marks = (t.marks || []).concat([Object.assign({ src }, m)]); src.markOn = t; }
function applyMarks(F, u, t, crit) { for (const m of t.marks.slice()) { if (!m.src.alive || !t.alive) continue; if (m.bonus) dealDamage(F, m.src, t, rollDice(m.bonus.n, m.bonus.x, crit) + (m.bonus.flat || 0), m.type || 'phys', { mark: true }); if (m.slow) applyControl(F, m.src, t, 'slow', m.slowSeconds || 1, m.slow); if (m.onHit) m.onHit(F, m, u, t); } }
