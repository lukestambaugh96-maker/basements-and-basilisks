#!/usr/bin/env node
// Basements & Basilisks test bench. Reads config/*.config.json, runs the prototype 2 fight engine headless.
// Usage: node bench.js <command> [options]   (node bench.js help)
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const DIR = __dirname;

// ---------------- options ----------------
const argv = process.argv.slice(2); const cmd = argv[0] || 'help'; const pos = []; const opt = {};
for (let i = 1; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) { const k = a.slice(2); const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true; opt[k] = v; } else pos.push(a); }

// ---------------- config + edits ----------------
const readJson = f => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const readJsonOpt = f => fs.existsSync(path.join(DIR, f)) ? readJson(f) : null;
function loadConfig() { return { heroes: readJson('config/heroes.config.json'), enemies: readJson('config/enemies.config.json'), rules: readJson('config/rules.config.json'), items: readJson('config/items.config.json'), maps: readJson('config/maps.config.json'), act2: readJsonOpt('config/act2.config.json'), act3: readJsonOpt('config/act3.config.json'), progression: readJsonOpt('config/progression.config.json') }; }
function parseValue(v) { if (v === undefined) return true; try { return JSON.parse(v); } catch (e) { return v; } }
// "dane.ability.ward.dice=4d8, klarg.hp=110" -> { "heroes.heroes.dane.ability.ward.dice": "4d8", ... }
function parseEdits(str, cfg) {
  const out = {}; if (!str) return out;
  for (const part of String(str).split(/,(?![^{\[]*[}\]])/).map(s => s.trim()).filter(Boolean)) {
    const eq = part.indexOf('='); if (eq < 0) throw new Error('Edit needs "path=value": ' + part);
    out[part.slice(0, eq).trim()] = parseValue(part.slice(eq + 1).trim());
  }
  return out;
}
function resolvePath(p, cfg) {
  const s = p.split('.');
  if (s[0] === 'heroes' && cfg.heroes.heroes[s[1]]) return ['heroes', 'heroes', ...s.slice(1)];
  if (s[0] === 'enemies' && cfg.enemies.enemies[s[1]]) return ['enemies', 'enemies', ...s.slice(1)];
  if (s[0] === 'rules') return s;
  if (s[0] === 'items') return s;
  if (s[0] === 'maps') return s;
  if (s[0] === 'act2') return s;
  if (s[0] === 'act3') return s;
  if (s[0] === 'progression') return s;
  if (s[0] === 'bosses') { const i = cfg.enemies.bosses.findIndex(b => b.id === s[1]); if (i < 0) throw new Error('Unknown boss: ' + s[1]); return ['enemies', 'bosses', i, ...s.slice(2)]; }
  if (cfg.heroes.heroes[s[0]]) return ['heroes', 'heroes', ...s];
  if (cfg.enemies.enemies[s[0]]) return ['enemies', 'enemies', ...s];
  if (cfg.act2 && cfg.act2.enemies && cfg.act2.enemies[s[0]]) return ['act2', 'enemies', ...s];
  if (cfg.act3 && cfg.act3.enemies && cfg.act3.enemies[s[0]]) return ['act3', 'enemies', ...s];
  throw new Error('Unknown path: ' + p + ' (start with a hero id, an enemy id, rules, items, maps, act2, act3, or progression.)');
}
function applyEdits(cfg, edits) {
  for (const [p, v] of Object.entries(edits)) {
    if (p.startsWith('_')) continue;
    const s = resolvePath(p, cfg); let o = cfg;
    for (let i = 0; i < s.length - 1; i++) { if (o[s[i]] == null || typeof o[s[i]] !== 'object') o[s[i]] = {}; o = o[s[i]]; }
    o[s[s.length - 1]] = v;
  }
  return cfg;
}
function buildConfig(extraEdits) {
  const cfg = loadConfig();
  if (opt.preset) applyEdits(cfg, readJson(`presets/${opt.preset}.json`).edits);
  if (extraEdits) applyEdits(cfg, extraEdits);
  if (opt.dice) { if (!['random', 'average', 'average-all'].includes(opt.dice)) throw new Error('--dice must be random, average or average-all'); cfg.rules.dice = Object.assign({}, cfg.rules.dice, { mode: opt.dice }); }
  return cfg;
}

// ---------------- load the engine into a fresh context ----------------
function loadGame(cfg) {
  const files = ['engine.js', 'behaviour.js', 'run.js', 'bot.js', 'bots.js'];
  if (fs.existsSync(path.join(DIR, 'act2.js'))) files.push('act2.js');
  if (fs.existsSync(path.join(DIR, 'act3.js'))) files.push('act3.js');
  const src = files.map(f => fs.readFileSync(path.join(DIR, f), 'utf8')).join('\n');
  const hook = `
const _heal = heal; heal = function (F, src, t, amt) { const r = _heal(F, src, t, amt); if (src && t !== src && src.side === t.side) src.toOthers = (src.toOthers || 0) + (r || 0); return r; };
const _aw = addWard; addWard = function (F, src, t, amt, rep) { const before = t.ward; _aw(F, src, t, amt, rep); if (src && t !== src && src.side === t.side) src.toOthers = (src.toOthers || 0) + Math.max(0, t.ward - before); };
const _rc = resolveCast; resolveCast = function (F, u) { u._inCast = true; try { return _rc(F, u); } finally { u._inCast = false; } };
const _heal2 = heal; heal = function (F, src, t, amt) { const r = _heal2(F, src, t, amt) || 0; if (src && src === t) src.selfSus = (src.selfSus || 0) + r; if (src && src._inCast) src.abVal = (src.abVal || 0) + r; return r; };
const _aw2 = addWard; addWard = function (F, src, t, amt, rep) { const before = t.ward; _aw2(F, src, t, amt, rep); const g = Math.max(0, t.ward - before); if (src && src === t) src.selfSus = (src.selfSus || 0) + g; if (src && src._inCast) src.abVal = (src.abVal || 0) + g; };
const _ff = finishFight; finishFight = function (run, F) { const extra = F.units.filter(u => u.side === 'H' && !u.summon).map(u => ({ id: u.id, casts: u.casts || 0 })); const r = _ff(run, F); r.extra = extra; r.t = F.t; return r; };
this.G = { HEROES, ITEM_LIST, ENEMIES, ACT1, BOSSES, ACT2_BOSSES, ACT3_BOSSES, HOMEBREWS, CLASS_BOONS, EPIC_BOONS, makeFight, makeHeroUnit, stepFight, seedRng, carryBack, botRun, parseDice, mod, policyRun, runAct2From, replayAct2Fight, chooseClassBoon, runAct3From, replayAct3Fight, chooseEpicBoon, BOTS, replayFight, devour, formation, FORMATIONS, ITEMS, setPlace, newRun, addHero, startRunFight, SOUTH_NORTH };`;
  const ctx = { console, Math, CFG: cfg, FEED_MODE: opt.feed, FORCE_STARTER: opt.starter, FORCE_T2: opt.t2 ? JSON.parse(opt.t2) : null }; vm.createContext(ctx);
  vm.runInContext(src + '\n' + hook, ctx);
  return ctx.G;
}

// ---------------- fights ----------------
function lcg(s) { return () => (s = (s * 1103515245 + 12345) >>> 0) / 4294967296; }
function place(G, ids, enc) {
  const blocked = new Set((enc.terrain || []).filter(([k]) => ['wall', 'chasm', 'water', 'crates', 'forge', 'gate', 'rock'].includes(k)).map(([k, x, y]) => x + ',' + y));
  const used = new Set(); const order = ids.slice().sort((a, b) => (G.HEROES[a].range <= 1 ? 0 : 1) - (G.HEROES[b].range <= 1 ? 0 : 1)); const out = {};
  for (const id of order) { const def = G.HEROES[id]; const front = def.range <= 1 && !def.noMove;
    if (G.SOUTH_NORTH) { const rows = front ? [5, 6, 7] : [7, 6, 5]; outer: for (const y of rows) for (const x of [3, 4, 2, 5, 1, 6, 0, 7]) { const k = x + ',' + y; if (!used.has(k) && !blocked.has(k)) { used.add(k); out[id] = { x, y }; break outer; } } }
    else { const cols = front ? [3, 2, 1, 0] : [1, 0, 2, 3]; outer: for (const x of cols) for (const y of [2, 3, 1, 4, 0, 5]) { const k = x + ',' + y; if (!used.has(k) && !blocked.has(k)) { used.add(k); out[id] = { x, y }; break outer; } } } }
  return out;
}
function partners(G, hid, n) { const others = Object.keys(G.HEROES).filter(k => k !== hid); const r = lcg(77); const P = []; for (let i = 0; i < n; i++) { const a = others[Math.floor(r() * others.length)]; let b; do b = others[Math.floor(r() * others.length)]; while (b === a); P.push([a, b]); } return P; }
const BOSS_ORDER = ['grol', 'nezznar', 'venomfang'];
const FIGHT_LIST = G => [...G.ACT1.slice(1).map(e => ({ enc: e, boss: false })), ...BOSS_ORDER.filter(k => G.BOSSES[k]).concat(Object.keys(G.BOSSES).filter(k => !BOSS_ORDER.includes(k))).map(k => ({ enc: G.BOSSES[k], boss: true }))];
// One hero in N random 3-hero parties (no items, default placement) across fights 2-5 and the bosses. At bosses the hero is T2 (first path).
function testHero(G, hid, N, abilityOn = true) {
  const def = G.HEROES[hid]; const ab0 = def.ab; if (!abilityOn) def.ab = null;
  const P = partners(G, hid, N); const res = { byFight: {}, fights: 0, wins: 0, reg: { n: 0, w: 0 }, dies: 0, allyN: 0, allyDies: 0, dmg: 0, life: 0, taken: 0, given: 0, casts: 0, partyDmg: 0, partyT: 0 };
  FIGHT_LIST(G).forEach(({ enc, boss }, fi) => {
    let w = 0;
    P.forEach(([a, b], i) => {
      G.seedRng(90000 + fi * 1000 + i);
      const ids = [hid, a, b]; const ps = place(G, ids, enc);
      const units = ids.map((id, j) => G.makeHeroUnit({ id, tier: boss && j === 0 ? 2 : 1, t2: boss && j === 0 ? 0 : null, items: [], train: {}, pos: ps[id] }));
      const F = G.makeFight(enc, units, { headless: true }); while (!F.over) G.stepFight(F);
      const won = F.result === 'win'; if (won) w++;
      const h = units[0]; res.fights++; if (won) res.wins++; if (!boss) { res.reg.n++; if (won) res.reg.w++; }
      if (!h.alive) res.dies++; for (const u of units.slice(1)) { res.allyN++; if (!u.alive) res.allyDies++; }
      if (!boss) { res.dmg += h.stat.dmg; res.life += h.alive ? F.t : (h.diedAt || F.t); res.taken += h.stat.taken; res.given += h.toOthers || 0; res.casts += h.casts || 0; res.partyDmg += F.units.filter(u => u.side === 'H').reduce((s, u) => s + u.stat.dmg, 0); res.partyT += F.t; }
    });
    res.byFight[enc.name] = 100 * w / N;
  });
  def.ab = ab0;
  const nReg = res.reg.n;
  return { win: 100 * res.wins / res.fights, reg: 100 * res.reg.w / nReg, byFight: res.byFight, dies: 100 * res.dies / res.fights, allyDies: 100 * res.allyDies / res.allyN,
    dps: res.dmg / Math.max(1, res.life), dmg: res.dmg / nReg, soak: res.taken / nReg, given: res.given / nReg, casts: res.casts / nReg, partyDps: res.partyDmg / Math.max(1, res.partyT) };
}

// Measure one hero against the job benchmark: fights 2-5, tier 1, no items, N random partner pairs. Rates are per 30 s of fight.
function measureHero(G, cfg, hid, N, tier = 1) {
  const P = partners(G, hid, N); const fights = G.ACT1.slice(1); const R = cfg.rules; const K = R.resistance.K;
  const a = { n: 0, w: 0, dies: 0, dmg: 0, life: 0, ab: 0, val: 0, casts: 0, sus: 0, given: 0, t: 0, taken: 0 };
  fights.forEach((enc, fi) => P.forEach(([x, y], i) => {
    G.seedRng(90000 + fi * 1000 + i);
    const ids = [hid, x, y]; const ps = place(G, ids, enc);
    const units = ids.map(id => G.makeHeroUnit({ id, tier: id === hid || !opt.partnerTier ? tier : +opt.partnerTier, t2: opt.path != null && opt.path !== '' && id === hid ? +opt.path : null, items: id === hid && opt.items ? String(opt.items).split(',').map(x => ({ id: x, wins: 0 })) : id !== hid && opt.partnerItems ? String(opt.partnerItems).split(',').map(x => ({ id: x, wins: 0 })) : [], train: {}, pos: ps[id] }));
    const F = G.makeFight(enc, units, { headless: true }); while (!F.over) G.stepFight(F);
    const h = units[0]; a.n++; if (F.result === 'win') a.w++; if (!h.alive) a.dies++;
    { const tk = units.slice(1).some(o => o.def.cfg.benchJob === 'frontline') ? 'withTank' : 'solo'; const sp = a.split = a.split || {}; const q = sp[tk] = sp[tk] || { n: 0, w: 0, dies: 0, allyDies: 0 }; q.n++; if (F.result === 'win') q.w++; if (!h.alive) q.dies++; q.allyDies += units.slice(1).filter(o => !o.alive).length / 2; }
    a.allyDies = (a.allyDies || 0) + units.slice(1).filter(o => !o.alive).length / 2;
    a.gold = (a.gold || 0) + (F.gold || 0);
    a.dmg += h.stat.dmg; a.life += h.alive ? F.t : (h.diedAt || F.t); a.ab += h.stat.abDmg; a.val += (h.abVal || 0); a.casts += h.casts || 0;
    a.sus += h.selfSus || 0; a.given += h.toOthers || 0; a.t += F.t; a.taken += h.stat.taken;
  }));
  const d = G.HEROES[hid], m = heroMath(G, hid, cfg, tier); const per30 = v => v / a.t * 30;
  const abTotal = a.ab + a.val;
  return { id: hid, name: d.name, job: d.cfg.benchJob, size: d.cfg.size, chargeToCast: d.chargeToCast || 100,
    win: 100 * a.w / a.n, dies: 100 * a.dies / a.n, ehp: m.ehpP, dpsFight: a.dmg / Math.max(1, a.t), fightEhp: m.ehpP + per30(a.sus), dps: a.dmg / Math.max(1, a.life),
    castsPer30: per30(a.casts), valuePerCast: a.casts ? abTotal / a.casts : 0, abShare: a.dmg ? a.ab / a.dmg : 0, givenPer30: per30(a.given), takenPer30: per30(a.taken),
    allyDies: 100 * (a.allyDies || 0) / a.n, goldPerFight: (a.gold || 0) / a.n, split: a.split };
}
function judge(v, range) { if (!range) return ''; const [lo, hi] = range; return v < lo * 0.9 ? 'LOW' : v > hi * 1.1 ? 'HIGH' : 'ok'; }
function judgeHero(r, cfg) {
  const T = cfg.rules.jobTargets[r.job], S = cfg.rules.abilitySizes[r.size]; const out = { ehp: judge(r.fightEhp, T.fightEhp), dps: judge(r.dps, T.dps) };
  const tv = S.valuePerCast; out.value = r.valuePerCast < tv * 0.75 ? 'LOW' : r.valuePerCast > tv * 1.33 ? 'HIGH' : 'ok';
  if (r.job === 'support') out.help = judge(r.givenPer30, T.helpGiven);
  return out;
}

