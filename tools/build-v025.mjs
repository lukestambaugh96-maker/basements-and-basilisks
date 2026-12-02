#!/usr/bin/env node
/**
 * build-v025.mjs — Builds the self-contained playable v0.25 3-Act prototype directly from
 * the locked testbench configs & engine (zero rules drift) + hero, enemy & NPC portraits.
 *
 * Outputs:
 *   - v025.html (repo root, ready for GitHub Pages)
 *   - dist/Basements_&_Basilisks_0.25.html (offline standalone bundle)
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const tb = path.join(root, 'tools', 'testbench');
const proto = path.join(root, 'prototype-v025');

const read = p => fs.readFileSync(p, 'utf8');
const readJson = p => JSON.parse(read(p));

const CFG = {
  rules: readJson(path.join(tb, 'config', 'rules.config.json')),
  heroes: readJson(path.join(tb, 'config', 'heroes.config.json')),
  enemies: readJson(path.join(tb, 'config', 'enemies.config.json')),
  items: readJson(path.join(tb, 'config', 'items.config.json')),
  maps: readJson(path.join(tb, 'config', 'maps.config.json')),
  act2: readJson(path.join(tb, 'config', 'act2.config.json')),
  act3: readJson(path.join(tb, 'config', 'act3.config.json')),
  progression: readJson(path.join(tb, 'config', 'progression.config.json')),
};

function buildPortraits() {
  const heroDir = path.join(root, 'assets', 'heroes');
  const enemyDir = path.join(root, 'assets', 'enemies');
  const npcDir = path.join(root, 'assets', 'npcs');
  const wanted = [];
  for (const [id, h] of Object.entries(CFG.heroes.heroes)) {
    if (h.enabled === false) continue;
    const fname = id === 'laurel' ? 'mother_laurel.png' : `${id}.png`;
    const abs = path.join(heroDir, fname);
    if (fs.existsSync(abs)) wanted.push({ group: 'hero', key: id, abs, maxDim: 384 });
  }
  for (const formKey of ['arthur_form', 'dane_form', 'pillar_form', 'kaska_form', 'morel_form', 'thia_form', 'flesh_homunculus', 'flumphry', 'spiritual_weapon', 'falcon', 'coin_soldier']) {
    const abs = path.join(heroDir, `${formKey}.png`);
    if (fs.existsSync(abs)) wanted.push({ group: 'hero', key: formKey, abs, maxDim: 384 });
  }
  // Collect all Act 1, Act 2, and Act 3 enemy IDs
  const enemyIds = new Set([
    ...Object.keys(CFG.enemies.enemies || CFG.enemies),
    ...Object.keys((CFG.act2 && CFG.act2.enemies) || {}),
    ...Object.keys((CFG.act3 && CFG.act3.enemies) || {}),
  ]);
  for (const id of enemyIds) {
    const abs = path.join(enemyDir, `${id}.png`);
    if (fs.existsSync(abs)) wanted.push({ group: 'enemy', key: id, abs, maxDim: 256 });
  }
  const addSceneDir = (dir, maxDim) => {
    if (!fs.existsSync(dir)) return;
    for (const fname of fs.readdirSync(dir).sort()) {
      if (!fname.toLowerCase().endsWith('.png') || fname.startsWith('._')) continue;
      const key = fname.replace(/\.png$/i, '').replace(/-/g, '_');
      wanted.push({ group: 'npc', key, abs: path.join(dir, fname), maxDim });
    }
  };
  addSceneDir(npcDir, 960);
  addSceneDir(path.join(root, 'assets', 'scenes', 'act2'), 960);
  addSceneDir(path.join(root, 'assets', 'scenes', 'act3'), 960);
  const titleArt = path.join(root, 'assets', 'scenes', 'title.png');
  if (fs.existsSync(titleArt)) {
    wanted.push({ group: 'npc', key: 'title', abs: titleArt, maxDim: 1280 });
  }

  const out = {};
  const enemyOut = {};
  const npcOut = {};
  try {
    const py = `
import sys, json, io, base64
from PIL import Image
entries = json.loads(sys.stdin.read())
res = []
for e in entries:
    im = Image.open(e["abs"]).convert("RGBA")
    m = int(e.get("maxDim", 256))
    im.thumbnail((m, m), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, format="WEBP", quality=82, method=6)
    res.append({"group": e["group"], "key": e["key"], "uri": "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode("ascii")})
sys.stdout.write(json.dumps(res))
`;
    const encoded = JSON.parse(execFileSync('python3', ['-c', py], { input: JSON.stringify(wanted), maxBuffer: 64 * 1024 * 1024, encoding: 'utf8' }));
    for (const item of encoded) {
      if (item.group === 'enemy') enemyOut[item.key] = item.uri;
      else if (item.group === 'npc') npcOut[item.key] = item.uri;
      else out[item.key] = item.uri;
    }
    return { portraits: out, enemyPortraits: enemyOut, npcArt: npcOut, count: Object.keys(out).length, enemyCount: Object.keys(enemyOut).length, npcCount: Object.keys(npcOut).length, mode: 'webp' };
  } catch {
    for (const e of wanted) {
      const uri = 'data:image/png;base64,' + fs.readFileSync(e.abs).toString('base64');
      if (e.group === 'enemy') enemyOut[e.key] = uri;
      else if (e.group === 'npc') npcOut[e.key] = uri;
      else out[e.key] = uri;
    }
    return { portraits: out, enemyPortraits: enemyOut, npcArt: npcOut, count: Object.keys(out).length, enemyCount: Object.keys(enemyOut).length, npcCount: Object.keys(npcOut).length, mode: 'png-raw' };
  }
}

const { portraits, enemyPortraits, npcArt, count, enemyCount, npcCount, mode } = buildPortraits();
const css = read(path.join(proto, 'styles.css'));

// Bundle exact locked engine + behaviour + run + act2 + act3 + VFX/SFX + UI into one clean IIFE (zero global leaks)
const engineSrc = [
  read(path.join(tb, 'engine.js')),
  read(path.join(tb, 'behaviour.js')),
  read(path.join(tb, 'run.js')),
  read(path.join(tb, 'act2.js')),
  read(path.join(tb, 'act3.js')),
  read(path.join(proto, 'cards-data.js')),
  read(path.join(proto, 'vfx-sfx.js')),
  read(path.join(proto, 'ui.js')),
].join('\n\n').replace(/<\/script>/gi, '<\\/script>');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Basements &amp; Basilisks v0.25 · 3-Act Playable Prototype</title>
  <meta name="description" content="Basements &amp; Basilisks v0.25 playable 3-Act prototype (Lost Mine of Phandelver → White Plume Mountain → The Hells): 48 heroes, 37 items incl. Legendaries, 20 Homebrew Rules, 36 Class Boons, 9 Epic Boons, and Nezznar / Blackrazor / Orcus bosses." />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Alegreya+Sans:ital,wght@0,400;0,700;0,800;1,400&family=Cinzel:wght@600;700;800&display=swap" rel="stylesheet" />
  <style>
${css}
  </style>
</head>
<body>
  <main class="app" id="app"></main>
  <script>
window.CFG = ${JSON.stringify(CFG)};
window.PORTRAITS = ${JSON.stringify(portraits)};
window.ENEMY_PORTRAITS = ${JSON.stringify(enemyPortraits)};
window.NPC_ART = ${JSON.stringify(npcArt)};
(function () {
${engineSrc}
})();
  </script>
</body>
</html>
`;

const rootOut = path.join(root, 'v025.html');
const distOut = path.join(root, 'dist', 'Basements_&_Basilisks_0.25.html');
fs.mkdirSync(path.dirname(distOut), { recursive: true });
fs.writeFileSync(rootOut, html, 'utf8');
fs.writeFileSync(distOut, html, 'utf8');
console.log(`Built v0.25 3-Act prototype -> ${rootOut} & ${distOut} (${(html.length / 1024).toFixed(1)} KB, ${count} hero + ${enemyCount} enemy + ${npcCount} npc/scene via ${mode})`);