// ---------------- arithmetic (no simulation) ----------------
function heroMath(G, id, cfg, tier = 1) {
  const d = G.HEROES[id], c = d.cfg, R = cfg.rules; const m = s => G.mod(c.stats[s]);
  const hd = R.hp.hitDie[d.cls]; const hp = R.hp.base + Math.floor(R.hp.hitDiceAtTier * tier * (hd + 1) / 2) + m('CON') * R.hp.hitDiceAtTier * tier;
  const K = R.resistance.K; const a = d.atk;
  const per = (a.n || 1) * (a.x + 1) / 2 + (a.flat || 0) + (a.stat ? (a.half ? Math.floor(m(a.stat) / 2) : m(a.stat)) : 0);
  const rawDps = per * (a.strikes || 1) / a.iv;
  const vsArmor = a.type === 'radiant' ? 1 : K / ((a.type === 'magic' ? 12 : 13) + K);
  const need = d.chargeToCast || 100; let cast = '';
  if (d.job === 'attack') { const per = Math.round(100 * a.iv / R.charge.attackerSecondsPerCast); const n = Math.ceil(need / per); cast = `every ${n} attacks (~${f1(n * a.iv)}s)`; }
  else if (d.job === 'hit') cast = `every ${Math.ceil(need / (d.cHit || R.charge.perHitTaken))} hits taken`;
  else { const s = need / (100 / (d.cTime || R.charge.casterBaseSeconds) * Math.max(0.5, 1 + R.charge.casterIntPerModifier * m('INT'))); cast = `every ${s.toFixed(1)}s`; }
  const ev = 1 - Math.min(R.evasion ? R.evasion.cap : 0.5, d.evasion || 0); return { hp, ehpP: Math.round(hp * (d.ac + K) / K / ev), ehpM: Math.round(hp * (d.sr + K) / K), rawDps, dps: rawDps * vsArmor, cast };
}
function enemyMath(G, id, cfg) {
  const d = G.ENEMIES[id], K = cfg.rules.resistance.K, a = d.atk;
  const per = (a.n || 1) * (a.x + 1) / 2 + (a.flat || 0); const rawDps = per * (a.strikes || 1) / a.iv;
  return { hp: d.hp, ehpP: Math.round(d.hp * (d.ac + K) / K), ehpM: Math.round(d.hp * (d.sr + K) / K), rawDps, vsTank: rawDps * K / (17 + K) };
}

// ---------------- output ----------------
const pad = (s, n, right) => { s = String(s); return right ? s.padStart(n) : s.padEnd(n); };
const f0 = x => x == null || isNaN(x) ? '-' : Math.round(x).toString();
const f1 = x => x == null || isNaN(x) ? '-' : x.toFixed(1);
function table(cols, rows) {
  const w = cols.map((c, i) => Math.max(c.length, ...rows.map(r => String(r[i]).length)));
  const line = r => r.map((v, i) => pad(v, w[i], i > 0)).join('  ');
  return [line(cols), w.map(n => '-'.repeat(n)).join('  '), ...rows.map(line)].join('\n');
}
const ROLE_TARGET = { Tank: 'dies at or below allies', Support: 'lift 10-30', Damage: 'damage per second' };
function heroList(G) { return pos.length ? pos.filter(x => !x.includes('=')) : Object.keys(G.HEROES); }

// ---------------- commands ----------------
const COMMANDS = {
  help() {
    console.log(`B&B test bench. Numbers: config/heroes.config.json, config/enemies.config.json, config/rules.config.json.

  node bench.js levers                    Items that change something outside the item lever menu (rules.config.json itemLevers).
  node bench.js stats                     Arithmetic for every hero and enemy (HP, effective HP, damage per second, cast cadence). Instant.
  node bench.js test <hero> [--n 250]     One hero in random parties: ability on vs off, each fight, deaths, damage, help given.
  node bench.js cast [heroes...] [--n 100]  The whole cast (or the heroes named): one row each, ability on vs off.
  node bench.js try "<edits>" [heroes...]  Apply number edits, then compare before vs after (test for the named heroes, else whole run).
  node bench.js run [--n 300]             Whole Act 1 bot runs (as in the prototype notes).
  node bench.js intro                     Each hero alone vs Fight 1 (every starter must clear it).
  node bench.js bots [bare sensible engine] [--n 60] [--place bot|best|smart|...] [--edits "..."]   The three bot players, whole Act 1 runs each (same seeds).
  node bench.js itemoff [--bots sensible,engine] [--n 60]    Replay each fight with no items, and with each item removed one at a time.
  node bench.js castoff [--bots sensible,engine] [--n 60]    Replay each fight with each hero's ability turned off.
  node bench.js placement [--bots sensible,engine] [--n 60]  Replay each fight in different formations (same party, same dice).
  node bench.js paths [heroes...] [--n 60]  Each hero's tier 2 paths in real fights: tier 1 vs tier 2 no path vs path A vs path B.
  node bench.js bosscheck [--n 150]           The Act 1 boss as the Act 2 check: parties rebuilt as all tier 2 / two tier 2 / one tier 2.
  node bench.js buffs [heroes...] [--n 100]  What +1/2/3 key score or CON, +10/20/30% attack speed, or an extra 1d4-1d10 on attacks or abilities is worth to each hero (items removed; --keep-items).
  node bench.js luck [--bots sensible,engine] [--n 60]       Each fight on average dice vs normal dice: how often the dice decide it.
    (itemoff, castoff, placement, luck: --reps 3 replays each variant from 3 seeds; --fight 3,4 limits to those fights)
  node bench.js jobs [heroes...] [--n 60] [--tier 2]  Every hero against their job and ability-size benchmark (rules.config.json), flagged LOW/HIGH.
  node bench.js act2 [frozen sensible engine] [--n 120]  Whole Act 2 (White Plume -> Blackrazor) runs seeded from Act 1 winners.
  node bench.js bosscheck2 [--n 80]            Act 2 Boss (Blackrazor) as Act 3 gate: A (4 heroes, 3 T3) / B (4 heroes, 1 T3) / C (Act 1 party).
  node bench.js homebrewoff [--n 80]           Replay Act 2 fights removing 1 Homebrew at a time (and all Homebrews).
  node bench.js boonoff [--n 80]               Replay Act 2 fights with Tier 3 Class Boons turned off.
  node bench.js encaudit2 [--n 120]            Audit Act 2 encounters by fight, template, and map.
  node bench.js act3 [frozen sensible engine] [--n 100]  Whole Act 3 (The Hells -> Orcus) runs seeded from Act 2 winners.
  node bench.js bosscheck3 [--n 60]            Act 3 Boss (Orcus) check: A (5x w/ 3 T4) / B (5x w/ 1 T4) / T4 (4-Tall 4x T4) / C (Act 2 party).
  node bench.js epicboonoff [--n 60]           Replay Act 3 fights with Tier 4 Epic Boons turned off.
  node bench.js encaudit3 [--n 80]             Audit Act 3 encounters by fight, template, and map.

  Edits: "dane.ability.ward.dice=4d8, klarg.hp=110, act3.enemyScale.damage=1.1"  (start with a hero id, enemy id, rules, items, maps, act2, act3, or progression.)
  --preset prototype2   use the numbers from playable prototype 2 (before the 24-25 Nov approved changes).
  --dice average        every damage, heal, Ward and bonus die rolls its average (the d20 ability roll stays random).
  --dice average-all    the d20 rolls its average too (10.5; Advantage 13.8, Disadvantage 7.2): no Low, crit or fizzle luck.
  --json                print machine-readable results.`);
  },
  levers() {
    const cfg = buildConfig(); const G = loadGame(cfg); const L = cfg.rules.itemLevers;
    const ok = new Set([...Object.keys(L.allowed), ...Object.keys(L.rare), ...L.ignore]);
    const rows = [], rare = [];
    for (const it of G.ITEM_LIST) {
      const keys = Object.keys(it).filter(k => it[k] != null && it[k] !== false && it[k] !== 0);
      const bad = keys.filter(k => !ok.has(k)); const rk = keys.filter(k => L.rare[k]);
      if (rk.length) rare.push(it.name);
      if (bad.length) rows.push([it.name, it.rar, bad.map(k => L.notAllowed[k] ? k + ' (' + L.notAllowed[k] + ')' : k + ' (special effect)').join(', '), it.text || '']);
    }
    if (opt.json) { console.log(JSON.stringify({ outside: rows, rare })); return; }
    console.log('Item lever menu: ' + Object.values(L.allowed).join(', ') + '. Rare: ' + Object.values(L.rare).join('; ') + '.');
    console.log(`\n${G.ITEM_LIST.length} items. ${rows.length} use something outside the menu:\n` + (rows.length ? table(['Item', 'Rarity', 'Outside the menu', 'Card text'], rows) : '(none)'));
    console.log(`\nRare lever (evasion): ${rare.length} item(s)${rare.length > L.rareMaxItems ? ' - over the limit of ' + L.rareMaxItems : ''}: ${rare.join(', ') || '-'}`);
  },
  stats() {
    const cfg = buildConfig(); const G = loadGame(cfg);
    const hr = Object.keys(G.HEROES).map(id => { const d = G.HEROES[id], x = heroMath(G, id, cfg); return [d.name, d.role.join('/'), d.job, x.hp, d.ac, d.sr, x.ehpP, x.ehpM, f1(x.rawDps), f1(x.dps), d.chargeToCast || 100, x.cast]; });
    console.log('HEROES (tier 1, no items)\n' + table(['Hero', 'Role', 'Job', 'HP', 'AC', 'SR', 'EHP phys', 'EHP magic', 'Attack DPS raw', 'vs AC13/SR12', 'Charge to cast', 'Ability'], hr));
    const er = Object.keys(G.ENEMIES).map(id => { const d = G.ENEMIES[id], x = enemyMath(G, id, cfg); return [d.name, d.rank, d.hp, d.ac, d.sr, x.ehpP, x.ehpM, f1(x.rawDps), f1(x.vsTank), d.ab ? d.ab.name : '']; });
    console.log('\nENEMIES\n' + table(['Enemy', 'Rank', 'HP', 'AC', 'SR', 'EHP phys', 'EHP magic', 'Attack DPS raw', 'vs AC17', 'Ability'], er));
    console.log('\nEHP = HP x (resistance + K) / K, K = ' + cfg.rules.resistance.K + '. Attack DPS is basic attacks only (abilities not included).');
  },
  test() {
    const hid = pos[0]; const N = +opt.n || 250; const cfg = buildConfig(); const G = loadGame(cfg);
    if (!G.HEROES[hid]) throw new Error('Unknown hero: ' + hid);
    const on = testHero(G, hid, N, true), off = testHero(G, hid, N, false);
    if (opt.json) return console.log(JSON.stringify({ hero: hid, on, off }, null, 1));
    const names = Object.keys(on.byFight);
    console.log(`${G.HEROES[hid].name} (${G.HEROES[hid].role.join('/')}) + 2 random heroes, no items, ${N} parties per fight. Bosses: hero at T2.\n`);
    console.log(table(['', 'Fights 2-5', ...names.map(n => n.split(',')[0]), 'Hero dies', 'Allies die', 'Dmg/s', 'Taken/fight', 'Given to allies', 'Casts'],
      [['Ability on', f0(on.reg) + '%', ...names.map(n => f0(on.byFight[n])), f0(on.dies) + '%', f0(on.allyDies) + '%', f1(on.dps), f0(on.soak), f0(on.given), f1(on.casts)],
       ['Ability off', f0(off.reg) + '%', ...names.map(n => f0(off.byFight[n])), f0(off.dies) + '%', f0(off.allyDies) + '%', f1(off.dps), f0(off.soak), f0(off.given), f1(off.casts)]]));
    console.log(`\nLift from the ability (fights 2-5): ${f0(on.reg - off.reg)} points.`);
  },
  cast() {
    const N = +opt.n || 100; const cfg = buildConfig(); const G = loadGame(cfg); const rows = []; const js = {};
    for (const id of heroList(G)) {
      const on = testHero(G, id, N, true), off = testHero(G, id, N, false); const d = G.HEROES[id]; js[id] = { on, off };
      rows.push([d.name, d.role.join('/'), f0(on.reg) + '%', f0(on.reg - off.reg), f0(on.dies) + '%', f0(on.allyDies) + '%', f1(on.dps), f0(on.soak), f0(on.given), f1(on.casts)]);
      process.stderr.write('.');
    }
    process.stderr.write('\n');
    if (opt.json) return console.log(JSON.stringify(js, null, 1));
    console.log(`Whole cast: each hero + 2 random heroes, no items, ${N} parties per fight, fights 2-5.\n`);
    console.log(table(['Hero', 'Role', 'Win', 'Lift', 'Dies', 'Allies die', 'Dmg/s', 'Taken/fight', 'Given to allies', 'Casts'], rows));
  },
  try() {
    const editStr = pos.shift(); const N = +opt.n || 250;
    const before = buildConfig(); const after = buildConfig(parseEdits(editStr, before));
    const GB = loadGame(before), GA = loadGame(after);
    console.log('Edits: ' + editStr + '\n');
    const heroes = pos.filter(x => GB.HEROES[x]);
    if (heroes.length) {
      const rows = [];
      for (const id of heroes) { const b = testHero(GB, id, N, true), a = testHero(GA, id, N, true); const names = Object.keys(b.byFight);
        rows.push([GB.HEROES[id].name + ' before', f0(b.reg) + '%', ...names.map(n => f0(b.byFight[n])), f0(b.dies) + '%', f0(b.allyDies) + '%']);
        rows.push([GA.HEROES[id].name + ' after', f0(a.reg) + '%', ...names.map(n => f0(a.byFight[n])), f0(a.dies) + '%', f0(a.allyDies) + '%']); }
      const names = Object.keys(testHero(GB, heroes[0], 1, true).byFight);
      console.log(table(['', 'Fights 2-5', ...names.map(n => n.split(',')[0]), 'Hero dies', 'Allies die'], rows));
    } else { const n = +opt.n || 300; console.log('Before:'); runReport(GB, n); console.log('\nAfter:'); runReport(GA, n); }
  },
  run() { const cfg = buildConfig(); const G = loadGame(cfg); runReport(G, +opt.n || 300); },
  intro() {
    const cfg = buildConfig(opt.edits ? parseEdits(opt.edits, loadConfig()) : null); const G = loadGame(cfg); const rows = [];
    for (const id of Object.keys(G.HEROES)) { let w = 0; const ts = [];
      for (let i = 0; i < 50; i++) { G.seedRng(5000 + i); const u = G.makeHeroUnit({ id, tier: 1, items: [], train: {}, pos: { x: 2, y: 2 } }); const F = G.makeFight(G.ACT1[0], [u], { headless: true }); while (!F.over) G.stepFight(F); if (F.result === 'win') { w++; ts.push(F.t); } }
      ts.sort((a, b) => a - b); rows.push([G.HEROES[id].name, (100 * w / 50).toFixed(0) + '%', ts.length ? f1(ts[Math.floor((ts.length - 1) / 2)]) + 's' : '-']); }
    console.log('Each hero alone vs Fight 1 (Goblin Ambush), 50 tries:\n' + table(['Hero', 'Wins', 'Median length'], rows));
  },
  // gauntlet (27 Nov): one hero (at --tier, default 2, --path) with random partners (--partnerTier, default 1) plays fights 2-5 then the boss in a row,
  // no items, carrying run-long state (scaling features) from fight to fight. Reports win per fight.
  gauntlet() {
    const N = +opt.n || 200; const cfg = buildConfig(opt.edits ? parseEdits(opt.edits, loadConfig()) : null); const G = loadGame(cfg); const hid = pos[0];
    const P = partners(G, hid, N); const encs = G.ACT1.slice(1).concat([Object.values(G.BOSSES)[0]]); const w = encs.map(() => 0); let carry = 0;
    P.forEach(([x, y], i) => { const ids = [hid, x, y]; const recs = ids.map((id, k) => ({ uid: k, id, tier: k === 0 ? (+opt.tier || 2) : (+opt.partnerTier || 1), t2: k === 0 && opt.path != null && opt.path !== '' ? +opt.path : null, items: [], train: {} }));
      encs.forEach((enc, fi) => { G.seedRng(70000 + i * 10 + fi); const ps = place(G, ids, enc); const units = recs.map(r => G.makeHeroUnit(Object.assign(r, { pos: ps[r.id] }))); const F = G.makeFight(enc, units, { headless: true }); while (!F.over) G.stepFight(F); G.carryBack(F); if (F.result === 'win') w[fi]++; });
      carry += (recs[0].carry && (recs[0].carry.duelStacks || recs[0].carry.conquestHp)) || 0; });
    const out = { n: N, perFight: w.map(v => 100 * v / N), avg: w.reduce((a, b) => a + b, 0) * 100 / N / encs.length, carryAvg: carry / N };
    if (opt.json) return console.log(JSON.stringify(out)); console.log(out);
  },
  jobs() {
    const N = +opt.n || 60; const cfg = buildConfig(opt.edits ? parseEdits(opt.edits, loadConfig()) : null); const G = loadGame(cfg); const rows = []; const js = [];
    for (const id of heroList(G)) { const r = measureHero(G, cfg, id, N, +opt.tier || 1); const j = judgeHero(r, cfg); js.push(Object.assign(r, { judge: j })); process.stderr.write('.'); }
    process.stderr.write('\n');
    if (opt.json) return console.log(JSON.stringify(js, null, 1));
    const T = cfg.rules.jobTargets, S = cfg.rules.abilitySizes; const tag = (v, j) => v + (j && j !== 'ok' ? ' ' + j : '');
    for (const job of ['frontline', 'brawler', 'attacker', 'caster', 'support']) {
      const g = js.filter(r => r.job === job); if (!g.length) continue; const t = T[job];
      console.log(`\n${job.toUpperCase()}  targets: fight EHP ${t.fightEhp.join('-')}, damage/s ${t.dps.join('-')}${t.helpGiven ? ', help given ' + t.helpGiven.join('-') : ''}`);
      console.log(table(['Hero', 'Size', 'Charge', 'Win', 'Dies', 'Fight EHP', 'Damage/s', 'Casts/30s', 'Value/cast (target)', 'Ability share', 'Help given'],
        g.map(r => [r.name, r.size, r.chargeToCast, f0(r.win) + '%', f0(r.dies) + '%', tag(f0(r.fightEhp), r.judge.ehp), tag(f1(r.dps), r.judge.dps), f1(r.castsPer30), tag(f0(r.valuePerCast), r.judge.value) + ' (' + S[r.size].valuePerCast + ')', f0(100 * r.abShare) + '%', tag(f0(r.givenPer30), r.judge.help)])));
    }
  },
  bots() {
    const N = +opt.n || 60; const cfg = buildConfig(opt.edits ? parseEdits(opt.edits, loadConfig()) : null); const G = loadGame(cfg);
    const ids = pos.length ? pos : ['bare', 'sensible', 'engine']; const out = {}; G.setPlace(opt.place || 'bot', +opt.trials || 0);
    for (const b of ids) out[b] = botReport(G, b, N, +opt.seed || 1000);
    if (opt.json) return console.log(JSON.stringify(out, null, 1));
    const names = ['Goblin Ambush', "Klarg's Cave", "Glasstaff's Hideout", 'Thundertree', 'Forge of Spells', 'Boss'];
    console.log(`Bot players, ${N} whole Act 1 runs each (same seeds). Placement: ${opt.place || 'bot'}. Dice: ${opt.dice || 'random'}.\n`);
    console.log(table(['Bot', 'Cleared', 'Run ends at (fight 1-5, B)', 'Median end', 'Free loss used', ...names.map(n => n.split(/[ ']/)[0]), 'HP lost F2-5', 'Items@F5', 'T2@F5', 'Rank-ups bought', 'After a reroll', 'Rerolls/run'],
      ids.map(b => { const r = out[b]; return [BOTS_LABEL[b] || b, f0(r.clear) + '%', r.ends, r.medianEnd, f0(r.freeLoss) + '%', ...names.map((n, i) => r.win[i] == null ? '-' : f0(r.win[i]) + '%'), f0(r.hpLost) + '%', f1(r.itemsF5), f1(r.t2F5), f1(r.rankUps), f0(r.rankUpsAfterReroll) + '%', f1(r.rerolls)]; })));
    console.log('\nWin % per fight counts every attempt (a retry after the free loss is a second attempt). Run ends: how many runs ended at each fight; B = boss, W = cleared.');
  },
  itemoff() {
    const { G, snaps } = collectSnaps(); const per = {}, items = {};
    for (const s of snaps) {
      const k = fightKey(G, s); const base = replayAvg(G, s), none = replayAvg(G, s, { noItems: true });
      const p = per[k] = per[k] || { n: 0, full: 0, none: 0, one: 0, oneN: 0, hpFull: 0, hpNone: 0 };
      p.n++; p.full += base.win; p.none += none.win; p.hpFull += base.hpLost; p.hpNone += none.hpLost;
      for (const r of s.recs) r.items.forEach((ir, i) => { const v = replayAvg(G, s, { drop: [r.uid, i] }); p.one += v.win; p.oneN++;
        const key = ir.id; const o = items[key] = items[key] || { n: 0, w: 0, wo: 0, name: (G.ITEMS[key] || {}).name || key }; o.n++; o.w += base.win; o.wo += v.win; });
    }
    if (opt.json) return console.log(JSON.stringify({ per, items }, null, 1));
    console.log(`Item-off test (${+opt.reps || 1} replay${(+opt.reps || 1) > 1 ? 's' : ''} each): ${snaps.length} fights from ${opt.bots || 'sensible,engine'} runs, each replayed from the same dice.\n`);
    console.log(table(['Fight', 'Fights', 'Full build', 'One item removed', 'No items', 'HP lost full', 'HP lost no items'], Object.keys(per).sort().map(k => { const p = per[k];
      return [k, p.n, pc(p.full, p.n), p.oneN ? pc(p.one, p.oneN) : '-', pc(p.none, p.n), pc(p.hpFull, p.n), pc(p.hpNone, p.n)]; })));
    console.log('\nEach item: win with it vs the same fight with only it removed (fights it was held in).\n');
    console.log(table(['Item', 'Held', 'With', 'Without', 'Drop'], Object.values(items).filter(o => o.n >= (+opt.min || 10)).sort((a, b) => (b.w - b.wo) / b.n - (a.w - a.wo) / a.n)
      .map(o => [o.name, o.n, pc(o.w, o.n), pc(o.wo, o.n), f0(100 * (o.w - o.wo) / o.n)])));
  },
  castoff() {
    const { G, snaps } = collectSnaps(); const heroes = {}, per = {};
    for (const s of snaps) {
      const k = fightKey(G, s); const base = replayAvg(G, s); const p = per[k] = per[k] || { n: 0, w: 0, off: 0, offN: 0 }; p.n++; p.w += base.win;
      for (const r of s.recs) { const v = replayAvg(G, s, { noAbility: r.uid }); p.off += v.win; p.offN++;
        const o = heroes[r.id] = heroes[r.id] || { n: 0, w: 0, wo: 0, dies: 0, diesOff: 0, name: G.HEROES[r.id].name, job: G.HEROES[r.id].cfg.benchJob };
        o.n++; o.w += base.win; o.wo += v.win; o.dies += base.deadOf(r.uid); o.diesOff += v.deadOf(r.uid); }
    }
    if (opt.json) return console.log(JSON.stringify({ per, heroes }, null, 1));
    console.log(`Cast-off test (${+opt.reps || 1} replay${(+opt.reps || 1) > 1 ? 's' : ''} each): ${snaps.length} fights from ${opt.bots || 'sensible,engine'} runs, each replayed with one hero's ability turned off.\n`);
    console.log(table(['Fight', 'Fights', 'Win', 'One ability off (avg)'], Object.keys(per).sort().map(k => { const p = per[k]; return [k, p.n, pc(p.w, p.n), pc(p.off, p.offN)]; })));
    console.log('\nEach hero: party win with vs without that hero\'s ability. A big drop means the party leans on that hero.\n');
    console.log(table(['Hero', 'Job', 'Fights', 'With', 'Without', 'Drop', 'Hero dies (with / without)'], Object.values(heroes).sort((a, b) => (b.w - b.wo) / b.n - (a.w - a.wo) / a.n)
      .map(o => [o.name, o.job, o.n, pc(o.w, o.n), pc(o.wo, o.n), f0(100 * (o.w - o.wo) / o.n), pc(o.dies, o.n) + ' / ' + pc(o.diesOff, o.n)])));
  },
  placement() {
    const { G, snaps } = collectSnaps(); const F = (opt.formations ? String(opt.formations).split(',') : G.FORMATIONS); const per = {}, all = { n: 0, best: 0, worst: 0 };
    let seed = 7; const rng = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
    for (const s of snaps) {
      const k = fightKey(G, s); const p = per[k] = per[k] || { n: 0, best: 0, worst: 0 }; p.n++; all.n++; const res = [];
      for (const f of F) { const v = replayAvg(G, s, { pos: G.formation(s, f, rng) }); p[f] = (p[f] || 0) + v.win; all[f] = (all[f] || 0) + v.win; res.push(v.win); }
      const b = Math.max(...res), w = Math.min(...res); p.best += b; p.worst += w; all.best += b; all.worst += w;
    }
    if (opt.json) return console.log(JSON.stringify(per, null, 1));
    console.log(`Placement test (${+opt.reps || 1} replay${(+opt.reps || 1) > 1 ? 's' : ''} each): ${snaps.length} fights from ${opt.bots || 'sensible,engine'} runs, the same party and dice in each formation.`);
    console.log('bot = how the bots place; smart = frontliners centre front, melee beside them, ranged behind (towers first); swapped = ranged in front, melee behind;');
    console.log('tight = clumped centre; spread = rows far apart; wall = everyone in front; back = everyone at the back; random = random cells.');
    console.log("Best / Worst = each party's best and worst formation, fight by fight (averaged over --reps): how much placement can swing a fight.\n");
    const rows = Object.keys(per).sort().map(k => { const p = per[k]; return [k, p.n, ...F.map(f => pc(p[f] || 0, p.n)), pc(p.best, p.n), pc(p.worst, p.n)]; });
    rows.push(['All', all.n, ...F.map(f => pc(all[f] || 0, all.n)), pc(all.best, all.n), pc(all.worst, all.n)]);
    console.log(table(['Fight', 'Fights', ...F, 'Best', 'Worst'], rows));
  },
  luck() {
    // Same snapshots, two engines: one rolling average dice (everything, d20 included), one rolling normal dice --reps times (default 5).
    if (!opt.reps) opt.reps = 5; const R = +opt.reps;
    const { G, snaps } = collectSnaps(); const cfgA = buildConfig(opt.edits ? parseEdits(opt.edits, loadConfig()) : null); cfgA.rules.dice = { mode: String(opt.dice && opt.dice !== 'random' ? opt.dice : 'average-all') }; const GA = loadGame(cfgA);
    const per = {}, all = { n: 0 };
    for (const s of snaps) {
      const k = fightKey(G, s); const a = GA.replayFight(s); const r = replayAvg(G, s);
      for (const p of [per[k] = per[k] || { n: 0 }, all]) { p.n++; p.avgWin = (p.avgWin || 0) + a.win; p.randWin = (p.randWin || 0) + r.win; p.coin = (p.coin || 0) + (r.win > 0.2 && r.win < 0.8);
        p.upset = (p.upset || 0) + (a.win && r.win < 0.5); p.rescue = (p.rescue || 0) + (!a.win && r.win >= 0.5); p.hpA = (p.hpA || 0) + a.hpLost; p.hpR = (p.hpR || 0) + r.hpLost; }
    }
    if (opt.json) return console.log(JSON.stringify({ per, all }, null, 1));
    console.log(`Luck test: ${snaps.length} fights from ${opt.bots || 'sensible,engine'} runs. Each fight played once with average dice (${cfgA.rules.dice.mode}) and ${R} times with normal dice.`);
    console.log('Coin flip = normal dice win it between 20% and 80% of the time. Upset = average dice win, normal dice lose most tries. Rescue = the reverse.\n');
    const rows = Object.keys(per).sort().map(k => [k, per[k]]).concat([['All', all]]).map(([k, p]) => [k, p.n, pc(p.avgWin, p.n), pc(p.randWin, p.n), pc(p.coin, p.n), pc(p.upset, p.n), pc(p.rescue, p.n), pc(p.hpA, p.n), pc(p.hpR, p.n)]);
    console.log(table(['Fight', 'Fights', 'Win, average dice', 'Win, normal dice', 'Coin flip', 'Upset', 'Rescue', 'HP lost avg', 'HP lost normal'], rows));
  },
  paths() {
    // Every hero's tier 2 paths, in real fights: each fight a bot party walked into (fight 3 on, items and partners as they were),
    // replayed with one hero forced to tier 2 with no path, path A, path B, and at tier 1, all on the same dice.
    if (!opt.fight) opt.fight = '3,4,5,6';
    const { G, snaps } = collectSnaps(); const H = {};
    const only = pos.filter(x => G.HEROES[x]);
    for (const s of snaps) for (const r of s.recs) {
      if (only.length && !only.includes(r.id)) continue;
      const boss = s.fight === 5; const h = H[r.id] = H[r.id] || { reg: { n: 0 }, boss: { n: 0 } }; const g0 = boss ? h.boss : h.reg; g0.n++;
      // 27 Nov: also split by whether another frontliner is in the party (solo vs with a tank)
      const tank = s.recs.some(x => x.uid !== r.uid && G.HEROES[x.id] && G.HEROES[x.id].cfg.benchJob === 'frontline'); const sk = (boss ? 'boss' : 'reg') + (tank ? 'Tank' : 'Solo'); const g1 = h[sk] = h[sk] || { n: 0 }; g1.n++;
      const g = new Proxy({}, { get: (_, k) => g0[k], set: (_, k, v) => { g1[k] = (g1[k] || 0) + (v - (g0[k] || 0)); g0[k] = v; return true; } });
      const variant = (tier, t2, k) => { const c = JSON.parse(JSON.stringify(s)); const rr = c.recs.find(x => x.uid === r.uid); rr.tier = tier; rr.t2 = t2; const v = replayAvg(G, c);
        // extra measures (27 Nov): party HP lost, this hero's deaths, allies' deaths (per ally)
        const al = c.recs.filter(x => x.uid !== r.uid); g['hp_' + k] = (g['hp_' + k] || 0) + v.hpLost; g['die_' + k] = (g['die_' + k] || 0) + v.deadOf(r.uid); g['adie_' + k] = (g['adie_' + k] || 0) + (al.length ? al.reduce((t, x) => t + v.deadOf(x.uid), 0) / al.length : 0);
        return v.win; };
      g.t1 = (g.t1 || 0) + variant(1, null, 't1'); g.t2 = (g.t2 || 0) + variant(2, null, 't2'); g.a = (g.a || 0) + variant(2, 0, 'a'); g.b = (g.b || 0) + variant(2, 1, 'b');
    }
    if (opt.json) return console.log(JSON.stringify(H, null, 1));
    console.log(`Specialization test (${+opt.reps || 1} replay${(+opt.reps || 1) > 1 ? 's' : ''} each): fights ${opt.fight} from ${opt.bots || 'sensible,engine'} runs (${snaps.length} fights).`);
    console.log('Each fight a hero was in is replayed with that hero at tier 1, at tier 2 with no path, and at tier 2 with each path. Party, items and dice stay the same.');
    console.log('Rank-up = tier 2 with no path minus tier 1. A and B = what each path adds on top of that. Flags: "flat" = path adds under 3 points; "lopsided" = paths 10+ points apart.\n');
    const lift = (x, g) => g.n ? 100 * (x - g.t2) / g.n : NaN;
    for (const [label, key] of [['Regular fights (Glasstaff, Thundertree, Forge)', 'reg'], ['Bosses (Grol, Nezznar, Venomfang)', 'boss']]) {
      const rows = Object.keys(H).filter(id => H[id][key].n >= (+opt.min || 8)).sort((x, y) => G.HEROES[x].name.localeCompare(G.HEROES[y].name)).map(id => {
        const g = H[id][key], P = (id === 'gilthrax' && G.HEROES.gilthrax.cfg.cast1 && G.HEROES.gilthrax.cfg.cast1.hoard) ? ['Delicious Hoard', 'Gilded Scales'] : PATH_NAMES[id] || ['A', 'B']; const la = lift(g.a, g), lb = lift(g.b, g); const fl = [];
        if (la < 3) fl.push(P[0] + ' flat'); if (lb < 3) fl.push(P[1] + ' flat'); if (Math.abs(la - lb) >= 10) fl.push('lopsided');
        return [G.HEROES[id].name, g.n, pc(g.t1, g.n), pc(g.t2, g.n), f0(100 * (g.t2 - g.t1) / g.n), P[0], pc(g.a, g.n), sg(la), P[1], pc(g.b, g.n), sg(lb), fl.join(', ')];
      });
      console.log(label + '\n' + table(['Hero', 'Fights', 'T1', 'T2 no path', 'Rank-up', 'Path A', 'Win', 'Adds', 'Path B', 'Win', 'Adds', 'Flags'], rows) + '\n');
    }
    const few = (only.length ? only : Object.keys(G.HEROES)).filter(id => !H[id] || H[id].reg.n + H[id].boss.n < (+opt.min || 8)).map(id => G.HEROES[id].name);
    if (few.length) console.log('Too few fights to judge (bots rarely field them): ' + few.join(', ') + '. Raise --n.');
    console.log('Not measured here: gold made in a run (Pickpocket, Gains), or anything that grows across fights.');
  },
  hoard() {
    // Gilthrax investment test (cast pass 1): real bot fights (fight 3 on) with the party's frontliner (or first hero) swapped for Gilthrax,
    // holding that hero's items. Variants: Gilded Scales, and Delicious Hoard having eaten k items (--meal stone_con by default).
    if (!opt.fight) opt.fight = '3,4,5,6';
    const { G, snaps } = collectSnaps(); const meal = opt.meal || 'stone_con'; const it = G.ITEMS[meal];
    const H = G.HEROES.gilthrax.cfg.cast1 && G.HEROES.gilthrax.cfg.cast1.hoard; if (!H) return console.log('Run with --preset cast1.');
    const V = [['T2 Scales', 2, 1, 0], ['T2 Hoard 0', 2, 0, 0], ['T2 Hoard 3', 2, 0, 3], ['T3 Scales', 3, 1, 0], ['T3 Hoard 0', 3, 0, 0], ['T3 Hoard 6', 3, 0, 6], ['T3 Hoard 9', 3, 0, 9]];
    const R = {}; for (const [k] of V) R[k] = { reg: { n: 0, w: 0, hp: 0, die: 0, t: 0 }, boss: { n: 0, w: 0, hp: 0, die: 0, t: 0 } };
    for (const s of snaps) {
      const front = s.recs.find(x => G.HEROES[x.id] && G.HEROES[x.id].cfg.benchJob === 'frontline') || s.recs[0]; if (!front) continue;
      if (s.recs.some(x => x.id === 'gilthrax' && x !== front)) continue;
      for (const [k, tier, t2, eat] of V) {
        const c = JSON.parse(JSON.stringify(s)); const rr = c.recs.find(x => x.uid === front.uid); rr.id = 'gilthrax'; rr.tier = tier; rr.t2 = t2; rr.train = {}; rr.mc = null;
        if (eat) { rr.hoard = { stats: {}, hp: 0, eaten: eat }; for (let i = 0; i < eat; i++) { for (const st in (it.stats || {})) rr.hoard.stats[st] = (rr.hoard.stats[st] || 0) + it.stats[st]; rr.hoard.hp += H.hpByRarity[it.rar] || 0; } }
        const v = replayAvg(G, c); const g = R[k][s.fight === 5 ? 'boss' : 'reg']; g.n++; g.w += v.win; g.hp += v.hpLost; g.die += v.deadOf(rr.uid);
      }
    }
    if (opt.json) return console.log(JSON.stringify(R, null, 1));
    console.log(`Gilthrax investment test: ${snaps.length} fights, frontliner swapped for Gilthrax (keeps their items). Meals = ${it.name}.\n`);
    for (const key of ['reg', 'boss']) { console.log(key === 'reg' ? 'Regular fights' : 'Bosses'); console.log(table(['Variant', 'Fights', 'Win', 'Party HP lost', 'Gilthrax dies'], V.map(([k]) => { const g = R[k][key]; return [k, g.n, pc(g.w, g.n), g.n ? f0(100 * g.hp / g.n) + '%' : '-', pc(g.die, g.n)]; }))); console.log(''); }
  },
  bosscheck() {
    // The Act 1 boss as the check for Act 2. Every party the bots bring to the boss, rebuilt three ways (heroes holding the most items rank up first):
    //   A: all three at tier 2, items on one hero only.  B: two at tier 2, the party's items.  C: one at tier 2, the party's items.
    if (!opt.fight) opt.fight = '6'; if (!opt.reps) opt.reps = 3;
    const { G, snaps } = collectSnaps(); const jobOf = id => G.HEROES[id].cfg.benchJob;
    const comp = recs => { const j = recs.map(r => jobOf(r.id)); const f = j.filter(x => x === 'frontline').length, dmg = j.filter(x => ['attacker', 'brawler', 'caster'].includes(x)).length, sup = j.filter(x => x === 'support').length;
      return !f ? 'No frontliner' : !dmg ? 'No damage dealer' : sup ? 'Frontliner + damage + support' : 'Frontliner + damage, no support'; };
    const build = (s, kind) => { const c = JSON.parse(JSON.stringify(s)); const order = c.recs.slice().sort((a, b) => b.items.length - a.items.length || a.uid - b.uid);
      const nT2 = kind === 'A' ? 3 : kind === 'B' ? 2 : 1;
      order.forEach((r, i) => { r.tier = i < nT2 ? 2 : 1; if (r.tier === 2 && r.t2 == null) r.t2 = (r.uid + s.seed) % 2; if (r.tier === 1) r.t2 = null; if (kind === 'A' && i > 0) r.items = []; });
      return c; };
    const S = { A: 'A: all tier 2, items on one hero', B: 'B: two tier 2, with items', C: 'C: one tier 2, with items' }; const res = {}; const byComp = {};
    for (const s of snaps) { if (s.recs.length < 3) continue; const cp = comp(s.recs);
      for (const k of ['A', 'B', 'C']) { const v = replayAvg(G, build(s, k)); const o = res[k] = res[k] || { n: 0, w: 0, hp: 0, items: 0 }; o.n++; o.w += v.win; o.hp += v.hpLost; o.items += build(s, k).recs.reduce((a, r) => a + r.items.length, 0);
        const c = byComp[cp] = byComp[cp] || {}; const q = c[k] = c[k] || { n: 0, w: 0 }; q.n++; q.w += v.win; } }
    if (opt.json) return console.log(JSON.stringify({ res, byComp }, null, 1));
    const boss = Object.keys(G.BOSSES).join(', ');
    console.log(`Boss check (${boss}), ${+opt.reps} replays each: ${res.A ? res.A.n : 0} parties the ${opt.bots || 'sensible,engine'} bots brought to the boss, rebuilt three ways.`);
    console.log('Targets (Luke, 26 Nov): A does well; B clears relatively well with a good team; C struggles.\n');
    console.log(table(['Party', 'Parties', 'Win', 'HP lost', 'Items held'], ['A', 'B', 'C'].filter(k => res[k]).map(k => [S[k], res[k].n, pc(res[k].w, res[k].n), pc(res[k].hp, res[k].n), f1(res[k].items / res[k].n)])));
    console.log('\nBy team (win %):\n' + table(['Team', 'Parties', 'A', 'B', 'C'], Object.keys(byComp).sort().map(cp => { const c = byComp[cp]; return [cp, c.A.n, pc(c.A.w, c.A.n), pc(c.B.w, c.B.n), pc(c.C.w, c.C.n)]; })));
  },
  buffs() {
    // What small buffs are worth to each hero: every fight (fight 3 on) the bots walked into, with all items removed (--keep-items to keep them),
    // replayed with one hero given one buff, on the same dice. Lift = win % with the buff minus without.
    if (!opt.fight) opt.fight = '3,4,5,6'; if (!opt.reps) opt.reps = 2;
    const { G, snaps } = collectSnaps(); const only = pos.filter(x => G.HEROES[x]);
    const B = [['Key +1', { kind: 'stat', stat: 'key', v: 1 }], ['Key +2', { kind: 'stat', stat: 'key', v: 2 }], ['Key +3', { kind: 'stat', stat: 'key', v: 3 }],
      ['CON +1', { kind: 'stat', stat: 'CON', v: 1 }], ['CON +2', { kind: 'stat', stat: 'CON', v: 2 }], ['CON +3', { kind: 'stat', stat: 'CON', v: 3 }],
      ['Speed +10%', { kind: 'as', v: 0.1 }], ['Speed +20%', { kind: 'as', v: 0.2 }], ['Speed +30%', { kind: 'as', v: 0.3 }],
      ['Attack +1d4', { kind: 'atkDie', v: 4 }], ['Attack +1d6', { kind: 'atkDie', v: 6 }], ['Attack +1d8', { kind: 'atkDie', v: 8 }], ['Attack +1d10', { kind: 'atkDie', v: 10 }],
      ['Ability +1d4', { kind: 'castDie', v: 4 }], ['Ability +1d6', { kind: 'castDie', v: 6 }], ['Ability +1d8', { kind: 'castDie', v: 8 }], ['Ability +1d10', { kind: 'castDie', v: 10 }]];
    const kinds = opt.only ? String(opt.only).split(',') : null; // --only stat,as,atkDie,castDie
    const H = {}; let n = 0;
    for (const s0 of snaps) {
      const s = JSON.parse(JSON.stringify(s0)); if (!opt['keep-items']) for (const r of s.recs) r.items = []; n++;
      for (const r of s.recs) { if (only.length && !only.includes(r.id)) continue; const h = H[r.id] = H[r.id] || { n: 0, base: 0, b: {} }; const base = replayAvg(G, s).win; h.n++; h.base += base;
        for (const [name, b] of B) if (!kinds || kinds.includes(b.kind)) h.b[name] = (h.b[name] || 0) + replayAvg(G, s, { buff: Object.assign({ uid: r.uid }, b) }).win - base; }
    }
    if (opt.json) return console.log(JSON.stringify(H, null, 1));
    const ids = Object.keys(H).filter(id => H[id].n >= (+opt.min || 8)).sort((a, b) => G.HEROES[a].cfg.benchJob.localeCompare(G.HEROES[b].cfg.benchJob) || G.HEROES[a].name.localeCompare(G.HEROES[b].name));
    console.log(`Buff test (${+opt.reps} replays each): ${n} fights (fights ${opt.fight}) from ${opt.bots || 'sensible,engine'} runs, ${opt['keep-items'] ? 'items kept' : 'all items removed'}.`);
    console.log('Each hero in each fight is replayed with one buff. Numbers = win % points the buff adds for that hero\'s party. Key = the hero\'s key score (stats.key in the config).');
    console.log((cfgHalf(G) ? 'Each score point is worth half a modifier point (abilityScores.modifier "half").' : 'A score only changes its modifier at even numbers (16 -> 17 does nothing, 17 -> 18 is +1), so +1 often reads as 0.') + ' Ability dice add to every hit of the ability.\n');
    const groups = [['Ability scores', B.slice(0, 6)], ['Attack speed and attack dice', B.slice(6, 13)], ['Ability dice', B.slice(13)]];
    for (const [title, cols] of groups) {
      if (kinds && !cols.some(([, b]) => kinds.includes(b.kind))) continue;
      const rows = ids.map(id => { const h = H[id], d = G.HEROES[id]; return [d.name, d.cfg.benchJob, d.key + ' ' + d.cfg.stats[d.key], h.n, pc(h.base, h.n), ...cols.map(([k]) => sg(100 * h.b[k] / h.n))]; });
      const jobs = [...new Set(ids.map(id => G.HEROES[id].cfg.benchJob))].map(j => { const g = ids.filter(id => G.HEROES[id].cfg.benchJob === j); const N = g.reduce((a, id) => a + H[id].n, 0);
        return ['All ' + j + 's', j, '', N, pc(g.reduce((a, id) => a + H[id].base, 0), N), ...cols.map(([k]) => sg(100 * g.reduce((a, id) => a + H[id].b[k], 0) / N))]; });
      const N = ids.reduce((a, id) => a + H[id].n, 0);
      jobs.push(['Everyone', '', '', N, pc(ids.reduce((a, id) => a + H[id].base, 0), N), ...cols.map(([k]) => sg(100 * ids.reduce((a, id) => a + H[id].b[k], 0) / N))]);
      console.log(title + '\n' + table(['Hero', 'Job', 'Key score', 'Fights', 'Win, no buff', ...cols.map(c => c[0])], rows.concat([['', '', '', '', '', ...cols.map(() => '')]], jobs)) + '\n');
    }
  },
  encaudit() {
    // Deep audit of procedurally generated Act 1 encounters: by fight, by template, by map, by enemy/elite, plus Fight 1 starter pass.
    const cfg = buildConfig(opt.edits ? parseEdits(opt.edits, loadConfig()) : null); const G = loadGame(cfg);
    const bots = String(opt.bots || 'sensible,engine').split(','); const N = +opt.n || 200; const seed0 = +opt.seed || 30000;
    const byFight = {}, byTmpl = {}, byMap = {}, byEnemy = {};
    const addRec = (map, k, f, enc) => {
      const o = map[k] = map[k] || { n: 0, w: 0, hp: 0, t: [], bud: 0, cnt: 0, fight: f.fight, name: enc.templateName || enc.name, mapName: enc.mapName || enc.name, biome: enc.biome || '', fights: {} };
      o.n++; if (f.result === 'win') { o.w++; o.t.push(f.t); }
      o.hp += f.hpLostPct; o.bud += enc.budget || 0; o.cnt += (enc.enemies || []).length;
      o.fights[f.fight] = (o.fights[f.fight] || 0) + 1;
    };
    for (const b of bots) {
      for (let i = 0; i < N; i++) {
        const { fights } = G.policyRun(seed0 + i, b);
        for (const f of fights) {
          const enc = f.snap.enc;
          addRec(byFight, f.fight, f, enc);
          const tk = `${f.fight}:${enc.templateId || enc.id}`;
          addRec(byTmpl, tk, f, enc);
          const mk = enc.mapId || enc.id;
          addRec(byMap, mk, f, enc);
          if (f.fight >= 1 && f.fight <= 4) {
            const seen = new Set((enc.enemies || []).map(e => e.id));
            for (const eid of seen) addRec(byEnemy, `${f.fight}:${eid}`, f, enc);
          }
        }
      }
    }
    // Fight 1 solo starter check across all heroes
    const f1Reps = +opt.f1reps || 12;
    const f1Hero = {};
    for (const hid of Object.keys(G.HEROES)) {
      let w = 0, hp = 0;
      for (let j = 0; j < f1Reps; j++) {
        const run = G.newRun(90000 + j * 97 + hid.charCodeAt(0));
        G.addHero(run, hid, { spent: 0 });
        const F = G.startRunFight(run, { headless: true }); while (!F.over) G.stepFight(F);
        const h = F.units.find(u => u.side === 'H' && !u.summon);
        if (F.result === 'win') w++;
        hp += h ? 1 - Math.max(0, h.hp) / h.maxHp : 1;
      }
      f1Hero[hid] = { n: f1Reps, w, hp };
    }
    if (opt.json) return console.log(JSON.stringify({ byFight, byTmpl, byMap, byEnemy, f1Hero }, null, 1));
    const med = a => { if (!a.length) return '-'; const s = a.slice().sort((x, y) => x - y); return f0(s[Math.floor((s.length - 1) * 0.5)]) + 's'; };
    const fAvg = {}; for (const k in byFight) fAvg[k] = byFight[k].w / byFight[k].n;
    console.log(`Encounter audit: ${N} runs × [${bots.join(', ')}] (seed ${seed0}..${seed0 + N - 1}).`);
    console.log('Flag "SPIKE" = >=10 pts harder than fight avg; "SOFT" = >=10 pts easier than fight avg.\n');

    const fRows = Object.keys(byFight).map(Number).sort((a, b) => a - b).map(fi => {
      const o = byFight[fi];
      return [fi === 5 ? 'Boss' : 'F' + (fi + 1), o.n, o.bud ? f1(o.bud / o.n) : '-', f1(o.cnt / o.n), pc(o.w, o.n), pc(o.hp, o.n), med(o.t)];
    });
    console.log('By Fight\n' + table(['Fight', 'Played', 'Avg Budget', 'Avg Foes', 'Win', 'HP Lost', 'Med Len'], fRows) + '\n');

    const tRows = Object.keys(byTmpl).sort((a, b) => {
      const oa = byTmpl[a], ob = byTmpl[b];
      return oa.fight - ob.fight || (oa.w / oa.n) - (ob.w / ob.n);
    }).filter(k => byTmpl[k].fight < 5).map(k => {
      const o = byTmpl[k]; const d = 100 * (o.w / o.n - fAvg[o.fight]);
      const fl = d <= -10 ? 'SPIKE' : d >= 10 ? 'SOFT' : '';
      return ['F' + (o.fight + 1), o.name, o.n, f1(o.bud / o.n), f1(o.cnt / o.n), pc(o.w, o.n), sg(d), pc(o.hp, o.n), med(o.t), fl];
    });
    console.log('By Template (F1–F5)\n' + table(['Fight', 'Template', 'Played', 'Budget', 'Foes', 'Win', 'vs Fight', 'HP Lost', 'Med Len', 'Flag'], tRows) + '\n');

    const mRows = Object.keys(byMap).sort((a, b) => (byMap[a].w / byMap[a].n) - (byMap[b].w / byMap[b].n)).map(mk => {
      const o = byMap[mk];
      let exp = 0; for (const fi in o.fights) exp += o.fights[fi] * fAvg[fi];
      const d = 100 * (o.w - exp) / o.n;
      const fl = Math.abs(d) >= 8 ? (d < 0 ? 'HARD MAP' : 'EASY MAP') : '';
      return [o.mapName, o.biome || '-', o.n, pc(o.w, o.n), pc(exp, o.n), sg(d), pc(o.hp, o.n), med(o.t), fl];
    });
    console.log('By Map (vs fight-weighted expected win %)\n' + table(['Map', 'Biome', 'Played', 'Win', 'Expected', 'Delta', 'HP Lost', 'Med Len', 'Flag'], mRows) + '\n');

    const eRows = Object.keys(byEnemy).sort((a, b) => {
      const [fa, ea] = a.split(':'), [fb, eb] = b.split(':');
      return (+fa - +fb) || (byEnemy[a].w / byEnemy[a].n) - (byEnemy[b].w / byEnemy[b].n);
    }).filter(k => byEnemy[k].n >= 15).map(k => {
      const [fi, eid] = k.split(':'); const o = byEnemy[k];
      const d = 100 * (o.w / o.n - fAvg[fi]);
      const cost = cfg.maps && cfg.maps.enemyPool[eid] ? cfg.maps.enemyPool[eid].cost : '-';
      const fl = d <= -10 ? 'SPIKE' : d >= 10 ? 'SOFT' : '';
      return ['F' + (+fi + 1), G.ENEMIES[eid] ? G.ENEMIES[eid].name : eid, cost, o.n, pc(o.w, o.n), sg(d), pc(o.hp, o.n), fl];
    });
    console.log('By Enemy Presence (F2–F5, n>=15)\n' + table(['Fight', 'Enemy', 'Cost', 'Present', 'Win', 'vs Fight', 'HP Lost', 'Flag'], eRows) + '\n');

    const badF1 = Object.keys(f1Hero).filter(id => f1Hero[id].w < f1Hero[id].n).sort((a, b) => f1Hero[a].w - f1Hero[b].w);
    const f1TotW = Object.values(f1Hero).reduce((a, x) => a + x.w, 0);
    const f1TotN = Object.values(f1Hero).reduce((a, x) => a + x.n, 0);
    console.log(`Fight 1 Solo Starter Check (${Object.keys(f1Hero).length} heroes × ${f1Reps} seeds): ${pc(f1TotW, f1TotN)} overall.`);
    if (badF1.length) {
      console.log(table(['Hero', 'Job', 'Win', 'HP Lost'], badF1.map(id => [G.HEROES[id].name, G.HEROES[id].cfg.benchJob, pc(f1Hero[id].w, f1Hero[id].n), pc(f1Hero[id].hp, f1Hero[id].n)])));
    } else console.log('All starter heroes cleared Fight 1 100%!');
  },
  act2() {
    // Whole Act 2 runs (White Plume Mountain -> Blackrazor) seeded from Act 1 winners!
    // frozen = enters Act 2 with its Nezznar-winning party and buys nothing (target 0%, dies F2-3)
    // sensible / engine = play Rousing + Act 2 with T2->T3 Class Boons, Legendary items, item replacement & 4-slot Homebrew bar
    const cfg = buildConfig(opt.edits ? parseEdits(opt.edits, loadConfig()) : null); const G = loadGame(cfg);
    const bots = pos.length ? pos : ['frozen', 'sensible', 'engine'];
    const N = +opt.n || 120; const seed0 = +opt.seed || 20000;
    const labels = { frozen: 'Act 1 frozen', sensible: 'Buys sensibly', engine: 'Builds engine' };
    const out = {};
    for (const b of bots) {
      const a1Bot = b === 'engine' ? 'engine' : 'sensible';
      let a1W = 0, a2W = 0, free2 = 0, hp = 0, hpN = 0, pSz = 0, t3F5 = 0, hbF5 = 0, itF5 = 0, nF5 = 0, exitGold = 0;
      const att = [0, 0, 0, 0, 0, 0], won = [0, 0, 0, 0, 0, 0], ends = {}, endIdx = [];
      let s = 0, entered = 0;
      while (entered < N && s < N * 4) {
        const seed = seed0 + s++;
        const a1 = G.policyRun(seed, a1Bot);
        if (!a1.run.won) continue;
        a1W++; entered++;
        const { run, fights } = G.runAct2From(a1.run, seed, b);
        if (run.won) { a2W++; exitGold += run.gold; }
        if (run.act2FreeLossUsed) free2++;
        const last = fights[fights.length - 1];
        const k = run.won ? 'W' : (last.fight === 5 ? 'B' : String(last.fight + 1));
        ends[k] = (ends[k] || 0) + 1;
        endIdx.push(run.won ? 7 : last.fight + 1);
        let seenF5 = false;
        for (const f of fights) {
          att[f.fight]++; if (f.result === 'win') won[f.fight]++;
          if (f.fight <= 4) { hp += f.hpLostPct; hpN++; }
          if (f.fight === 4 && !seenF5) { seenF5 = true; pSz += f.partySize; t3F5 += f.t3; hbF5 += f.hbs; itF5 += f.items; nF5++; }
        }
      }
      endIdx.sort((a, c) => a - c); const med = endIdx[Math.floor((endIdx.length - 1) / 2)] || 1;
      const order = ['1', '2', '3', '4', '5', 'B', 'W'];
      out[b] = {
        entered, act1Rate: 100 * a1W / s, clear: 100 * a2W / entered, cumClear: 100 * a2W / s,
        freeLoss: 100 * free2 / entered,
        ends: order.filter(k => ends[k]).map(k => k + ':' + ends[k]).join(' '),
        medianEnd: med === 7 ? 'cleared' : med === 6 ? 'boss' : 'fight ' + med,
        win: att.map((a, i) => a ? 100 * won[i] / a : null),
        hpLost: hpN ? 100 * hp / hpN : 0,
        partyF5: nF5 ? pSz / nF5 : NaN, t3F5: nF5 ? t3F5 / nF5 : NaN, hbF5: nF5 ? hbF5 / nF5 : NaN, itF5: nF5 ? itF5 / nF5 : NaN,
        exitGold: a2W ? exitGold / a2W : NaN,
      };
    }
    if (opt.json) return console.log(JSON.stringify(out, null, 1));
    console.log(`Act 2 (White Plume Mountain -> Blackrazor): ${N} Act-1-winning parties per bot (seeds ${seed0}+).`);
    console.log('Conditional clear = % of Act 2 entrants that beat Blackrazor. Targets: frozen 0% (F2-3), sensible ~52-58%, engine ~63-70%.\n');
    const rows = bots.map(b => {
      const r = out[b];
      return [labels[b] || b, f0(r.clear) + '%', f0(r.cumClear) + '%', r.medianEnd, r.ends,
        ...r.win.map(w => w == null ? '-' : f0(w) + '%'),
        f0(r.hpLost) + '%', isNaN(r.partyF5) ? '-' : f1(r.partyF5), isNaN(r.t3F5) ? '-' : f1(r.t3F5), isNaN(r.hbF5) ? '-' : f1(r.hbF5), isNaN(r.exitGold) ? '-' : f0(r.exitGold) + 'g'];
    });
    console.log(table(['Bot', 'Act2 Win', 'A1+A2', 'Med End', 'Ends', 'F1', 'F2', 'F3', 'F4', 'F5', 'Blackrazor', 'HP Lost', 'Sz@F5', 'T3@F5', 'HB@F5', 'ExitGold'], rows));
  },
  bosscheck2() {
    // Act 2 Boss (Blackrazor) as the Act 3 gate: rebuild real Act 2 boss parties into A / B / C tiers.
    //   A: 4 heroes, 2+ T3 with Class Boons + Homebrews + items
    //   B: 4 heroes, 1 T3 with Class Boon + Homebrews + items
    //   C: Act 1 exit party (3 heroes at T2, 0 T3, 0 Homebrews)
    const cfg = buildConfig(opt.edits ? parseEdits(opt.edits, loadConfig()) : null); const G = loadGame(cfg);
    const N = +opt.n || 80; const seed0 = +opt.seed || 25000; const reps = +opt.reps || 3;
    const snaps = []; let s = 0;
    while (snaps.length < N && s < N * 5) {
      const seed = seed0 + s++;
      const a1 = G.policyRun(seed, s % 2 === 0 ? 'engine' : 'sensible');
      if (!a1.run.won) continue;
      const a2 = G.runAct2From(a1.run, seed, s % 2 === 0 ? 'engine' : 'sensible');
      const bf = a2.fights.find(f => f.fight === 5);
      if (bf && bf.snap.recs.length >= 3) snaps.push(bf.snap);
    }
    const build = (snap, kind) => {
      const c = JSON.parse(JSON.stringify(snap));
      const order = c.recs.slice().sort((a, b) => b.tier - a.tier || b.items.length - a.items.length);
      if (kind === 'C') {
        c.recs = order.slice(0, 3);
        c.recs.forEach(r => { r.tier = 2; r.t3 = null; if (r.t2 == null) r.t2 = 0; });
        c.homebrews = [];
      } else if (kind === 'T') {
        c.recs = order.slice(0, 3);
        c.recs.forEach(r => { r.tier = 3; if (!r.t3) r.t3 = G.chooseClassBoon(r, 'sensible'); if (r.t2 == null) r.t2 = 0; });
      } else {
        const nT3 = kind === 'A' ? 3 : 1;
        order.forEach((r, i) => {
          if (i < nT3) { r.tier = 3; if (!r.t3) r.t3 = G.chooseClassBoon(r, 'sensible'); }
          else { r.tier = 2; r.t3 = null; }
          if (r.t2 == null) r.t2 = 0;
        });
      }
      return c;
    };
    const S = { A: 'A: 4 heroes, 3 T3 + Boons + HB', B: 'B: 4 heroes, 1 T3 + Boons + HB', T: 'T: 3-Tall (3x T3 + Boons + HB)', C: 'C: Act 1 party (3x T2, 0 T3, 0 HB)' };
    const res = {};
    for (const sn of snaps) {
      for (const k of ['A', 'B', 'T', 'C']) {
        const modSnap = build(sn, k);
        let w = 0, hp = 0;
        for (let j = 0; j < reps; j++) {
          const v = G.replayAct2Fight(Object.assign({}, modSnap, { seed: sn.seed + j * 7919 }));
          w += v.win; hp += v.hpLost;
        }
        const o = res[k] = res[k] || { n: 0, w: 0, hp: 0 };
        o.n++; o.w += w / reps; o.hp += hp / reps;
      }
    }
    if (opt.json) return console.log(JSON.stringify(res, null, 1));
    console.log(`Act 2 Boss Check (Blackrazor, ${reps} replays each, ${snaps.length} real Act 2 parties):`);
    console.log('Targets: A ~80-85%, B ~65-75%, T (3-Tall) viable ~60%+, C (Act 1 party) struggles (<20%).\n');
    console.log(table(['Party', 'Parties', 'Win', 'HP Lost'], ['A', 'B', 'T', 'C'].filter(k => res[k]).map(k => [S[k], res[k].n, pc(res[k].w, res[k].n), pc(res[k].hp, res[k].n)])));
  },
  homebrewoff() {
    // Replay Act 2 bot fights removing 1 Homebrew at a time (and all Homebrews) to measure real lift per rule.
    const cfg = buildConfig(opt.edits ? parseEdits(opt.edits, loadConfig()) : null); const G = loadGame(cfg);
    const N = +opt.n || 80; const seed0 = +opt.seed || 26000; const reps = +opt.reps || 2;
    const snaps = []; let s = 0, got = 0;
    while (got < N && s < N * 4) {
      const seed = seed0 + s++;
      const mode = got % 2 === 0 ? 'engine' : 'sensible';
      const a1 = G.policyRun(seed, mode);
      if (!a1.run.won) continue;
      got++;
      const a2 = G.runAct2From(a1.run, seed, mode);
      for (const f of a2.fights) if (f.snap.homebrews && f.snap.homebrews.length) snaps.push(f.snap);
    }
    const avg = (sn, mod) => { let w = 0; for (let j = 0; j < reps; j++) w += G.replayAct2Fight(Object.assign({}, sn, { seed: sn.seed + j * 7919 }), mod).win; return w / reps; };
    const byHb = {}; let totBase = 0, totOff = 0;
    for (const sn of snaps) {
      const base = avg(sn); const none = avg(sn, { noHomebrews: true });
      totBase += base; totOff += none;
      for (const h of sn.homebrews) {
        const drop = avg(sn, { dropHomebrew: h.id });
        const o = byHb[h.id] = byHb[h.id] || { n: 0, base: 0, drop: 0 };
        o.n++; o.base += base; o.drop += drop;
      }
    }
    if (opt.json) return console.log(JSON.stringify({ n: snaps.length, base: totBase / snaps.length, noHb: totOff / snaps.length, byHb }, null, 1));
    console.log(`Homebrew-off (${reps} replays, ${snaps.length} Act 2 fights with >=1 Homebrew): Full ${pc(totBase, snaps.length)} -> No Homebrews ${pc(totOff, snaps.length)} (${sg(100 * (totBase - totOff) / snaps.length)} pts)\n`);
    const rows = Object.keys(byHb).sort((a, b) => (byHb[b].base - byHb[b].drop) / byHb[b].n - (byHb[a].base - byHb[a].drop) / byHb[a].n).map(id => {
      const o = byHb[id], def = G.HOMEBREWS[id];
      return [def ? def.name : id, def ? def.cat : '-', def ? def.rar : '-', o.n, pc(o.base, o.n), pc(o.drop, o.n), sg(100 * (o.base - o.drop) / o.n)];
    });
    console.log(table(['Homebrew', 'Cat', 'Rar', 'Fights', 'With', 'Without', 'Lift'], rows));
  },
  boonoff() {
    // Replay Act 2 bot fights with T3 Class Boons turned off (all boons + per boon) to verify Class Boon impact.
    const cfg = buildConfig(opt.edits ? parseEdits(opt.edits, loadConfig()) : null); const G = loadGame(cfg);
    const N = +opt.n || 80; const seed0 = +opt.seed || 27000; const reps = +opt.reps || 2;
    const snaps = []; let s = 0, got = 0;
    while (got < N && s < N * 4) {
      const seed = seed0 + s++;
      const mode = got % 2 === 0 ? 'engine' : 'sensible';
      const a1 = G.policyRun(seed, mode);
      if (!a1.run.won) continue;
      got++;
      const a2 = G.runAct2From(a1.run, seed, mode);
      for (const f of a2.fights) if (f.snap.recs.some(r => r.tier >= 3 && r.t3)) snaps.push(f.snap);
    }
    const avg = (sn, mod) => { let w = 0; for (let j = 0; j < reps; j++) w += G.replayAct2Fight(Object.assign({}, sn, { seed: sn.seed + j * 7919 }), mod).win; return w / reps; };
    const byBoon = {}; let totBase = 0, totOff = 0;
    for (const sn of snaps) {
      const base = avg(sn); const none = avg(sn, { noBoons: true });
      totBase += base; totOff += none;
      for (const r of sn.recs) {
        if (r.tier < 3 || !r.t3) continue;
        const drop = avg(sn, { dropBoonUid: r.uid });
        const o = byBoon[r.t3] = byBoon[r.t3] || { n: 0, base: 0, drop: 0 };
        o.n++; o.base += base; o.drop += drop;
      }
    }
    if (opt.json) return console.log(JSON.stringify({ n: snaps.length, base: totBase / snaps.length, noBoons: totOff / snaps.length, byBoon }, null, 1));
    console.log(`Class Boon-off (${reps} replays, ${snaps.length} Act 2 fights with >=1 T3 Boon): Full ${pc(totBase, snaps.length)} -> No Boons ${pc(totOff, snaps.length)} (${sg(100 * (totBase - totOff) / snaps.length)} pts)\n`);
    const rows = Object.keys(byBoon).sort((a, b) => (byBoon[b].base - byBoon[b].drop) / byBoon[b].n - (byBoon[a].base - byBoon[a].drop) / byBoon[a].n).map(id => {
      const o = byBoon[id], def = G.CLASS_BOONS[id];
      return [def ? def.name : id, def ? def.cls : '-', o.n, pc(o.base, o.n), pc(o.drop, o.n), sg(100 * (o.base - o.drop) / o.n)];
    });
    console.log(table(['Class Boon', 'Class', 'Fights', 'With', 'Without', 'Lift'], rows));
  },
  encaudit2() {
    // Deep audit of Act 2 White Plume encounters: by fight, template, map, and enemy presence.
    const cfg = buildConfig(opt.edits ? parseEdits(opt.edits, loadConfig()) : null); const G = loadGame(cfg);
    const N = +opt.n || 120; const seed0 = +opt.seed || 28000;
    const byFight = {}, byTmpl = {}, byMap = {};
    const addRec = (map, k, f, enc) => {
      const o = map[k] = map[k] || { n: 0, w: 0, hp: 0, t: [], bud: 0, cnt: 0, fight: f.fight, name: enc.templateName || enc.name, mapName: enc.mapName || enc.name, fights: {} };
      o.n++; if (f.result === 'win') { o.w++; o.t.push(f.t); }
      o.hp += f.hpLostPct; o.bud += enc.budget || 0; o.cnt += (enc.enemies || []).length;
      o.fights[f.fight] = (o.fights[f.fight] || 0) + 1;
    };
    for (const mode of ['sensible', 'engine']) {
      let got = 0, s = 0;
      while (got < N && s < N * 4) {
        const seed = seed0 + s++;
        const a1 = G.policyRun(seed, mode);
        if (!a1.run.won) continue;
        got++;
        const a2 = G.runAct2From(a1.run, seed, mode);
        for (const f of a2.fights) {
          const enc = f.snap.enc;
          addRec(byFight, f.fight, f, enc);
          addRec(byTmpl, `${f.fight}:${enc.templateId || enc.id}`, f, enc);
          addRec(byMap, enc.mapId || enc.id, f, enc);
        }
      }
    }
    const med = a => { if (!a.length) return '-'; const s = a.slice().sort((x, y) => x - y); return f0(s[Math.floor((s.length - 1) * 0.5)]) + 's'; };
    const fAvg = {}; for (const k in byFight) fAvg[k] = byFight[k].w / byFight[k].n;
    console.log(`Act 2 Encounter Audit (${N} runs × [sensible, engine]):\n`);
    console.log('By Fight\n' + table(['Fight', 'Played', 'Budget', 'Foes', 'Win', 'HP Lost', 'Med Len'], Object.keys(byFight).map(Number).sort((a, b) => a - b).map(fi => {
      const o = byFight[fi]; return [fi === 5 ? 'Blackrazor' : 'F' + (fi + 1), o.n, o.bud ? f1(o.bud / o.n) : '-', f1(o.cnt / o.n), pc(o.w, o.n), pc(o.hp, o.n), med(o.t)];
    })) + '\n');
    console.log('By Template (F1-F5)\n' + table(['Fight', 'Template', 'Played', 'Budget', 'Win', 'vs Fight', 'HP Lost', 'Med Len', 'Flag'], Object.keys(byTmpl).filter(k => byTmpl[k].fight < 5).sort((a, b) => byTmpl[a].fight - byTmpl[b].fight || byTmpl[a].w / byTmpl[a].n - byTmpl[b].w / byTmpl[b].n).map(k => {
      const o = byTmpl[k]; const d = 100 * (o.w / o.n - fAvg[o.fight]);
      return ['F' + (o.fight + 1), o.name, o.n, f1(o.bud / o.n), pc(o.w, o.n), sg(d), pc(o.hp, o.n), med(o.t), d <= -10 ? 'SPIKE' : d >= 10 ? 'SOFT' : ''];
    })) + '\n');
    console.log('By Map\n' + table(['Map', 'Played', 'Win', 'Expected', 'Delta', 'HP Lost', 'Med Len'], Object.keys(byMap).sort((a, b) => byMap[a].w / byMap[a].n - byMap[b].w / byMap[b].n).map(mk => {
      const o = byMap[mk]; let exp = 0; for (const fi in o.fights) exp += o.fights[fi] * fAvg[fi];
      return [o.mapName, o.n, pc(o.w, o.n), pc(exp, o.n), sg(100 * (o.w - exp) / o.n), pc(o.hp, o.n), med(o.t)];
    })));
  },
  act3() {
    // Whole Act 3 runs (The Hells -> Orcus) seeded from Act 2 (Blackrazor) winners!
    // frozen = enters Act 3 with its Blackrazor-winning party and buys nothing (target 0%, dies F2-3)
    // sensible / engine = play Rousing 2 (Slot 5 = 75g) + Act 3 with T3->T4 Epic Boons, Legendaries & Devil's Bargains
    const cfg = buildConfig(opt.edits ? parseEdits(opt.edits, loadConfig()) : null); const G = loadGame(cfg);
    const bots = pos.length ? pos : ['frozen', 'sensible', 'engine'];
    const N = +opt.n || 100; const seed0 = +opt.seed || 20000;
    const labels = { frozen: 'Act 2 frozen', sensible: 'Buys sensibly', engine: 'Builds engine' };
    const out = {};
    const a2Cache = {};
    const getEntrants = prevBot => {
      if (a2Cache[prevBot]) return a2Cache[prevBot];
      const list = []; let s = 0;
      while (list.length < N && s < N * 12) {
        const seed = seed0 + s++;
        const a1 = G.policyRun(seed, prevBot);
        if (!a1.run.won) continue;
        const a2 = G.runAct2From(a1.run, seed, prevBot);
        if (!a2.run.won) continue;
        list.push({ seed, run: a2.run });
      }
      return (a2Cache[prevBot] = { list, attempts: s });
    };
    for (const b of bots) {
      const prevBot = (opt['same-entry'] || b !== 'engine') ? 'sensible' : 'engine';
      const { list: entrants, attempts: s } = getEntrants(prevBot);
      const entered = entrants.length;
      let a3W = 0, free3 = 0, hp = 0, hpN = 0, pSz = 0, t4F5 = 0, hbF5 = 0, itF5 = 0, nF5 = 0, exitGold = 0, bought5 = 0;
      const att = [0, 0, 0, 0, 0, 0], won = [0, 0, 0, 0, 0, 0], ends = {}, endIdx = [];
      for (const ent of entrants) {
        const { run, fights } = G.runAct3From(ent.run, ent.seed, b);
        if (run.won) { a3W++; exitGold += run.gold; }
        if (run.boardMax >= 5) bought5++;
        if (run.act3FreeLossUsed) free3++;
        const last = fights[fights.length - 1];
        const k = run.won ? 'W' : (last.fight === 5 ? 'B' : String(last.fight + 1));
        ends[k] = (ends[k] || 0) + 1;
        endIdx.push(run.won ? 7 : last.fight + 1);
        let seenF5 = false;
        for (const f of fights) {
          att[f.fight]++; if (f.result === 'win') won[f.fight]++;
          if (f.fight <= 4) { hp += f.hpLostPct; hpN++; }
          if (f.fight === 4 && !seenF5) { seenF5 = true; pSz += f.partySize; t4F5 += f.t4; hbF5 += f.hbs; itF5 += f.items; nF5++; }
        }
      }
      endIdx.sort((a, c) => a - c); const med = endIdx[Math.floor((endIdx.length - 1) / 2)] || 1;
      const order = ['1', '2', '3', '4', '5', 'B', 'W'];
      out[b] = {
        entered, clear: 100 * a3W / entered, cumClear: 100 * a3W / s,
        freeLoss: 100 * free3 / entered, slot5Pct: 100 * bought5 / entered,
        ends: order.filter(k => ends[k]).map(k => k + ':' + ends[k]).join(' '),
        medianEnd: med === 7 ? 'cleared' : med === 6 ? 'boss' : 'fight ' + med,
        win: att.map((a, i) => a ? 100 * won[i] / a : null),
        hpLost: hpN ? 100 * hp / hpN : 0,
        partyF5: nF5 ? pSz / nF5 : NaN, t4F5: nF5 ? t4F5 / nF5 : NaN, hbF5: nF5 ? hbF5 / nF5 : NaN, itF5: nF5 ? itF5 / nF5 : NaN,
        exitGold: a3W ? exitGold / a3W : NaN,
      };
    }
    if (opt.json) return console.log(JSON.stringify(out, null, 1));
    console.log(`Act 3 (The Hells -> Orcus): ${N} Act-2-winning parties per bot (seeds ${seed0}+).`);
    console.log('Conditional clear = % of Act 3 entrants that beat Orcus. Targets: frozen 0% (F2-3), sensible ~52-58%, engine ~60-68%.\n');
    const rows = bots.map(b => {
      const r = out[b];
      return [labels[b] || b, f0(r.clear) + '%', f1(r.cumClear) + '%', r.medianEnd, r.ends,
        ...r.win.map(w => w == null ? '-' : f0(w) + '%'),
        f0(r.hpLost) + '%', isNaN(r.partyF5) ? '-' : f1(r.partyF5), isNaN(r.t4F5) ? '-' : f1(r.t4F5), isNaN(r.hbF5) ? '-' : f1(r.hbF5), f0(r.slot5Pct) + '%'];
    });
    console.log(table(['Bot', 'Act3 Win', 'A1+2+3', 'Med End', 'Ends', 'F1', 'F2', 'F3', 'F4', 'F5', 'Orcus', 'HP Lost', 'Sz@F5', 'T4@F5', 'HB@F5', 'Slot5'], rows));
  },
  bosscheck3() {
    // Act 3 Boss (Orcus, Prince of Undeath) check: rebuild real Act 3 boss parties into A / B / T4 / C tiers.
    //   A: 5 heroes, 3 T4 + Epic Boons + Class Boons + HB
    //   B: 5 heroes, 1 T4 + Epic Boon + Class Boons + HB
    //   T4: 4-Tall (4 heroes, all 4 at T4 + Epic Boons + HB)
    //   C: Act 2 exit party (4 heroes at T3, 0 T4)
    const cfg = buildConfig(opt.edits ? parseEdits(opt.edits, loadConfig()) : null); const G = loadGame(cfg);
    const N = +opt.n || 60; const seed0 = +opt.seed || 35000; const reps = +opt.reps || 3;
    const snaps = []; let s = 0;
    while (snaps.length < N && s < N * 16) {
      const seed = seed0 + s++;
      const mode = s % 2 === 0 ? 'engine' : 'sensible';
      const a1 = G.policyRun(seed, mode); if (!a1.run.won) continue;
      const a2 = G.runAct2From(a1.run, seed, mode); if (!a2.run.won) continue;
      const a3 = G.runAct3From(a2.run, seed, mode);
      const bf = a3.fights.find(f => f.fight === 5);
      if (bf && bf.snap.recs.length >= 5) snaps.push(bf.snap);
    }
    const build = (snap, kind) => {
      const c = JSON.parse(JSON.stringify(snap));
      const order = c.recs.slice().sort((a, b) => b.tier - a.tier || b.items.length - a.items.length);
      if (kind === 'C') {
        c.recs = order.slice(0, 4);
        c.recs.forEach(r => { r.tier = 3; r.t4 = null; if (!r.t3) r.t3 = G.chooseClassBoon(r, 'sensible'); if (r.t2 == null) r.t2 = 0; });
      } else if (kind === 'T4') {
        c.recs = order.slice(0, 4);
        c.recs.forEach(r => { r.tier = 4; if (!r.t3) r.t3 = G.chooseClassBoon(r, 'sensible'); if (!r.t4) r.t4 = G.chooseEpicBoon(r, 'sensible'); if (r.t2 == null) r.t2 = 0; });
      } else {
        const nT4 = kind === 'A' ? 3 : 1;
        order.forEach((r, i) => {
          if (r.t2 == null) r.t2 = 0;
          if (!r.t3) r.t3 = G.chooseClassBoon(r, 'sensible');
          if (i < nT4) { r.tier = 4; if (!r.t4) r.t4 = G.chooseEpicBoon(r, 'sensible'); }
          else { r.tier = 3; r.t4 = null; }
        });
      }
      return c;
    };
    const S = {
      A: 'A: 5 heroes, 3 T4 + Epic Boons + HB',
      B: 'B: 5 heroes, 1 T4 + Epic Boon + HB',
      T4: 'T4: 4-Tall (4x T4 + Epic Boons + HB)',
      C: 'C: Act 2 party (4x T3, 0 T4)',
    };
    const res = {};
    for (const sn of snaps) {
      for (const k of ['A', 'B', 'T4', 'C']) {
        const modSnap = build(sn, k);
        let w = 0, hp = 0;
        for (let j = 0; j < reps; j++) {
          const v = G.replayAct3Fight(Object.assign({}, modSnap, { seed: sn.seed + j * 7919 }));
          w += v.win; hp += v.hpLost;
        }
        const o = res[k] = res[k] || { n: 0, w: 0, hp: 0 };
        o.n++; o.w += w / reps; o.hp += hp / reps;
      }
    }
    if (opt.json) return console.log(JSON.stringify(res, null, 1));
    console.log(`Act 3 Boss Check (Orcus, ${reps} replays each, ${snaps.length} real Act 3 parties):`);
    console.log('Targets: A ~85-95%, B ~65-75%, T4 (4-Tall) viable ~60-75%, C (Act 2 party) struggles (<15%).\n');
    console.log(table(['Party', 'Parties', 'Win', 'HP Lost'], ['A', 'B', 'T4', 'C'].filter(k => res[k]).map(k => [S[k], res[k].n, pc(res[k].w, res[k].n), pc(res[k].hp, res[k].n)])));
  },
  epicboonoff() {
    // Replay Act 3 bot fights with Tier 4 Epic Boons turned off (all Epic Boons + per Epic Boon).
    const cfg = buildConfig(opt.edits ? parseEdits(opt.edits, loadConfig()) : null); const G = loadGame(cfg);
    const N = +opt.n || 60; const seed0 = +opt.seed || 36000; const reps = +opt.reps || 2;
    const snaps = []; let s = 0, got = 0;
    while (got < N && s < N * 12) {
      const seed = seed0 + s++;
      const mode = got % 2 === 0 ? 'engine' : 'sensible';
      const a1 = G.policyRun(seed, mode); if (!a1.run.won) continue;
      const a2 = G.runAct2From(a1.run, seed, mode); if (!a2.run.won) continue;
      got++;
      const a3 = G.runAct3From(a2.run, seed, mode);
      for (const f of a3.fights) if (f.snap.recs.some(r => r.tier >= 4 && r.t4)) snaps.push(f.snap);
    }
    const avg = (sn, mod) => { let w = 0; for (let j = 0; j < reps; j++) w += G.replayAct3Fight(Object.assign({}, sn, { seed: sn.seed + j * 7919 }), mod).win; return w / reps; };
    const byEb = {}; let totBase = 0, totOff = 0;
    for (const sn of snaps) {
      const base = avg(sn); const none = avg(sn, { noEpicBoons: true });
      totBase += base; totOff += none;
      for (const r of sn.recs) {
        if (r.tier < 4 || !r.t4) continue;
        const drop = avg(sn, { dropEpicBoonUid: r.uid });
        const o = byEb[r.t4] = byEb[r.t4] || { n: 0, base: 0, drop: 0 };
        o.n++; o.base += base; o.drop += drop;
      }
    }
    if (opt.json) return console.log(JSON.stringify({ n: snaps.length, base: totBase / snaps.length, noEb: totOff / snaps.length, byEb }, null, 1));
    console.log(`Epic Boon-off (${reps} replays, ${snaps.length} Act 3 fights with >=1 T4 Epic Boon): Full ${pc(totBase, snaps.length)} -> No Epic Boons ${pc(totOff, snaps.length)} (${sg(100 * (totBase - totOff) / snaps.length)} pts)\n`);
    const rows = Object.keys(byEb).sort((a, b) => (byEb[b].base - byEb[b].drop) / byEb[b].n - (byEb[a].base - byEb[a].drop) / byEb[a].n).map(id => {
      const o = byEb[id], def = G.EPIC_BOONS[id];
      return [def ? def.name : id, o.n, pc(o.base, o.n), pc(o.drop, o.n), sg(100 * (o.base - o.drop) / o.n)];
    });
    console.log(table(['Epic Boon', 'Fights', 'With', 'Without', 'Lift'], rows));
  },
  encaudit3() {
    // Deep audit of Act 3 (The Hells) encounters: by fight, template, and map.
    const cfg = buildConfig(opt.edits ? parseEdits(opt.edits, loadConfig()) : null); const G = loadGame(cfg);
    const N = +opt.n || 80; const seed0 = +opt.seed || 38000;
    const byFight = {}, byTmpl = {}, byMap = {};
    const addRec = (map, k, f, enc) => {
      const o = map[k] = map[k] || { n: 0, w: 0, hp: 0, t: [], bud: 0, cnt: 0, fight: f.fight, name: enc.templateName || enc.name, mapName: enc.mapName || enc.name, fights: {} };
      o.n++; if (f.result === 'win') { o.w++; o.t.push(f.t); }
      o.hp += f.hpLostPct; o.bud += enc.budget || 0; o.cnt += (enc.enemies || []).length;
      o.fights[f.fight] = (o.fights[f.fight] || 0) + 1;
    };
    for (const mode of ['sensible', 'engine']) {
      let got = 0, s = 0;
      while (got < N && s < N * 12) {
        const seed = seed0 + s++;
        const a1 = G.policyRun(seed, mode); if (!a1.run.won) continue;
        const a2 = G.runAct2From(a1.run, seed, mode); if (!a2.run.won) continue;
        got++;
        const a3 = G.runAct3From(a2.run, seed, mode);
        for (const f of a3.fights) {
          const enc = f.snap.enc;
          addRec(byFight, f.fight, f, enc);
          addRec(byTmpl, `${f.fight}:${enc.templateId || enc.id}`, f, enc);
          addRec(byMap, enc.mapId || enc.id, f, enc);
        }
      }
    }
    const med = a => { if (!a.length) return '-'; const s = a.slice().sort((x, y) => x - y); return f0(s[Math.floor((s.length - 1) * 0.5)]) + 's'; };
    const fAvg = {}; for (const k in byFight) fAvg[k] = byFight[k].w / byFight[k].n;
    console.log(`Act 3 Encounter Audit (${N} runs × [sensible, engine]):\n`);
    console.log('By Fight\n' + table(['Fight', 'Played', 'Budget', 'Foes', 'Win', 'HP Lost', 'Med Len'], Object.keys(byFight).map(Number).sort((a, b) => a - b).map(fi => {
      const o = byFight[fi]; return [fi === 5 ? 'Orcus' : 'F' + (fi + 1), o.n, o.bud ? f1(o.bud / o.n) : '-', f1(o.cnt / o.n), pc(o.w, o.n), pc(o.hp, o.n), med(o.t)];
    })) + '\n');
    console.log('By Template (F1-F5)\n' + table(['Fight', 'Template', 'Played', 'Budget', 'Win', 'vs Fight', 'HP Lost', 'Med Len', 'Flag'], Object.keys(byTmpl).filter(k => byTmpl[k].fight < 5).sort((a, b) => byTmpl[a].fight - byTmpl[b].fight || byTmpl[a].w / byTmpl[a].n - byTmpl[b].w / byTmpl[b].n).map(k => {
      const o = byTmpl[k]; const d = 100 * (o.w / o.n - fAvg[o.fight]);
      return ['F' + (o.fight + 1), o.name, o.n, f1(o.bud / o.n), pc(o.w, o.n), sg(d), pc(o.hp, o.n), med(o.t), d <= -10 ? 'SPIKE' : d >= 10 ? 'SOFT' : ''];
    })) + '\n');
    console.log('By Map\n' + table(['Map', 'Played', 'Win', 'Expected', 'Delta', 'HP Lost', 'Med Len'], Object.keys(byMap).sort((a, b) => byMap[a].w / byMap[a].n - byMap[b].w / byMap[b].n).map(mk => {
      const o = byMap[mk]; let exp = 0; for (const fi in o.fights) exp += o.fights[fi] * fAvg[fi];
      return [o.mapName, o.n, pc(o.w, o.n), pc(exp, o.n), sg(100 * (o.w - exp) / o.n), pc(o.hp, o.n), med(o.t)];
    })));
  },
};
const cfgHalf = G => G.mod(15) === 2.5;
const sg = x => isNaN(x) ? '-' : (x >= 0 ? '+' : '') + Math.round(x);
// Tier 2 path names, in t2 order (0 = A, 1 = B), from behaviour.js.
const PATH_NAMES = { arthur: ['Cleaving Sweep', 'Initiative'], bram: ['Soul of the Forge', 'Tempered Hammer'], faelan: ['Projected Ward', 'Shared Recovery'], wallaby: ['Cutthroat', 'Pickpocket'], dane: ['Duelist', 'Retribution'], lorcan: ['Colossus Slayer', 'Horde Breaker'], juniper: ['Great Bear', 'Quick Harvest'], rosalind: ['Cutting Words', 'Heroism'], zark: ['Bear Totem', 'Wolf Totem'], naill: ['Stunning Strike', 'Step of the Wind'], nettle: ['Hellfire Pact', "Fiend's Favor"], pillar: ['Unbreakable', 'Avalanche'], laurel: ['Sanctuary', "Martyr's Glaive"], lumen: ['Searing Light', 'Healing Light'], jamison: ['Balm of Peace', 'Protective Bond'], zoe: ['Rune Knight', 'Quartermaster'], gilthrax: ['Delicious Hoard', 'Gilded Scales'], velith: ['Assassin', 'Poisoner'], cinder: ['Scorched Earth', 'Living Flame'], gains: ['Compound Interest', 'Liquid Assets'], corvin: ["Stalker's Flurry", 'First Strike'], saint: ['Invoke Duplicity', 'Cloak of Shadows'], kaska: ['Panther', 'Dire Bear'], toot: ['Mint Condition', 'Golden Wall'], father_gorr: ["Crusader's Mantle", "War God's Blessing"], morel: ['Spore Detonation', 'Mycelial Network'], tova: ['Twin Hunt', 'Golden Talons'], bellin: ['Ossuary Abomination', 'Soul Echo'], thia: ['Nutty Barrage', 'Cauterizing Flame'], orlo: ['Seeking Barrage', 'Arcane Warhead'], leagues: ['Riptide Torrent', 'Grasping Tentacles'], ylowyn: ['Telepathic Bond', 'Protective Spores'], chuk: ['Controlled Chaos', 'Spell Bombardment'], durn: ['Ironhide Spikes', 'Bloodied Chicken'], corporal_tobbin: ['Hold the Line', 'Over the Top'], vela: ['Plague Mask', 'Grave Touch'], lady_malice: ['Aura of Dominion', 'Blood Tithe'], malthrax: ['Crimson Hunger', 'Frost & Blood'], falcorn: ['Apex Predator', 'Gale Wings'], moxie: ['Grand Finale', 'Razor Encore'], maxim: ['Crossbow Master', 'Bursting Arrow'], suna: ['One with the Bow', 'Patient Aim'], petra: ['Platinum Rival', "Bahamut's Banner"], burbrax: ['Top-Shelf Proof', 'Drunken Sway'], colony: ['Killer Bees', 'Blinding Swarm'], nix: ['Versatile Trickster', 'Spell Thief'], rico: ['Master Duelist', 'Panache'], hewitt: ['Trance of Order', 'Clockwork Cavalcade'] };
const BOTS_LABEL = { bare: 'Never buys', sensible: 'Buys sensibly', engine: 'Builds an engine' };
function runReport(G, N) {
  const q = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor((s.length - 1) * p)]; };
  const per = {}; let wins = 0; const reached = {};
  for (let i = 0; i < N; i++) {
    const { run, fights } = G.botRun(1000 + i); if (run.won) wins++;
    const last = fights[fights.length - 1]; reached[last.fight] = (reached[last.fight] || 0) + (run.won ? 0 : 1);
    for (const f of fights) { const k = f.fight === 5 ? 'Boss ' + f.name : (f.fight + 1) + ' ' + f.name; const p = per[k] = per[k] || { t: [], lost: [], w: 0, n: 0 }; p.n++; if (f.result === 'win') { p.w++; p.t.push(f.t); } p.lost.push(f.hpLostPct); }
  }
  console.log(`Runs: ${N}   Act 1 cleared: ${(100 * wins / N).toFixed(1)}%   lost runs ended at fight: ${JSON.stringify(reached)}`);
  console.log(table(['Fight', 'Played', 'Win', 'Length p10/med/p90', 'HP lost'], Object.keys(per).sort().map(k => { const p = per[k]; return [k, p.n, f0(100 * p.w / p.n) + '%', `${f0(q(p.t, .1))}/${f0(q(p.t, .5))}/${f0(q(p.t, .9))}s`, f0(100 * p.lost.reduce((a, b) => a + b, 0) / p.n) + '%']; })));
}

const pc = (a, n) => n ? f0(100 * a / n) + '%' : '-';
const FIGHT_NAMES = ['1 Goblin Ambush', "2 Klarg's Cave", "3 Glasstaff", '4 Thundertree', '5 Forge of Spells'];
function fightKey(G, s) { return s.fight < 5 ? FIGHT_NAMES[s.fight] : '6 Boss ' + s.bossId; }
// Snapshots of every fight (2 onward) the chosen bots walked into, from --n whole runs each.
// Replay a snapshot --reps times from different seeds and average (wins and HP lost become fractions).
function replayAvg(G, s, mod) { const R = +opt.reps || 1; let w = 0, hp = 0; const dead = {}; for (let j = 0; j < R; j++) { const v = G.replayFight(Object.assign({}, s, { seed: s.seed + j * 7919 }), mod); w += v.win; hp += v.hpLost; for (const u of v.dead) dead[u] = (dead[u] || 0) + 1 / R; } return { win: w / R, hpLost: hp / R, dead, deadOf: uid => dead[uid] || 0 }; }
function collectSnaps() {
  const cfg = buildConfig(opt.edits ? parseEdits(opt.edits, loadConfig()) : null); const G = loadGame(cfg);
  const bots = String(opt.bots || 'sensible,engine').split(','); const N = +opt.n || 60; const seed0 = +opt.seed || 1000; const snaps = [];
  const only = opt.fight ? String(opt.fight).split(',').map(Number) : null;
  for (const b of bots) for (let i = 0; i < N; i++) { const { fights } = G.policyRun(seed0 + i, b); for (const f of fights) if (f.fight >= 1 && (!only || only.includes(f.fight + 1))) snaps.push(f.snap); }
  return { G, snaps };
}
function botReport(G, b, N, seed0) {
  const ends = {}; let clear = 0, free = 0, hp = 0, hpN = 0, itF5 = 0, t2F5 = 0, nF5 = 0, ru = 0, ruR = 0, rr = 0; const att = [0, 0, 0, 0, 0, 0], won = [0, 0, 0, 0, 0, 0]; const endIdx = [];
  for (let i = 0; i < N; i++) {
    const { run, fights } = G.policyRun(seed0 + i, b); if (run.won) clear++; if (run.freeLossUsed) free++; ru += run.rankUps || 0; ruR += run.rankUpsAfterReroll || 0; rr += run.rerollsTotal || 0;
    const last = fights[fights.length - 1]; const k = run.won ? 'W' : (last.fight === 5 ? 'B' : String(last.fight + 1)); ends[k] = (ends[k] || 0) + 1; endIdx.push(run.won ? 7 : last.fight + 1);
    let seenF5 = false;
    for (const f of fights) { att[f.fight]++; if (f.result === 'win') won[f.fight]++; if (f.fight >= 1 && f.fight <= 4) { hp += f.hpLostPct; hpN++; } if (f.fight === 4 && !seenF5) { seenF5 = true; itF5 += f.items; t2F5 += f.t2; nF5++; } }
  }
  endIdx.sort((a, c) => a - c); const med = endIdx[Math.floor((N - 1) / 2)];
  const order = ['1', '2', '3', '4', '5', 'B', 'W'];
  return { clear: 100 * clear / N, freeLoss: 100 * free / N, ends: order.filter(k => ends[k]).map(k => k + ':' + ends[k]).join(' '), endsRaw: ends, medianEnd: med === 7 ? 'cleared' : med === 6 ? 'boss' : 'fight ' + med,
    win: att.map((a, i) => a ? 100 * won[i] / a : null), hpLost: hpN ? 100 * hp / hpN : 0, itemsF5: nF5 ? itF5 / nF5 : NaN, t2F5: nF5 ? t2F5 / nF5 : NaN, rankUps: ru / N, rankUpsAfterReroll: ru ? 100 * ruR / ru : 0, rerolls: rr / N };
}

try { (COMMANDS[cmd] || COMMANDS.help)(); } catch (e) { console.error('Error: ' + e.message); process.exit(1); }
