'use strict';
// Playable v0.25 Act 1 Prototype UI & 60fps Canvas Renderer.
// Drives tools/testbench/{engine.js,behaviour.js,run.js} directly with zero rules drift.

(function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const el = (tag, cls, html) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html !== undefined) n.innerHTML = html;
    return n;
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const resistPct = r => Math.round(resist(r) * 100);
  const fmtMod = m => (m >= 0 ? '+' : '') + (Number.isInteger(m) ? m : m.toFixed(1));
  const portraitSrc = id => (window.PORTRAITS && (window.PORTRAITS[id] || window.PORTRAITS[id === 'laurel' ? 'mother_laurel' : ''])) || '';
  const enemyPortraitSrc = id => (window.ENEMY_PORTRAITS && window.ENEMY_PORTRAITS[id]) || '';
  const npcArtSrc = id => (window.NPC_ART && window.NPC_ART[id]) || '';

  // Keyword auto-annotation for inline hover tooltips
  const KW_KEYS = Object.keys(GLOSSARY).sort((a, b) => b.length - a.length);
  const KW_REGEX = new RegExp(`\\b(${KW_KEYS.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'g');
  function annotateKw(text) {
    return esc(text).replace(KW_REGEX, m => `<span class="kw" data-tip-kw="${esc(m)}">${m}</span>`);
  }
  function tipAttr(title, body) {
    return `data-tip-title="${esc(title)}" data-tip-body="${esc(body)}"`;
  }
  const STAT_ROLE = {
    STR: 'Adds to Strength weapon damage and physical armor penetration.',
    DEX: 'Adds to Dexterity weapon damage and Rogue/Ranger abilities.',
    CON: 'Adds +8 HP per tier for every +1 modifier (applied retroactively).',
    INT: 'Boosts caster time-charge speed by +10% per +1 modifier and powers Wizard abilities.',
    WIS: 'Powers Cleric, Druid, and Monk abilities and healing.',
    CHA: 'Grants +10 starting charge per +1 modifier (max +50) and powers Sorcerer, Bard, Warlock, and Paladin abilities.',
  };

  // Global floating custom tooltip
  let tipEl = null;
  function ensureTip() {
    if (!tipEl) {
      tipEl = el('div', 'custom-tip');
      tipEl.id = 'customTip';
      tipEl.hidden = true;
      document.body.appendChild(tipEl);
    }
    return tipEl;
  }
  function positionTip(x, y) {
    const t = ensureTip();
    const pad = 14;
    const rect = t.getBoundingClientRect();
    let left = x + pad;
    let top = y + pad;
    if (left + rect.width > window.innerWidth - 10) left = Math.max(10, x - rect.width - pad);
    if (top + rect.height > window.innerHeight - 10) top = Math.max(10, y - rect.height - pad);
    t.style.left = left + 'px';
    t.style.top = top + 'px';
  }
  document.addEventListener('pointerover', e => {
    const hit = e.target && e.target.closest ? e.target.closest('[data-tip-kw],[data-tip-title]') : null;
    if (!hit) return;
    const kw = hit.getAttribute('data-tip-kw');
    const title = kw || hit.getAttribute('data-tip-title');
    const body = kw ? GLOSSARY[kw] : hit.getAttribute('data-tip-body');
    if (!title || !body) return;
    const t = ensureTip();
    t.innerHTML = `<div class="custom-tip-title">${esc(title)}</div><div class="custom-tip-body">${esc(body)}</div>`;
    t.hidden = false;
    positionTip(e.clientX, e.clientY);
  });
  document.addEventListener('pointermove', e => {
    if (tipEl && !tipEl.hidden) positionTip(e.clientX, e.clientY);
  });
  document.addEventListener('pointerout', e => {
    const hit = e.target && e.target.closest ? e.target.closest('[data-tip-kw],[data-tip-title]') : null;
    if (!hit) return;
    const rel = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('[data-tip-kw],[data-tip-title]') : null;
    if (rel !== hit && tipEl) tipEl.hidden = true;
  });

  // Preload Image objects for crisp Canvas portrait tokens
  const IMG_CACHE = {};
  if (window.PORTRAITS) {
    for (const [k, src] of Object.entries(window.PORTRAITS)) {
      const im = new Image();
      im.src = src;
      IMG_CACHE[k] = im;
    }
  }
  const ENEMY_IMG_CACHE = {};
  if (window.ENEMY_PORTRAITS) {
    for (const [k, src] of Object.entries(window.ENEMY_PORTRAITS)) {
      const im = new Image();
      im.src = src;
      ENEMY_IMG_CACHE[k] = im;
    }
  }
  function heroImgKey(id, u) {
    if (u && u.side === 'H') {
      if (u.minionTag === 'homunculus' && IMG_CACHE.flesh_homunculus) return 'flesh_homunculus';
      if (u.minionTag === 'spiritual_weapon' && IMG_CACHE.spiritual_weapon) return 'spiritual_weapon';
      if (u.minionTag === 'falcon' && IMG_CACHE.falcon) return 'falcon';
      if (u.minionTag === 'coin' && IMG_CACHE.coin_soldier) return 'coin_soldier';
      if (id === 'kaska' && u.form && IMG_CACHE.kaska_form) return 'kaska_form';
      if (id === 'morel' && u.form && IMG_CACHE.morel_form) return 'morel_form';
      if (id === 'thia' && u.form && IMG_CACHE.thia_form) return 'thia_form';
      if (id === 'arthur' && u.st && u.st.dodge > 0 && IMG_CACHE.arthur_form) return 'arthur_form';
      if (id === 'pillar' && (u.rage2 > 0 || u.ward > 0) && IMG_CACHE.pillar_form) return 'pillar_form';
    }
    return IMG_CACHE[id] ? id : (id === 'laurel' && IMG_CACHE.mother_laurel ? 'mother_laurel' : id);
  }
  function heroImg(id, u) {
    const k = heroImgKey(id, u);
    return IMG_CACHE[k] || null;
  }

  // Face-focused circular token framing: [centerX, centerY, zoom] (default: [0.50, 0.28, 2.0])
  const TOKEN_CROP = {
    toot:             [0.48, 0.32, 2.00],
    gilthrax:         [0.45, 0.23, 2.10],
    falcon:           [0.42, 0.48, 1.50],
    dane:             [0.50, 0.27, 2.10],
    coin_soldier:     [0.50, 0.40, 1.60],
    arthur:           [0.45, 0.25, 2.10],
    burbrax:          [0.40, 0.26, 2.10],
    cinder:           [0.53, 0.31, 2.10],
    falcorn:          [0.47, 0.32, 2.20],
    father_gorr:      [0.53, 0.34, 2.15],
    flesh_homunculus: [0.56, 0.29, 2.05],
    flumphry:         [0.50, 0.46, 1.50],
    kaska:            [0.47, 0.38, 2.20],
    kaska_form:       [0.71, 0.46, 2.15],
    lorcan:           [0.47, 0.39, 2.15],
    lumen:            [0.57, 0.28, 2.05],
    malthrax:         [0.68, 0.28, 2.25],
    moxie:            [0.50, 0.31, 2.35],
    petra:            [0.49, 0.24, 2.30],
    spiritual_weapon: [0.56, 0.42, 1.55],
    suna:             [0.49, 0.38, 2.35],
    thia_form:        [0.62, 0.48, 2.05],
    tova:             [0.46, 0.34, 2.25],
    vela:             [0.42, 0.28, 2.15],
    velith:           [0.57, 0.30, 2.10],
    bugbear:          [0.55, 0.31, 2.05],
    giant_spider:     [0.46, 0.45, 1.70],
    glasstaff:        [0.59, 0.31, 2.15],
    grol:             [0.51, 0.36, 2.15],
    klarg:            [0.56, 0.31, 2.05],
    lesser_skull:     [0.54, 0.36, 1.85],
    needle:           [0.63, 0.29, 2.15],
    nezznar:          [0.65, 0.28, 2.20],
    ripper:           [0.29, 0.44, 2.00],
    venomfang:        [0.35, 0.34, 2.00],
    wolf:             [0.29, 0.46, 2.00],
  };
  function drawTokenPortrait(ctx, img, cropKey, cx, cy, r) {
    const [fx, fy, zoom] = TOKEN_CROP[cropKey] || [0.50, 0.28, 2.0];
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const side = Math.min(iw, ih) / zoom;
    const sx = Math.max(0, Math.min(iw - side, fx * iw - side / 2));
    const sy = Math.max(0, Math.min(ih - side, fy * ih - side / 2));
    ctx.drawImage(img, sx, sy, side, side, cx - r, cy - r, r * 2, r * 2);
  }

  // ---------------- State ----------------
  const S = {
    screen: 'title', // title | starter | shop | deploy | fight | choice | campfire | victory | defeat
    seed: Math.floor(Math.random() * 900000) + 100000,
    run: null,
    starters: [],
    selectedStashIdx: -1,
    selectedDeployUid: null,
    draggingUid: null,
    dragPos: null,
    inspectTarget: null, // { kind: 'hero'|'enemy'|'unit', data }
    modal: null, // { kind, ... }
    _lastModalKind: null,
    choices: [],
    choiceSub: null,
    fight: null,
    lastRes: null,
    speed: 1,
    paused: false,
    tickAcc: 0,
    lastFrame: 0,
    rafId: 0,
    visUnits: new Map(), // fid -> { x, y, lx, ly, flash, castGlow }
    visFx: [], // legacy fallback
    combatFx: (typeof window !== 'undefined' && window.BB_CombatFX) ? new window.BB_CombatFX() : null,
    floaters: [],
    delayedEvs: [],
    deathAnims: [],
    shopTab: 'inn',
    shopThemeOffset: 0,
    showRawDice: false,
    autopsyInspect: false,
    unitTelemetry: new Map(), // fid -> { dotDmg, atkDmg, kills, casts, crits, evaded, log: [] }
    richLog: [],
    showInspector: false,
    showLog: false,
    boardCache: null,
    evCursor: 0,
    fxCursor: 0,
    toastTimer: 0,
    popupQueue: [],
    popupOpen: false,
    wiping: false,
  };

  function toast(msg) {
    let t = $('#toastEl');
    if (!t) { t = el('div', 'toast'); t.id = 'toastEl'; document.body.appendChild(t); }
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(S.toastTimer);
    S.toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
  }

  // ---------------- Generic Low-Poly SVG Item & Event Icons ----------------
  const RAR_COL = { Uncommon: '#4cc47c', Rare: '#54a6f5', Epic: '#b978ff', Legendary: '#f2be42' };
  const STONE_COL = {
    stone_str: ['#e65548', '#ff9b8e'],
    stone_dex: ['#48c978', '#a0f2bc'],
    stone_con: ['#e89c38', '#ffd285'],
    stone_int: ['#4898f0', '#9cd0ff'],
    stone_wis: ['#38c4b8', '#98f2ea'],
    stone_cha: ['#d65cc2', '#f7a8ec'],
  };
  function itemIconSVG(id, rar, size = 32) {
    const col = RAR_COL[rar] || '#e8b848';
    const hi = '#fff4d6';
    let body = '';
    if (STONE_COL[id]) {
      const [c1, c2] = STONE_COL[id];
      body = `<polygon points="16,3 27,12 23,28 9,28 5,12" fill="${c1}" stroke="#140f0a" stroke-width="1.4"/>
              <polygon points="16,3 23,12 16,18 9,12" fill="${c2}"/>
              <polygon points="16,18 23,12 23,28 16,28" fill="${c1}" opacity="0.72"/>`;
    } else if (id === 'shield') {
      body = `<polygon points="16,3 27,7 25,20 16,29 7,20 5,7" fill="#8b98a8" stroke="#140f0a" stroke-width="1.4"/>
              <polygon points="16,3 27,7 25,20 16,29" fill="#637080"/>
              <polygon points="16,11 20,15 16,20 12,15" fill="${col}"/>`;
    } else if (/cloak|arachnida|displacement/.test(id)) {
      const c1 = id === 'cloak_invisibility' ? '#587898' : id === 'arachnida' ? '#5c3880' : id === 'displacement' ? '#4a7cc8' : id === 'elven_cloak' ? '#3d8a56' : '#7a4b34';
      const c2 = id === 'cloak_invisibility' ? '#d4eeff' : id === 'arachnida' ? '#9e62e0' : id === 'displacement' ? '#8ec8ff' : id === 'elven_cloak' ? '#6cc986' : '#c9935a';
      body = `<polygon points="16,4 22,8 27,27 16,25 5,27 10,8" fill="${c1}" stroke="#140f0a" stroke-width="1.4"/>
              <polygon points="16,4 21,10 16,13 11,10" fill="${c2}"/>
              <polygon points="16,13 21,26 16,25 11,26" fill="${c2}" opacity="${id === 'cloak_invisibility' ? '0.78' : '0.45'}"/>`;
    } else if (id === 'robe_archmagi') {
      body = `<polygon points="16,3 23,7 27,28 16,26 5,28 9,7" fill="#3a1c64" stroke="#140f0a" stroke-width="1.4"/>
              <polygon points="16,5 20,10 16,26 12,10" fill="#f2be42" opacity="0.88"/>
              <polygon points="16,10 19,14 16,18 13,14" fill="#fff4d6"/>`;
    } else if (/weapon1|frost_brand|vicious|flame_tongue|holy_weapon|holy_avenger|vorpal_blade|graveblade/.test(id)) {
      const blade = id === 'holy_avenger' ? '#fff098' : id === 'vorpal_blade' ? '#e8f4ff' : id === 'frost_brand' ? '#7ce4ff' : id === 'flame_tongue' ? '#ff7a28' : id === 'holy_weapon' ? '#ffe066' : id === 'graveblade' ? '#7fe88a' : id === 'vicious' ? '#d94444' : '#cbd4de';
      const glow = id === 'holy_avenger' ? `<polygon points="27,3 29,5 15,22 10,17" fill="#ffe066" opacity="0.45"/>` : id === 'vorpal_blade' ? `<polygon points="26,3 29,6 15,21 11,17" fill="#a864ff" opacity="0.4"/>` : id === 'graveblade' ? `<polygon points="26,3 29,6 15,21 11,17" fill="#4cd964" opacity="0.35"/>` : '';
      body = `${glow}<polygon points="26,4 28,6 15,21 11,17" fill="${blade}" stroke="#140f0a" stroke-width="1.3"/>
              <polygon points="9,15 17,23 15,25 7,17" fill="${col}" stroke="#140f0a" stroke-width="1.2"/>
              <polygon points="10,20 12,22 7,27 5,25" fill="#7a4c28" stroke="#140f0a" stroke-width="1.2"/>`;
    } else if (id === 'hourglass_charm') {
      body = `<rect x="8" y="4" width="16" height="3" rx="1" fill="#d9a441" stroke="#140f0a" stroke-width="1.2"/>
              <rect x="8" y="25" width="16" height="3" rx="1" fill="#d9a441" stroke="#140f0a" stroke-width="1.2"/>
              <polygon points="10,7 22,7 16,16" fill="#9be0ff" opacity="0.7" stroke="#140f0a" stroke-width="1.2"/>
              <polygon points="16,16 22,25 10,25" fill="#f5d17a" stroke="#140f0a" stroke-width="1.2"/>`;
    } else if (id === 'banner_pack') {
      body = `<line x1="9" y1="4" x2="9" y2="28" stroke="#c89a46" stroke-width="2.4"/>
              <polygon points="10,6 25,8 22,16 25,22 10,20" fill="#46a874" stroke="#140f0a" stroke-width="1.3"/>
              <polygon points="14,10 20,11 18,16 14,15" fill="#f5d17a"/>`;
    } else if (id === 'chalice_grace') {
      body = `<polygon points="9,6 23,6 20,16 12,16" fill="#f0c850" stroke="#140f0a" stroke-width="1.3"/>
              <rect x="14.5" y="16" width="3" height="7" fill="#d4a336" stroke="#140f0a" stroke-width="1"/>
              <polygon points="10,25 22,25 20,23 12,23" fill="#f0c850" stroke="#140f0a" stroke-width="1.2"/>`;
    } else if (/gloves|bracers/.test(id)) {
      body = `<polygon points="8,11 22,7 26,18 20,27 9,25" fill="${col}" stroke="#140f0a" stroke-width="1.4"/>
              <polygon points="12,13 20,11 22,18 14,20" fill="${hi}" opacity="0.55"/>
              <polyline points="11,21 16,17 21,20" fill="none" stroke="${hi}" stroke-width="1.8"/>`;
    } else if (id === 'belt_hill' || id === 'belt_storm') {
      const strap = id === 'belt_storm' ? '#2c4878' : '#824d26';
      body = `<rect x="4" y="11" width="24" height="10" rx="2" fill="${strap}" stroke="#140f0a" stroke-width="1.4"/>
              <rect x="11" y="9" width="10" height="14" rx="2" fill="${col}" stroke="#140f0a" stroke-width="1.4"/>
              <rect x="14" y="13" width="4" height="6" fill="${id === 'belt_storm' ? '#7ce4ff' : '#2a1b10'}"/>`;
    } else if (id === 'bodkin_quiver') {
      body = `<polygon points="10,11 20,8 25,25 14,28" fill="#8f5b30" stroke="#140f0a" stroke-width="1.4"/>
              <line x1="12" y1="10" x2="8" y2="4" stroke="${hi}" stroke-width="2"/>
              <line x1="16" y1="9" x2="14" y2="3" stroke="${col}" stroke-width="2"/>
              <line x1="19" y1="9" x2="20" y2="4" stroke="${hi}" stroke-width="2"/>`;
    } else if (/potion|quicksilver/.test(id)) {
      const liq = id === 'quicksilver' ? '#9be0ff' : '#e03e3e';
      body = `<rect x="13" y="4" width="6" height="5" fill="#b89456" stroke="#140f0a" stroke-width="1.2"/>
              <polygon points="13,9 19,9 26,20 22,28 10,28 6,20" fill="#dfe8f2" opacity="0.35" stroke="#eef4fa" stroke-width="1.4"/>
              <polygon points="9,18 23,18 22,27 10,27" fill="${liq}"/>`;
    } else if (id === 'spell_storing' || id === 'ring_regeneration') {
      const gem = id === 'ring_regeneration' ? '#48e07c' : col;
      body = `<circle cx="16" cy="18" r="8.5" fill="none" stroke="#e8b848" stroke-width="3.6"/>
              <polygon points="16,4 21,10 16,14 11,10" fill="${gem}" stroke="#140f0a" stroke-width="1.2"/>`;
    } else if (id === 'staff_power') {
      body = `<line x1="8" y1="27" x2="22" y2="9" stroke="#8a5a30" stroke-width="3.4" stroke-linecap="round"/>
              <polygon points="23,3 28,8 23,13 18,8" fill="${col}" stroke="${hi}" stroke-width="1.3"/>`;
    } else if (id === 'whetstone') {
      body = `<polygon points="5,20 21,8 27,13 11,25" fill="#9ea8b3" stroke="#140f0a" stroke-width="1.4"/>
              <polygon points="11,25 27,13 27,18 11,28" fill="#68727d" stroke="#140f0a" stroke-width="1.2"/>
              <polygon points="18,6 20,9 23,8 20,11" fill="${hi}"/>`;
    } else {
      body = `<path d="M9,6 Q16,13 23,6" fill="none" stroke="#e8b848" stroke-width="2"/>
              <polygon points="16,10 24,18 16,28 8,18" fill="${col}" stroke="#140f0a" stroke-width="1.4"/>
              <polygon points="16,13 20,18 16,23 12,18" fill="${hi}" opacity="0.72"/>`;
    }
    return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true">${body}</svg>`;
  }

  function homebrewIconSVG(cat, rar, size = 28) {
    const col = RAR_COL[rar] || '#e8b848';
    const hi = '#fff4d6';
    let glyph = '';
    if (cat === 'Feature') {
      glyph = `<polygon points="16,4 19,12 28,12 21,17 24,26 16,21 8,26 11,17 4,12 13,12" fill="${col}" stroke="#140f0a" stroke-width="1.3"/>`;
    } else if (cat === 'Economy') {
      glyph = `<circle cx="16" cy="16" r="10.5" fill="#d99e28" stroke="#140f0a" stroke-width="1.5"/>
               <circle cx="16" cy="16" r="7" fill="none" stroke="${hi}" stroke-width="1.3"/>
               <polygon points="16,10 19,16 16,22 13,16" fill="${hi}"/>`;
    } else if (cat === 'Condition') {
      glyph = `<path d="M16,4 C22,12 26,16 26,21 C26,26 21.5,29 16,29 C10.5,29 6,26 6,21 C6,16 10,12 16,4 Z" fill="${col}" stroke="#140f0a" stroke-width="1.4"/>
               <circle cx="16" cy="20" r="3.8" fill="${hi}" opacity="0.8"/>`;
    } else if (cat === 'Position') {
      glyph = `<polygon points="16,3 27,8 25,21 16,29 7,21 5,8" fill="${col}" stroke="#140f0a" stroke-width="1.4"/>
               <line x1="16" y1="6" x2="16" y2="26" stroke="${hi}" stroke-width="1.6"/>
               <line x1="8" y1="15" x2="24" y2="15" stroke="${hi}" stroke-width="1.6"/>`;
    } else {
      glyph = `<rect x="6" y="4" width="20" height="24" rx="2.5" fill="${col}" stroke="#140f0a" stroke-width="1.4"/>
               <line x1="10" y1="11" x2="22" y2="11" stroke="${hi}" stroke-width="1.8"/>
               <line x1="10" y1="16" x2="22" y2="16" stroke="${hi}" stroke-width="1.8"/>
               <line x1="10" y1="21" x2="18" y2="21" stroke="${hi}" stroke-width="1.8"/>`;
    }
    return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true">${glyph}</svg>`;
  }

  function piggyIconSVG(broken, size = 56) {
    const crack = broken
      ? `<polyline points="16,8 14,14 18,18 15,24" fill="none" stroke="#26120b" stroke-width="2.2"/>
         <polygon points="24,6 28,9 25,12" fill="#f7c846"/><polygon points="6,8 10,6 9,11" fill="#f7c846"/>`
      : `<rect x="13" y="9" width="6" height="2" rx="1" fill="#5e2a20"/>`;
    return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true">
      <ellipse cx="16" cy="18" rx="11" ry="8.5" fill="${broken ? '#d9887a' : '#f29ea6'}" stroke="#26120b" stroke-width="1.5"/>
      <ellipse cx="26" cy="18" rx="3.2" ry="2.6" fill="#e07c86" stroke="#26120b" stroke-width="1.3"/>
      <polygon points="10,11 13,6 15,10" fill="#e07c86" stroke="#26120b" stroke-width="1.2"/>
      <rect x="10" y="24" width="3" height="4" rx="1" fill="#d97c84" stroke="#26120b" stroke-width="1.2"/>
      <rect x="19" y="24" width="3" height="4" rx="1" fill="#d97c84" stroke="#26120b" stroke-width="1.2"/>
      <circle cx="21" cy="15.5" r="1.3" fill="#26120b"/>
      ${crack}
    </svg>`;
  }

  // ---------------- Curtain Screen-Wipe Transition ----------------
  let wipeEl = null;
  function wipeTo(title, sub, swapFn) {
    if (S.wiping) {
      swapFn();
      return;
    }
    S.wiping = true;
    if (!wipeEl) {
      wipeEl = el('div', 'screen-wipe');
      wipeEl.innerHTML = '<div class="screen-wipe-title" id="wipeTitle"></div><div class="screen-wipe-sub" id="wipeSub"></div>';
      document.body.appendChild(wipeEl);
    }
    $('#wipeTitle', wipeEl).textContent = title || '';
    $('#wipeSub', wipeEl).textContent = sub || '';
    wipeEl.classList.remove('no-trans', 'wipe-in', 'wipe-out');
    void wipeEl.offsetWidth; // force reflow so transition restarts from left
    wipeEl.classList.add('wipe-in');
    setTimeout(() => {
      try { swapFn(); } catch (err) { console.error(err); }
      setTimeout(() => {
        wipeEl.classList.remove('wipe-in');
        wipeEl.classList.add('wipe-out');
        setTimeout(() => {
          wipeEl.classList.add('no-trans');
          wipeEl.classList.remove('wipe-out');
          void wipeEl.offsetWidth;
          wipeEl.classList.remove('no-trans');
          S.wiping = false;
        }, 380);
      }, 680);
    }, 360);
  }

  // ---------------- Dismissible Event Pop-Up Queue ----------------
  function showEventPopup(opts) {
    S.popupQueue.push(opts);
    if (!S.popupOpen) pumpEventPopup();
  }
  function pumpEventPopup() {
    if (!S.popupQueue.length) { S.popupOpen = false; return; }
    S.popupOpen = true;
    const o = S.popupQueue.shift();
    const bg = el('div', 'event-popup-backdrop');
    const card = el('div', `event-popup${o.tone ? ' tone-' + o.tone : ''}`);
    let visual = '';
    if (o.img) visual = `<div class="event-popup-visual"><img src="${o.img}" alt="" /></div>`;
    else if (o.svg) visual = `<div class="event-popup-visual">${o.svg}</div>`;
    else if (o.icon) visual = `<div class="event-popup-visual" style="font-size:36px;">${o.icon}</div>`;

    card.innerHTML = `
      <button class="event-popup-close" aria-label="Close">&times;</button>
      ${visual}
      ${o.eyebrow ? `<div class="event-popup-eyebrow">${esc(o.eyebrow)}</div>` : ''}
      <div class="event-popup-title">${esc(o.title || 'Notice')}</div>
      <div class="event-popup-body">${o.html || esc(o.body || '')}</div>
      <button class="btn primary" style="min-width:140px;" data-ep-ok>${esc(o.cta || 'Continue')}</button>
    `;
    const close = () => {
      playSfx('popupClose');
      document.removeEventListener('keydown', onKey);
      bg.remove();
      S.popupOpen = false;
      if (o.onClose) o.onClose();
      pumpEventPopup();
    };
    const onKey = e => {
      if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); close(); }
    };
    document.addEventListener('keydown', onKey);
    $('.event-popup-close', card).onclick = close;
    $('[data-ep-ok]', card).onclick = close;
    bg.onclick = e => { if (e.target === bg) close(); };
    bg.appendChild(card);
    document.body.appendChild(bg);
    playSfx('popupOpen');
  }

  // ---------------- 3-Act Metadata & Locked Testbench Engine Bridge ----------------
  const ACT_META = {
    1: {
      num: 1,
      name: 'Act 1 · Lost Mine of Phandelver',
      short: 'Act 1: Phandelver',
      sub: 'Frontier Roads, Goblin Caves & Wave Echo Cave',
      maxTier: 2,
      bossName: 'Nezznar, the Black Spider',
      extraEliteId: 'bugbear',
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
      bossName: 'Blackrazor, Soul Drinker',
      extraEliteId: 'flesh_golem',
      campfireArt: 'event_campfire_act2',
      rousingArt: 'event_rousing_act2',
      innkeepers: [
        { key: 'npc_turnkey', name: 'The Turnkey', place: 'Geyser Gatehouse', quip: 'Tier 2 copies (25g) unlock Class Boons — hire wisely for White Plume.' },
      ],
      shopkeepers: [
        { key: 'npc_crypt_archivist', name: 'Crypt Archivist', place: 'Sunken Archive', quip: 'Forbidden wards, Homebrew rules, and antique steel catalogued in ash.' },
        { key: 'npc_vault_broker', name: 'Vault Broker', place: 'Vault of Whelm', quip: 'Gold opens every lock Keraptis ever forged.' },
      ],
    },
    3: {
      num: 3,
      name: 'Act 3 · The Nine Hells',
      short: 'Act 3: The Hells',
      sub: 'River Styx, Mephisto Forge & the Ninth Throne',
      maxTier: 4,
      bossName: 'Orcus, Prince of Undeath',
      extraEliteId: 'horned_devil',
      campfireArt: 'event_campfire_act3',
      rousingArt: 'event_campfire_act3',
      victoryArt: 'event_victory_act3',
      innkeepers: [
        { key: 'npc_ferryman', name: 'The Ferryman', place: 'Styx Crossing', quip: 'Match a Tier 3 copy (35g) to ascend to Tier 4 and claim an Epic Boon.' },
      ],
      shopkeepers: [
        { key: 'npc_hell_smith', name: 'Hell Smith', place: 'Mephisto Forge', quip: 'Epic and Legendary armaments tempered in brimstone to slay archfiends.' },
        { key: 'npc_contract_devil', name: 'Contract Devil', place: 'Infernal Exchange', quip: 'Sign in ink, pay in gold, survive the Ninth Circle.' },
      ],
    },
  };

  function curAct(run) { return (run && run.act) || 1; }
  function getActMeta(act) { return ACT_META[act || 1] || ACT_META[1]; }
  function curBoardMax(run) { return (run && run.boardMax) || ECON.boardMax; }
  function curSellRate(run) { return (run && run.homebrews && run.homebrews.some(h => h.id === 'hb_guild_discount')) ? 0.85 : ECON.sellBack; }
  function getRunEncounter(run) {
    const a = curAct(run);
    if (a === 3) return act3EncOf(run);
    if (a === 2) return act2EncOf(run);
    return encOf(run);
  }
  function cellOpenForRun(run, x, y) {
    const enc = getRunEncounter(run);
    if (SOUTH_NORTH && y < 5) return false;
    if (!SOUTH_NORTH && x > 3) return false;
    return !(enc.terrain || []).some(([k, tx, ty]) => tx === x && ty === y && ['wall', 'chasm', 'water', 'crates', 'forge', 'gate', 'rock', 'lava'].includes(k));
  }
  function curAutoPlace(run, rec, forceBench) {
    const a = curAct(run);
    if (a === 3) return autoPlaceAct3(run, rec, forceBench);
    if (a === 2) return autoPlaceAct2(run, rec, forceBench);
    return autoPlace(run, rec, forceBench);
  }
  function curEnterShop(run) {
    const a = curAct(run);
    run.rerollCost = 1;
    run.rerolled = false;
    run.shopRerolls = 0;
    run.gilthraxAteShop = false;
    if (a === 3) rollAct3Shop(run);
    else if (a === 2) rollAct2Shop(run);
    else rollShop(run);
  }
  function curOfferPrice(run, o) {
    const a = curAct(run);
    if (o.kind === 'slot4') return (ACT2_CFG && ACT2_CFG.economy.slot4) || 55;
    if (o.kind === 'slot5') return (ACT3_CFG && ACT3_CFG.economy.slot5) || 75;
    if (a === 3) return act3OfferPrice(run, o);
    if (a === 2) return act2OfferPrice(run, o);
    return offerPrice(run, o);
  }
  function curRerollCost(run) {
    const hasGuild = (run.homebrews || []).some(h => h.id === 'hb_guild_discount');
    const freeLeft = hasGuild ? Math.max(0, 2 - (run.shopRerolls || 0)) : 0;
    return freeLeft > 0 ? 0 : run.rerollCost;
  }
  function curReroll(run) {
    const a = curAct(run);
    if (a === 3) return rerollAct3(run);
    if (a === 2) return rerollAct2(run);
    const cost = curRerollCost(run);
    if (run.gold < cost) return false;
    run.gold -= cost;
    if (cost > 0) run.rerollCost++;
    run.shopRerolls = (run.shopRerolls || 0) + 1;
    run.rerolled = true;
    run.rerollsTotal = (run.rerollsTotal || 0) + 1;
    rollShop(run);
    return true;
  }
  function canBuyHeroInRun(run, o) {
    const a = curAct(run);
    const maxTier = getActMeta(a).maxTier || 2;
    const offerTier = typeof o === 'string' ? 1 : (o.tier || 1);
    const id = typeof o === 'string' ? o : o.id;
    const owned = run.roster.find(r => r.id === id);
    if (owned) return owned.tier < maxTier && owned.tier === offerTier;
    return run.roster.length < curBoardMax(run) + ECON.benchMax;
  }
  function buyOfferInRun(run, o) {
    if (!o || o.sold) return { ok: false, why: 'Sold out.' };
    const p = curOfferPrice(run, o);
    if (run.gold < p) return { ok: false, why: 'Not enough gold.' };
    if (o.kind === 'slot4' || o.kind === 'slot5') {
      run.gold -= p; o.sold = true;
      run.boardMax = o.kind === 'slot5' ? 5 : 4;
      const b = onBench(run)[0];
      if (b) curAutoPlace(run, b, false);
      playSfx('shopBuy');
      return { ok: true, slotExpanded: run.boardMax };
    }
    if (o.kind === 'homebrew') {
      run.homebrews = run.homebrews || [];
      if (run.homebrews.some(h => h.id === o.id)) return { ok: false, why: 'You already have that Homebrew rule.' };
      if (run.homebrews.length >= HOMEBREW_MAX) return { ok: false, why: `Homebrew slots full (${HOMEBREW_MAX}/${HOMEBREW_MAX}). Sell one first to pivot!` };
      run.gold -= p; o.sold = true;
      addHomebrew(run, o.id, p);
      playSfx('shopBuy');
      return { ok: true, homebrewId: o.id };
    }
    if (o.kind === 'item') {
      run.gold -= p; o.sold = true;
      run.stash.push({ id: o.id, wins: 0, paid: p });
      playSfx('shopBuy');
      return { ok: true, itemId: o.id };
    }
    if (o.kind === 'hero') {
      const a = curAct(run);
      const maxTier = getActMeta(a).maxTier || 2;
      const offerTier = o.tier || 1;
      const owned = run.roster.find(r => r.id === o.id);
      if (owned) {
        if (owned.tier >= maxTier) return { ok: false, why: `${HEROES[o.id].name} is already max tier for Act ${a}.` };
        if (owned.tier !== offerTier) return { ok: false, why: `Requires a Tier ${owned.tier} copy to rank up.` };
        run.gold -= p; o.sold = true;
        owned.tier++;
        owned.copies = owned.tier === 2 ? 2 : owned.tier === 3 ? 4 : 8;
        owned.spent = (owned.spent || 0) + p;
        playSfx('shopBuy');
        if (owned.tier === 2) { run.rankUps = (run.rankUps || 0) + 1; return { ok: true, rankUp: owned, needPath: owned }; }
        if (owned.tier === 3) { run.t3RankUps = (run.t3RankUps || 0) + 1; return { ok: true, rankUp: owned, needClassBoon: owned }; }
        if (owned.tier === 4) { run.t4RankUps = (run.t4RankUps || 0) + 1; return { ok: true, rankUp: owned, needEpicBoon: owned }; }
      }
      if (run.roster.length >= curBoardMax(run) + ECON.benchMax) return { ok: false, why: 'Board and bench are full.' };
      run.gold -= p; o.sold = true;
      const rec = {
        uid: run.uid++, id: o.id, tier: offerTier,
        copies: offerTier === 3 ? 4 : offerTier === 2 ? 2 : 1,
        items: [], t2: null, t3: null, t4: null, mc: null, train: {}, pos: null, spent: p,
      };
      run.roster.push(rec);
      curAutoPlace(run, rec, false);
      playSfx('shopBuy');
      return {
        ok: true,
        recruited: rec,
        needPath: offerTier >= 2 ? rec : null,
        needClassBoon: offerTier >= 3 ? rec : null,
      };
    }
    return { ok: false, why: 'Unknown offer.' };
  }
  function curStartFight(run) {
    const a = curAct(run);
    const enc = getRunEncounter(run);
    const units = onBoard(run).map(r => makeHeroUnit(r));
    const meta = getActMeta(a);
    const F = makeFight(enc, units, {
      headless: false,
      act: a,
      homebrews: run.homebrews || [],
      extraElite: run.bargainElite && run.fight < 5,
      extraEliteId: meta.extraEliteId,
      campWard: run.fight === 5 && run.campWard,
      runGold: run.gold,
    });
    F.isBoss = run.fight === 5;
    F.doubleGold = run.bargainElite && run.fight < 5;
    return F;
  }
  function curFinishFight(run, F) {
    const a = curAct(run);
    if (a === 1) {
      const res = finishFight(run, F);
      res.act = 1;
      res.t = F.t;
      res.name = F.enc.name;
      return res;
    }
    carryBack(F);
    const actCfg = a === 3 ? ACT3_CFG : ACT2_CFG;
    const heroesRes = F.units.filter(u => u.side === 'H' && !u.summon);
    const hpLeft = heroesRes.reduce((s, h) => s + Math.max(0, h.hp), 0);
    const hpMax = heroesRes.reduce((s, h) => s + h.maxHp, 0);
    const res = {
      act: a, fight: run.fight, name: F.enc.name, result: F.result, t: F.t,
      hpLostPct: hpMax ? 1 - hpLeft / hpMax : 1,
      gold: 0, interest: 0, combatGold: F.gold, piggy: 0, piggyPayout: 0, freeLoss: false,
      heroes: heroesRes.map(h => ({ id: h.id, name: h.name, alive: h.alive, hp: h.hp, maxHp: h.maxHp, killedBy: h.killedBy, dmg: h.stat.dmg, abDmg: h.stat.abDmg, heal: h.stat.heal, ward: h.stat.ward, taken: h.stat.taken })),
    };
    run.gold += F.gold;
    if (F.result === 'win') {
      res.interest = Math.floor(Math.min(run.gold, ECON.interestCap) / ECON.interestPer);
      res.gold = (F.isBoss ? actCfg.economy.boss : actCfg.economy.win) * (F.doubleGold ? 2 : 1);
      run.gold += res.gold + res.interest;
      if (!run.piggy.broken) { run.piggy.amt += ECON.piggyPerWin; res.piggy = ECON.piggyPerWin; }
      for (const r of onBoard(run)) for (const ir of r.items) ir.wins = (ir.wins || 0) + 1;
      run.bargainElite = false;
      run.fight++;
      if (F.isBoss) {
        if (a === 2) run.phase = 'rousing2';
        else { run.won = true; run.over = true; run.phase = 'victory'; }
      } else if (run.fight === 5) run.phase = 'campfire';
      else run.phase = 'choice';
    } else {
      if (!run.piggy.broken) {
        run.piggy.broken = true;
        res.piggyPayout = run.piggy.amt;
        run.gold += run.piggy.amt;
        run.piggy.amt = 0;
        res.freeLoss = true;
        run.bargainElite = false;
        run.phase = 'shop-retry';
      } else {
        run.over = true;
        run.phase = 'defeat';
      }
    }
    run.history.push(res);
    return res;
  }

  function enterRousingHall(run, nextAct) {
    run.act = nextAct;
    run.fight = 0;
    run.over = false;
    run.won = false;
    run.campWard = false;
    run.bargainElite = false;
    run.extraCard = false;
    run.gilthraxAteShop = false;
    run.homebrews = run.homebrews || [];
    run.boardMax = run.boardMax || ECON.boardMax;
    if (nextAct === 2) {
      run.act2BossId = 'blackrazor';
      run.act2Encounters = generateAct2Encounters();
      rollRousingShop(run);
    } else {
      run.act3BossId = 'orcus';
      run.act3Encounters = generateAct3Encounters();
      rollRousing2Shop(run);
    }
    run.phase = 'rousing';
    const sub = nextAct === 2 ? 'Act 1 Cleared · Prepare for White Plume Mountain' : 'Act 2 Cleared · Prepare for The Nine Hells';
    wipeTo(`Rousing Hall — Act ${nextAct}`, sub, () => {
      S.selectedStashIdx = -1;
      S.screen = 'rousing';
      render();
    });
  }

  // ---------------- Economy UI helpers ----------------
  function unequipItem(rec, idx) {
    const [ir] = rec.items.splice(idx, 1);
    if (ir) S.run.stash.push(ir);
    S.selectedStashIdx = -1;
    render();
  }
  // Delicious Hoard (Gilthrax path, cast pass 1): devour 1 equipped item per shop visit for permanent scores and max HP, plus a small refund.
  function hoardOf(rec) { const c = HEROES[rec.id] && HEROES[rec.id].cfg && HEROES[rec.id].cfg.cast1; return rec.tier >= 2 && rec.t2 === 0 && c && c.hoard ? c.hoard : null; }
  function devourPreview(rec, ir) {
    const H = hoardOf(rec);
    if (!H || !ir) return null;
    const it = ITEMS[ir.id];
    if (!it) return null;
    const statParts = Object.entries(it.stats || {}).filter(([, v]) => v).map(([k, v]) => `+${v} ${k}`);
    const hp = (H.hpByRarity && H.hpByRarity[it.rar]) || 0;
    const refund = Math.floor((ir.paid || it.price || 0) * (H.refundShare || 0));
    const permParts = statParts.concat(hp ? [`+${hp} HP`] : []);
    const shortLabel = permParts.concat(refund ? [`+${refund}g`] : []).join(', ');
    return { it, statParts, hp, refund, permParts, shortLabel };
  }
  function devourItem(rec, idx) {
    const H = hoardOf(rec); if (!H) return;
    if (S.run && S.run.gilthraxAteShop) { toast('Gilthrax can only devour 1 item per shop visit!'); return; }
    const ir = rec.items[idx]; if (!ir) return;
    const prev = devourPreview(rec, ir);
    rec.items.splice(idx, 1);
    rec.hoard = rec.hoard || { stats: {}, hp: 0, eaten: 0 };
    for (const k in (prev.it.stats || {})) rec.hoard.stats[k] = (rec.hoard.stats[k] || 0) + prev.it.stats[k];
    rec.hoard.hp += prev.hp;
    rec.hoard.eaten++;
    if (S.run) { S.run.gold += prev.refund; S.run.gilthraxAteShop = true; }
    toast(`Gilthrax devoured ${prev.it.name}: ${prev.permParts.join(', ')} permanently${prev.refund ? ` (+${prev.refund}g)` : ''}! (1/shop used)`);
    render();
  }
  function hoardHTML(rec) {
    if (!rec.hoard || !rec.hoard.eaten) return '';
    const parts = Object.entries(rec.hoard.stats || {}).filter(([, v]) => v).map(([k, v]) => `+${v} ${k}`).concat(rec.hoard.hp ? [`+${rec.hoard.hp} HP`] : []);
    return `<span class="scale-track-pill" ${tipAttr('Run Scaling · Delicious Hoard', `${rec.hoard.eaten} item${rec.hoard.eaten > 1 ? 's' : ''} devoured this run (1 per shop visit). Permanent stats kept for the entire campaign.`)}>🐉 Hoard (${rec.hoard.eaten}): ${parts.join(', ')}</span>`;
  }
  function sellStashItem(idx) {
    const [ir] = S.run.stash.splice(idx, 1);
    if (!ir) return;
    const it = ITEMS[ir.id];
    const refund = Math.max(1, Math.floor((ir.paid || it.price) * curSellRate(S.run)));
    S.run.gold += refund;
    S.selectedStashIdx = -1;
    toast(`Sold ${it.name} for +${refund}g`);
    render();
  }
  function sellHomebrewAt(idx) {
    const hb = (S.run.homebrews || [])[idx];
    if (!hb) return;
    const def = HOMEBREWS[hb.id];
    const refund = sellHomebrew(S.run, idx);
    toast(`Sold Homebrew "${def ? def.name : hb.id}" for +${refund}g`);
    render();
  }
  function sellHeroRec(rec) {
    if (S.run.roster.length <= 1) return toast('Cannot sell your last hero!');
    const idx = S.run.roster.indexOf(rec);
    if (idx < 0) return;
    for (const ir of rec.items) S.run.stash.push(ir);
    S.run.roster.splice(idx, 1);
    const baseSpent = rec.spent || heroCost(rec.tier);
    const refund = Math.max(1, Math.floor(baseSpent * curSellRate(S.run)));
    S.run.gold += refund;
    if (onBoard(S.run).length === 0 && S.run.roster.length > 0) curAutoPlace(S.run, S.run.roster[0], false);
    toast(`Sold ${HEROES[rec.id].name} for +${refund}g`);
    render();
  }
  function toggleBoardBench(rec) {
    const maxB = curBoardMax(S.run);
    if (rec.pos) {
      if (onBoard(S.run).length <= 1) return toast('Keep at least 1 hero on the board.');
      if (onBench(S.run).length >= ECON.benchMax) return toast('Bench is full.');
      rec.pos = null;
    } else {
      if (onBoard(S.run).length >= maxB) return toast(`Board is full (max ${maxB}).`);
      curAutoPlace(S.run, rec, false);
    }
    render();
  }

  // ---------------- Flow ----------------
  function startNewRun(customSeed) {
    cancelFightLoop();
    const parsed = parseInt(customSeed, 10);
    S.seed = Number.isFinite(parsed) && parsed > 0 ? parsed : (Math.floor(Math.random() * 900000) + 100000);
    S.run = newRun(S.seed);
    S.run.act = 1;
    S.run.boardMax = ECON.boardMax;
    S.run.homebrews = [];
    // Test hook: #offer=leagues,dane,bram puts those heroes in the opening pick (for trying a hero out).
    const hashOffer = (() => { try { const m = /offer=([a-z_,]+)/.exec(location.hash || ''); return m ? m[1].split(',').filter(id => HEROES[id]).slice(0, 3) : null; } catch (e) { return null; } })();
    S.starters = hashOffer && hashOffer.length ? hashOffer : starterOffers();
    S.selectedStashIdx = -1;
    S.selectedDeployUid = null;
    S.modal = null;
    S.choiceSub = null;
    S.lastRes = null;
    wipeTo('Act 1 · Phandelver', `Seed #${S.seed}`, () => {
      S.screen = 'starter';
      render();
    });
  }

  function pickStarter(id) {
    addHero(S.run, id, { spent: 0 });
    S.run.starter = id;
    const def = HEROES[id];
    wipeTo('Act 1 · Camp Shop', 'Prepare for Fight 1 of 6', () => {
      curEnterShop(S.run);
      S.screen = 'shop';
      render();
      showEventPopup({
        img: portraitSrc(id),
        eyebrow: 'Party Formed',
        title: `${def.name} Joins Your Party!`,
        body: `You begin with ${ECON.start}g. Recruit allies or pick up gear before Fight 1.`,
        tone: 'gold',
        cta: 'To the Shop',
      });
    });
  }

  function goToDeploy() {
    if (!onBoard(S.run).length) return toast('Place at least 1 hero on the board!');
    for (const r of onBoard(S.run)) {
      if (!cellOpenForRun(S.run, r.pos.x, r.pos.y)) {
        r.pos = null;
        curAutoPlace(S.run, r, false);
      }
    }
    const enc = getRunEncounter(S.run);
    const meta = getActMeta(curAct(S.run));
    wipeTo(`${meta.short} · Fight ${S.run.fight + 1}/6`, enc.name, () => {
      S.selectedDeployUid = onBoard(S.run)[0] ? onBoard(S.run)[0].uid : null;
      S.inspectTarget = onBoard(S.run)[0] ? { kind: 'rec', data: onBoard(S.run)[0] } : null;
      S.screen = 'deploy';
      render();
      drawDeployCanvas();
    });
  }

  function launchFight() {
    if (!onBoard(S.run).length) return toast('Place at least 1 hero on the board!');
    if (window.BB_SFX) window.BB_SFX.unlock();
    S.fight = curStartFight(S.run);
    S.visUnits.clear();
    for (const u of S.fight.units) {
      S.visUnits.set(u.fid, { x: u.x, y: u.y, lx: 0, ly: 0, flash: 0, castGlow: 0, dispHp: u.hp });
    }
    S.visFx = [];
    if (S.combatFx) S.combatFx.reset();
    S.floaters = [];
    S.delayedEvs = [];
    S.deathAnims = [];
    S.unitTelemetry = new Map();
    S.richLog = [];
    S.autopsyInspect = false;
    S.evCursor = 0;
    S.fxCursor = 0;
    S.paused = false;
    S.tickAcc = 0;
    S.lastFrame = performance.now();
    S.inspectTarget = { kind: 'unit', data: S.fight.units.find(u => u.side === 'H') || S.fight.units[0] };
    S.screen = 'fight';
    render();
    S.rafId = requestAnimationFrame(fightLoop);
  }

  function cancelFightLoop() {
    if (S.rafId) { cancelAnimationFrame(S.rafId); S.rafId = 0; }
  }

  function finishLiveFight() {
    cancelFightLoop();
    const F = S.fight;
    ingestFightEvents();
    const res = curFinishFight(S.run, F);
    S.lastRes = res;
    S.autopsyInspect = false;
    S.modal = { kind: 'autopsy', res };
    render();
    drawFightCanvas(0);
  }

  function proceedAfterAutopsy() {
    const res = S.lastRes;
    S.modal = null;
    S.autopsyInspect = false;
    const run = S.run;
    const act = curAct(run);
    const meta = getActMeta(act);
    const phase = run.phase;
    if (phase === 'rousing') {
      enterRousingHall(run, 2);
    } else if (phase === 'rousing2') {
      enterRousingHall(run, 3);
    } else if (phase === 'victory') {
      wipeTo('Campaign Victory!', 'Orcus Falls · All 3 Acts Cleared', () => { S.screen = 'victory'; render(); });
    } else if (phase === 'defeat') {
      wipeTo('Defeat', `${meta.short} · Fallen at Fight ${run.fight + 1}`, () => { S.screen = 'defeat'; render(); });
    } else if (phase === 'shop-retry') {
      const payout = (res && res.piggyPayout) || 0;
      wipeTo(`${meta.short} · Shop`, 'Regroup & Retry', () => {
        curEnterShop(run);
        S.screen = 'shop';
        render();
        showEventPopup({
          svg: piggyIconSVG(true, 58),
          eyebrow: 'Safety Net Triggered',
          title: 'Piggy Bank Shattered!',
          html: `Your Piggy Bank broke and saved your run, paying out <b>+${payout}g</b>!<br/>Upgrade your party and retry Fight ${run.fight + 1}. <i>(Your next defeat ends the run unless mended at Campfire.)</i>`,
          tone: 'crimson',
          cta: 'Shop & Retry',
        });
      });
    } else if (phase === 'campfire') {
      wipeTo('Campfire Rest', `Before the Act ${act} Boss`, () => { S.screen = 'campfire'; render(); });
    } else if (phase === 'choice') {
      wipeTo('Aftermath', 'Choose Your Reward', () => {
        const n = run.extraCard ? 3 : 2;
        run.extraCard = false;
        if (act === 1) {
          S.choices = drawChoices(Object.assign(run, { extraCard: n === 3 }));
        } else {
          const deck = shuffle(act === 3 ? ACT3_CHOICE_DECK : ACT2_CHOICE_DECK);
          const seen = new Set();
          const picked = [];
          for (const card of deck) {
            if (seen.has(card.id)) continue;
            seen.add(card.id);
            picked.push(card);
            if (picked.length >= n) break;
          }
          S.choices = picked;
        }
        S.choiceSub = null;
        S.screen = 'choice';
        render();
      });
    } else {
      wipeTo(`${meta.short} · Shop`, `Prepare for Fight ${run.fight + 1} of 6`, () => {
        curEnterShop(run);
        S.screen = 'shop';
        render();
      });
    }
  }

  function openPathPicker(rec, onDone) {
    S.modal = { kind: 'path', rec, onDone };
    render();
  }
  function openClassBoonPicker(rec, onDone) {
    const cls = HEROES[rec.id].cls;
    let pool = (CLASS_BOONS_BY_CLS[cls] || []).slice();
    if (rec.mc) {
      const mcCls = Object.keys(CLASS_KW).find(c => CLASS_KW[c] === rec.mc);
      if (mcCls && mcCls !== cls && CLASS_BOONS_BY_CLS[mcCls]) pool = pool.concat(CLASS_BOONS_BY_CLS[mcCls]);
    }
    const offers = shuffle(pool).slice(0, 3);
    if (!offers.length) { if (onDone) onDone(); return; }
    S.modal = { kind: 'classBoon', rec, offers, onDone };
    render();
  }
  function openEpicBoonPicker(rec, onDone) {
    const offers = shuffle(EPIC_BOON_LIST).slice(0, 3);
    if (!offers.length) { if (onDone) onDone(); return; }
    S.modal = { kind: 'epicBoon', rec, offers, onDone };
    render();
  }
  function runPurchaseModals(res, onDone) {
    if (res.needPath) {
      openPathPicker(res.needPath, () => {
        if (res.needClassBoon) openClassBoonPicker(res.needClassBoon, onDone);
        else if (onDone) onDone();
        else render();
      });
    } else if (res.needClassBoon) {
      openClassBoonPicker(res.needClassBoon, onDone);
    } else if (res.needEpicBoon) {
      openEpicBoonPicker(res.needEpicBoon, onDone);
    } else if (onDone) onDone();
  }

  // ---------------- Live Stats & Run-Scaling Tracker ----------------
  function previewStats(rec) {
    const u = makeHeroUnit(rec);
    const bonusHp = (rec.carry && rec.carry.conquestHp) ? rec.carry.conquestHp : 0;
    return {
      hp: u.maxHp + bonusHp,
      ac: u.ac,
      sr: u.sr,
      eva: u.eva,
      pierce: u.pierce,
      stats: u.stats,
      iv: atkIv(u),
      atkDice: `${(u.atk.n || 1) + (RULES.attackGrowth ? RULES.attackGrowth.extraDicePerTier * (u.tier - 1) : 0)}d${upDie(u.atk.x, u.dieUp)}`,
      flat: (u.atk.stat ? (u.atk.half ? Math.floor(u.m(u.atk.stat) / 2) : u.m(u.atk.stat)) : 0) + (u.atk.flat || 0) + (u.flat || 0),
      type: u.atk.type || 'phys',
      range: u.range,
      sc: Math.min(u.maxCharge, (u.sc || 0) + Math.min(RULES.charge.chaStartChargeMax, Math.max(0, RULES.charge.chaStartChargePerModifier * u.m('CHA')))),
      maxCharge: u.maxCharge,
      cr: u.cr,
      regen: u.regen,
    };
  }

  function runScalingHTML(rec, run) {
    if (!rec) return '';
    const pills = [];
    if (rec.id === 'dane' && rec.tier >= 2 && rec.t2 === 0) {
      const st = (rec.carry && rec.carry.duelStacks) || 0;
      pills.push(`<span class="scale-track-pill" ${tipAttr('Run Scaling · Duelist', `Permanent Smite bonus earned from Duel kills across the run (${st}d4 Radiant ≈ +${Math.round(st * 2.5)} avg).`)}>⚔ Duelist: ${st} kills (+${st}d4 / ~${Math.round(st * 2.5)})</span>`);
    }
    if (rec.id === 'lady_malice') {
      const hp = (rec.carry && rec.carry.conquestHp) || 0;
      const cap = (rec.tier >= 2 && rec.t2 === 0 ? 120 : 60) * (rec.tier || 1);
      pills.push(`<span class="scale-track-pill" ${tipAttr('Run Scaling · Conquest Aura', 'Permanent Max HP harvested from kills inside Conquest Aura across the run.')}>🩸 Harvested: +${hp}/${cap} Max HP</span>`);
    }
    if (rec.id === 'gains' && rec.tier >= 2 && rec.t2 === 0) {
      const g = (run && run.gold) || 0;
      const bonus = 3 + Math.min(8, 2 * Math.floor(g / 10));
      pills.push(`<span class="scale-track-pill" ${tipAttr('Live Scaling · Compound Interest', `Bonus Gilded Beam dice from your current gold hoard (+${bonus}d8 ≈ +${Math.round(bonus * 4.5)} avg).`)}>💰 Hoard: +${bonus}d8 (${g}g)</span>`);
    }
    if (rec.id === 'tova' && rec.tier >= 2 && rec.t2 === 1) {
      const g = (run && run.gold) || 0;
      const bonus = Math.min(12, Math.floor(g / 10) * 2);
      pills.push(`<span class="scale-track-pill" ${tipAttr('Live Scaling · Golden Talons', 'Bonus Falcon damage from your current gold hoard (+2 per 10g, max +12).')}>🦅 Talons: +${bonus} dmg (${g}g)</span>`);
    }
    if (rec.id === 'toot' && rec.tier >= 2 && rec.t2 === 0) {
      const g = (run && run.gold) || 0;
      const bonus = Math.min(60, Math.floor(g / 5) * 3);
      pills.push(`<span class="scale-track-pill" ${tipAttr('Live Scaling · Mint Condition', 'Bonus Coin Soldier HP from your current gold hoard (+3 HP per 5g, max +60).')}>🪙 Mint: +${bonus} HP (${g}g)</span>`);
    }
    if (rec.hoard && rec.hoard.eaten) {
      pills.push(hoardHTML(rec));
    }
    if (rec.items && rec.items.length) {
      for (const ir of rec.items) {
        const it = ITEMS[ir.id];
        if (it && it.scale) {
          const w = ir.wins || 0;
          const v = Math.min(it.scale.cap, it.scale.per * w);
          const lbl = it.scale.f === 'as' ? `+${Math.round(v * 100)}% AS` : `+${v} dmg`;
          pills.push(`<span class="scale-track-pill" ${tipAttr(`Item Scaling · ${it.name}`, `${w} win${w === 1 ? '' : 's'} equipped (${lbl} / cap ${it.scale.f === 'as' ? Math.round(it.scale.cap * 100) + '%' : it.scale.cap}).`)}>📈 ${esc(it.name)}: ${lbl} (${w}w)</span>`);
        }
      }
    }
    if (rec.train) {
      const tr = Object.entries(rec.train).filter(([, v]) => v > 0).map(([k, v]) => `+${v} ${k}`).join(', ');
      if (tr) pills.push(`<span class="scale-track-pill">▲ Trained: ${esc(tr)}</span>`);
    }
    return pills.length ? `<div class="row" style="gap:4px;flex-wrap:wrap;">${pills.join('')}</div>` : '';
  }

  // ---------------- Readable Damage Average Helper ----------------
  function diceRangeStr(n, x, flat) {
    const lo = Math.max(1, Math.round(n + flat));
    const hi = Math.max(lo, Math.round(n * x + flat));
    const avgRaw = ((n * (x + 1)) / 2 + flat);
    const avg = Math.round(avgRaw * 10) / 10;
    const avgInt = Math.max(1, Math.round(avgRaw));
    return { lo, hi, avg, avgInt, label: lo === hi ? `${lo}` : `${lo}–${hi}` };
  }
  function inferDmgKind(ctxAfter, ctxBefore, fallbackType) {
    const after = (ctxAfter || '').slice(0, 38).toLowerCase();
    const before = (ctxBefore || '').slice(-32).toLowerCase();
    if (/\bward\b|\bshield/.test(after) || /\bward\b/.test(before)) return 'ward';
    if (/\bheal|\bbonus hp\b|\bhp\b/.test(after) || /\bheal[a-z]*\b/.test(before)) return 'heal';
    if (/\bradiant\b|\bsmite\b/.test(after) || /\bradiant\b|\bsmite\b/.test(before)) return 'radiant';
    if (/\bmagic\b|\barcane\b|\bchaotic\b/.test(after)) return 'magic';
    if (/\bburn\b|\bfire\b|\bflame\b/.test(after)) return 'burn';
    if (/\bpoison\b/.test(after)) return 'poison';
    if (/\bbleed\b/.test(after)) return 'bleed';
    if (/\bphysical\b|\bblade\b|\bweapon\b/.test(after)) return 'phys';
    if (fallbackType === 'radiant' || fallbackType === 'magic' || fallbackType === 'phys') return fallbackType;
    return 'phys';
  }
  function humanizeDice(text, st, tierNum, fallbackType) {
    if (!text || S.showRawDice) return annotateKw(text);
    const t = Math.max(1, tierNum || 1);
    const statMod = k => (st && st.stats && st.stats[k] != null) ? mod(st.stats[k]) : 0;
    const tokens = [];
    const rawStr = String(text);
    // Replace dice expressions with safe placeholders BEFORE annotateKw so esc() never escapes our HTML
    const tokenized = rawStr.replace(
      /(\+?)(\d+)d(\d+)(\/tier)?(?:\s*\+\s*(?:(\d+)\s*[×x]\s*(STR|DEX|CON|INT|WIS|CHA)|half\s+(STR|DEX|CON|INT|WIS|CHA)|(STR|DEX|CON|INT|WIS|CHA)))?/g,
      (full, leadPlus, nStr, xStr, perTier, multStr, mStat, halfStat, soloStat, offset) => {
        const baseN = Number(nStr) * (perTier ? t : 1);
        const x = Number(xStr);
        let flat = 0;
        let modBreakdown = '';
        if (mStat) {
          const mv = statMod(mStat);
          flat = Number(multStr || 1) * mv;
          modBreakdown = ` + ${multStr}×${mStat} (${fmtMod(flat)})`;
        } else if (halfStat) {
          flat = Math.floor(statMod(halfStat) / 2);
          modBreakdown = ` + ½${halfStat} (${fmtMod(flat)})`;
        } else if (soloStat) {
          flat = statMod(soloStat);
          modBreakdown = ` + ${soloStat} (${fmtMod(flat)})`;
        }
        const rng = diceRangeStr(baseN, x, flat);
        const diceAvg = Math.round(((baseN * (x + 1)) / 2) * 10) / 10;
        const kind = inferDmgKind(rawStr.slice(offset + full.length), rawStr.slice(0, offset), fallbackType);
        const tip = tipAttr(
          `D&D Roll: ${full}`,
          `Tier ${t}: ${baseN}d${x} (avg ${diceAvg})${modBreakdown} = ${rng.avg} avg (range ${rng.label}).`
        );
        const idx = tokens.length;
        tokens.push(`<span class="dmg-avg-pill dmg-${kind}" ${tip}>${leadPlus}${rng.avgInt}</span>`);
        return `@@DICE_TOK_${idx}@@`;
      }
    );
    let html = annotateKw(tokenized);
    for (let i = 0; i < tokens.length; i++) {
      html = html.replace(`@@DICE_TOK_${i}@@`, tokens[i]);
    }
    return html;
  }

  // ---------------- Hero Keyword Circular Badges (Left Portrait Rail) ----------------
  const KW_BADGE_META = {
    burn:     { icon: '🔥', bg: '#fff1e0', rim: '#e65c00', fg: '#b83c00', title: 'Burn', desc: 'Applies or amplifies Burn damage over time.' },
    poison:   { icon: '☠', bg: '#eefce2', rim: '#4ca614', fg: '#236304', title: 'Poison', desc: 'Inflicts stacking Poison damage over time.' },
    bleed:    { icon: '🩸', bg: '#ffe8ec', rim: '#d92638', fg: '#9c0e1c', title: 'Bleed', desc: 'Causes stacking Bleed physical damage over time.' },
    radiant:  { icon: '☀', bg: '#fff9d6', rim: '#d49a00', fg: '#a66d00', title: 'Radiant / Smite', desc: 'Deals Radiant damage that ignores both AC and SR.' },
    heal:     { icon: '💚', bg: '#e6faee', rim: '#209c52', fg: '#126e36', title: 'Healing', desc: 'Restores HP to self or allies.' },
    ward:     { icon: '🛡', bg: '#e4f6ff', rim: '#168ec4', fg: '#0c5c88', title: 'Ward', desc: 'Grants absorbing Ward shields.' },
    stun:     { icon: '⚡', bg: '#fff6d1', rim: '#cc8c00', fg: '#8c5a00', title: 'Stun / Stagger', desc: 'Interrupts and locks down enemies with Stun or Stagger.' },
    slow:     { icon: '❄', bg: '#e6f7ff', rim: '#1a94d6', fg: '#0b5e94', title: 'Slow / Control', desc: 'Slows, roots, or debilitates enemy movement and rolls.' },
    mark:     { icon: '◎', bg: '#e6faec', rim: '#22a64e', fg: '#0f6b2e', title: "Hunter's Mark", desc: 'Marks foes for bonus damage and synergy triggers.' },
    hex:      { icon: '☽', bg: '#f5e8ff', rim: '#8f30d6', fg: '#5e149c', title: 'Hex', desc: 'Hexes foes to unlock bonus effects and procs.' },
    evasion:  { icon: '💨', bg: '#eceeff', rim: '#5868cc', fg: '#2d3b94', title: 'Evasion / Stealth', desc: 'Dodges incoming attacks or hides in Stealth.' },
    summon:   { icon: '✦', bg: '#e4f7ff', rim: '#1692c4', fg: '#0a5e85', title: 'Summon', desc: 'Summons allies, decoys, or constructs onto the board.' },
    charge:   { icon: '🔋', bg: '#fff5d6', rim: '#cc8e14', fg: '#855400', title: 'Charge Battery / Steal', desc: 'Feeds ally ability charge or steals enemy charge.' },
    wild:     { icon: '🐾', bg: '#edfadc', rim: '#4fa31c', fg: '#2a630a', title: 'Wild Shape', desc: 'Transforms into a beast/entity form with bonus HP.' },
    gold:     { icon: '💰', bg: '#fff6d6', rim: '#c98e0e', fg: '#825600', title: 'Gold Scaling', desc: 'Generates or scales directly with gold.' },
    crit:     { icon: '★', bg: '#fff1d6', rim: '#d67c0a', fg: '#9c4c00', title: 'Crit / Burst', desc: 'Guaranteed Crits, executes, or high-impact bursts.' },
    necrosis: { icon: '💀', bg: '#f2e6ff', rim: '#7c2ec9', fg: '#4a1285', title: 'Necrosis', desc: 'Reduces or blocks enemy healing with Necrosis.' },
    haste:    { icon: '⏩', bg: '#fff0db', rim: '#d96c0a', fg: '#994200', title: 'Attack Speed / Haste', desc: 'Boosts attack speed or triggers rapid multi-strikes.' },
    rage:     { icon: '💢', bg: '#ffe8e6', rim: '#d42c24', fg: '#94120c', title: 'Rage / Taunt', desc: 'Rages for damage reduction and front-line durability.' },
  };
  const HERO_KW_LIST = {
    arthur: ['stun', 'haste', 'ward'],
    bram: ['burn', 'stun', 'heal'],
    faelan: ['ward', 'charge'],
    wallaby: ['crit', 'gold'],
    dane: ['radiant', 'ward'],
    lorcan: ['mark', 'haste'],
    juniper: ['wild', 'heal'],
    rosalind: ['slow', 'charge', 'ward'],
    zark: ['rage', 'stun'],
    naill: ['stun', 'haste'],
    nettle: ['hex', 'burn'],
    pillar: ['ward', 'stun'],
    laurel: ['heal', 'radiant'],
    lumen: ['radiant', 'hex', 'heal'],
    jamison: ['heal', 'ward'],
    zoe: ['ward', 'haste'],
    gilthrax: ['gold', 'burn'],
    velith: ['poison', 'evasion', 'crit'],
    cinder: ['burn', 'haste'],
    gains: ['gold', 'charge'],
    corvin: ['mark', 'haste', 'slow'],
    saint: ['summon', 'evasion'],
    kaska: ['wild', 'heal'],
    toot: ['summon', 'gold', 'ward'],
    father_gorr: ['summon', 'radiant', 'crit'],
    morel: ['summon', 'poison', 'wild'],
    tova: ['summon', 'mark', 'gold'],
    bellin: ['summon', 'necrosis'],
    thia: ['burn', 'wild'],
    orlo: ['charge', 'haste'],
    leagues: ['summon', 'slow'],
    ylowyn: ['evasion', 'slow', 'charge'],
    chuk: ['crit', 'charge'],
    durn: ['rage', 'bleed'],
    corporal_tobbin: ['ward', 'charge'],
    vela: ['poison', 'necrosis'],
    lady_malice: ['radiant', 'heal'],
    malthrax: ['bleed', 'slow', 'heal'],
    falcorn: ['evasion', 'crit'],
    moxie: ['haste', 'charge'],
    maxim: ['haste', 'crit'],
    suna: ['crit', 'slow'],
    petra: ['radiant', 'crit'],
    burbrax: ['burn', 'haste'],
    colony: ['mark', 'slow', 'poison'],
    nix: ['charge', 'slow'],
    rico: ['evasion', 'crit'],
    hewitt: ['haste', 'charge', 'ward'],
  };
  function heroKeywordBadgesHTML(id) {
    const list = HERO_KW_LIST[id] || [];
    if (!list.length) return '';
    return `<div class="hc-kw-rail">${list.slice(0, 3).map(k => {
      const b = KW_BADGE_META[k];
      if (!b) return '';
      return `<span class="hc-kw-pip" style="background:${b.bg};border-color:${b.rim};color:${b.fg};" ${tipAttr(b.title, b.desc)}>${b.icon}</span>`;
    }).join('')}</div>`;
  }

  // ---------------- Hero Card HTML ----------------
  function heroCardClass(tier, extra = '') {
    const t = Math.max(1, Math.min(4, tier || 1));
    return `hero-card card-full tier-${t}${extra ? ' ' + extra : ''}`;
  }
  function heroCardHTML(id, opts = {}) {
    const def = HEROES[id];
    const card = HERO_CARDS[id] || {};
    const rec = opts.rec || { uid: 0, id, tier: opts.displayTier || 1, items: [], t2: null, mc: null, train: {} };
    const tierNum = Math.max(1, Math.min(4, opts.displayTier || rec.tier || 1));
    const st = previewStats(rec);
    const clsColor = CLASS_COLORS[def.cls] || '#555';
    const tagline = card.tagline || (def.cfg.benchJob || def.cls);
    const SUMMON_HEROES = { toot: 'Coin Soldiers', father_gorr: 'Spiritual Weapon', tova: 'Falcon', bellin: 'Flesh Homunculus', saint: 'Mirror Double', morel: 'Mushroom Pods' };
    const summonTag = SUMMON_HEROES[id]
      ? `<span class="job-tag summon-tag" ${tipAttr('Summoner', `${def.name} summons ${SUMMON_HEROES[id]} onto the battlefield.`)}>✦ Summon</span>` : '';
    const kwRail = heroKeywordBadgesHTML(id);

    // Variant 1: Clean Shop Card (portrait, name, class, job, appealing short tagline)
    if (opts.variant === 'shop') {
      return `
        <div class="hc-stage hc-stage-shop" data-inspect-click>
          <img class="hc-splash" src="${portraitSrc(id)}" alt="${esc(def.name)}" />
          <div class="hc-stage-fade"></div>
          ${kwRail}
          ${opts.rankUp ? `<span class="hc-rankup-float">&uarr; Rank Up T${tierNum}</span>` : ''}
          <span class="hc-tier-badge">T${tierNum}</span>
        </div>
        <div class="hc-body hc-body-shop" data-inspect-click>
          <div class="hc-name">${esc(def.name)}</div>
          <div class="hc-meta">
            <span class="cls-tag" style="background:${clsColor}">${esc(def.cls)}</span>
            <span class="job-tag">${esc(def.cfg.benchJob || '')}</span>
            ${summonTag}
          </div>
          <div class="hc-tagline">${esc(tagline)}</div>
        </div>
      `;
    }

    const hd = HIT_DIE[def.cls] || 8;
    const abMult = ((RULES.abilityScores && RULES.abilityScores.abilitySizeMultiplier) || {})[(def.cfg && def.cfg.size) || 'medium'] || 1;
    const scoresHtml = STATS.map(k => {
      const val = st.stats[k];
      const m = mod(val);
      const isKey = k === def.key;
      const body = `${STAT_NAME[k]} ${val} (Modifier ${fmtMod(m)}). ${isKey ? 'Key stat for this hero’s d20 ability rolls. ' : ''}${abMult > 1 && def.cfg && (def.cfg.abilityMods || []).includes(k) ? `This hero’s ability adds it ×${abMult}. ` : ''}${STAT_ROLE[k]} Half-point modifiers round up or down at random.`;
      return `<span class="${isKey ? 'key' : ''}" ${tipAttr(`${STAT_NAME[k]} (${k})`, body)}>${k}<b>${val}</b>(${fmtMod(m)})</span>`;
    }).join('');
    const pathObj = rec.tier >= 2 && rec.t2 != null && card.paths && card.paths[rec.t2] ? card.paths[rec.t2] : null;
    const pathInfo = pathObj
      ? `<div class="hc-path-tag" ${tipAttr(`Path: ${pathObj.name}`, pathObj.text)}>Path: ${esc(pathObj.name)}</div>` : '';
    const t3Boon = rec.tier >= 3 && rec.t3 && CLASS_BOONS[rec.t3] ? CLASS_BOONS[rec.t3] : null;
    const t3Tag = t3Boon
      ? `<div class="hc-boon-tag t3" ${tipAttr(`Class Boon (T3): ${t3Boon.name}`, t3Boon.text)}>&#10022; ${esc(t3Boon.name)}</div>` : '';
    const t4Boon = rec.tier >= 4 && rec.t4 && EPIC_BOONS[rec.t4] ? EPIC_BOONS[rec.t4] : null;
    const t4Tag = t4Boon
      ? `<div class="hc-boon-tag t4" ${tipAttr(`Epic Boon (T4): ${t4Boon.name}`, t4Boon.text)}>&#9733; ${esc(t4Boon.name)}</div>` : '';
    const mcDesc = rec.mc ? (MULTICLASS_INFO[rec.mc] || '') : '';
    const mcBox = rec.mc
      ? `<div class="mc-box"><b>✦ Multiclass — ${esc(rec.mc)}:</b> ${humanizeDice(mcDesc, st, tierNum, st.type)}</div>` : '';
    const evaChip = st.eva > 0
      ? ` · <span class="kw" data-tip-kw="Evasion">${Math.round(st.eva * 100)}% Eva</span>` : '';
    const hpTip = tipAttr(`Health: ${st.hp} HP`, `Base ${BASE_HP} + ${RULES.hp.hitDiceAtTier * rec.tier}d${hd} class Hit Dice + CON modifier (${fmtMod(mod(st.stats.CON))}) × ${RULES.hp.hitDiceAtTier * rec.tier}${rec.items.length ? ' + item HP' : ''}.`);
    const acTip = tipAttr(`Armor Class: ${st.ac} (${resistPct(st.ac)}%)`, `Reduces incoming physical damage by ${resistPct(st.ac)}% using AC / (AC + ${RESIST_K}). Radiant damage ignores AC.`);
    const srTip = tipAttr(`Spell Resistance: ${st.sr} (${resistPct(st.sr)}%)`, `Reduces incoming magic damage and enemy control durations by ${resistPct(st.sr)}% using SR / (SR + ${RESIST_K}). Radiant damage ignores SR.`);
    const atkName = (def.atk && def.atk.name) || 'Basic Attack';
    const isCinderFlame = id === 'cinder' && rec.tier >= 2 && rec.t2 === 1;
    const dispAtkDice = isCinderFlame ? `${rec.tier}d6` : st.atkDice;
    const dispAtkFlat = isCinderFlame ? mod(st.stats.CHA) : st.flat;
    const parsedAtk = dispAtkDice.match(/(\d+)d(\d+)/);
    const atkRng = parsedAtk ? diceRangeStr(Number(parsedAtk[1]), Number(parsedAtk[2]), dispAtkFlat) : null;
    const atkKind = st.type === 'radiant' ? 'radiant' : st.type === 'magic' ? 'magic' : 'phys';
    const atkDispText = (!S.showRawDice && atkRng)
      ? `<span class="dmg-avg-pill dmg-${atkKind}">${atkRng.avgInt}</span>`
      : `${dispAtkDice}${dispAtkFlat ? fmtMod(dispAtkFlat) : ''}`;
    const atkTip = tipAttr(`${atkName} (${st.type})`, `D&D Roll: ${dispAtkDice}${dispAtkFlat ? fmtMod(dispAtkFlat) : ''}${atkRng ? ` = ${atkRng.avg} avg (range ${atkRng.label})` : ''} ${st.type} damage every ${st.iv.toFixed(2)}s.${isCinderFlame ? ' Upgraded by Living Flame (1d6/tier + CHA).' : ' Gains +1 weapon die per tier.'}`);
    const chgTip = tipAttr(`Ability Charge: ${st.maxCharge}`, `Starts fight with ${st.sc} charge (${def.job === 'hit' ? 'gains charge when hit' : def.job === 'attack' ? 'gains charge on basic attacks' : 'gains charge over time, faster with INT'}). Casts roll d20 + ${def.key} mod.`);
    const rngTip = tipAttr(`Attack Range: ${st.range}`, `Can target enemies up to ${st.range} square${st.range > 1 ? 's' : ''} away${st.range > 1 ? ' (requires line of sight)' : ' (melee)'}.`);
    const dispAbName = isCinderFlame ? 'Living Flame' : (card.abilityName || (def.cfg.ability && def.cfg.ability.name) || 'Ability');
    const dispAbText = isCinderFlame ? 'Ignite 1 / 1 / 2 Flame stacks (+20% attack speed each and extra Fire Bolts per attack). Spends 4 Sorcery Points to double stacks.' : (card.ability || '');
    const abFallbackType = (def.cfg.ability && def.cfg.ability.type) || st.type;

    return `
      <div class="hc-stage">
        <img class="hc-splash" src="${portraitSrc(id)}" alt="${esc(def.name)}" />
        <div class="hc-stage-fade"></div>
        ${kwRail}
        ${opts.rankUp ? `<span class="hc-rankup-float">&uarr; Rank Up T${tierNum}</span>` : ''}
        <span class="hc-tier-badge">T${tierNum}</span>
      </div>
      <div class="hc-body">
        <div class="hc-title">
          <div class="row between" style="align-items:baseline;">
            <div class="hc-name">${esc(def.name)}</div>
            <span class="hc-tagline-inline">${esc(tagline)}</span>
          </div>
          <div class="hc-meta">
            <span class="cls-tag" style="background:${clsColor}">${esc(def.cls)}</span>
            <span class="job-tag">${esc(def.cfg.benchJob || '')}</span>
            ${summonTag}
            <span ${rngTip}>Range ${st.range}</span>${evaChip}
          </div>
        </div>
        <div class="hc-stats">
          <div class="stat-cell" ${hpTip}><b>${st.hp}</b><span>HP</span></div>
          <div class="stat-cell" ${acTip}><b>${st.ac}</b><span>AC (${resistPct(st.ac)}%)</span></div>
          <div class="stat-cell" ${srTip}><b>${st.sr}</b><span>SR (${resistPct(st.sr)}%)</span></div>
          <div class="stat-cell" ${atkTip}><b>${atkDispText}</b><span>${st.iv.toFixed(2)}s</span></div>
        </div>
        ${opts.compact ? '' : `<div class="hc-scores">${scoresHtml}</div>`}
        <div class="hc-box"><b ${chgTip}>${esc(dispAbName)} (${st.maxCharge} chg):</b> ${humanizeDice(dispAbText, st, tierNum, abFallbackType)}</div>
        ${card.feature ? `<div class="hc-feat">${humanizeDice(card.feature, st, tierNum, st.type)}</div>` : ''}
        ${(pathInfo || t3Tag || t4Tag) ? `<div class="row" style="gap:4px;">${pathInfo}${t3Tag}${t4Tag}</div>` : ''}
        ${runScalingHTML(rec, S.run)}
        ${mcBox}
      </div>
    `;
  }

  function goldVaultHTML(run, compact = false) {
    const interest = Math.floor(Math.min(run.gold, ECON.interestCap) / ECON.interestPer);
    const goldTip = tipAttr(`Gold & Interest (+${interest}g)`, `After winning a fight, earn +1g interest for every ${ECON.interestPer}g you hold (counts up to ${ECON.interestCap}g for max +${ECON.interestCap / ECON.interestPer}g).`);
    return `
      <div class="gold-vault${compact ? ' compact' : ''}" ${goldTip}>
        <span class="gold-coin-emblem">G</span>
        <div>
          <div class="gold-vault-val">${run.gold}g</div>
          <div class="gold-vault-int">+${interest}g int</div>
        </div>
      </div>
    `;
  }

  // ---------------- Render Screens ----------------
  function playSfx(kind, opts) {
    if (!window.BB_SFX) return;
    window.BB_SFX.unlock();
    window.BB_SFX.play(kind, Object.assign({ ui: true }, opts));
  }
  function syncBGM() {
    if (!window.BB_BGM) return;
    const act = S.run ? curAct(S.run) : 1;
    const mode = (S.screen === 'fight' && S.fight && !S.fight.over) ? 'combat' : 'calm';
    window.BB_BGM.setState(act, mode);
  }
  function musicBtnLabel() {
    return (window.BB_BGM && !window.BB_BGM.enabled) ? '🔇🎵' : '🎵';
  }
  function toggleMusic() {
    if (!window.BB_BGM) return;
    window.BB_BGM.unlock();
    window.BB_BGM.setEnabled(!window.BB_BGM.enabled);
    syncBGM();
    render();
  }
  if (typeof document !== 'undefined' && document.addEventListener) {
    const _unlockAudio = () => {
      if (window.BB_SFX) window.BB_SFX.unlock();
      if (!window.BB_BGM) return;
      if (!window.BB_BGM.enabled) return;
      if (!window.BB_BGM.isPlaying()) {
        window.BB_BGM.unlock();
        syncBGM();
      }
    };
    document.addEventListener('click', _unlockAudio, { passive: true });
    document.addEventListener('touchend', _unlockAudio, { passive: true });
    document.addEventListener('keydown', _unlockAudio, { passive: true });
  }

  function render() {
    syncBGM();
    const curModalKind = S.modal ? S.modal.kind : null;
    if (curModalKind !== S._lastModalKind) {
      if (curModalKind) {
        if (curModalKind === 'path' || curModalKind === 'classBoon' || curModalKind === 'epicBoon') {
          playSfx('tierUp');
        } else {
          playSfx('popupOpen');
        }
      } else {
        playSfx('popupClose');
      }
      S._lastModalKind = curModalKind;
    }
    if (tipEl) tipEl.hidden = true;
    const app = $('#app');
    app.innerHTML = '';
    const isArena = S.screen === 'deploy' || S.screen === 'fight';
    const isShop = S.screen === 'shop';
    app.classList.toggle('arena-mode', isArena || S.screen === 'title');
    app.classList.toggle('shop-mode', isShop);

    if (S.screen === 'title') {
      renderTitle(app);
      if (S.modal) renderModal(app);
      return;
    }

    if (!isArena && !isShop) app.appendChild(renderTopbar());

    if (S.screen === 'starter') renderStarter(app);
    else if (isShop) renderShop(app);
    else if (S.screen === 'rousing') renderRousingScreen(app);
    else if (isArena) renderBattleScreen(app);
    else if (S.screen === 'choice') renderChoiceScreen(app);
    else if (S.screen === 'campfire') renderCampfireScreen(app);
    else if (S.screen === 'victory' || S.screen === 'defeat') renderEndScreen(app);

    if (S.modal) renderModal(app);
  }

  function renderTitle(app) {
    const wrap = el('div', 'title-hero-stage');
    const titleSrc = npcArtSrc('title');
    wrap.innerHTML = `
      ${titleSrc ? `<img class="title-hero-bg" src="${titleSrc}" alt="Basements & Basilisks" />` : ''}
      <div class="title-hero-scrim"></div>
      <div class="title-hero-top">
        <div class="title-sub">Version 0.25 · 3-Act Campaign · Phandelver &rarr; White Plume &rarr; The Nine Hells</div>
        <h1 class="title-h1">Basements <span class="amp">&amp;</span> Basilisks</h1>
      </div>
      <div class="title-hero-bottom">
        <div class="title-actions-dock">
          <button class="btn primary lg" id="btnNewRun">⚔ Start 3-Act Campaign</button>
          <input class="seed-input" id="seedInput" placeholder="Seed (optional)" value="" />
          <button class="btn lg" id="btnRules">v0.25 Rules</button>
        </div>
      </div>
    `;
    app.appendChild(wrap);
    $('#btnNewRun', wrap).onclick = () => startNewRun($('#seedInput', wrap).value);
    $('#btnRules', wrap).onclick = () => { S.modal = { kind: 'rules' }; render(); };
  }

  function renderTopbar() {
    const run = S.run;
    const bar = el('header', 'topbar');
    const act = curAct(run);
    const meta = getActMeta(act);
    const maxB = curBoardMax(run);
    const fightNum = Math.min(6, run.fight + 1);
    const piggyCls = run.piggy.broken ? 'pill broken' : 'pill piggy';
    const piggyTxt = run.piggy.broken ? 'Piggy Broken' : `Piggy: ${run.piggy.amt}g`;
    const piggyTip = tipAttr('Piggy Bank (Safety Net)', run.piggy.broken ? 'Already broken! Your next defeat ends the run (can be mended at the Campfire).' : `Grows by +${ECON.piggyPerWin}g each win. On your first defeat, it breaks, pays out ${run.piggy.amt}g, and lets you shop and retry the fight.`);
    const stageTxt = S.screen === 'rousing' ? `Rousing Hall · Act ${act}` : `Fight ${fightNum}/6`;

    bar.innerHTML = `
      <div class="top-brand">
        <h2>Basements &amp; Basilisks</h2>
        <span class="ver">${esc(meta.short)} · ${stageTxt} · Seed #${S.seed}</span>
      </div>
      <div class="top-pills">
        ${goldVaultHTML(run, false)}
        <button class="btn sm party-quick-btn" id="btnTopParty" ${tipAttr('Inspect Full Party', `${onBoard(run).length} of ${maxB} board slots deployed (${onBench(run).length}/${ECON.benchMax} bench). Click anytime to inspect every hero, item, path, and Homebrew rule.`)}>👥 Party ${onBoard(run).length}/${maxB}</button>
        ${(run.homebrews && run.homebrews.length) ? `<span class="pill" ${tipAttr('Active Homebrew Rules', run.homebrews.map(h => HOMEBREWS[h.id] ? `${HOMEBREWS[h.id].name}: ${HOMEBREWS[h.id].text}` : h.id).join(' | '))}>✦ Rules ${run.homebrews.length}/${HOMEBREW_MAX}</span>` : ''}
        <span class="${piggyCls}" ${piggyTip}>${piggyTxt}</span>
        ${run.bargainElite ? '<span class="pill elite">+1 Elite (2x Gold)</span>' : ''}
        <button class="btn sm" id="btnTopMusic" title="Toggle Background Music">${musicBtnLabel()}</button>
        <button class="btn sm" id="btnTopRules">Rules</button>
        <button class="btn sm" id="btnTopRestart">New Run</button>
      </div>
    `;
    $('#btnTopParty', bar).onclick = () => { S.modal = { kind: 'party' }; render(); };
    $('#btnTopMusic', bar).onclick = toggleMusic;
    $('#btnTopRules', bar).onclick = () => { S.modal = { kind: 'rules' }; render(); };
    $('#btnTopRestart', bar).onclick = () => { cancelFightLoop(); S.screen = 'title'; S.modal = null; render(); };
    return bar;
  }

  function renderStarter(app) {
    const wrap = el('section', 'starter-wrap');
    wrap.innerHTML = `
      <h2 class="serif" style="font-size:26px;color:#f7ebd2;">Choose Your Starting Hero</h2>
      <p class="muted" style="color:var(--ink-muted);margin:6px 0 0;">Joins for free. You start with ${ECON.start}g and visit Camp Shop #1 before Fight 1.</p>
      <div class="starter-grid" id="starterGrid"></div>
    `;
    const grid = $('#starterGrid', wrap);
    for (const id of S.starters) {
      const card = el('div', heroCardClass(1));
      card.innerHTML = heroCardHTML(id) + `<div class="hc-actions"><button class="btn primary" style="width:100%;" data-pick="${id}">Choose ${esc(HEROES[id].name)}</button></div>`;
      $('[data-pick]', card).onclick = () => pickStarter(id);
      grid.appendChild(card);
    }
    app.appendChild(wrap);
  }

  function renderHeroOfferCard(run, o) {
    const def = HEROES[o.id];
    const price = curOfferPrice(run, o);
    const offerTier = o.tier || 1;
    const owned = run.roster.find(r => r.id === o.id);
    const maxTier = getActMeta(curAct(run)).maxTier || 2;
    const isRankUp = !!(owned && owned.tier < maxTier && owned.tier === offerTier);
    const displayTier = isRankUp ? Math.min(4, owned.tier + 1) : offerTier;
    const canBuy = !o.sold && run.gold >= price && canBuyHeroInRun(run, o);
    const buyTxt = o.sold ? 'Sold'
      : isRankUp ? `Rank Up T${displayTier} · ${price}g`
      : (offerTier > 1 ? `Buy T${offerTier} · ${price}g` : `Buy ${price}g`);
    const c = el('div', heroCardClass(displayTier, `card-shop-offer ${o.sold ? 'sold' : ''}${isRankUp ? ' rankup' : ''}`.trim()));
    c.innerHTML = `
      ${heroCardHTML(o.id, { variant: 'shop', displayTier, rankUp: isRankUp })}
      <div class="hc-actions">
        <div class="row between" style="gap:6px;">
          <button class="btn vellum-btn sm" data-inspect title="Inspect full card & paths">Details</button>
          <button class="btn ${isRankUp ? 'emerald' : 'primary'} sm" style="flex:1;" data-buy ${canBuy ? '' : 'disabled'}>
            ${buyTxt}${o.sale && !o.sold ? ' <span class="sale-badge">-25%</span>' : ''}
          </button>
        </div>
      </div>
    `;
    const openDetails = () => { S.modal = { kind: 'hero', id: o.id }; render(); };
    $('[data-inspect]', c).onclick = openDetails;
    c.querySelectorAll('[data-inspect-click]').forEach(node => { node.onclick = openDetails; });
    $('[data-buy]', c).onclick = () => {
      const res = buyOfferInRun(run, o);
      if (!res.ok) return toast(res.why);
      if (res.needPath || res.needClassBoon || res.needEpicBoon) {
        runPurchaseModals(res, () => render());
      } else {
        render();
        showEventPopup({
          img: portraitSrc(o.id),
          eyebrow: offerTier > 1 ? `Tier ${offerTier} Veteran Recruit` : 'Tavern Recruit',
          title: `${def.name} Joined Your Party!`,
          body: `${def.name} (${def.cls}) is ready on your roster.`,
          tone: 'emerald',
          cta: 'Awesome',
        });
      }
    };
    return c;
  }

  function hbStackLabel(h, run) {
    if (!h) return '';
    const st = h.stacks || 0;
    if (h.id === 'hb_surge_training') return `${st}w · +${4 + st * 4} dmg`;
    if (h.id === 'hb_iron_con') return `${st}w · +${st * 4} HP/hero`;
    if (h.id === 'hb_bounty_board') {
      const g = (run && run.gold) || 0;
      return `+${2 + Math.min(8, Math.floor(g / 20) * 2)} dmg (${g}g)`;
    }
    if (h.id === 'hb_quartermaster' && run) {
      let n = 0;
      for (const r of onBoard(run)) for (const ir of (r.items || [])) {
        const it = ITEMS[ir.id];
        if (it && (it.rar === 'Rare' || it.rar === 'Epic' || it.rar === 'Legendary')) n++;
      }
      return `${n} Rare+ (+${n * 18} HP)`;
    }
    return st > 0 ? `${st}x` : '';
  }

  function renderActiveHomebrewStrip(run, mountEl) {
    const hbs = run.homebrews || [];
    const rate = curSellRate(run);
    const sellPct = Math.round(rate * 100);
    if (!hbs.length) {
      mountEl.innerHTML = '<span class="small muted">No active Homebrew rules yet (0/4).</span>';
      return;
    }
    hbs.forEach((h, idx) => {
      const def = HOMEBREWS[h.id];
      if (!def) return;
      const refund = Math.max(1, Math.floor((h.paid || def.price || 15) * rate));
      const stackTxt = hbStackLabel(h, run);
      const chip = el('span', 'hb-active-chip',
        `<span class="item-ico-inline">${homebrewIconSVG(def.cat, def.rar, 16)}</span> ${esc(def.name)}${stackTxt ? ` <span class="hb-stack-badge">${esc(stackTxt)}</span>` : ''} <button class="btn sm" style="padding:0 5px;font-size:11px;" data-sell-hb="${idx}">&times;</button>`);
      chip.setAttribute('data-tip-title', `${def.name} (${def.rar} · ${def.cat})`);
      chip.setAttribute('data-tip-body', `${def.text}${stackTxt ? ` Live bonus: ${stackTxt}.` : ''} Click × to sell for +${refund}g (${sellPct}% refund).`);
      $('[data-sell-hb]', chip).onclick = e => { e.stopPropagation(); sellHomebrewAt(idx); };
      mountEl.appendChild(chip);
    });
  }

  function renderPartyStashPanel(run) {
    const maxB = curBoardMax(run);
    const sellRate = curSellRate(run);
    const sellPct = Math.round(sellRate * 100);
    const right = el('div', 'party-panel');
    right.innerHTML = `
      <div class="sec-head">
        <span class="sec-label">Item Stash (${run.stash.length})</span>
        <span class="small" style="color:${S.selectedStashIdx >= 0 ? '#1f7a46' : '#5f4d3a'};font-weight:700;">${S.selectedStashIdx >= 0 ? 'Click a hero below to equip!' : 'Click item to equip'}</span>
      </div>
      <div class="stash-list" id="stashList"></div>
      <div class="sec-head mt-12">
        <span class="sec-label">Your Party — Board ${onBoard(run).length}/${maxB} · Bench ${onBench(run).length}/${ECON.benchMax}</span>
      </div>
      <div class="party-grid" id="partyGrid"></div>
    `;

    const stashList = $('#stashList', right);
    if (!run.stash.length) {
      stashList.innerHTML = '<span class="small muted">No items in stash. Browse wares to equip your party.</span>';
    } else {
      run.stash.forEach((ir, idx) => {
        const it = ITEMS[ir.id];
        const refund = Math.max(1, Math.floor((ir.paid || it.price) * sellRate));
        const chip = el('div', `stash-chip${S.selectedStashIdx === idx ? ' selected' : ''}`);
        chip.setAttribute('data-tip-title', `${it.name} (${it.rar})`);
        chip.setAttribute('data-tip-body', `${it.text} Click to select, then click a hero to equip.`);
        chip.innerHTML = `<span class="item-ico-inline">${itemIconSVG(it.id, it.rar, 18)}</span> <span class="rar-pill rar-${esc(it.rar)}">${esc(it.rar[0])}</span> <span>${esc(it.name)}</span> <button class="btn sm" style="padding:1px 5px;" data-sell ${tipAttr('Sell Item', `Sell for +${refund}g (${sellPct}% refund).`)}>&times;</button>`;
        chip.onclick = e => {
          if (e.target.closest('[data-sell]')) return;
          S.selectedStashIdx = S.selectedStashIdx === idx ? -1 : idx;
          render();
        };
        $('[data-sell]', chip).onclick = () => sellStashItem(idx);
        stashList.appendChild(chip);
      });
    }

    const pGrid = $('#partyGrid', right);
    const orderedRoster = [...onBoard(run), ...onBench(run)];
    for (const rec of orderedRoster) {
      const def = HEROES[rec.id];
      const st = previewStats(rec);
      const card = HERO_CARDS[rec.id] || {};
      const canEquipHere = S.selectedStashIdx >= 0 && rec.items.length < ECON.slots;
      const rc = el('div', `roster-card${rec.pos ? '' : ' bench'}${canEquipHere ? ' equip-target' : ''}`);
      const pathObj = rec.tier >= 2 && rec.t2 != null && card.paths ? card.paths[rec.t2] : null;
      const t3Boon = rec.tier >= 3 && rec.t3 && CLASS_BOONS[rec.t3] ? CLASS_BOONS[rec.t3] : null;
      const t4Boon = rec.tier >= 4 && rec.t4 && EPIC_BOONS[rec.t4] ? EPIC_BOONS[rec.t4] : null;
      const heroRefund = Math.max(1, Math.floor((rec.spent || heroCost(rec.tier)) * sellRate));

      rc.innerHTML = `
        <div class="hc-top">
          <div class="portrait sm">
            <img src="${portraitSrc(rec.id)}" alt="${esc(def.name)}" />
            <span class="tier-pip">T${rec.tier}</span>
          </div>
          <div class="hc-title">
            <div class="hc-name" style="font-size:14.5px;">${esc(def.name)}</div>
            <div class="small muted">${rec.pos ? `Board (${rec.pos.x + 1},${rec.pos.y + 1})` : 'Bench'} · ${st.hp} HP · AC ${st.ac} · SR ${st.sr}</div>
            <div class="row" style="gap:4px;">
              ${pathObj ? `<div class="hc-path-tag" ${tipAttr(`Path: ${pathObj.name}`, pathObj.text)}>${esc(pathObj.name)}</div>` : ''}
              ${t3Boon ? `<div class="hc-boon-tag t3" ${tipAttr(`Class Boon (T3): ${t3Boon.name}`, t3Boon.text)}>&#10022; ${esc(t3Boon.name)}</div>` : ''}
              ${t4Boon ? `<div class="hc-boon-tag t4" ${tipAttr(`Epic Boon (T4): ${t4Boon.name}`, t4Boon.text)}>&#9733; ${esc(t4Boon.name)}</div>` : ''}
              ${rec.mc ? `<div class="hc-path-tag" style="background:rgba(44,98,156,0.14);color:#1d4e85;" ${tipAttr(`Multiclass: ${rec.mc}`, MULTICLASS_INFO[rec.mc] || '')}>✦ ${esc(rec.mc)}</div>` : ''}
            </div>
            ${runScalingHTML(rec, run)}
          </div>
        </div>
        <div class="item-slots" id="slots_${rec.uid}"></div>
        <div class="row between">
          <button class="btn sm" data-insp>Card</button>
          <div class="row" style="gap:4px;">
            <button class="btn sm" data-move>${rec.pos ? 'Bench' : 'Board'}</button>
            <button class="btn sm" data-sell ${tipAttr('Sell Hero', `Sell ${def.name} for +${heroRefund}g (${sellPct}% refund; equipped items return to stash).`)}>Sell</button>
          </div>
        </div>
      `;

      const slotsEl = $(`#slots_${rec.uid}`, rc);
      for (let i = 0; i < ECON.slots; i++) {
        const ir = rec.items[i];
        if (ir) {
          const it = ITEMS[ir.id];
          const sc = el('button', 'slot-chip', `<span class="item-ico-inline">${itemIconSVG(it.id, it.rar, 16)}</span><span>${esc(it.name)} &times;</span>`);
          sc.setAttribute('data-tip-title', `${it.name} (${it.rar})`);
          sc.setAttribute('data-tip-body', `${it.text} Click to unequip back to stash.`);
          sc.onclick = e => { e.stopPropagation(); unequipItem(rec, i); };
          slotsEl.appendChild(sc);
          const prev = devourPreview(rec, ir);
          if (prev) {
            const ate = !!run.gilthraxAteShop;
            const eb = el('button', `btn sm${ate ? '' : ' emerald'}`, ate ? '🐉 Fed (1/shop)' : `🐉 Eat (${prev.shortLabel})`);
            eb.disabled = ate;
            eb.setAttribute('data-tip-title', ate ? 'Delicious Hoard (Used This Shop)' : `Devour ${it.name} (1 per Shop Visit)`);
            const statLine = prev.statParts.length ? prev.statParts.join(', ') : 'None (this item has no ability scores)';
            eb.setAttribute('data-tip-body', ate
              ? 'Gilthrax already devoured an item this shop visit. Resets after your next fight.'
              : `Destroys ${it.name} permanently. Gains: Ability Scores [${statLine}], Max HP [+${prev.hp} HP for ${it.rar}], Gold Refund [+${prev.refund}g]. Limit: 1 item per shop visit.`);
            eb.onclick = e => { e.stopPropagation(); devourItem(rec, i); };
            slotsEl.appendChild(eb);
          }
        } else {
          slotsEl.appendChild(el('span', 'slot-chip empty', 'Empty slot'));
        }
      }

      if (canEquipHere) {
        rc.onclick = e => {
          if (e.target.closest('button')) return;
          const ir = run.stash[S.selectedStashIdx];
          if (ir && equip(run, ir, rec)) {
            toast(`Equipped ${ITEMS[ir.id].name} on ${def.name}`);
            S.selectedStashIdx = -1;
            render();
          }
        };
      }
      $('[data-insp]', rc).onclick = () => { S.modal = { kind: 'hero', id: rec.id, rec }; render(); };
      $('[data-move]', rc).onclick = () => toggleBoardBench(rec);
      $('[data-sell]', rc).onclick = () => sellHeroRec(rec);
      pGrid.appendChild(rc);
    }
    return right;
  }

  function renderShop(app) {
    const run = S.run;
    const act = curAct(run);
    const meta = getActMeta(act);
    const enc = getRunEncounter(run);
    const maxB = curBoardMax(run);
    const allKeepers = [...(meta.innkeepers || []), ...(meta.shopkeepers || [])];
    const vendor = allKeepers[(S.seed + run.fight * 11 + (S.shopThemeOffset || 0)) % Math.max(1, allKeepers.length)] || { key: '', name: 'Merchant', place: 'Camp', quip: '' };
    const bgSrc = npcArtSrc(vendor.key);
    const hbUnlocked = act >= 2 || (run.homebrews && run.homebrews.length > 0);

    // 1. Page-wide Rotating Innkeeper/Shopkeeper Theme Background
    const bgLayer = el('div', 'shop-page-bg');
    bgLayer.innerHTML = `${bgSrc ? `<img src="${bgSrc}" alt="${esc(vendor.name)}" />` : ''}<div class="shop-page-bg-tint"></div>`;
    app.appendChild(bgLayer);

    // 2. Slim Vellum Floating Top HUD over the shopkeeper
    const piggyCls = run.piggy.broken ? 'pill broken' : 'pill piggy';
    const piggyTxt = run.piggy.broken ? 'Piggy Broken' : `Piggy: ${run.piggy.amt}g`;
    const topHud = el('div', 'shop-top-hud');
    topHud.innerHTML = `
      <div class="shop-top-pill-group">
        <div>
          <div class="serif" style="font-size:15px;font-weight:800;color:#231a12;">${esc(meta.short)} · Fight ${run.fight + 1}/6${run.fight === 5 ? ' (BOSS)' : ''}</div>
          <div class="small" style="color:#614d36;">Next: <b>${esc(enc.name)}</b></div>
        </div>
        <button class="btn sm party-quick-btn" id="btnShopParty" ${tipAttr('Inspect Full Party', `${onBoard(run).length} of ${maxB} board slots deployed (${onBench(run).length}/${ECON.benchMax} bench). Click for full hero sheets, items, and Homebrew rules.`)}>👥 Party ${onBoard(run).length}/${maxB}</button>
        ${hbUnlocked ? `<span class="pill" ${tipAttr('Homebrew Rules', 'Party-wide permanent modifiers active in every fight (max 4 slots).')}>✦ Rules ${(run.homebrews || []).length}/${HOMEBREW_MAX}</span>` : ''}
        <span class="${piggyCls}">${piggyTxt}</span>
        ${run.bargainElite ? '<span class="pill elite">+1 Elite (2x Gold)</span>' : ''}
      </div>
      <div class="shop-top-pill-group">
        <button class="btn sm" id="btnShopMusic" title="Toggle Background Music">${musicBtnLabel()}</button>
        <button class="btn sm" id="btnShopTheme" title="Cycle Innkeeper / Shopkeeper theme backdrop">🎨 Theme</button>
        <button class="btn sm" id="btnShopRules">Rules</button>
        <button class="btn sm" id="btnShopRestart">New Run</button>
        <button class="btn primary" id="btnDeployFight">⚔ Deploy &amp; Fight &rarr;</button>
      </div>
    `;
    $('#btnShopParty', topHud).onclick = () => { S.modal = { kind: 'party' }; render(); };
    $('#btnShopMusic', topHud).onclick = toggleMusic;
    $('#btnShopTheme', topHud).onclick = () => { S.shopThemeOffset = ((S.shopThemeOffset || 0) + 1) % Math.max(1, allKeepers.length); render(); };
    $('#btnShopRules', topHud).onclick = () => { S.modal = { kind: 'rules' }; render(); };
    $('#btnShopRestart', topHud).onclick = () => { cancelFightLoop(); S.screen = 'title'; S.modal = null; render(); };
    $('#btnDeployFight', topHud).onclick = goToDeploy;
    app.appendChild(topHud);

    // 3. Vendor Plate (left), Prominent Gold Vault (front & center), & Enemy Scout Strip (right)
    const enemyCounts = {};
    for (const e of enc.enemies) enemyCounts[e.id] = (enemyCounts[e.id] || 0) + 1;
    const terrTypes = [...new Set((enc.terrain || []).map(t => t[0]))];
    const cap = el('div', 'shop-vendor-caption');
    cap.innerHTML = `
      <div class="shop-vendor-plate">
        <div class="v-place">${esc(vendor.place)} <span class="small" style="color:#7a5216;font-family:inherit;font-weight:700;">· ${esc(vendor.name)}</span></div>
        <div class="v-quip">&ldquo;${esc(vendor.quip)}&rdquo;</div>
      </div>
      <div class="shop-gold-center">${goldVaultHTML(run, false)}</div>
      <div class="shop-top-pill-group shop-scout-right" style="padding:6px 10px;">
        <span class="small" style="font-weight:800;color:#6e4a14;text-transform:uppercase;letter-spacing:.06em;">Scouting:</span>
        ${Object.entries(enemyCounts).map(([eid, c]) => `<span class="enemy-pill ${ENEMIES[eid] && ENEMIES[eid].rank === 'Boss' ? 'boss' : ''}" ${tipAttr(`${ENEMIES[eid] ? ENEMIES[eid].name : eid}`, ENEMY_NOTES[eid] || '')}>${c > 1 ? c + 'x ' : ''}${esc(ENEMIES[eid] ? ENEMIES[eid].name : eid)}</span>`).join('')}
        ${terrTypes.filter(t => t === 'steam' || t === 'lava' || t === 'web' || t === 'tower').map(t => { const ti = TERRAIN_INFO[t]; return `<span class="pill" style="font-size:11px;padding:1px 6px;" ${ti ? tipAttr(ti.name, ti.desc) : ''}>${esc(ti ? ti.name : t)}</span>`; }).join('')}
      </div>
    `;
    app.appendChild(cap);

    const effectiveReroll = curRerollCost(run);

    // 4. Unified Single-Page Vellum Shop Window (Heroes + Items + Homebrew on one page)
    const win = el('div', 'shop-bottom-window');
    const grid = el('div', 'shop-grid');

    // Left side: Unified Heroes + Items + Homebrew
    const left = el('div', 'shop-unified-col');
    left.innerHTML = `
      <div class="shop-section-bar">
        <div class="shop-section-title">🍺 Tavern Heroes <span class="small muted" style="font-weight:500;">· Click any card for full stats &amp; paths</span></div>
        <button class="btn sm primary" id="btnReroll" ${run.gold < effectiveReroll ? 'disabled' : ''}>🎲 Reroll Shop (${effectiveReroll === 0 ? 'FREE' : effectiveReroll + 'g'})</button>
      </div>
      <div class="offer-row shop-heroes-row" id="heroOffers"></div>

      <div class="shop-section-bar mt-12">
        <div class="shop-section-title">⚒ Relics &amp; Gear <span class="small muted" style="font-weight:500;">· Kit-potential upgrades</span></div>
      </div>
      <div class="offer-row shop-items-row" id="itemOffers"></div>

      <div class="homebrew-shelf mt-12" id="hbShelf" style="display:block;"></div>
    `;
    $('#btnReroll', left).onclick = () => {
      if (curReroll(run)) render();
      else toast('Not enough gold to reroll.');
    };

    // Populate Heroes
    const hRow = $('#heroOffers', left);
    for (const o of run.offers.heroes) {
      hRow.appendChild(renderHeroOfferCard(run, o));
    }

    // Populate Items
    const iRow = $('#itemOffers', left);
    for (const o of run.offers.items) {
      const it = ITEMS[o.id];
      const price = curOfferPrice(run, o);
      const canBuy = !o.sold && run.gold >= price;
      const c = el('div', `item-card${o.sold ? ' sold' : ''}`);
      c.innerHTML = `
        <div>
          <div class="row between">
            <span class="rar-pill rar-${esc(it.rar)}">${esc(it.rar)}</span>
            ${o.sale && !o.sold ? '<span class="sale-badge">SALE -25%</span>' : ''}
          </div>
          <div class="item-head">
            <div class="item-ico-box rar-${esc(it.rar)}">${itemIconSVG(it.id, it.rar, 30)}</div>
            <div class="serif" style="font-size:14.5px;font-weight:700;line-height:1.2;">${esc(it.name)}</div>
          </div>
          <div class="small muted mt-6">${annotateKw(it.text)}</div>
        </div>
        <button class="btn primary sm mt-8" data-buy ${canBuy ? '' : 'disabled'}>${o.sold ? 'Sold' : `Buy ${price}g`}</button>
      `;
      $('[data-buy]', c).onclick = () => {
        const res = buyOfferInRun(run, o);
        if (!res.ok) return toast(res.why);
        S.selectedStashIdx = run.stash.length - 1;
        render();
        const tone = it.rar === 'Legendary' ? 'gold' : it.rar === 'Epic' ? 'purple' : it.rar === 'Rare' ? 'cobalt' : 'emerald';
        showEventPopup({
          svg: itemIconSVG(it.id, it.rar, 52),
          eyebrow: `${it.rar} Item Acquired`,
          title: it.name,
          html: `${annotateKw(it.text)}<br/><span class="small muted">Added to your Item Stash — click a hero on the right to equip!</span>`,
          tone,
          cta: 'Got It',
        });
      };
      iRow.appendChild(c);
    }

    // Populate Homebrew Shelf
    const hbShelf = $('#hbShelf', left);
    if (!hbUnlocked) {
      hbShelf.innerHTML = `
        <div class="row between">
          <div>
            <div class="hb-title">✦ Homebrew &amp; House Rules (Unlocks in Act 2)</div>
            <div class="hb-desc">Defeat <b>Nezznar</b> to enter the <b>Rousing Hall</b>, unlock your 4th party slot, and adopt permanent party-wide Homebrew Rules (max ${HOMEBREW_MAX} slots).</div>
          </div>
          <span class="pill" style="font-size:11.5px;">Unlocks at Rousing</span>
        </div>
      `;
    } else {
      const sellPct = Math.round(curSellRate(run) * 100);
      hbShelf.innerHTML = `
        <div class="row between">
          <div class="hb-title">✦ Homebrew Rules · Active ${(run.homebrews || []).length}/${HOMEBREW_MAX}</div>
          <span class="small muted">Party-wide permanent rules · Sell any rule for ${sellPct}% gold to pivot</span>
        </div>
        <div class="hb-active-strip" id="hbActiveStrip"></div>
        <div class="hb-grid" id="hbOffers"></div>
      `;
      renderActiveHomebrewStrip(run, $('#hbActiveStrip', hbShelf));
      const hbRow = $('#hbOffers', hbShelf);
      const ho = run.offers.homebrew;
      if (ho && HOMEBREWS[ho.id]) {
        const def = HOMEBREWS[ho.id];
        const cost = curOfferPrice(run, ho);
        const barFull = (run.homebrews || []).length >= HOMEBREW_MAX;
        const alreadyOwned = (run.homebrews || []).some(h => h.id === ho.id);
        const canBuyHb = !ho.sold && !alreadyOwned && !barFull && run.gold >= cost;
        const hc = el('div', `hb-card${ho.sold ? ' sold' : ''}`);
        hc.innerHTML = `
          <div>
            <div class="row between">
              <span class="rar-pill rar-${esc(def.rar)}">${esc(def.rar)} · ${esc(def.cat)}</span>
              <span>${homebrewIconSVG(def.cat, def.rar, 24)}</span>
            </div>
            <div class="serif mt-8" style="font-size:14.5px;font-weight:800;">${esc(def.name)}</div>
            <div class="small muted" style="margin-top:4px;">${annotateKw(def.text)}</div>
          </div>
          <button class="btn primary sm" data-buy-hb ${canBuyHb ? '' : 'disabled'}>
            ${ho.sold ? 'Adopted' : alreadyOwned ? 'Owned' : barFull ? `Bar Full (${HOMEBREW_MAX}/${HOMEBREW_MAX})` : `Adopt Rule · ${cost}g`}
          </button>
        `;
        $('[data-buy-hb]', hc).onclick = () => {
          const res = buyOfferInRun(run, ho);
          if (!res.ok) return toast(res.why);
          render();
          showEventPopup({
            svg: homebrewIconSVG(def.cat, def.rar, 54),
            eyebrow: `${def.rar} Homebrew Adopted`,
            title: def.name,
            html: `${annotateKw(def.text)}<br/><span class="small muted">Active for all remaining fights!</span>`,
            tone: 'purple',
            cta: 'Awesome',
          });
        };
        hbRow.appendChild(hc);
      }
    }

    grid.appendChild(left);
    grid.appendChild(renderPartyStashPanel(run));
    win.appendChild(grid);
    app.appendChild(win);
  }

  // ---------------- Deployment & Live Battle Screen ----------------
  function renderBattleScreen(app) {
    const isFight = S.screen === 'fight';
    const run = S.run;
    const meta = getActMeta(run.act);
    const enc = (isFight && S.fight) ? S.fight.enc : getRunEncounter(run);
    const fightNum = Math.min(6, run.fight + 1);

    const stage = el('div', 'arena-stage');

    // Maximal full-height combat board canvas (crisp 1200x1200)
    const wrap = el('div', 'arena-canvas-wrap');
    const canvas = el('canvas');
    canvas.id = 'battleCanvas';
    canvas.width = SOUTH_NORTH ? 1200 : 1280;
    canvas.height = SOUTH_NORTH ? 1200 : 840;
    wrap.appendChild(canvas);
    stage.appendChild(wrap);

    // Top-Left Floating HUD: Encounter + Clock + Prominent Gold Vault + Always-Available Party Button
    const hudTL = el('div', 'hud-float hud-top-left');
    hudTL.innerHTML = `
      ${goldVaultHTML(run, true)}
      <div>
        <div class="hud-enc-title">${esc(enc.name)}</div>
        <div class="hud-enc-sub">
          <span>${esc(meta.short)} · Fight ${fightNum}/6${run.fight === 5 ? ' · BOSS' : ''}</span>
          ${isFight ? `<span>·</span><span id="fightClock" class="hud-clock">${S.fight ? S.fight.t.toFixed(1) : '0.0'}s${S.autopsyInspect ? ' · ENDSTATE' : ''}</span>` : '<span>· Deploy Phase</span>'}
        </div>
      </div>
      <button class="btn sm party-quick-btn" id="btnBattleParty" title="View full party details">👥 Party</button>
    `;
    $('#btnBattleParty', hudTL).onclick = () => { if (isFight && !S.paused && S.fight && !S.fight.over) S.paused = true; S.modal = { kind: 'party' }; render(); };
    stage.appendChild(hudTL);

    // Top-Right Floating HUD: Action / Speed Controls + Drawers (or Post-Battle Autopsy Bar)
    const hudTR = el('div', 'hud-float hud-top-right');
    if (!isFight) {
      hudTR.innerHTML = `
        <button class="btn sm" id="btnBackShop">&larr; Shop</button>
        <button class="btn sm" id="btnMusic" title="Toggle Background Music">${musicBtnLabel()}</button>
        <button class="btn sm ${S.showInspector ? 'primary' : ''}" id="btnToggleInsp">Inspect</button>
        <button class="btn primary" id="btnStartFight">⚔ Start Fight!</button>
      `;
      $('#btnBackShop', hudTR).onclick = () => { S.screen = 'shop'; render(); };
      $('#btnMusic', hudTR).onclick = toggleMusic;
      $('#btnToggleInsp', hudTR).onclick = () => { S.showInspector = !S.showInspector; render(); };
      $('#btnStartFight', hudTR).onclick = launchFight;
    } else if (S.autopsyInspect && S.lastRes) {
      const won = S.lastRes.result === 'win';
      hudTR.innerHTML = `
        <span class="pill" style="background:${won ? '#1e5c36' : '#7c1d18'};color:#fff;font-weight:800;">${won ? 'Victory' : 'Defeat'} · Autopsy</span>
        <button class="btn sm" id="btnMusic" title="Toggle Background Music">${musicBtnLabel()}</button>
        <button class="btn sm ${S.showLog ? 'primary' : ''}" id="btnToggleLog">Log</button>
        <button class="btn sm ${S.showInspector ? 'primary' : ''}" id="btnToggleInsp">Inspect</button>
        <button class="btn sm" id="btnShowSummary">📊 Summary</button>
        <button class="btn primary sm" id="btnContinuePost">Continue &rarr;</button>
      `;
      $('#btnMusic', hudTR).onclick = toggleMusic;
      $('#btnToggleLog', hudTR).onclick = () => { S.showLog = !S.showLog; render(); };
      $('#btnToggleInsp', hudTR).onclick = () => { S.showInspector = !S.showInspector; render(); };
      $('#btnShowSummary', hudTR).onclick = () => { S.autopsyInspect = false; S.modal = { kind: 'autopsy', res: S.lastRes }; render(); };
      $('#btnContinuePost', hudTR).onclick = proceedAfterAutopsy;
    } else {
      hudTR.innerHTML = `
        <div class="speed-group">
          <button class="btn sm ${S.paused ? 'active' : ''}" id="btnPause">${S.paused ? '▶' : '⏸'}</button>
          <button class="btn sm ${!S.paused && S.speed === 1 ? 'active' : ''}" data-spd="1">1&times;</button>
          <button class="btn sm ${!S.paused && S.speed === 2 ? 'active' : ''}" data-spd="2">2&times;</button>
          <button class="btn sm ${!S.paused && S.speed === 4 ? 'active' : ''}" data-spd="4">4&times;</button>
        </div>
        <button class="btn sm" id="btnMusic" title="Toggle Background Music">${musicBtnLabel()}</button>
        <button class="btn sm" id="btnSound" title="Toggle SFX">${window.BB_SFX && !window.BB_SFX.enabled ? '🔇' : '🔊'}</button>
        <button class="btn sm ${S.showLog ? 'primary' : ''}" id="btnToggleLog">Log</button>
        <button class="btn sm ${S.showInspector ? 'primary' : ''}" id="btnToggleInsp">Inspect</button>
        <button class="btn sm" id="btnSkip">Skip</button>
      `;
      $('#btnPause', hudTR).onclick = () => { S.paused = !S.paused; render(); if (!S.paused && S.fight && !S.fight.over) drawFightCanvas(0); };
      hudTR.querySelectorAll('[data-spd]').forEach(b => {
        b.onclick = () => { S.paused = false; S.speed = Number(b.dataset.spd); render(); };
      });
      $('#btnMusic', hudTR).onclick = toggleMusic;
      $('#btnSound', hudTR).onclick = () => {
        if (!window.BB_SFX) return;
        window.BB_SFX.setEnabled(!window.BB_SFX.enabled);
        if (window.BB_SFX.enabled) { window.BB_SFX.unlock(); window.BB_SFX.play('radiantChime', { ui: true, gainScale: 0.7 }); }
        render();
      };
      $('#btnToggleLog', hudTR).onclick = () => { S.showLog = !S.showLog; render(); };
      $('#btnToggleInsp', hudTR).onclick = () => { S.showInspector = !S.showInspector; render(); };
      $('#btnSkip', hudTR).onclick = () => {
        if (!S.fight || S.fight.over) return;
        while (!S.fight.over) stepFight(S.fight);
        finishLiveFight();
      };
    }
    stage.appendChild(hudTR);

    if (!isFight) {
      const hint = el('div', 'hud-deploy-hint', `Drag or click heroes in your South zone (rows 6–8) · Click any unit to inspect`);
      stage.appendChild(hint);
    } else if (S.autopsyInspect) {
      const hint = el('div', 'hud-deploy-hint', `🔍 Endstate Autopsy · Click any hero or enemy (alive or fallen) to inspect their full fight breakdown`);
      stage.appendChild(hint);
    }

    // Floating Collapsible Inspector Drawer (Overlaps Right Margin)
    const insp = el('aside', `hud-inspector${S.showInspector ? '' : ' collapsed'}`);
    insp.id = 'inspectorPane';
    insp.innerHTML = renderInspectorHTML();
    stage.appendChild(insp);

    // Floating Collapsible Combat Log Drawer (Bottom-Left)
    if (isFight) {
      const logDrawer = el('div', `hud-log-drawer${S.showLog ? '' : ' collapsed'}`);
      logDrawer.innerHTML = `<div class="sec-head" style="margin-bottom:3px;"><span class="sec-label" style="color:#6e4a14;font-size:11px;">Combat Log</span><span class="small muted" style="font-size:10px;">Color-coded by damage type</span></div><div class="combat-log" id="combatLog"></div>`;
      stage.appendChild(logDrawer);
    }

    app.appendChild(stage);

    bindCanvasEvents(canvas);
    if (!isFight) drawDeployCanvas();
    else { drawFightCanvas(0); syncCombatLog(); }
  }

  function getTelemetry(fid) {
    let tm = S.unitTelemetry.get(fid);
    if (!tm) { tm = { atkDmg: 0, abDmg: 0, dotDmg: 0, kills: 0, casts: 0, crits: 0, evaded: 0, log: [] }; S.unitTelemetry.set(fid, tm); }
    return tm;
  }

  function renderInspectorHTML() {
    const it = S.inspectTarget;
    if (!it || !it.data) {
      return '<div class="sec-label">Unit Inspector</div><p class="small muted mt-8">Click any hero or enemy on the battlefield to inspect their stats, abilities, and live combat output.</p>';
    }
    if (it.kind === 'rec') {
      return `<div class="sec-label" style="margin-bottom:8px;">Hero Details</div><div class="${heroCardClass(it.data.tier)}">${heroCardHTML(it.data.id, { rec: it.data })}</div>`;
    }
    if (it.kind === 'enemy') {
      const e = ENEMIES[it.data.id];
      const hp = Math.round(e.hp);
      const iv = Number(e.atk.iv).toFixed(2);
      const eSrc = enemyPortraitSrc(it.data.id);
      const eAtkRng = diceRangeStr(e.atk.n, e.atk.x, e.atk.flat || 0);
      return `
        <div class="sec-label" style="margin-bottom:8px;">Enemy Scout</div>
        <div class="hero-card">
          <div class="hc-top">
            ${eSrc ? `<div class="portrait sm"><img src="${eSrc}" alt="${esc(e.name)}" /></div>` : ''}
            <div class="hc-title">
              <div class="hc-name">${esc(e.name)}</div>
              <div class="hc-meta"><span class="cls-tag" style="background:${e.rank === 'Boss' ? '#9c6818' : '#8c2d24'}">${esc(e.rank)}</span><span>Range ${e.range || 1}</span>${e.evasion ? `<span>${Math.round(e.evasion * 100)}% Eva</span>` : ''}</div>
            </div>
          </div>
          <div class="hc-stats">
            <div class="stat-cell"><b>${hp}</b><span>HP</span></div>
            <div class="stat-cell" ${tipAttr(`Armor Class: ${e.ac} (${resistPct(e.ac)}%)`, `Reduces incoming physical damage by ${resistPct(e.ac)}%. Radiant ignores AC.`)}><b>${e.ac}</b><span>AC (${resistPct(e.ac)}%)</span></div>
            <div class="stat-cell" ${tipAttr(`Spell Resistance: ${e.sr} (${resistPct(e.sr)}%)`, `Reduces incoming magic damage and control duration by ${resistPct(e.sr)}%. Radiant ignores SR.`)}><b>${e.sr}</b><span>SR (${resistPct(e.sr)}%)</span></div>
            <div class="stat-cell" ${tipAttr('Basic Attack', `${e.atk.n}d${e.atk.x}${e.atk.flat ? '+' + e.atk.flat : ''}${e.atk.strikes > 1 ? ` ×${e.atk.strikes}` : ''} every ${iv}s.`)}><b>${eAtkRng.label}${e.atk.strikes > 1 ? `×${e.atk.strikes}` : ''}</b><span>${iv}s</span></div>
          </div>
          <div class="hc-box">${annotateKw(ENEMY_NOTES[it.data.id] || '')}</div>
          ${e.ab ? `<div class="hc-feat"><b>Ability:</b> ${esc(e.ab.name || 'Special')} (${e.ab.perAtk ? 'charges on attacks' : `every ${e.ab.iv || '?'}s`})</div>` : ''}
        </div>
      `;
    }
    if (it.kind === 'unit') {
      const u = it.data;
      const isHero = u.side === 'H';
      const uSrc = isHero ? portraitSrc(u.id) : enemyPortraitSrc(u.id);
      const st = u.st || {};
      const tm = getTelemetry(u.fid);
      const isPost = !!(S.fight && S.fight.over);
      const hpPct = Math.max(0, Math.min(100, Math.round((u.hp / Math.max(1, u.maxHp)) * 100)));
      const chgPct = u.maxCharge > 0 ? Math.max(0, Math.min(100, Math.round((u.charge / u.maxCharge) * 100))) : 0;

      // Current state / action badge
      let statePill = u.alive ? `<span class="lcu-state alive">⚔ Active</span>` : `<span class="lcu-state dead">☠ Fell to ${esc(u.killedBy || 'enemy')}</span>`;
      if (u.alive) {
        if (st.stun > 0) statePill = `<span class="lcu-state cc">⚡ Stunned (${st.stun.toFixed(1)}s)</span>`;
        else if (st.root > 0) statePill = `<span class="lcu-state cc">🕸 Webbed / Rooted (${st.root.toFixed(1)}s)</span>`;
        else if (u.casting) statePill = `<span class="lcu-state cast">✨ Casting...</span>`;
        else if (u.target && u.target.alive) statePill = `<span class="lcu-state alive">⚔ Targeting ${esc(u.target.name)}</span>`;
      }

      const tags = [];
      // Buffs
      if (u.ward > 0) tags.push(['buff', `🛡 Ward ${Math.ceil(u.ward)}`]);
      if (u.formHp > 0) tags.push(['buff', `🌿 Wild Shape ${Math.ceil(u.formHp)}`]);
      if (st.hasteT > 0 && st.haste > 0) tags.push(['buff', `⚡ Haste +${Math.round(st.haste * 100)}% (${st.hasteT.toFixed(1)}s)`]);
      if (st.evaT > 0 && st.evaBuff > 0) tags.push(['buff', `💨 Evasion +${Math.round(st.evaBuff * 100)}% (${st.evaT.toFixed(1)}s)`]);
      if (st.dodge > 0) tags.push(['buff', `🌀 Dodge (${st.dodge.toFixed(1)}s)`]);
      if (st.stealth > 0) tags.push(['buff', `👤 Stealth (${st.stealth.toFixed(1)}s)`]);
      if (st.invuln > 0) tags.push(['buff', `✨ Invuln (${st.invuln.toFixed(1)}s)`]);
      if (st.acModT > 0 && st.acMod > 0) tags.push(['buff', `⛨ AC +${st.acMod} (${st.acModT.toFixed(1)}s)`]);
      if (st.srModT > 0 && st.srMod > 0) tags.push(['buff', `◈ SR +${st.srMod} (${st.srModT.toFixed(1)}s)`]);
      if (st.inspired > 0 || u.bardDie) tags.push(['buff', `♫ Inspired`]);
      if (st.bond > 0) tags.push(['buff', `🔗 Bonded (${st.bond.toFixed(1)}s)`]);
      if (st.petraAura > 0) tags.push(['buff', `★ Platinum Aura (${st.petraAura.toFixed(1)}s)`]);
      if (st.noFizzle > 0) tags.push(['buff', `⚙ No Fizzle (${st.noFizzle.toFixed(1)}s)`]);
      // Class Resources & Stacks
      if (u.flameStacks > 0) tags.push(['res', `🔥 Flame ×${u.flameStacks}`]);
      if (u.rage2 > 0 || u.rage > 0) tags.push(['res', `💢 Rage ${u.rage2 || u.rage}`]);
      if (u.ki2 > 0 || u.ki > 0) tags.push(['res', `☯ Ki ${u.ki2 || u.ki}`]);
      if (u.sp > 0) tags.push(['res', `✴ SP ${u.sp}/4`]);
      if (u.cd > 0) tags.push(['res', `☀ Channel Divinity`]);
      if (u._devourStacks > 0) tags.push(['res', `⚔ Devour ×${u._devourStacks}`]);
      // Debuffs
      if (st.stun > 0) tags.push(['debuff', `⚡ Stun (${st.stun.toFixed(1)}s)`]);
      if (st.root > 0) tags.push(['debuff', `🕸 Web/Root (${st.root.toFixed(1)}s)`]);
      if (st.slowT > 0 && st.slow > 0) tags.push(['debuff', `❄ Slow ${Math.round(st.slow * 100)}% (${st.slowT.toFixed(1)}s)`]);
      if (st.taunt > 0) tags.push(['debuff', `🎯 Taunt (${st.taunt.toFixed(1)}s)`]);
      if (st.burnT > 0 && st.burn > 0) tags.push(['debuff', `🔥 Burn ${st.burn}/s (${st.burnT.toFixed(1)}s)`]);
      if (st.poison > 0) tags.push(['debuff', `☠ Poison ${st.poison}`]);
      if (st.bleed > 0) tags.push(['debuff', `🩸 Bleed ${st.bleed}`]);
      if (st.necrosis > 0) tags.push(['debuff', `💀 Necrosis (${st.necrosis.toFixed(1)}s)`]);
      if (st.marked) tags.push(['debuff', `◎ Marked`]);
      if (st.hexed) tags.push(['debuff', `☽ Hexed`]);
      if (st.weakenT > 0 && st.weaken > 0) tags.push(['debuff', `⬇ Weakened ${Math.round(st.weaken * 100)}%`]);
      if (st.reverb > 0) tags.push(['debuff', `🔔 Reverb (${st.reverb.toFixed(1)}s)`]);
      if (st.disadv > 0) tags.push(['debuff', `🎲 Disadv (${st.disadv.toFixed(1)}s)`]);
      if (st.dark > 0) tags.push(['debuff', `🌑 Dark (${st.dark.toFixed(1)}s)`]);
      if (st.acModT > 0 && st.acMod < 0) tags.push(['debuff', `AC ${st.acMod} (${st.acModT.toFixed(1)}s)`]);
      if (st.srModT > 0 && st.srMod < 0) tags.push(['debuff', `SR ${st.srMod} (${st.srModT.toFixed(1)}s)`]);

      const totalDmg = Math.max(0, Math.round(u.stat.dmg));
      const dotDmg = Math.min(totalDmg, Math.round(tm.dotDmg));
      const abDmg = Math.min(Math.max(0, totalDmg - dotDmg), Math.round(u.stat.abDmg));
      const atkDmg = Math.max(0, totalDmg - abDmg - dotDmg);
      const barDen = Math.max(1, totalDmg, Math.round(u.stat.heal + u.stat.ward), Math.round(u.stat.taken));
      const dps = S.fight && S.fight.t > 0.2 ? (totalDmg / S.fight.t).toFixed(1) : '0.0';

      const itemsHtml = isHero && u.rec && u.rec.items && u.rec.items.length
        ? `<div class="lcu-items">${u.rec.items.map(ir => { const itemDef = ITEMS[ir.id]; return itemDef ? `<span class="lcu-item-chip" ${tipAttr(itemDef.name, itemDef.text)}>${itemIconSVG(itemDef.id, itemDef.rar, 14)} ${esc(itemDef.name)}</span>` : ''; }).join('')}</div>`
        : '';

      const tagsHtml = tags.length
        ? `<div class="st-tags">${tags.map(([kind, txt]) => `<span class="st-tag ${kind}">${esc(txt)}</span>`).join('')}</div>`
        : '<div class="small muted">None active.</div>';

      const feedHtml = tm.log.length
        ? `<div class="lcu-feed">${tm.log.slice(-6).reverse().map(l => `<div class="lcu-feed-line">${l}</div>`).join('')}</div>`
        : '';

      return `
        <div class="sec-label" style="margin-bottom:6px;">${isPost ? '🔍 Unit Fight Autopsy' : '⚔ Live Combat Telemetry'}</div>
        <div class="hero-card lcu-card">
          <div class="hc-top">
            ${uSrc ? `<div class="portrait sm"><img src="${uSrc}" alt="" />${isHero ? `<span class="tier-pip">T${u.tier}</span>` : ''}</div>` : ''}
            <div class="hc-title">
              <div class="hc-name">${esc(u.name)}</div>
              <div style="margin-top:3px;">${statePill}</div>
            </div>
          </div>

          <div class="lcu-bars">
            <div class="lcu-bar-row">
              <span class="lcu-bar-lbl">HP</span>
              <div class="lcu-bar-track">
                <div class="lcu-bar-fill ${isHero ? 'hp-h' : 'hp-e'}" style="width:${hpPct}%"></div>
                ${u.ward > 0 ? `<div class="lcu-bar-ward" style="width:${Math.min(100, Math.round((u.ward / Math.max(1, u.maxHp)) * 100))}%"></div>` : ''}
              </div>
              <span class="lcu-bar-val">${Math.max(0, Math.ceil(u.hp))}/${u.maxHp}${u.ward > 0 ? ` <b style="color:#0b6f9c;">+${Math.ceil(u.ward)}</b>` : ''}</span>
            </div>
            ${u.maxCharge > 0 && !u.summon ? `
            <div class="lcu-bar-row">
              <span class="lcu-bar-lbl">CHG</span>
              <div class="lcu-bar-track"><div class="lcu-bar-fill chg" style="width:${chgPct}%"></div></div>
              <span class="lcu-bar-val">${Math.floor(u.charge)}/${u.maxCharge}</span>
            </div>` : ''}
          </div>

          <div class="hc-stats">
            <div class="stat-cell" ${tipAttr(`Armor Class: ${u.ac}`, `${resistPct(u.ac)}% physical reduction.`)}><b>${u.ac}</b><span>AC (${resistPct(u.ac)}%)</span></div>
            <div class="stat-cell" ${tipAttr(`Spell Resistance: ${u.sr}`, `${resistPct(u.sr)}% magic & CC reduction.`)}><b>${u.sr}</b><span>SR (${resistPct(u.sr)}%)</span></div>
            <div class="stat-cell"><b>${dps}</b><span>DPS</span></div>
            <div class="stat-cell"><b>${tm.casts}</b><span>Casts</span></div>
          </div>

          <div class="lcu-metrics">
            <div class="lcu-metric-row">
              <div class="row between"><span class="small"><b>Damage Dealt:</b> ${totalDmg}</span><span class="small muted">Atk ${atkDmg} · Ab ${abDmg}${dotDmg ? ` · DoT ${dotDmg}` : ''}</span></div>
              <div class="bar-track" style="height:8px;margin-top:3px;">
                <div class="bar-dmg" style="width:${Math.round(100 * atkDmg / barDen)}%"></div>
                <div class="bar-ab" style="width:${Math.round(100 * abDmg / barDen)}%"></div>
                <div class="bar-dot" style="width:${Math.round(100 * dotDmg / barDen)}%"></div>
              </div>
            </div>
            <div class="lcu-metric-row">
              <div class="row between"><span class="small"><b>Heal &amp; Ward:</b> ${Math.round(u.stat.heal + u.stat.ward)}</span><span class="small muted">Heal ${Math.round(u.stat.heal)} · Ward ${Math.round(u.stat.ward)}</span></div>
              <div class="bar-track" style="height:8px;margin-top:3px;">
                <div class="bar-heal" style="width:${Math.round(100 * u.stat.heal / barDen)}%"></div>
                <div class="bar-ward" style="width:${Math.round(100 * u.stat.ward / barDen)}%"></div>
              </div>
            </div>
            <div class="lcu-kpis">
              <span>🛡 Taken: <b>${Math.round(u.stat.taken)}</b></span>
              <span>☠ Kills: <b>${tm.kills}</b></span>
              <span>★ Crits: <b>${tm.crits}</b></span>
              ${tm.evaded ? `<span>💨 Evades: <b>${tm.evaded}</b></span>` : ''}
            </div>
          </div>

          ${itemsHtml}

          <div class="hc-feat">
            <b>Statuses &amp; Buffs</b>
            ${tagsHtml}
          </div>

          ${feedHtml ? `<div class="hc-box"><b>Recent Activity</b>${feedHtml}</div>` : ''}
        </div>
      `;
    }
    return '';
  }

  function refreshInspector() {
    const pane = $('#inspectorPane');
    if (pane) pane.innerHTML = renderInspectorHTML();
  }

  // ---------------- Canvas Geometry & Rendering ----------------
  const PAD_X = 8, PAD_Y = 8;
  function cellMetrics(canvas) {
    const cw = (canvas.width - PAD_X * 2) / COLS;
    const ch = (canvas.height - PAD_Y * 2) / ROWS;
    return { cw, ch, ox: PAD_X, oy: PAD_Y };
  }
  function cellCenter(canvas, gx, gy) {
    const m = cellMetrics(canvas);
    return { cx: m.ox + (gx + 0.5) * m.cw, cy: m.oy + (gy + 0.5) * m.ch };
  }
  function pointerToCanvasPx(canvas, e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  }
  function pointerToCell(canvas, e) {
    const { x: px, y: py } = pointerToCanvasPx(canvas, e);
    const m = cellMetrics(canvas);
    const gx = Math.floor((px - m.ox) / m.cw);
    const gy = Math.floor((py - m.oy) / m.ch);
    return inb(gx, gy) ? { x: gx, y: gy } : null;
  }

  function revealInspector() {
    S.showInspector = true;
    const pane = $('#inspectorPane');
    if (pane) pane.classList.remove('collapsed');
    const btn = $('#btnToggleInsp');
    if (btn) btn.classList.add('primary');
    refreshInspector();
  }

  function bindCanvasEvents(canvas) {
    canvas.onpointerdown = e => {
      const cell = pointerToCell(canvas, e);
      if (!cell) return;
      if (S.screen === 'deploy') {
        const enc = getRunEncounter(S.run);
        const heroAt = onBoard(S.run).find(r => r.pos && r.pos.x === cell.x && r.pos.y === cell.y);
        const enemyAt = enc.enemies.find(en => en.x === cell.x && en.y === cell.y);
        if (heroAt) {
          S.selectedDeployUid = heroAt.uid;
          S.draggingUid = heroAt.uid;
          const px = pointerToCanvasPx(canvas, e);
          S.dragPos = { x: px.x, y: px.y, gx: cell.x, gy: cell.y };
          if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (_) {} }
          S.inspectTarget = { kind: 'rec', data: heroAt };
          revealInspector();
          drawDeployCanvas();
        } else if (enemyAt) {
          S.inspectTarget = { kind: 'enemy', data: enemyAt };
          revealInspector();
          drawDeployCanvas();
        } else if (S.selectedDeployUid && cellOpenForRun(S.run, cell.x, cell.y)) {
          const rec = onBoard(S.run).find(r => r.uid === S.selectedDeployUid);
          if (rec) {
            rec.pos = { x: cell.x, y: cell.y };
            drawDeployCanvas();
          }
        }
      } else if (S.screen === 'fight' && S.fight) {
        const aliveU = S.fight.units.find(o => o.alive && o.x === cell.x && o.y === cell.y);
        const fallenU = (S.fight.over || S.autopsyInspect) ? S.fight.units.find(o => !o.alive && !o.summon && o.x === cell.x && o.y === cell.y) : null;
        const u = aliveU || fallenU;
        if (u) {
          S.inspectTarget = { kind: 'unit', data: u };
          revealInspector();
          if (S.fight.over) drawFightCanvas(0);
        }
      }
    };

    canvas.onpointermove = e => {
      if (S.screen !== 'deploy' || !S.draggingUid) return;
      const px = pointerToCanvasPx(canvas, e);
      const cell = pointerToCell(canvas, e);
      S.dragPos = { x: px.x, y: px.y, gx: cell ? cell.x : -1, gy: cell ? cell.y : -1 };
      drawDeployCanvas();
    };

    canvas.onpointercancel = () => {
      if (!S.draggingUid) return;
      S.draggingUid = null;
      S.dragPos = null;
      drawDeployCanvas();
    };

    canvas.onpointerup = e => {
      if (S.screen !== 'deploy' || !S.draggingUid) return;
      const cell = pointerToCell(canvas, e);
      const rec = onBoard(S.run).find(r => r.uid === S.draggingUid);
      S.draggingUid = null;
      S.dragPos = null;
      if (!cell || !rec || !cellOpenForRun(S.run, cell.x, cell.y)) {
        drawDeployCanvas();
        return;
      }
      const other = onBoard(S.run).find(r => r.uid !== rec.uid && r.pos && r.pos.x === cell.x && r.pos.y === cell.y);
      if (other) {
        const old = rec.pos;
        rec.pos = { x: cell.x, y: cell.y };
        other.pos = old;
      } else {
        rec.pos = { x: cell.x, y: cell.y };
      }
      drawDeployCanvas();
    };
  }

  const BIOME_PALETTES = {
    forest:   { bg: '#121811', hA: '#263021', hB: '#20291c', eA: '#23291e', eB: '#1d2219', grid: 'rgba(186,214,158,0.10)', accent: '#628a46', frame: '#6e8c4e' },
    cave:     { bg: '#121418', hA: '#252930', hB: '#1f2329', eA: '#222228', eB: '#1c1d22', grid: 'rgba(166,184,212,0.10)', accent: '#5f7696', frame: '#6a7c94' },
    dungeon:  { bg: '#14110e', hA: '#2b241d', hB: '#241e18', eA: '#261e1a', eB: '#201916', grid: 'rgba(224,194,142,0.10)', accent: '#b8843c', frame: '#9e7538' },
    ruins:    { bg: '#151513', hA: '#2e2c26', hB: '#272520', eA: '#292622', eB: '#22201c', grid: 'rgba(216,208,184,0.11)', accent: '#8c9c6b', frame: '#8a8268' },
    boss:     { bg: '#100c12', hA: '#231b29', hB: '#1c1522', eA: '#211524', eB: '#1a101d', grid: 'rgba(212,168,92,0.13)', accent: '#c9973e', frame: '#c9973e' },
    plume:    { bg: '#131618', hA: '#283033', hB: '#21282b', eA: '#2b2522', eB: '#231e1c', grid: 'rgba(176,206,214,0.11)', accent: '#7da6b0', frame: '#7d9aa3' },
    crypt:    { bg: '#121216', hA: '#26242d', hB: '#1f1d26', eA: '#241f28', eB: '#1d1921', grid: 'rgba(196,186,214,0.10)', accent: '#8f7ea8', frame: '#7e6e94' },
    volcano:  { bg: '#18100d', hA: '#30201a', hB: '#261914', eA: '#341c16', eB: '#291510', grid: 'rgba(235,148,86,0.12)', accent: '#d96e2c', frame: '#c25e22' },
    volcanic: { bg: '#131618', hA: '#283033', hB: '#21282b', eA: '#2b2522', eB: '#231e1c', grid: 'rgba(176,206,214,0.11)', accent: '#7da6b0', frame: '#7d9aa3' },
    styx:     { bg: '#0e1318', hA: '#1e2832', hB: '#172029', eA: '#1c222b', eB: '#151a22', grid: 'rgba(138,186,214,0.11)', accent: '#4f82a8', frame: '#4a7899' },
    hellfire: { bg: '#1a0c0a', hA: '#331915', hB: '#291310', eA: '#381512', eB: '#2c100e', grid: 'rgba(242,118,68,0.13)', accent: '#d94828', frame: '#c43e22' },
    hells:    { bg: '#1a0c0a', hA: '#331915', hB: '#291310', eA: '#381512', eB: '#2c100e', grid: 'rgba(242,118,68,0.13)', accent: '#d94828', frame: '#c43e22' },
    throne:   { bg: '#14090c', hA: '#2b141a', hB: '#210f14', eA: '#2e1118', eB: '#230c12', grid: 'rgba(232,172,76,0.15)', accent: '#d99e36', frame: '#d49a38' },
  };
  function tileHash(x, y, s = 0) {
    const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
    return n - Math.floor(n);
  }

  function renderStaticBoard(w, h, enc, deployHighlight) {
    const off = document.createElement('canvas');
    off.width = w; off.height = h;
    const ctx = off.getContext('2d');
    const m = cellMetrics(off);
    const a = curAct(S.run);
    const bKey = (enc && enc.biome === 'boss') ? (a === 3 ? 'throne' : a === 2 ? 'volcano' : 'boss') : (enc && enc.biome);
    const pal = BIOME_PALETTES[bKey] || BIOME_PALETTES.dungeon;

    // Deep atmospheric tabletop background
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);

    const terr = {};
    for (const [k, tx, ty] of (enc.terrain || [])) terr[`${tx},${ty}`] = k;

    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const px = m.ox + x * m.cw;
        const py = m.oy + y * m.ch;
        const isHeroZone = SOUTH_NORTH ? (y >= 5) : (x <= 3);
        const alt = (x + y) % 2 === 0;
        const baseCol = isHeroZone ? (alt ? pal.hA : pal.hB) : (alt ? pal.eA : pal.eB);

        // Tile fill + subtle top-to-bottom bevel lighting
        ctx.fillStyle = baseCol;
        ctx.fillRect(px, py, m.cw, m.ch);
        const grad = ctx.createLinearGradient(px, py, px, py + m.ch);
        grad.addColorStop(0, 'rgba(255,244,218,0.045)');
        grad.addColorStop(1, 'rgba(0,0,0,0.12)');
        ctx.fillStyle = grad;
        ctx.fillRect(px, py, m.cw, m.ch);

        // Deterministic biome micro-details (pebbles, tufts, stone seams, boss runes)
        const h1 = tileHash(x, y, 1), h2 = tileHash(x, y, 2), h3 = tileHash(x, y, 3);
        if (enc.biome === 'forest') {
          if (h1 > 0.45) {
            ctx.fillStyle = 'rgba(118,164,82,0.16)';
            ctx.beginPath();
            ctx.arc(px + m.cw * (0.2 + h2 * 0.6), py + m.ch * (0.2 + h3 * 0.6), m.cw * (0.06 + h1 * 0.08), 0, Math.PI * 2);
            ctx.fill();
          }
          if (h2 > 0.6) {
            ctx.fillStyle = 'rgba(180,164,132,0.14)';
            ctx.fillRect(px + m.cw * h3 * 0.7 + 8, py + m.ch * h1 * 0.7 + 8, 5, 3);
          }
        } else if (enc.biome === 'dungeon' || enc.biome === 'ruins') {
          ctx.strokeStyle = 'rgba(0,0,0,0.18)';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 3, py + 3, m.cw - 6, m.ch - 6);
          if (h1 > 0.68) {
            ctx.strokeStyle = 'rgba(0,0,0,0.22)';
            ctx.beginPath();
            ctx.moveTo(px + m.cw * 0.2, py + m.ch * h2);
            ctx.lineTo(px + m.cw * 0.55, py + m.ch * (h2 * 0.7 + 0.15));
            ctx.stroke();
          }
          if (enc.biome === 'ruins' && h2 > 0.65) {
            ctx.fillStyle = 'rgba(116,148,84,0.18)';
            ctx.beginPath();
            ctx.arc(px + m.cw * 0.18, py + m.ch * 0.82, m.cw * 0.14, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (enc.biome === 'boss') {
          ctx.strokeStyle = 'rgba(212,164,74,0.09)';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 5, py + 5, m.cw - 10, m.ch - 10);
          if ((x === 3 || x === 4) && (y === 2 || y === 3 || y === 4)) {
            ctx.strokeStyle = 'rgba(212,164,74,0.16)';
            ctx.beginPath();
            ctx.arc(px + m.cw / 2, py + m.ch / 2, m.cw * 0.24, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else if (enc.biome === 'cave' && h1 > 0.5) {
          ctx.fillStyle = 'rgba(120,148,186,0.09)';
          ctx.beginPath();
          ctx.ellipse(px + m.cw * h2 * 0.7 + 12, py + m.ch * h3 * 0.7 + 12, m.cw * 0.12, m.ch * 0.06, h1 * 3, 0, Math.PI * 2);
          ctx.fill();
        }

        if (deployHighlight && isHeroZone) {
          ctx.fillStyle = 'rgba(226, 174, 72, 0.09)';
          ctx.fillRect(px + 2, py + 2, m.cw - 4, m.ch - 4);
        }

        // Crisp hairline grid
        ctx.strokeStyle = pal.grid;
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, m.cw - 1, m.ch - 1);

        const tk = terr[`${x},${y}`];
        if (tk) drawTerrainTile(ctx, tk, px, py, m.cw, m.ch);
      }
    }

    // Subtle deploy zone divider (more visible during deploy, whisper-light during fight)
    ctx.strokeStyle = deployHighlight ? 'rgba(235, 184, 82, 0.65)' : 'rgba(223, 168, 71, 0.22)';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = deployHighlight ? 2.5 : 1.5;
    ctx.beginPath();
    if (SOUTH_NORTH) {
      ctx.moveTo(m.ox, m.oy + 5 * m.ch);
      ctx.lineTo(m.ox + COLS * m.cw, m.oy + 5 * m.ch);
    } else {
      ctx.moveTo(m.ox + 4 * m.cw, m.oy);
      ctx.lineTo(m.ox + 4 * m.cw, m.oy + ROWS * m.ch);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Ambient edge vignette for tabletop depth
    const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.34, w / 2, h / 2, w * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(m.ox, m.oy, COLS * m.cw, ROWS * m.ch);

    // Ornate recessed brass board border
    ctx.strokeStyle = pal.frame;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(m.ox - 1.5, m.oy - 1.5, COLS * m.cw + 3, ROWS * m.ch + 3);
    return off;
  }

  function drawBoardBase(ctx, canvas, enc, fireTiles, deployHighlight) {
    const key = `${canvas.width}x${canvas.height}|${enc && enc.name}|${enc && enc.biome}|${deployHighlight ? 1 : 0}|${JSON.stringify(enc && enc.terrain || [])}`;
    if (!S.boardCache || S.boardCache.key !== key) {
      S.boardCache = { key, img: renderStaticBoard(canvas.width, canvas.height, enc, deployHighlight) };
    }
    ctx.drawImage(S.boardCache.img, 0, 0);

    if (fireTiles) {
      const m = cellMetrics(canvas);
      for (const ft of Object.values(fireTiles)) {
        if (!ft || ft.t <= 0) continue;
        const px = m.ox + ft.tx * m.cw, py = m.oy + ft.ty * m.ch;
        const g = ctx.createRadialGradient(px + m.cw / 2, py + m.ch / 2, 4, px + m.cw / 2, py + m.ch / 2, m.cw * 0.5);
        g.addColorStop(0, 'rgba(255, 168, 52, 0.42)');
        g.addColorStop(1, 'rgba(220, 64, 18, 0.14)');
        ctx.fillStyle = g;
        ctx.fillRect(px + 2, py + 2, m.cw - 4, m.ch - 4);
      }
    }
  }

  function drawTerrainTile(ctx, kind, px, py, cw, ch) {
    ctx.save();
    const cx = px + cw / 2, cy = py + ch / 2;
    if (kind === 'rock' || kind === 'wall' || kind === 'gate') {
      // Drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(px + 9, py + 11, cw - 12, ch - 12);
      // 3D stone block
      const g = ctx.createLinearGradient(px, py, px + cw, py + ch);
      g.addColorStop(0, kind === 'wall' ? '#63594d' : '#706354');
      g.addColorStop(1, kind === 'wall' ? '#363029' : '#3d352d');
      ctx.fillStyle = g;
      ctx.fillRect(px + 6, py + 6, cw - 12, ch - 12);
      // Top bevel highlight
      ctx.fillStyle = 'rgba(255,244,224,0.16)';
      ctx.fillRect(px + 6, py + 6, cw - 12, 6);
      ctx.strokeStyle = '#8c7e6d';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(px + 6, py + 6, cw - 12, ch - 12);
      if (kind === 'rock') {
        // Carved octagonal pillar cap
        ctx.fillStyle = '#5a4f43';
        ctx.beginPath(); ctx.arc(cx, cy, Math.min(cw, ch) * 0.28, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#9c8e7c'; ctx.lineWidth = 1.6; ctx.stroke();
      } else if (kind === 'gate') {
        // Iron portcullis bars
        ctx.strokeStyle = '#b4bcc4'; ctx.lineWidth = 2.5;
        for (let i = 1; i <= 4; i++) {
          const bx = px + 8 + ((cw - 16) * i) / 5;
          ctx.beginPath(); ctx.moveTo(bx, py + 8); ctx.lineTo(bx, py + ch - 8); ctx.stroke();
        }
      }
    } else if (kind === 'water') {
      const g = ctx.createLinearGradient(px, py, px, py + ch);
      g.addColorStop(0, '#1a4a63');
      g.addColorStop(1, '#102e40');
      ctx.fillStyle = g;
      ctx.fillRect(px + 2, py + 2, cw - 4, ch - 4);
      ctx.strokeStyle = 'rgba(130, 214, 245, 0.36)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        const wy = py + ch * (0.26 + i * 0.24);
        ctx.beginPath();
        ctx.moveTo(px + 10, wy);
        ctx.quadraticCurveTo(px + cw * 0.35, wy - 5, px + cw * 0.52, wy);
        ctx.quadraticCurveTo(px + cw * 0.68, wy + 5, px + cw - 10, wy);
        ctx.stroke();
      }
    } else if (kind === 'crates') {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(px + 13, py + 15, cw - 20, ch - 20);
      const g = ctx.createLinearGradient(px + 10, py + 10, px + cw - 10, py + ch - 10);
      g.addColorStop(0, '#8a5f36');
      g.addColorStop(1, '#52361c');
      ctx.fillStyle = g;
      ctx.fillRect(px + 10, py + 10, cw - 20, ch - 20);
      ctx.strokeStyle = '#c49660'; ctx.lineWidth = 2;
      ctx.strokeRect(px + 10, py + 10, cw - 20, ch - 20);
      ctx.strokeStyle = 'rgba(42,24,10,0.65)'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px + 12, py + 12); ctx.lineTo(px + cw - 12, py + ch - 12);
      ctx.moveTo(px + cw - 12, py + 12); ctx.lineTo(px + 12, py + ch - 12);
      ctx.stroke();
    } else if (kind === 'chasm') {
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, cw * 0.55);
      g.addColorStop(0, '#040302');
      g.addColorStop(0.72, '#0c0907');
      g.addColorStop(1, '#2a211a');
      ctx.fillStyle = g;
      ctx.fillRect(px + 2, py + 2, cw - 4, ch - 4);
      ctx.strokeStyle = 'rgba(110, 92, 74, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 4, py + 4, cw - 8, ch - 8);
    } else if (kind === 'forge') {
      const g = ctx.createRadialGradient(cx, cy, 5, cx, cy, cw * 0.52);
      g.addColorStop(0, '#fff098');
      g.addColorStop(0.32, '#ff8e2b');
      g.addColorStop(0.68, '#962c12');
      g.addColorStop(1, '#2b1a14');
      ctx.fillStyle = g;
      ctx.fillRect(px + 4, py + 4, cw - 8, ch - 8);
      ctx.strokeStyle = '#d48238'; ctx.lineWidth = 2;
      ctx.strokeRect(px + 5, py + 5, cw - 10, ch - 10);
    } else if (kind === 'web') {
      ctx.strokeStyle = 'rgba(232, 236, 248, 0.48)';
      ctx.lineWidth = 1.4;
      const r = Math.min(cw, ch) * 0.44;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.stroke();
      }
      for (const f of [0.35, 0.65, 0.9]) {
        ctx.beginPath(); ctx.arc(cx, cy, r * f, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (kind === 'steam') {
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, cw * 0.5);
      g.addColorStop(0, 'rgba(214, 246, 255, 0.65)');
      g.addColorStop(0.55, 'rgba(92, 180, 205, 0.32)');
      g.addColorStop(1, 'rgba(26, 52, 66, 0.14)');
      ctx.fillStyle = g;
      ctx.fillRect(px + 2, py + 2, cw - 4, ch - 4);
      ctx.strokeStyle = 'rgba(162, 228, 246, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(px + 4, py + 4, cw - 8, ch - 8);
      ctx.fillStyle = '#dff8ff';
      ctx.font = '800 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('STEAM 3/s', cx, py + ch - 7);
    } else if (kind === 'lava') {
      const g = ctx.createRadialGradient(cx, cy, 5, cx, cy, cw * 0.52);
      g.addColorStop(0, '#ffe478');
      g.addColorStop(0.45, '#e8581a');
      g.addColorStop(1, '#5c140a');
      ctx.fillStyle = g;
      ctx.fillRect(px + 2, py + 2, cw - 4, ch - 4);
      ctx.strokeStyle = 'rgba(255, 198, 76, 0.78)';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(px + 3, py + 3, cw - 6, ch - 6);
      ctx.fillStyle = '#fff3cc';
      ctx.font = '800 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('LAVA 4/s', cx, py + ch - 7);
    } else if (kind === 'tower') {
      ctx.fillStyle = 'rgba(72, 122, 174, 0.24)';
      ctx.fillRect(px + 5, py + 5, cw - 10, ch - 10);
      ctx.strokeStyle = '#7cb8eb'; ctx.lineWidth = 2;
      ctx.strokeRect(px + 5, py + 5, cw - 10, ch - 10);
      ctx.fillStyle = '#c8e4ff';
      ctx.font = '800 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('+1 RNG', cx, cy + 4);
    }
    ctx.restore();
  }

  function drawEnemyEmblem(ctx, id, cx, cy, r, rank) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = rank === 'Boss' ? '#3a1728' : rank === 'Elite' ? '#4a1d19' : '#351f1b';
    ctx.fill();
    ctx.strokeStyle = rank === 'Boss' ? '#f2be54' : rank === 'Elite' ? '#e36b44' : '#a8473c';
    ctx.lineWidth = rank === 'Boss' ? 3.5 : 2.5;
    ctx.stroke();

    // Crisp initials / icon emblem
    const icons = {
      goblin: 'G', goblin_archer: '➶', wolf: '🐺', bugbear: '⚒', klarg: '⚒', ripper: '🐺',
      redbrand: '⚔', glasstaff: '✦', vine: '🌿', twig: 'T', needle: '↟',
      flameskull: '🔥', lesser_skull: '💀', ghoul: '☠', giant_spider: '🕷', nezznar: '🕷',
    };
    ctx.fillStyle = rank === 'Boss' ? '#ffe599' : '#f7dfd5';
    ctx.font = `700 ${Math.round(r * 0.85)}px Cinzel, Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icons[id] || id[0].toUpperCase(), cx, cy + 1);
    ctx.restore();
  }

  function drawUnitToken(ctx, opts) {
    const { cx, cy: rawCy, r, side, id, name, tier, hp, maxHp, dispHp, ward, formHp, charge, maxCharge, selected, unit, flash, castGlow, cellSize, targetAngle } = opts;
    const cs = cellSize || (r / 0.345);
    const isAir = !!(unit && unit.st && unit.st.airborne > 0);
    // Scoot the portrait icon lower in its cell so a larger healthbar + name fit cleanly inside the top of the cell
    const cy = rawCy + cs * 0.11 - (isAir ? r * 0.45 : 0);
    ctx.save();
    if (unit && unit.st && unit.st.stealth > 0) ctx.globalAlpha = 0.52;
    if (unit && unit.summon) ctx.globalAlpha = 0.88;

    // Ground shadow when airborne (e.g. Falcorn dive)
    if (isAir) {
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(cx, rawCy + cs * 0.36, r * 0.72, r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Selection halo
    if (selected) {
      ctx.beginPath();
      ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
      ctx.strokeStyle = '#f5cb69';
      ctx.lineWidth = 3.2;
      ctx.stroke();
    }

    // Cast glow (using hero signature colour when available)
    if ((unit && unit.casting) || (castGlow && castGlow > 0.05)) {
      const hfx = side === 'H' && window.BB_resolveHeroFx ? window.BB_resolveHeroFx(unit || id) : null;
      ctx.save();
      ctx.globalAlpha = Math.max(unit && unit.casting ? 0.9 : 0, castGlow || 0);
      ctx.beginPath();
      ctx.arc(cx, cy, r + 4 + (1 - (castGlow || 0)) * 5, 0, Math.PI * 2);
      ctx.strokeStyle = hfx ? hfx.col : '#6ec8ff';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.restore();
    }

    if (side === 'H') {
      const hKey = heroImgKey(id, unit);
      const img = IMG_CACHE[hKey] || null;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = unit && unit.minionTag === 'coin' ? '#4a3512' : unit && unit.minionTag === 'falcon' ? '#2c2218' : '#241c14';
      ctx.fill();
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
        ctx.clip();
        drawTokenPortrait(ctx, img, hKey, cx, cy, r);
        ctx.restore();
      } else if (unit && unit.minionTag === 'coin') {
        ctx.save();
        const g = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r * 0.85);
        g.addColorStop(0, '#fff2a6');
        g.addColorStop(0.55, '#e2a93b');
        g.addColorStop(1, '#8c5d16');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fff0b8'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(cx, cy, r * 0.56, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#3b2408'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(cx - r * 0.32, cy + r * 0.34); ctx.lineTo(cx + r * 0.34, cy - r * 0.34); ctx.stroke();
        ctx.fillStyle = '#fff5cc';
        ctx.beginPath(); ctx.moveTo(cx + r * 0.44, cy - r * 0.44); ctx.lineTo(cx + r * 0.16, cy - r * 0.32); ctx.lineTo(cx + r * 0.32, cy - r * 0.16); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (unit && unit.minionTag === 'falcon') {
        ctx.save();
        ctx.fillStyle = '#e6a84c';
        ctx.strokeStyle = '#fff0c8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx, cy - r * 0.52);
        ctx.lineTo(cx + r * 0.65, cy - r * 0.15);
        ctx.lineTo(cx + r * 0.26, cy + r * 0.45);
        ctx.lineTo(cx, cy + r * 0.16);
        ctx.lineTo(cx - r * 0.26, cy + r * 0.45);
        ctx.lineTo(cx - r * 0.65, cy - r * 0.15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (unit && unit.summon) {
        ctx.fillStyle = '#a8dcff';
        ctx.font = '800 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText((name || 'S').slice(0, 2).toUpperCase(), cx, cy + 4);
      }
      if (tier >= 4 && !(unit && unit.summon)) {
        ctx.beginPath();
        ctx.arc(cx, cy, r + 3.5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 223, 107, 0.55)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = unit && unit.minionTag === 'spiritual_weapon' ? '#ffe268'
        : (unit && unit.summon ? '#72d0f4' : (tier >= 4 ? '#ffdf6b' : tier === 3 ? '#b978ff' : tier >= 2 ? '#f2c155' : '#b89456'));
      ctx.lineWidth = unit && unit.summon ? 3 : (tier >= 4 ? 4.2 : tier >= 2 ? 3.8 : 2.8);
      ctx.stroke();

      // Clear summon indicator pip at bottom-left of token
      if (unit && unit.summon) {
        ctx.save();
        ctx.fillStyle = unit.minionTag === 'spiritual_weapon' ? '#3a2d08' : '#0f2838';
        ctx.strokeStyle = unit.minionTag === 'spiritual_weapon' ? '#ffe268' : '#72d0f4';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx - r * 0.72, cy + r * 0.68, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = unit.minionTag === 'spiritual_weapon' ? '#ffe88a' : '#a8ebff';
        ctx.font = '800 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('✦', cx - r * 0.72, cy + r * 0.68 + 3);
        ctx.restore();
      }
    } else {
      const def = ENEMIES[id] || { rank: 'Regular' };
      const eImg = ENEMY_IMG_CACHE[id];
      if (eImg && eImg.complete && eImg.naturalWidth > 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = def.rank === 'Boss' ? '#3a1728' : def.rank === 'Elite' ? '#4a1d19' : '#351f1b';
        ctx.fill();
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
        ctx.clip();
        drawTokenPortrait(ctx, eImg, id, cx, cy, r);
        ctx.restore();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = def.rank === 'Boss' ? '#f2be54' : def.rank === 'Elite' ? '#e36b44' : '#c44b3f';
        ctx.lineWidth = def.rank === 'Boss' ? 4.2 : 3.2;
        ctx.stroke();
      } else {
        drawEnemyEmblem(ctx, id, cx, cy, r, def.rank);
      }

      // Bottom-left special ability & special condition pips on enemy icons (e.g., Web/Vine, High AC, Burn, Poison, Boss)
      const eNote = (ENEMY_NOTES[id] || '').toLowerCase();
      const ePips = [];
      if (/web|vine|restrain|root|entangl|snare/.test(eNote)) ePips.push(['🕸', '#182434', '#d8ecff']);
      else if (/poison|venom|toxic/.test(eNote)) ePips.push(['☠', '#13280a', '#8cf044']);
      else if (/burn|fireball|flame|lava|inferno/.test(eNote)) ePips.push(['🔥', '#3a1506', '#ff8c32']);
      else if (/necro|anti-heal|drain|paraly|stun|knock/.test(eNote)) ePips.push(['💀', '#240c36', '#c678ff']);
      else if (def.ab) ePips.push(['⚡', '#332406', '#ffd84a']);
      if ((def.ac || 0) >= 18) ePips.push(['⛨', '#1c2430', '#c4d8ee']);
      else if ((def.sr || 0) >= 18) ePips.push(['◈', '#0c2238', '#68d4ff']);
      else if ((def.evasion || 0) >= 0.2) ePips.push(['💨', '#1a1e38', '#b8c8ff']);
      else if (def.rank === 'Boss') ePips.push(['👑', '#3a2606', '#ffe066']);
      else if ((def.range || 1) >= 3 && ePips.length === 0) ePips.push(['🏹', '#2e1e0c', '#f2b862']);

      ePips.slice(0, 2).forEach(([sym, bg, rim], idx) => {
        const px = cx - r * 0.72 + idx * 17;
        const py = cy + r * 0.72;
        ctx.save();
        ctx.fillStyle = bg;
        ctx.strokeStyle = rim;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(px, py, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = rim;
        ctx.font = '800 11.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(sym, px, py + 4);
        ctx.restore();
      });
    }

    // Brief white hit-flash overlay on damage impact
    if (flash && flash > 0.05) {
      ctx.save();
      ctx.globalAlpha = flash * 0.55;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();
    }

    // In-cell top header: Name + Chunky HP Bar with Damage Feedback Trail + Charge Bar
    const topY = rawCy - cs * 0.46;
    const bw = cs * 0.90;
    const bx = cx - bw / 2;

    // Crisp outlined unit name at very top of cell
    ctx.font = '800 12.5px sans-serif';
    ctx.textAlign = 'center';
    const shortName = unit && unit.minionTag === 'spiritual_weapon' ? 'Sp. Weapon'
      : unit && unit.minionTag === 'coin' ? 'Coin'
      : (name.length > 12 ? name.split(' ')[0] : name);
    const stars = !(unit && unit.summon) ? (tier >= 4 ? ' ★★★' : tier === 3 ? ' ★★' : tier >= 2 ? ' ★' : '') : '';
    const labelTxt = shortName + stars;
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.86)';
    ctx.strokeText(labelTxt, cx, topY + 9);
    ctx.fillStyle = unit && unit.minionTag === 'spiritual_weapon' ? '#ffe896'
      : (unit && unit.summon ? '#a8e4ff' : (tier >= 4 ? '#ffe484' : tier === 3 ? '#e4c2ff' : '#f7eedc'));
    ctx.fillText(labelTxt, cx, topY + 9);

    // Chunky In-Cell Health Bar with 50 / 100 HP Tick Marks (skip for untargetable spectral summons)
    if (!(unit && unit.untargetable)) {
      const by = topY + 12;
      const bh = 15;
      ctx.fillStyle = '#090705';
      ctx.fillRect(bx - 1.5, by - 1.5, bw + 3, bh + 3);
      ctx.strokeStyle = flash && flash > 0.2 ? '#ffe082' : 'rgba(218, 178, 102, 0.50)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(bx - 1.5, by - 1.5, bw + 3, bh + 3);

      const safeMax = Math.max(1, maxHp);
      const hpFrac = Math.max(0, Math.min(1, hp / safeMax));
      const trailFrac = Math.max(hpFrac, Math.min(1, (dispHp !== undefined ? dispHp : hp) / safeMax));

      // Damage-drain feedback trail (bright white/gold bar behind live HP)
      if (trailFrac > hpFrac + 0.004) {
        ctx.fillStyle = flash && flash > 0.15 ? '#ffffff' : '#ffcf66';
        ctx.fillRect(bx, by, bw * trailFrac, bh);
      }

      // Live HP fill with subtle depth gradient
      const hpGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
      if (side === 'H') {
        hpGrad.addColorStop(0, '#58e292');
        hpGrad.addColorStop(1, '#227a44');
      } else {
        hpGrad.addColorStop(0, '#f05e4f');
        hpGrad.addColorStop(1, '#962018');
      }
      ctx.fillStyle = hpGrad;
      ctx.fillRect(bx, by, bw * hpFrac, bh);

      // Ward overlay (bright cyan strip across top of HP bar)
      if (ward > 0) {
        const wFrac = Math.min(1, ward / safeMax);
        ctx.fillStyle = '#62e8ff';
        ctx.fillRect(bx, by, bw * wFrac, 4.5);
      }
      // Wild Shape Form HP overlay (vivid lime strip along bottom of HP bar)
      if (formHp > 0) {
        const fFrac = Math.min(1, formHp / safeMax);
        ctx.fillStyle = '#a4f058';
        ctx.fillRect(bx, by + bh - 4, bw * fFrac, 4);
      }

      // HP Tick Marks (every 50 HP minor / 100 HP major; or 100/250 for >450 HP bosses)
      const minorStep = safeMax > 450 ? 100 : 50;
      const majorStep = safeMax > 450 ? 250 : 100;
      if (safeMax >= minorStep * 1.4) {
        for (let v = minorStep; v < safeMax; v += minorStep) {
          const tx = bx + (v / safeMax) * bw;
          const isMajor = (v % majorStep === 0);
          ctx.fillStyle = isMajor ? 'rgba(0, 0, 0, 0.80)' : 'rgba(0, 0, 0, 0.48)';
          ctx.fillRect(tx - (isMajor ? 1.0 : 0.55), by, isMajor ? 2.0 : 1.1, isMajor ? bh : bh * 0.65);
        }
      }

      // Charge bar tucked cleanly below HP bar
      if (maxCharge > 0 && charge !== undefined && !(unit && unit.summon)) {
        const cyBar = by + bh + 2;
        ctx.fillStyle = '#120e0a';
        ctx.fillRect(bx, cyBar, bw, 5.5);
        ctx.fillStyle = '#f5be42';
        ctx.fillRect(bx, cyBar, bw * Math.max(0, Math.min(1, charge / maxCharge)), 5.5);
      }
    }

    // Larger Stackable Status Badges (right-edge pills beside portrait, up to 4)
    if (unit && unit.st) {
      const badges = [];
      if (unit.st.root > 0) badges.push(['🕸', '#dce8f8', '#142030']);
      if (unit.st.stun > 0) badges.push(['⚡', '#ffe052', '#1a1204']);
      if (unit.st.slowT > 0 && unit.st.slow > 0) badges.push(['❄', '#84e4ff', '#0c2434']);
      if (unit.flameStacks > 0) badges.push([`🔥${unit.flameStacks}`, '#ff8c32', '#1a0a00']);
      if (unit.st.burnT > 0 && unit.st.burn > 0) badges.push([`🔥${unit.st.burn}`, '#ff6824', '#fff']);
      if (unit.st.poison > 0) badges.push([`☠${unit.st.poison}`, '#7ae038', '#0d1e04']);
      if (unit.st.bleed > 0) badges.push([`🩸${unit.st.bleed}`, '#e83848', '#fff']);
      if (unit.st.necrosis > 0) badges.push(['💀', '#9c4ae8', '#fff']);
      if (unit.st.marked) badges.push(['◎', '#3ec86e', '#082010']);
      if (unit.st.hexed) badges.push(['☽', '#b854e8', '#fff']);
      if (unit.st.taunt > 0) badges.push(['🎯', '#e84040', '#fff']);
      if (unit.st.disadv > 0) badges.push(['🎲', '#b894e8', '#160c24']);
      if (unit.st.dark > 0) badges.push(['🌑', '#3c2a58', '#fff']);
      if (unit.st.bond > 0) badges.push(['🔗', '#68c8f0', '#0a1e2a']);
      if (unit.rage2 > 0) badges.push([`💢${unit.rage2}`, '#e04838', '#fff']);
      if (unit._devourStacks > 0) badges.push([`⚔${unit._devourStacks}`, '#d48cff', '#140820']);
      badges.slice(0, 4).forEach(([txt, bg, fg], idx) => {
        const px = cx + r - 2, py = cy - r + 10 + idx * 17;
        ctx.fillStyle = bg;
        ctx.strokeStyle = 'rgba(0,0,0,0.75)';
        ctx.lineWidth = 1.4;
        ctx.fillRect(px - 10, py - 7.5, 26, 15);
        ctx.strokeRect(px - 10, py - 7.5, 26, 15);
        ctx.fillStyle = fg || '#111';
        ctx.font = '800 10.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(txt, px + 3, py + 3.8);
      });
    }

    // Target-facing directional chevron pointing toward the unit's current target
    if (typeof targetAngle === 'number' && !isNaN(targetAngle)) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(targetAngle);
      const tipX = r + 13;
      const baseX = r + 1.5;
      const notchX = r + 5.2;
      const wingY = 7.5;
      ctx.beginPath();
      ctx.moveTo(tipX, 0);
      ctx.lineTo(baseX, -wingY);
      ctx.lineTo(notchX, 0);
      ctx.lineTo(baseX, wingY);
      ctx.closePath();
      ctx.fillStyle = side === 'H' ? '#ffe066' : '#ff644e';
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.92)';
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawDeployCanvas() {
    const canvas = $('#battleCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const enc = getRunEncounter(S.run);
    drawBoardBase(ctx, canvas, enc, null, true);

    const m = cellMetrics(canvas);
    const cellSize = Math.min(m.cw, m.ch);
    const r = cellSize * 0.425;
    const dragRec = (S.draggingUid && S.dragPos) ? onBoard(S.run).find(x => x.uid === S.draggingUid) : null;

    // Range preview for selected hero
    const sel = onBoard(S.run).find(x => x.uid === S.selectedDeployUid);
    if (sel && sel.pos) {
      const def = HEROES[sel.id];
      const rng = def.range;
      ctx.save();
      ctx.fillStyle = 'rgba(92, 184, 130, 0.14)';
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          if (Math.max(Math.abs(x - sel.pos.x), Math.abs(y - sel.pos.y)) <= rng) {
            ctx.fillRect(m.ox + x * m.cw + 2, m.oy + y * m.ch + 2, m.cw - 4, m.ch - 4);
          }
        }
      }
      ctx.restore();
    }

    // Destination / swap tile highlight while dragging a hero
    if (dragRec && S.dragPos.gx >= 0 && S.dragPos.gy >= 0) {
      const gx = S.dragPos.gx, gy = S.dragPos.gy;
      const valid = cellOpenForRun(S.run, gx, gy);
      const occupied = valid && onBoard(S.run).some(x => x.uid !== dragRec.uid && x.pos && x.pos.x === gx && x.pos.y === gy);
      ctx.save();
      ctx.fillStyle = valid ? (occupied ? 'rgba(110, 200, 255, 0.24)' : 'rgba(245, 203, 105, 0.28)') : 'rgba(220, 64, 64, 0.22)';
      ctx.fillRect(m.ox + gx * m.cw + 2, m.oy + gy * m.ch + 2, m.cw - 4, m.ch - 4);
      ctx.strokeStyle = valid ? (occupied ? '#6ec8ff' : '#f5cb69') : 'rgba(220, 64, 64, 0.8)';
      ctx.lineWidth = 3;
      if (occupied) ctx.setLineDash([7, 5]);
      ctx.strokeRect(m.ox + gx * m.cw + 3, m.oy + gy * m.ch + 3, m.cw - 6, m.ch - 6);
      ctx.restore();
    }

    for (const rec of onBoard(S.run)) {
      if (!rec.pos) continue;
      const st = previewStats(rec);
      const { cx, cy } = cellCenter(canvas, rec.pos.x, rec.pos.y);
      const isDragged = !!(dragRec && rec.uid === dragRec.uid);
      ctx.save();
      if (isDragged) ctx.globalAlpha = 0.30;
      drawUnitToken(ctx, {
        cx, cy, r, cellSize, side: 'H', id: rec.id, name: HEROES[rec.id].name,
        tier: rec.tier, hp: st.hp, maxHp: st.hp, dispHp: st.hp, ward: 0, formHp: 0,
        charge: st.sc, maxCharge: st.maxCharge, selected: !isDragged && rec.uid === S.selectedDeployUid,
      });
      ctx.restore();
    }

    for (const en of enc.enemies) {
      const e = ENEMIES[en.id];
      const hp = Math.round(e.hp);
      const { cx, cy } = cellCenter(canvas, en.x, en.y);
      drawUnitToken(ctx, {
        cx, cy, r, cellSize, side: 'E', id: en.id, name: e.name, tier: 1,
        hp, maxHp: hp, dispHp: hp, ward: 0, formHp: 0, charge: 0, maxCharge: 100, selected: false,
      });
    }

    // Live dragged hero icon floating under the cursor/finger
    if (dragRec && S.dragPos) {
      const st = previewStats(dragRec);
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
      drawUnitToken(ctx, {
        cx: S.dragPos.x,
        cy: S.dragPos.y - cellSize * 0.11,
        r: r * 1.08,
        cellSize,
        side: 'H',
        id: dragRec.id,
        name: HEROES[dragRec.id].name,
        tier: dragRec.tier,
        hp: st.hp,
        maxHp: st.hp,
        dispHp: st.hp,
        ward: 0,
        formHp: 0,
        charge: st.sc,
        maxCharge: st.maxCharge,
        selected: true,
      });
      ctx.restore();
    }
  }

  // ---------------- Live Combat Loop ----------------
  function fightLoop(now) {
    if (S.screen !== 'fight' || !S.fight) return;
    const dtReal = Math.min(0.08, (now - S.lastFrame) / 1000);
    S.lastFrame = now;

    if (!S.paused && !S.fight.over) {
      S.tickAcc += dtReal * S.speed;
      while (S.tickAcc >= DT && !S.fight.over) {
        stepFight(S.fight);
        S.tickAcc -= DT;
        ingestFightEvents();
      }
    }

    drawFightCanvas(dtReal);
    const clk = $('#fightClock');
    if (clk) clk.textContent = `${S.fight.t.toFixed(1)}s`;
    refreshInspector();

    // Combat officially ends only once all 1.5s death slice animations & staggered hits finish
    if (S.fight.over && S.deathAnims.length === 0 && S.delayedEvs.length === 0) {
      finishLiveFight();
      return;
    }
    S.rafId = requestAnimationFrame(fightLoop);
  }

  function processHitEvent(e, staggerIdx = 0) {
    const fxMgr = S.combatFx;
    if (!e || !e.t) return;
    const vt = S.visUnits.get(e.t.fid);
    if (vt) {
      vt.flash = Math.max(vt.flash || 0, e.ability || e.crit ? 1.0 : 0.65);
      if (e.s && e.s !== e.t) {
        const dx = Math.sign(e.t.x - e.s.x), dy = Math.sign(e.t.y - e.s.y);
        const rec = e.ability || e.crit ? 6 : 3.5;
        vt.lx += dx * rec; vt.ly += dy * rec;
      }
    }
    if (e.dot) {
      if (fxMgr) fxMgr.spawnDot(e.t, e.dot);
    } else if (e.s) {
      const vs = S.visUnits.get(e.s.fid);
      let lunge = 10;
      if (e.attack && fxMgr) {
        const prof = fxMgr.spawnAttack(e.s, e.t, { crit: e.crit });
        if (prof && prof.lunge) lunge = prof.lunge;
      } else if (e.ability && staggerIdx > 0 && fxMgr && fxMgr.spawnSecondaryHit) {
        fxMgr.spawnSecondaryHit(e.s, e.t, { crit: e.crit, type: e.type, ability: true });
      } else if (!e.ability && fxMgr) {
        if (fxMgr.spawnSecondaryHit) fxMgr.spawnSecondaryHit(e.s, e.t, { crit: e.crit, type: e.type, ability: false });
        else fxMgr.burstParticles(e.t.x, e.t.y, e.type === 'radiant' ? '#ffe27a' : '#7ce8ff', '#ffffff', 5, 1.3, 0.3, 'diamond');
      }
      if (vs && e.attack) {
        const dx = Math.sign(e.t.x - e.s.x), dy = Math.sign(e.t.y - e.s.y);
        vs.lx = dx * lunge; vs.ly = dy * lunge;
      }
    }
    const dmgCol = e.crit ? '#ffe45e'
      : e.dot === 'burn' ? '#ff8826'
      : e.dot === 'poison' ? '#88f040'
      : e.dot === 'bleed' ? '#ff4858'
      : e.type === 'radiant' ? '#fff080'
      : e.type === 'magic' ? '#5cd2ff'
      : '#fff2e2';
    const dmgIcon = e.crit ? '★'
      : e.dot === 'burn' ? '🔥'
      : e.dot === 'poison' ? '☠'
      : e.dot === 'bleed' ? '🩸'
      : e.type === 'radiant' ? '☀'
      : e.type === 'magic' ? '✦'
      : '';
    const ox = staggerIdx > 0 ? (((staggerIdx % 3) - 1) * 0.26 + (staggerIdx % 2 === 0 ? -0.06 : 0.06)) : ((Math.random() - 0.5) * 0.14);
    const oy = staggerIdx > 0 ? (-0.12 * Math.min(4, staggerIdx)) : 0;
    const isBig = !!(e.crit || e.ability || e.v >= 28);
    S.floaters.push({ x: e.t.x + ox, y: e.t.y + oy, text: `${dmgIcon}-${Math.round(e.v)}${e.crit ? '!' : ''}`, color: dmgCol, t: 0, dur: isBig ? 1.15 : 0.92, big: isBig, crit: !!e.crit });
  }

  function pushRichLog(tSec, html, units) {
    const line = `<span class="clog-t">[${tSec.toFixed(1)}s]</span> ${html}`;
    S.richLog.push(line);
    if (S.richLog.length > 160) S.richLog.shift();
    if (units) {
      for (const u of units) {
        if (!u || u.fid == null) continue;
        const tm = getTelemetry(u.fid);
        tm.log.push(line);
        if (tm.log.length > 24) tm.log.shift();
      }
    }
  }
  function unitTagHTML(u) {
    if (!u) return '<span class="clog-env">Environment</span>';
    return `<span class="clog-u ${u.side === 'H' ? 'h' : 'e'}">${esc(u.name)}</span>`;
  }
  function dmgTypeBadge(e) {
    if (e.dot === 'burn') return `<span class="clog-dmg burn">🔥${Math.round(e.v)} Burn</span>`;
    if (e.dot === 'poison') return `<span class="clog-dmg poison">☠${Math.round(e.v)} Poison</span>`;
    if (e.dot === 'bleed') return `<span class="clog-dmg bleed">🩸${Math.round(e.v)} Bleed</span>`;
    if (e.dot === 'fire') return `<span class="clog-dmg burn">🔥${Math.round(e.v)} Fire</span>`;
    if (e.type === 'radiant') return `<span class="clog-dmg radiant">☀${Math.round(e.v)} Radiant</span>`;
    if (e.type === 'magic') return `<span class="clog-dmg magic">✦${Math.round(e.v)} Magic</span>`;
    return `<span class="clog-dmg phys">⚔${Math.round(e.v)} Phys</span>`;
  }

  function ingestFightEvents() {
    const F = S.fight;
    const fxMgr = S.combatFx;
    const srcHitCounts = new Map();
    while (S.evCursor < F.ev.length) {
      const e = F.ev[S.evCursor++];
      const tSec = e.t0 != null ? e.t0 : F.t;
      if (e.k === 'hit' && e.t) {
        // Record telemetry & descriptive log
        if (e.s) {
          const sm = getTelemetry(e.s.fid);
          if (e.dot) sm.dotDmg += e.v;
          else if (e.ability) sm.abDmg += e.v;
          else sm.atkDmg += e.v;
          if (e.crit) sm.crits++;
        }
        const srcName = e.ability && e.s && e.s.side === 'H' && HERO_CARDS[e.s.id] ? HERO_CARDS[e.s.id].abilityName
          : e.ability && e.s && e.s.def && e.s.def.ab ? e.s.def.ab.name
          : e.dot ? (e.dot[0].toUpperCase() + e.dot.slice(1))
          : (e.onhit ? 'On-Hit' : 'Attack');
        if (e.crit || e.ability || e.v >= 12 || e.dot) {
          pushRichLog(tSec, `${unitTagHTML(e.s)} <span class="clog-src">${esc(srcName)}</span> &rarr; ${unitTagHTML(e.t)} for ${dmgTypeBadge(e)}${e.crit ? ' <b class="clog-crit">CRIT!</b>' : ''}`, [e.s, e.t]);
        }
        if (e.dot) {
          processHitEvent(e, 0);
        } else {
          const sk = e.s ? e.s.fid : 'env';
          const idx = srcHitCounts.get(sk) || 0;
          srcHitCounts.set(sk, idx + 1);
          if (idx === 0) {
            processHitEvent(e, 0);
          } else {
            const stepSec = e.attack ? 0.095 : (e.ability ? 0.08 : 0.085);
            const delay = Math.min(0.48, idx * stepSec);
            S.delayedEvs.push({ delay, e, idx });
          }
        }
      } else if (e.k === 'pulse' && e.u) {
        if (fxMgr) fxMgr.spawnAttack(e.u, { x: e.u.x, y: e.u.y - 1 }, {});
      } else if (e.k === 'heal' && e.t) {
        if (fxMgr) fxMgr.spawnHeal(e.s, e.t);
        S.floaters.push({ x: e.t.x, y: e.t.y, text: `+${Math.round(e.v)}`, color: '#5ef296', t: 0, dur: 0.92, big: e.v >= 18 });
        if (e.v >= 4) pushRichLog(tSec, `${unitTagHTML(e.s || e.t)} heals ${unitTagHTML(e.t)} for <span class="clog-heal">+${Math.round(e.v)} HP</span>`, [e.s, e.t]);
      } else if (e.k === 'ward' && e.t) {
        if (fxMgr) fxMgr.spawnWard(e.s, e.t);
        S.floaters.push({ x: e.t.x, y: e.t.y, text: `🛡+${Math.round(e.v)}`, color: '#62e4ff', t: 0, dur: 0.92, big: e.v >= 18 });
        if (e.v >= 4) pushRichLog(tSec, `${unitTagHTML(e.s || e.t)} shields ${unitTagHTML(e.t)} with <span class="clog-ward">🛡${Math.round(e.v)} Ward</span>`, [e.s, e.t]);
      } else if ((e.k === 'dodge' || e.k === 'evade') && e.t) {
        if (fxMgr) fxMgr.spawnDodge(e.t);
        getTelemetry(e.t.fid).evaded++;
        S.floaters.push({ x: e.t.x, y: e.t.y, text: e.k === 'dodge' ? 'DODGE' : 'EVADE', color: '#c4dcff', t: 0, dur: 0.8 });
        pushRichLog(tSec, `${unitTagHTML(e.t)} <span class="clog-evade">${e.k === 'dodge' ? 'dodges' : 'evades'}</span> an attack!`, [e.t]);
      } else if (e.k === 'd20' && e.u) {
        const col = e.nat === 20 ? '#ffe066' : e.nat === 1 ? '#ff6b6b' : '#e0d6c2';
        const lbl = e.nat === 20 ? 'NAT 20!' : e.nat === 1 ? 'FIZZLE!' : `d20:${e.nat}`;
        S.floaters.push({ x: e.u.x, y: e.u.y - 0.35, text: lbl, color: col, t: 0, dur: 1.05, big: e.nat === 20 || e.nat === 1 });
        if (e.fizzle && fxMgr) fxMgr.spawnFizzle(e.u);
        const abName = e.u.side === 'H' && HERO_CARDS[e.u.id] ? HERO_CARDS[e.u.id].abilityName : 'Ability';
        pushRichLog(tSec, `${unitTagHTML(e.u)} casts <b class="clog-ab">${esc(abName)}</b> <span class="clog-roll">(${lbl})</span>`, [e.u]);
      } else if (e.k === 'cast' && e.u) {
        getTelemetry(e.u.fid).casts++;
        const vu = S.visUnits.get(e.u.fid);
        if (vu) vu.castGlow = 1.0;
        const ab = fxMgr ? fxMgr.spawnAbility(e.u, e.target, { nat: e.nat, crit: e.crit }) : null;
        if (ab && ab.label && e.u.side === 'H') {
          S.floaters.push({ x: e.u.x, y: e.u.y - 0.65, text: ab.label, color: ab.col || '#ffe088', t: 0, dur: 1.0, big: true });
        }
        if (e.u.side === 'E') {
          const eAb = e.u.def && e.u.def.ab ? e.u.def.ab.name : 'Special';
          pushRichLog(tSec, `${unitTagHTML(e.u)} unleashes <b class="clog-ab">${esc(eAb)}</b>!`, [e.u]);
        }
      } else if (e.k === 'summon' && e.t) {
        if (fxMgr) fxMgr.spawnSummon(e.s, e.t);
        pushRichLog(tSec, `${unitTagHTML(e.s)} summons <b>${esc(e.t.name)}</b>!`, [e.s, e.t]);
      } else if (e.k === 'tentSummon' && e.t) {
        if (fxMgr && fxMgr.spawnTentacleRise) fxMgr.spawnTentacleRise(e.s, e.t);
      } else if (e.k === 'tentSlam' && e.from) {
        if (fxMgr && fxMgr.spawnTentacleSlam) fxMgr.spawnTentacleSlam(e.from, e.cells);
      } else if (e.k === 'rage' && e.t) {
        S.floaters.push({ x: e.t.x, y: e.t.y - 0.65, text: 'RAGE!', color: '#ff5a3c', t: 0, dur: 0.95, big: true });
        pushRichLog(tSec, `${unitTagHTML(e.t)} enters <b style="color:#d93a24;">Rage</b>!`, [e.t]);
      } else if (e.k === 'garden' && e.s) {
        S.floaters.push({ x: e.s.x, y: e.s.y - 0.65, text: 'Garden of Faith', color: '#8fe28a', t: 0, dur: 0.95, big: true });
      } else if (e.k === 'dragonBreath' && e.s) {
        if (fxMgr && fxMgr.spawnDragonBreath) fxMgr.spawnDragonBreath(e.s, e.to);
        S.floaters.push({ x: e.s.x, y: e.s.y - 0.65, text: 'Dragon Breath', color: '#ffb030', t: 0, dur: 0.95, big: true });
      } else if (e.k === 'steal' && e.t) {
        if (fxMgr) fxMgr.spawnSteal(e.s, e.t, e.ally);
        pushRichLog(tSec, `${unitTagHTML(e.s)} steals charge from ${unitTagHTML(e.t)}${e.ally ? ` &rarr; ${unitTagHTML(e.ally)}` : ''}!`, [e.s, e.t, e.ally]);
      } else if (e.k === 'die' && e.t) {
        if (fxMgr) fxMgr.spawnDeath(e.t);
        if (e.s) getTelemetry(e.s.fid).kills++;
        pushRichLog(tSec, `☠ ${unitTagHTML(e.t)} falls${e.s ? ` to ${unitTagHTML(e.s)}` : ''}!`, [e.s, e.t]);
        const vu = S.visUnits.get(e.t.fid);
        S.deathAnims.push({
          u: e.t,
          x: vu ? vu.x : e.t.x,
          y: vu ? vu.y : e.t.y,
          t: 0,
          dur: 1.5,
          angle: -0.58 + (Math.random() - 0.5) * 0.35,
        });
      }
    }
    while (S.fxCursor < F.fx.length) {
      const f = F.fx[S.fxCursor++];
      S.floaters.push({ x: f.x, y: f.y - 0.2, text: f.text, color: f.color || '#ffe399', t: 0, dur: 1.0, big: f.big });
    }
    syncCombatLog();
  }

  function drawDeathSlices(ctx, cc, dtReal, r, cellSize) {
    for (let i = S.deathAnims.length - 1; i >= 0; i--) {
      const d = S.deathAnims[i];
      if (!S.paused) d.t += dtReal;
      if (d.t >= d.dur) { S.deathAnims.splice(i, 1); continue; }
      const p = d.t / d.dur;
      const ease = 1 - Math.pow(1 - p, 2.4);
      const alpha = Math.max(0, 1 - Math.pow(p, 1.45));
      const { cx, cy: rawCy } = cc(d.x, d.y);
      const cy = rawCy + cellSize * 0.11;
      const u = d.u;
      const img = u.side === 'H' ? IMG_CACHE[heroImgKey(u.id, u)] : ENEMY_IMG_CACHE[u.id];
      const hKey = u.side === 'H' ? heroImgKey(u.id, u) : u.id;
      const spread = ease * r * 0.68;
      const rot = ease * 0.24;

      // Draw each half of the sliced icon drifting apart & fading
      for (const sideSign of [-1, 1]) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(cx, cy);
        ctx.rotate(d.angle);
        ctx.translate(0, sideSign * spread);
        ctx.rotate(sideSign * rot);

        // Clip to upper or lower half of the cut line
        ctx.beginPath();
        if (sideSign < 0) ctx.rect(-r * 1.5, -r * 1.5, r * 3, r * 1.5);
        else ctx.rect(-r * 1.5, 0, r * 3, r * 1.5);
        ctx.clip();

        // Undo cut angle so portrait stays upright inside its sliced half
        ctx.rotate(-d.angle);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = u.side === 'H' ? '#241c14' : '#351f1b';
        ctx.fill();
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
          ctx.clip();
          drawTokenPortrait(ctx, img, hKey, 0, 0, r);
          ctx.restore();
        }
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.strokeStyle = u.side === 'H' ? '#f2c155' : '#d65040';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Bright red/gold edge highlight along the slice seam
        ctx.rotate(d.angle);
        ctx.strokeStyle = 'rgba(255, 224, 130, 0.85)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-r, 0); ctx.lineTo(r, 0);
        ctx.stroke();
        ctx.restore();
      }

      // Initial bright slash flash across the cut (first 0.35s)
      if (p < 0.28) {
        const sp = 1 - p / 0.28;
        ctx.save();
        ctx.globalAlpha = sp;
        ctx.translate(cx, cy);
        ctx.rotate(d.angle);
        ctx.strokeStyle = '#fff5cc';
        ctx.lineWidth = 4.5 * sp;
        ctx.beginPath();
        ctx.moveTo(-r * 1.45, 0); ctx.lineTo(r * 1.45, 0);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  function syncCombatLog() {
    const box = $('#combatLog');
    if (!box || !S.fight) return;
    const lines = S.richLog.length ? S.richLog.slice(-100) : [`<span class="clog-t">[0.0s]</span> <b>${esc(S.fight.enc.name)}</b> begins!`];
    if (box.childElementCount !== lines.length || box.dataset.lastLen !== String(S.richLog.length)) {
      box.dataset.lastLen = String(S.richLog.length);
      box.innerHTML = lines.map(l => `<div class="clog-line">${l}</div>`).join('');
      box.scrollTop = box.scrollHeight;
    }
  }

  function drawFightCanvas(dtReal) {
    const canvas = $('#battleCanvas');
    if (!canvas || !S.fight) return;
    const ctx = canvas.getContext('2d');
    const F = S.fight;
    const fxMgr = S.combatFx;
    if (!S.paused && S.delayedEvs.length) {
      const dtSim = dtReal * (S.speed || 1);
      for (let i = S.delayedEvs.length - 1; i >= 0; i--) {
        const item = S.delayedEvs[i];
        item.delay -= dtSim;
        if (item.delay <= 0) {
          S.delayedEvs.splice(i, 1);
          processHitEvent(item.e, item.idx);
        }
      }
    }
    if (fxMgr && !S.paused) fxMgr.step(dtReal);

    ctx.save();
    if (fxMgr && fxMgr.shake > 0.2 && !S.paused) {
      ctx.translate((Math.random() - 0.5) * fxMgr.shake, (Math.random() - 0.5) * fxMgr.shake);
    }

    drawBoardBase(ctx, canvas, F.enc, F.fireTiles, false);

    const m = cellMetrics(canvas);
    const cellSize = Math.min(m.cw, m.ch);
    const r = cellSize * 0.425;
    const lerpK = Math.min(1, dtReal * 14);
    const cc = (gx, gy) => cellCenter(canvas, gx, gy);

    // Persistent state-driven ground zones & tethers (Cloud of Daggers, Mushroom Pods, Fire Tiles, Bond/Taunt tethers, Bees, Auras)
    if (window.BB_PersistentFX) window.BB_PersistentFX.drawGround(ctx, F, cc, cellSize, F.t);

    // One-shot ground-layer ability VFX (beneath tokens)
    if (fxMgr) fxMgr.drawLayer(ctx, 'ground', cc, cellSize);

    // In post-battle autopsy mode, render fallen non-summon units as clickable translucent ghost markers
    if (F.over || S.autopsyInspect) {
      for (const u of F.units) {
        if (u.alive || u.summon) continue;
        const { cx, cy: rawCy } = cc(u.x, u.y);
        const cy = rawCy + cellSize * 0.11;
        const isSel = S.inspectTarget && S.inspectTarget.kind === 'unit' && S.inspectTarget.data === u;
        ctx.save();
        ctx.globalAlpha = isSel ? 0.78 : 0.44;
        drawUnitToken(ctx, {
          cx, cy: rawCy, r: r * 0.9, cellSize, side: u.side, id: u.id, name: u.name,
          tier: u.tier, hp: 0, maxHp: u.maxHp, dispHp: 0, ward: 0, formHp: 0,
          charge: u.charge, maxCharge: u.maxCharge,
          selected: isSel, unit: u, flash: 0, castGlow: 0,
        });
        ctx.globalAlpha = 0.95;
        ctx.font = '800 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0,0,0,0.9)';
        ctx.lineWidth = 3.5;
        ctx.strokeText('☠', cx, cy + 7);
        ctx.fillStyle = '#ff6b6b';
        ctx.fillText('☠', cx, cy + 7);
        ctx.restore();
      }
    }

    // First pass: smoothly interpolate visual positions for all alive units so target angles are exact
    for (const u of F.units) {
      if (!u.alive) continue;
      let v = S.visUnits.get(u.fid);
      if (!v) { v = { x: u.x, y: u.y, lx: 0, ly: 0, flash: 0, castGlow: 0, prevWard: u.ward || 0, dispHp: u.hp }; S.visUnits.set(u.fid, v); }
      if (v.prevWard > 0 && (u.ward || 0) <= 0 && fxMgr) fxMgr.spawnWardBreak(u);
      v.prevWard = u.ward || 0;
      if (v.dispHp === undefined || u.hp > v.dispHp) v.dispHp = u.hp;
      else if (!S.paused) v.dispHp += (u.hp - v.dispHp) * Math.min(1, dtReal * 4.8);
      v.x += (u.x - v.x) * lerpK;
      v.y += (u.y - v.y) * lerpK;
      v.lx *= Math.max(0, 1 - dtReal * 13);
      v.ly *= Math.max(0, 1 - dtReal * 13);
      v.flash = Math.max(0, (v.flash || 0) - dtReal * 5.2);
      v.castGlow = Math.max(0, (v.castGlow || 0) - dtReal * 2.2);
    }

    // Second pass: draw units + target-facing chevrons + persistent state-driven unit auras/statuses
    for (const u of F.units) {
      if (!u.alive) continue;
      const v = S.visUnits.get(u.fid);
      const bob = F.over ? 0 : Math.sin(F.t * 4.2 + u.fid * 1.7) * 1.4;
      const { cx, cy } = cc(v.x, v.y);
      const tx = cx + v.lx, ty = cy + v.ly + bob;
      let targetAngle = null;
      if (!F.over && u.target && u.target.alive) {
        const tv = S.visUnits.get(u.target.fid);
        const tc = cc(tv ? tv.x : u.target.x, tv ? tv.y : u.target.y);
        const dx = tc.cx - tx;
        const dy = tc.cy - ty;
        if (Math.hypot(dx, dy) > 1) targetAngle = Math.atan2(dy, dx);
      }
      drawUnitToken(ctx, {
        cx: tx, cy: ty, r, cellSize, side: u.side, id: u.id, name: u.name,
        tier: u.tier, hp: u.hp, maxHp: u.maxHp, dispHp: v.dispHp, ward: u.ward, formHp: u.formHp || 0,
        charge: u.charge, maxCharge: u.maxCharge,
        selected: S.inspectTarget && S.inspectTarget.kind === 'unit' && S.inspectTarget.data === u,
        unit: u, flash: v.flash, castGlow: v.castGlow, targetAngle,
      });
      if (window.BB_PersistentFX) window.BB_PersistentFX.drawUnit(ctx, u, tx, ty + cellSize * 0.11, r, F.t);
    }

    // 1.5s sliced-in-half fading death animations
    if (S.deathAnims.length) drawDeathSlices(ctx, cc, dtReal, r, cellSize);

    // Air-layer projectiles, slashes, beams & faceted particles (above tokens)
    if (fxMgr) fxMgr.drawLayer(ctx, 'air', cc, cellSize);

    // Larger, high-contrast color-coded floating numbers & ability callouts
    for (let i = S.floaters.length - 1; i >= 0; i--) {
      const fl = S.floaters[i];
      fl.t += dtReal;
      if (fl.t >= fl.dur) { S.floaters.splice(i, 1); continue; }
      const p = fl.t / fl.dur;
      const c = cc(fl.x, fl.y);
      const pop = p < 0.14 ? (1 + (0.14 - p) * (fl.crit ? 2.6 : 1.4)) : 1;
      const fontSize = Math.round((fl.big ? 22 : 17) * pop);
      const fy = c.cy - r * 0.55 - p * 44;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - Math.pow(p, 2.2));
      ctx.font = `900 ${fontSize}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = fl.big ? 4.8 : 3.8;
      ctx.strokeStyle = 'rgba(10, 6, 4, 0.92)';
      ctx.strokeText(fl.text, c.cx, fy);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, c.cx, fy);
      ctx.restore();
    }
    ctx.restore();
  }

  // ---------------- Choice Cards Screen ----------------
  function renderChoiceScreen(app) {
    const run = S.run;
    const a = curAct(run);
    const panel = el('section', 'vellum-panel');
    panel.style.maxWidth = '920px';
    panel.style.margin = '12px auto';

    if (S.choiceSub) {
      renderChoiceSubPicker(panel);
      app.appendChild(panel);
      return;
    }

    const purseAmt = a === 3 ? (ACT3_CFG.economy.purse || 30) : a === 2 ? (ACT2_CFG.economy.purse || 22) : ECON.purse;
    const trainPts = a === 3 ? (ACT3_CFG.economy.trainingPts || 4) : a === 2 ? (ACT2_CFG.economy.trainingPts || 3) : 2;
    const freeDesc = a === 3 ? 'Receive a random Epic or Legendary item into your stash.'
      : a === 2 ? 'Receive a random Rare or Epic relic into your stash.'
      : 'Receive a random Uncommon item into your stash.';

    panel.innerHTML = `
      <div class="sec-label">${esc(getActMeta(a).name)}</div>
      <h2 class="serif mt-8" style="font-size:22px;">Aftermath — Choose a Reward</h2>
      <p class="small muted">Pick one card before visiting the next Camp Shop.</p>
      <div class="choice-grid" id="choiceGrid"></div>
    `;
    const CHOICE_ART = {
      multiclass: a === 3 ? 'npc_contract_devil' : a === 2 ? 'npc_crypt_archivist' : 'npc_trainer',
      training: a === 3 ? 'event_mephisto_forge' : 'npc_trainer',
      recruit: a === 3 ? 'npc_ferryman' : a === 2 ? 'npc_turnkey' : 'npc_toblen',
      bargain_elite: a === 3 ? 'event_infernal_contract' : a === 2 ? 'event_tetanus_pit' : 'npc_peddler',
      bargain_more: a === 2 ? 'npc_vault_broker' : 'npc_peddler',
      freeitem: a === 3 ? 'event_fallen_reliquary' : a === 2 ? 'event_vault_whelm' : 'npc_peddler',
      purse: a === 3 ? 'event_soul_coins' : a === 2 ? 'npc_vault_broker' : 'npc_peddler',
      homebrew: a === 3 ? 'npc_contract_devil' : 'npc_crypt_archivist',
      devils_bargain: 'event_infernal_contract',
    };
    const grid = $('#choiceGrid', panel);
    for (const c of S.choices) {
      const meta = CHOICE_META[c.id] || { icon: '★', desc: '' };
      let desc = meta.desc;
      if (c.id === 'purse') desc = `Immediately pocket +${purseAmt} gold for the next Camp Shop.`;
      else if (c.id === 'training') desc = `Permanently grant one hero +${trainPts} to their key stat.`;
      else if (c.id === 'freeitem') desc = freeDesc;
      const artKey = CHOICE_ART[c.id];
      const artSrc = artKey ? npcArtSrc(artKey) : '';
      const card = el('button', 'choice-card');
      card.innerHTML = `
        <div>
          ${artSrc ? `<img class="choice-art" src="${artSrc}" alt="${esc(c.name)}" />` : `<div class="choice-icon">${meta.icon}</div>`}
          <div class="choice-title mt-8">${esc(c.name)}</div>
          <p class="small muted mt-8">${esc(desc)}</p>
        </div>
        <span class="btn primary sm">Select</span>
      `;
      card.onclick = () => handleChoiceCard(c);
      grid.appendChild(card);
    }
    app.appendChild(panel);
  }

  function wipeToShop(run) {
    const meta = getActMeta(curAct(run));
    wipeTo(`${meta.short} · Shop`, `Prepare for Fight ${run.fight + 1} of 6`, () => {
      curEnterShop(run);
      S.screen = 'shop';
      render();
    });
  }

  function handleChoiceCard(c) {
    const run = S.run;
    const a = curAct(run);
    const purseAmt = a === 3 ? (ACT3_CFG.economy.purse || 30) : a === 2 ? (ACT2_CFG.economy.purse || 22) : ECON.purse;
    if (c.id === 'purse') {
      run.gold += purseAmt;
      showEventPopup({
        img: npcArtSrc(a === 3 ? 'event_soul_coins' : a === 2 ? 'npc_vault_broker' : 'npc_peddler'),
        eyebrow: 'Aftermath Reward',
        title: `${c.name} (+${purseAmt}g)`,
        body: `You pocket +${purseAmt} gold for the next Camp Shop.`,
        tone: 'gold',
        cta: 'To the Shop',
        onClose: () => wipeToShop(run),
      });
    } else if (c.id === 'freeitem') {
      const pool = a === 3
        ? ITEM_LIST.filter(i => i.rar === 'Legendary' || i.rar === 'Epic')
        : a === 2
        ? ITEM_LIST.filter(i => i.rar === 'Epic' || i.rar === 'Rare')
        : ITEM_LIST.filter(i => i.rar === 'Uncommon');
      const it = pick(pool.length ? pool : ITEM_LIST);
      run.stash.push({ id: it.id, wins: 0, paid: 0 });
      const tone = it.rar === 'Legendary' ? 'gold' : it.rar === 'Epic' ? 'purple' : it.rar === 'Rare' ? 'cobalt' : 'emerald';
      showEventPopup({
        svg: itemIconSVG(it.id, it.rar, 52),
        eyebrow: `${it.rar} Item Added to Inventory`,
        title: it.name,
        html: `${annotateKw(it.text)}<br/><span class="small muted">Added to your Item Stash!</span>`,
        tone,
        cta: 'To the Shop',
        onClose: () => wipeToShop(run),
      });
    } else if (c.id === 'bargain_elite') {
      run.bargainElite = true;
      showEventPopup({
        img: npcArtSrc(a === 3 ? 'event_infernal_contract' : a === 2 ? 'event_tetanus_pit' : 'npc_peddler'),
        eyebrow: "Broker's Bargain",
        title: 'Elite Bounty Accepted!',
        body: 'Your next fight gains +1 extra Elite enemy — win to earn DOUBLE combat gold!',
        tone: 'crimson',
        cta: 'Bring It On',
        onClose: () => wipeToShop(run),
      });
    } else if (c.id === 'bargain_more') {
      run.extraCard = true;
      showEventPopup({
        img: npcArtSrc(a === 2 ? 'npc_vault_broker' : 'npc_peddler'),
        eyebrow: "Broker's Bargain",
        title: 'Patience Rewarded',
        body: 'Your next Aftermath reward screen will offer 3 choice cards instead of 2.',
        tone: 'purple',
        cta: 'To the Shop',
        onClose: () => wipeToShop(run),
      });
    } else if (c.id === 'training') {
      S.choiceSub = { kind: 'training' }; render();
    } else if (c.id === 'homebrew') {
      const owned = new Set((run.homebrews || []).map(h => h.id));
      let pool = HOMEBREW_LIST.filter(h => !owned.has(h.id) && (a === 3 ? (h.rar === 'Epic' || h.rar === 'Rare') : true));
      if (!pool.length) pool = HOMEBREW_LIST.filter(h => !owned.has(h.id));
      if (!pool.length) {
        run.gold += purseAmt;
        showEventPopup({
          img: npcArtSrc('npc_crypt_archivist') || npcArtSrc('npc_trainer'),
          eyebrow: 'Rulebook Complete',
          title: `+${purseAmt}g Bonus`,
          body: 'You have already adopted every available Homebrew rule! Pocket bonus gold instead.',
          tone: 'gold',
          cta: 'To the Shop',
          onClose: () => wipeToShop(run),
        });
        return;
      }
      S.choiceSub = { kind: 'homebrew', offers: shuffle(pool).slice(0, 3), pendingAdopt: null };
      render();
    } else if (c.id === 'devils_bargain') {
      S.choiceSub = { kind: 'devils_bargain', step: 'menu' };
      render();
    } else if (c.id === 'multiclass') {
      const eligible = run.roster.filter(r => !r.mc);
      if (!eligible.length) {
        run.gold += purseAmt;
        showEventPopup({
          img: npcArtSrc('npc_trainer'),
          eyebrow: 'Training Bonus',
          title: `+${purseAmt}g Compensation`,
          body: `Every hero in your party already has a Multiclass! The trainer hands you +${purseAmt}g instead.`,
          tone: 'gold',
          cta: 'To the Shop',
          onClose: () => wipeToShop(run),
        });
        return;
      }
      S.choiceSub = { kind: 'multiclass', hero: null }; render();
    } else if (c.id === 'recruit') {
      if (run.roster.length >= curBoardMax(run) + ECON.benchMax) {
        run.gold += purseAmt;
        showEventPopup({
          img: npcArtSrc('npc_toblen'),
          eyebrow: 'Roster Full',
          title: `+${purseAmt}g Tavern Rebate`,
          body: `Your board and bench are full! Toblen slides you +${purseAmt}g instead.`,
          tone: 'gold',
          cta: 'To the Shop',
          onClose: () => wipeToShop(run),
        });
        return;
      }
      S.choiceSub = { kind: 'recruit', offers: shuffle(Object.keys(HEROES)).slice(0, 3) }; render();
    }
  }

  function renderChoiceSubPicker(panel) {
    const run = S.run;
    const a = curAct(run);
    const sub = S.choiceSub;
    const artKey = sub.kind === 'devils_bargain' ? 'event_infernal_contract'
      : sub.kind === 'homebrew' ? (a === 3 ? 'npc_contract_devil' : 'npc_crypt_archivist')
      : (a === 3 && sub.kind === 'training' ? 'event_mephisto_forge' : 'npc_trainer');
    const bannerSrc = npcArtSrc(artKey) || npcArtSrc('npc_trainer');
    const trainerBanner = (title, note) => bannerSrc
      ? `<div class="npc-banner"><img src="${bannerSrc}" alt="" /><div><h2 class="serif" style="margin:0;">${title}</h2>${note ? `<p class="small muted" style="margin:4px 0 0;">${note}</p>` : ''}</div></div>`
      : `<h2 class="serif">${title}</h2>${note ? `<p class="small muted mt-8">${note}</p>` : ''}`;
    if (sub.kind === 'training') {
      const pts = a === 3 ? (ACT3_CFG.economy.trainingPts || 4) : a === 2 ? (ACT2_CFG.economy.trainingPts || 3) : 2;
      panel.innerHTML = `${trainerBanner(`Training — Pick a Hero (+${pts} Key Stat)`, 'A seasoned veteran drills one hero in their primary discipline.')}<div class="choice-grid" id="subGrid"></div>`;
      const g = $('#subGrid', panel);
      for (const rec of run.roster) {
        const def = HEROES[rec.id];
        const b = el('button', 'choice-card');
        b.innerHTML = `<div class="hc-top"><div class="portrait sm"><img src="${portraitSrc(rec.id)}" /></div><div><div class="choice-title">${esc(def.name)}</div><div class="small muted">+${pts} ${def.key} (now ${previewStats(rec).stats[def.key]} &rarr; ${previewStats(rec).stats[def.key] + pts})</div></div></div>`;
        b.onclick = () => {
          rec.train[def.key] = (rec.train[def.key] || 0) + pts;
          S.choiceSub = null;
          showEventPopup({
            img: portraitSrc(rec.id),
            eyebrow: 'Training Complete',
            title: `${def.name} Gained +${pts} ${def.key}!`,
            body: `${def.name}'s ${STAT_NAME[def.key]} is now ${previewStats(rec).stats[def.key]}.`,
            tone: 'emerald',
            cta: 'To the Shop',
            onClose: () => wipeToShop(run),
          });
        };
        g.appendChild(b);
      }
    } else if (sub.kind === 'homebrew') {
      const altGold = a === 3 ? 20 : 14;
      const barFull = (run.homebrews || []).length >= HOMEBREW_MAX;
      if (sub.pendingAdopt) {
        const chosen = sub.pendingAdopt;
        panel.innerHTML = `${trainerBanner(`Replace a Homebrew Rule with "${esc(chosen.name)}"`, `Your 4 Homebrew slots are full. Pick one active rule to sell (${Math.round(curSellRate(run) * 100)}% refund) and replace, or cancel.`)}<div class="choice-grid" id="subGrid"></div><div class="row mt-12"><button class="btn vellum-btn sm" id="btnBackHb">&larr; Back</button></div>`;
        $('#btnBackHb', panel).onclick = () => { sub.pendingAdopt = null; render(); };
        const g = $('#subGrid', panel);
        (run.homebrews || []).forEach((h, idx) => {
          const d = HOMEBREWS[h.id] || { name: h.id, rar: 'Rare', cat: 'Global', text: '' };
          const refund = Math.max(1, Math.floor((h.paid || d.price || 15) * curSellRate(run)));
          const b = el('button', 'choice-card');
          b.innerHTML = `
            <div>
              <div class="row between"><span class="rar-pill rar-${esc(d.rar)}">${esc(d.rar)}</span><span class="small muted">+${refund}g refund</span></div>
              <div class="choice-title mt-8">Replace ${esc(d.name)}</div>
              <p class="small muted mt-8">${annotateKw(d.text)}</p>
            </div>
            <span class="btn crimson sm">Sell (+${refund}g) &amp; Adopt</span>
          `;
          b.onclick = () => {
            sellHomebrew(run, idx);
            addHomebrew(run, chosen.id, 0);
            S.choiceSub = null;
            showEventPopup({
              svg: homebrewIconSVG(chosen.cat, chosen.rar, 54),
              eyebrow: 'Homebrew Pivoted',
              title: `${chosen.name} Adopted!`,
              html: `${annotateKw(chosen.text)}<br/><span class="small muted">Replaced ${esc(d.name)} (+${refund}g refunded).</span>`,
              tone: 'purple',
              cta: 'To the Shop',
              onClose: () => wipeToShop(run),
            });
          };
          g.appendChild(b);
        });
        return;
      }
      panel.innerHTML = `
        ${trainerBanner('Homebrew Rule — Pick 1 of 3', barFull ? `Your 4 slots are full — picking a rule lets you sell & replace an active one, or take +${altGold}g instead.` : 'Adopt a permanent party-wide Homebrew Rule for free.')}
        <div class="choice-grid" id="subGrid"></div>
        <div class="row mt-12" style="justify-content:flex-end;">
          <button class="btn vellum-btn sm" id="btnTakeHbGold">Skip &amp; Take +${altGold}g</button>
        </div>
      `;
      $('#btnTakeHbGold', panel).onclick = () => {
        run.gold += altGold;
        S.choiceSub = null;
        showEventPopup({
          img: npcArtSrc('npc_peddler'),
          eyebrow: 'Rule Declined',
          title: `+${altGold}g Pocketed`,
          body: `You keep your current Homebrew loadout and pocket +${altGold} gold.`,
          tone: 'gold',
          cta: 'To the Shop',
          onClose: () => wipeToShop(run),
        });
      };
      const g = $('#subGrid', panel);
      for (const hb of sub.offers) {
        const b = el('button', 'choice-card');
        b.innerHTML = `
          <div>
            <div class="row between"><span class="rar-pill rar-${esc(hb.rar)}">${esc(hb.rar)}</span><span class="small muted">${esc(hb.cat)}</span></div>
            <div class="item-head mt-8">
              <div style="flex-shrink:0;">${homebrewIconSVG(hb.cat, hb.rar, 34)}</div>
              <div class="choice-title">${esc(hb.name)}</div>
            </div>
            <p class="small muted mt-8">${annotateKw(hb.text)}</p>
          </div>
          <span class="btn primary sm">${barFull ? 'Swap Into Bar' : 'Adopt Free'}</span>
        `;
        b.onclick = () => {
          if (barFull) {
            sub.pendingAdopt = hb;
            render();
            return;
          }
          addHomebrew(run, hb.id, 0);
          S.choiceSub = null;
          showEventPopup({
            svg: homebrewIconSVG(hb.cat, hb.rar, 54),
            eyebrow: `${hb.rar} Homebrew Adopted`,
            title: hb.name,
            html: `${annotateKw(hb.text)}<br/><span class="small muted">Active for all remaining fights!</span>`,
            tone: 'purple',
            cta: 'To the Shop',
            onClose: () => wipeToShop(run),
          });
        };
        g.appendChild(b);
      }
    } else if (sub.kind === 'devils_bargain') {
      const t3Heroes = run.roster.filter(r => r.tier === 3);
      if (sub.step === 'pickT3') {
        panel.innerHTML = `${trainerBanner("Devil's Bargain — Choose Tier 3 Hero to Ascend (20g)", 'Pay 20g to immediately promote a Tier 3 hero to Tier 4 and pick an Epic Boon.')}<div class="choice-grid" id="subGrid"></div><div class="row mt-12"><button class="btn vellum-btn sm" id="btnBackDevil">&larr; Back</button></div>`;
        $('#btnBackDevil', panel).onclick = () => { sub.step = 'menu'; render(); };
        const g = $('#subGrid', panel);
        for (const rec of t3Heroes) {
          const def = HEROES[rec.id];
          const b = el('button', 'choice-card');
          b.innerHTML = `<div class="hc-top"><div class="portrait sm"><img src="${portraitSrc(rec.id)}" /><span class="tier-pip">T3</span></div><div><div class="choice-title">${esc(def.name)}</div><div class="small muted">${esc(def.cls)} &rarr; Tier 4 + Epic Boon</div></div></div><span class="btn emerald sm">Ascend (20g)</span>`;
          b.onclick = () => {
            if (run.gold < 20) return toast('Not enough gold (need 20g).');
            run.gold -= 20;
            rec.tier = 4;
            rec.copies = 8;
            rec.spent = (rec.spent || 0) + 20;
            run.t4RankUps = (run.t4RankUps || 0) + 1;
            S.choiceSub = null;
            openEpicBoonPicker(rec, () => wipeToShop(run));
          };
          g.appendChild(b);
        }
        return;
      }
      const canT4 = t3Heroes.length > 0 && run.gold >= 20;
      const canLeg = run.gold >= 16;
      const vaultGold = (ACT3_CFG && ACT3_CFG.economy.purse) || 30;
      panel.innerHTML = `
        ${trainerBanner("Devil's Bargain — Avernus Soul Contract", `A horned cambion lays three infernal pacts before you. You currently hold ${run.gold}g.`)}
        <div class="choice-grid" id="subGrid"></div>
      `;
      const g = $('#subGrid', panel);
      const o1 = el('button', 'choice-card');
      o1.disabled = !canT4;
      o1.innerHTML = `
        <div>
          <div class="rar-pill rar-Legendary">Cost: 20g</div>
          <div class="choice-title mt-8">Infernal Ascension (T3 &rarr; T4)</div>
          <p class="small muted mt-8">${t3Heroes.length ? 'Promote any Tier 3 hero directly to Tier 4 and choose an Epic Boon.' : 'Requires at least one Tier 3 hero in your roster.'}</p>
        </div>
        <span class="btn emerald sm">${canT4 ? 'Sign Pact (20g)' : (t3Heroes.length ? 'Need 20g' : 'No T3 Heroes')}</span>
      `;
      if (canT4) o1.onclick = () => { sub.step = 'pickT3'; render(); };
      g.appendChild(o1);

      const o2 = el('button', 'choice-card');
      o2.disabled = !canLeg;
      o2.innerHTML = `
        <div>
          <div class="rar-pill rar-Legendary">Cost: 16g</div>
          <div class="choice-title mt-8">Hellforge Legendary Relic</div>
          <p class="small muted mt-8">Pay 16g for a random Legendary armament (normal price 34g) added straight to your stash.</p>
        </div>
        <span class="btn primary sm">${canLeg ? 'Buy Legendary (16g)' : 'Need 16g'}</span>
      `;
      if (canLeg) {
        o2.onclick = () => {
          run.gold -= 16;
          const legPool = ITEM_LIST.filter(i => i.rar === 'Legendary');
          const it = pick(legPool.length ? legPool : ITEM_LIST);
          run.stash.push({ id: it.id, wins: 0, paid: 16 });
          S.choiceSub = null;
          showEventPopup({
            svg: itemIconSVG(it.id, it.rar, 54),
            eyebrow: "Devil's Bargain Fulfilled",
            title: it.name,
            html: `${annotateKw(it.text)}<br/><span class="small muted">Added to your Item Stash!</span>`,
            tone: 'gold',
            cta: 'To the Shop',
            onClose: () => wipeToShop(run),
          });
        };
      }
      g.appendChild(o2);

      const o3 = el('button', 'choice-card');
      o3.innerHTML = `
        <div>
          <div class="rar-pill rar-Epic">No Cost</div>
          <div class="choice-title mt-8">Decline &amp; Raid Soul Vault</div>
          <p class="small muted mt-8">Walk away from the contract and pocket +${vaultGold}g in infernal coin.</p>
        </div>
        <span class="btn vellum-btn sm">Take +${vaultGold}g</span>
      `;
      o3.onclick = () => {
        run.gold += vaultGold;
        S.choiceSub = null;
        showEventPopup({
          img: npcArtSrc('event_soul_coins') || npcArtSrc('npc_peddler'),
          eyebrow: 'Soul Vault Looted',
          title: `+${vaultGold}g Claimed`,
          body: `You decline the contract and pocket +${vaultGold} gold.`,
          tone: 'gold',
          cta: 'To the Shop',
          onClose: () => wipeToShop(run),
        });
      };
      g.appendChild(o3);
    } else if (sub.kind === 'multiclass') {
      if (!sub.hero) {
        panel.innerHTML = `${trainerBanner('Multiclass Trainer — Choose Hero', 'Teach one hero a permanent secondary class feature.')}<div class="choice-grid" id="subGrid"></div>`;
        const g = $('#subGrid', panel);
        for (const rec of run.roster.filter(r => !r.mc)) {
          const def = HEROES[rec.id];
          const b = el('button', 'choice-card');
          b.innerHTML = `<div class="hc-top"><div class="portrait sm"><img src="${portraitSrc(rec.id)}" /></div><div><div class="choice-title">${esc(def.name)}</div><div class="small muted">${esc(def.cls)}</div></div></div>`;
          b.onclick = () => { sub.hero = rec; render(); };
          g.appendChild(b);
        }
      } else {
        const rec = sub.hero;
        const opts = mcOptions(rec);
        panel.innerHTML = `${trainerBanner(`Multiclass for ${esc(HEROES[rec.id].name)} — Pick Feature`, 'Each Multiclass grants a permanent secondary feature with its own combat trigger:')}<div class="choice-grid" id="subGrid"></div>`;
        const g = $('#subGrid', panel);
        for (const kw of opts) {
          const b = el('button', 'choice-card');
          const desc = MULTICLASS_INFO[kw] || '';
          b.innerHTML = `<div><div class="choice-title">✦ ${esc(kw)}</div><p class="small muted mt-8">${annotateKw(desc)}</p></div><span class="btn primary sm">Learn ${esc(kw)}</span>`;
          b.onclick = () => {
            rec.mc = kw;
            if (kw === 'Metamagic') rec.mcMeta = 'Quickened';
            S.choiceSub = null;
            showEventPopup({
              img: portraitSrc(rec.id),
              eyebrow: 'Multiclass Mastered',
              title: `${HEROES[rec.id].name} Learned ${kw}!`,
              html: annotateKw(desc),
              tone: 'cobalt',
              cta: 'To the Shop',
              onClose: () => wipeToShop(run),
            });
          };
          g.appendChild(b);
        }
      }
    } else if (sub.kind === 'recruit') {
      panel.innerHTML = `<h2 class="serif">Free Recruit — Pick 1 of 3 Heroes</h2><div class="starter-grid" id="subGrid"></div>`;
      const g = $('#subGrid', panel);
      for (const id of sub.offers) {
        const owned = run.roster.find(r => r.id === id);
        const maxTier = getActMeta(curAct(run)).maxTier || 2;
        const canRankUp = !!(owned && owned.tier === 1 && owned.tier < maxTier);
        const c = el('div', heroCardClass(canRankUp ? 2 : 1, canRankUp ? 'rankup' : ''));
        c.innerHTML = heroCardHTML(id, { compact: true, displayTier: canRankUp ? 2 : 1, rankUp: canRankUp }) + `<div class="hc-actions"><button class="btn ${canRankUp ? 'emerald' : 'primary'} sm" style="width:100%;" data-pick>${canRankUp ? `Rank Up ${esc(HEROES[id].name)} → T2` : `Recruit ${esc(HEROES[id].name)}`}</button></div>`;
        $('[data-pick]', c).onclick = () => {
          S.choiceSub = null;
          if (canRankUp) {
            owned.tier = 2;
            owned.copies = 2;
            run.rankUps = (run.rankUps || 0) + 1;
            openPathPicker(owned, () => wipeToShop(run));
            return;
          }
          const rec = { uid: run.uid++, id, tier: 1, copies: 1, items: [], t2: null, t3: null, t4: null, mc: null, train: {}, pos: null, spent: 0 };
          run.roster.push(rec);
          curAutoPlace(run, rec, false);
          showEventPopup({
            img: portraitSrc(id),
            eyebrow: 'New Ally Recruited',
            title: `${HEROES[id].name} Joined Your Roster!`,
            body: `${HEROES[id].name} (${HEROES[id].cls}) joins your party free of charge.`,
            tone: 'emerald',
            cta: 'To the Shop',
            onClose: () => wipeToShop(run),
          });
        };
        g.appendChild(c);
      }
    }
  }

  // ---------------- Campfire Screen ----------------
  function renderCampfireScreen(app) {
    const run = S.run;
    const act = curAct(run);
    const meta = getActMeta(act);
    const bossEnc = getRunEncounter(run);
    const maxTier = meta.maxTier || 2;
    const wardDice = act === 3 ? '8d10' : act === 2 ? '6d10' : '4d10';
    const piggySeed = act === 3 ? 20 : act === 2 ? 15 : 0;
    const bossBrief = act === 3
      ? 'Ahead waits Orcus, Prince of Undeath (Wand of Orcus AoE + Necrosis + Risen Thralls, enraged double-raise at 50% HP) alongside Erinyes, Horned Devil & Ice Devil.'
      : act === 2
      ? 'Ahead waits Blackrazor, Soul Drinker (Soul Cleave + Necrosis + Devour Soul scaling on every kill, half-HP Ward + Enrage) guarded by Ctenmiir & Shadow Assassins.'
      : 'Ahead waits Nezznar, the Black Spider (Web every 6s on 3 heroes, Darkness at 50% HP) + 3 Giant Spiders on webbed ground.';

    const panel = el('section', 'vellum-panel');
    panel.style.maxWidth = '920px';
    panel.style.margin = '12px auto';
    const promoHeroes = run.roster.filter(r => r.tier < maxTier);
    const campSrc = npcArtSrc(meta.campfireArt || 'event_campfire');

    panel.innerHTML = `
      <div class="sec-label">Campfire Before the Act ${act} Boss</div>
      <h2 class="serif mt-8" style="font-size:24px;">Rest Before ${esc(bossEnc.name)}</h2>
      ${campSrc ? `<img class="campfire-scene" src="${campSrc}" alt="Campfire Rest" />` : ''}
      <p class="small muted">${bossBrief} Choose one Campfire blessing:</p>
      <div class="choice-grid" id="campGrid"></div>
    `;
    const g = $('#campGrid', panel);

    // 1. Rank Up
    const c1 = el('div', 'choice-card');
    c1.innerHTML = `
      <div>
        <div class="choice-icon">⚔</div>
        <div class="choice-title mt-8">Promote a Hero (Up to Tier ${maxTier})</div>
        <p class="small muted mt-8">Promote any hero below Tier ${maxTier} by +1 Tier and immediately pick their ${act === 3 ? 'Path / Class Boon / Epic Boon' : act === 2 ? 'Path or Class Boon' : 'Tier 2 Path'}.</p>
      </div>
      <div class="row" id="campRankBtns"></div>
    `;
    const rb = $('#campRankBtns', c1);
    if (!promoHeroes.length) {
      rb.innerHTML = `<span class="small muted">All heroes are already Tier ${maxTier}.</span>`;
    } else {
      for (const rec of promoHeroes) {
        const nextT = rec.tier + 1;
        const b = el('button', 'btn emerald sm', `${esc(HEROES[rec.id].name)} → T${nextT}`);
        b.onclick = () => {
          rec.tier = nextT;
          rec.copies = nextT === 2 ? 2 : nextT === 3 ? 4 : 8;
          if (nextT === 2) openPathPicker(rec, () => wipeToShop(run));
          else if (nextT === 3) openClassBoonPicker(rec, () => wipeToShop(run));
          else openEpicBoonPicker(rec, () => wipeToShop(run));
        };
        rb.appendChild(b);
      }
    }
    g.appendChild(c1);

    // 2. Campfire Ward
    const c2 = el('button', 'choice-card');
    c2.innerHTML = `
      <div>
        <div class="choice-icon">🛡</div>
        <div class="choice-title mt-8">Campfire Ward (${wardDice} + CON)</div>
        <p class="small muted mt-8">Every hero begins the Act ${act} Boss fight against ${esc(meta.bossName)} with a ${wardDice} + CON Ward.</p>
      </div>
      <span class="btn primary sm">Bless Party</span>
    `;
    c2.onclick = () => {
      run.campWard = true;
      showEventPopup({
        svg: itemIconSVG('shield', 'Rare', 52),
        eyebrow: 'Campfire Blessing',
        title: 'Campfire Ward Bestowed!',
        body: `Every hero will begin ${bossEnc.name} with a ${wardDice} + CON Ward.`,
        tone: 'cobalt',
        cta: 'Final Shop',
        onClose: () => wipeToShop(run),
      });
    };
    g.appendChild(c2);

    // 3. Mend Piggy Bank
    const c3 = el('button', 'choice-card');
    c3.disabled = !run.piggy.broken;
    c3.innerHTML = `
      <div>
        <div class="choice-icon">${piggyIconSVG(false, 32)}</div>
        <div class="choice-title mt-8">Mend Piggy Bank</div>
        <p class="small muted mt-8">${run.piggy.broken ? `Restore your broken Piggy Bank${piggySeed ? ` (seeded with ${piggySeed}g)` : ''} for another free loss safety net.` : 'Your Piggy Bank is still intact!'}</p>
      </div>
      <span class="btn primary sm">${run.piggy.broken ? 'Restore Free Loss' : 'Already Intact'}</span>
    `;
    if (run.piggy.broken) {
      c3.onclick = () => {
        run.piggy.broken = false;
        if (piggySeed) run.piggy.amt = Math.max(run.piggy.amt || 0, piggySeed);
        showEventPopup({
          svg: piggyIconSVG(false, 56),
          eyebrow: 'Campfire Repair',
          title: 'Piggy Bank Mended!',
          body: `Your Piggy Bank is whole again${piggySeed ? ` with ${run.piggy.amt}g inside` : ''} before ${bossEnc.name}.`,
          tone: 'emerald',
          cta: 'Final Shop',
          onClose: () => wipeToShop(run),
        });
      };
    }
    g.appendChild(c3);

    app.appendChild(panel);
  }

  // ---------------- Gold-Dependent Rousing Hall (Act 1 -> 2, Act 2 -> 3) ----------------
  function renderRousingScreen(app) {
    const run = S.run;
    const act = curAct(run);
    const prevAct = act - 1;
    const meta = getActMeta(act);
    const ro = run.rousingOffers || {};
    const slotOffer = act === 3 ? ro.slot5 : ro.slot4;
    const nextSlotNum = act === 3 ? 5 : 4;
    const artSrc = npcArtSrc(meta.rousingArt || 'event_rousing_act2');

    const wrap = el('section', 'vellum-panel');
    wrap.style.maxWidth = '1380px';
    wrap.style.margin = '12px auto';
    wrap.innerHTML = `
      ${artSrc ? `<img class="act-banner-img" src="${artSrc}" alt="${esc(meta.name)}" />` : ''}
      <div class="row between" style="align-items:center;gap:14px;">
        <div>
          <div class="sec-label">Act ${prevAct} Cleared · Gold-Dependent Rousing Hall</div>
          <h2 class="serif mt-8" style="font-size:26px;color:var(--emerald);margin-top:2px;">
            ${act === 2 ? 'Nezznar Falls! Prepare for White Plume Mountain' : 'Blackrazor Shattered! Prepare for The Nine Hells'}
          </h2>
          <p class="small muted" style="margin:4px 0 0;">
            Spend your carried spoils (<b>${run.gold}g</b>) on a permanent <b>${nextSlotNum}th party slot</b>, a featured high-tier relic, a party-wide Homebrew Rule, or higher-tier veterans before marching ahead.
          </p>
        </div>
        <div class="row" style="gap:10px;">
          ${goldVaultHTML(run, false)}
          <button class="btn primary lg" id="btnMarchAct">⚔ March into Act ${act} &rarr;</button>
        </div>
      </div>
      <div class="homebrew-shelf mt-12" style="display:block;">
        <div class="row between">
          <div class="hb-title">✦ Active Homebrew Rules · ${(run.homebrews || []).length}/${HOMEBREW_MAX}</div>
          <span class="small muted">Sell any active rule for ${Math.round(curSellRate(run) * 100)}% gold to pivot</span>
        </div>
        <div class="hb-active-strip" id="rousingHbStrip"></div>
      </div>
      <div class="shop-grid mt-12" id="rousingBody"></div>
    `;
    $('#btnMarchAct', wrap).onclick = () => {
      wipeTo(meta.name, meta.sub, () => {
        curEnterShop(run);
        S.screen = 'shop';
        render();
      });
    };
    renderActiveHomebrewStrip(run, $('#rousingHbStrip', wrap));

    const body = $('#rousingBody', wrap);
    const left = el('div');
    left.innerHTML = `
      <div class="sec-head">
        <span class="sec-label">Rousing Hall Exclusives</span>
        <span class="small muted">Unlock Party Expansion, Relic &amp; Homebrew</span>
      </div>
      <div class="rousing-featured" id="rousingFeatured"></div>
      <div class="sec-head mt-12">
        <span class="sec-label">Rousing Tavern Veterans</span>
        <span class="small muted">Match same-tier copies to unlock Tier ${act === 3 ? '3–4' : '2–3'} Boons</span>
      </div>
      <div class="offer-row mt-8" id="rousingHeroes"></div>
    `;

    const feat = $('#rousingFeatured', left);

    // 1. Party Slot Expansion Card (55g for Slot 4, 75g for Slot 5)
    const slotPrice = slotOffer ? curOfferPrice(run, slotOffer) : (act === 3 ? 75 : 55);
    const canBuySlot = !!(slotOffer && !slotOffer.sold && run.gold >= slotPrice);
    const slotCard = el('div', `rousing-card slot-card${!slotOffer || slotOffer.sold ? ' sold' : ''}`);
    slotCard.innerHTML = `
      <div>
        <div class="row between">
          <span class="rar-pill rar-Uncommon">Party Expansion</span>
          <span class="small" style="font-weight:800;color:#1b5c34;">${curBoardMax(run)} &rarr; ${nextSlotNum} Slots</span>
        </div>
        <div class="serif mt-8" style="font-size:16.5px;font-weight:800;color:#113922;">Unlock ${nextSlotNum}th Party Slot</div>
        <p class="small muted mt-8">
          Permanently deploy up to <b>${nextSlotNum} heroes</b> on the battlefield. ${act === 3 ? 'Act 3 is calibrated around a 5-hero party!' : 'Act 2 scales up for a 4-hero party!'}
        </p>
      </div>
      <button class="btn emerald sm" data-buy-slot ${canBuySlot ? '' : 'disabled'}>
        ${!slotOffer || slotOffer.sold ? `Unlocked (${curBoardMax(run)} Slots)` : `Unlock Slot · ${slotPrice}g`}
      </button>
    `;
    const slotBtn = $('[data-buy-slot]', slotCard);
    if (slotBtn && slotOffer) {
      slotBtn.onclick = () => {
        const res = buyOfferInRun(run, slotOffer);
        if (!res.ok) return toast(res.why);
        render();
        showEventPopup({
          svg: itemIconSVG('holy_avenger', 'Legendary', 52),
          eyebrow: 'Party Expanded',
          title: `${nextSlotNum}th Party Slot Unlocked!`,
          body: `You can now field ${nextSlotNum} heroes at once. Any hero on your bench has been moved onto the board.`,
          tone: 'emerald',
          cta: 'Onward!',
        });
      };
    }
    feat.appendChild(slotCard);

    // 2. Featured Relic Card
    if (ro.item && ITEMS[ro.item.id]) {
      const it = ITEMS[ro.item.id];
      const price = curOfferPrice(run, ro.item);
      const canBuy = !ro.item.sold && run.gold >= price;
      const ic = el('div', `rousing-card${ro.item.sold ? ' sold' : ''}`);
      ic.innerHTML = `
        <div>
          <div class="row between">
            <span class="rar-pill rar-${esc(it.rar)}">${esc(it.rar)} Relic</span>
          </div>
          <div class="item-head mt-8">
            <div class="item-ico-box rar-${esc(it.rar)}">${itemIconSVG(it.id, it.rar, 34)}</div>
            <div class="serif" style="font-size:15.5px;font-weight:800;line-height:1.2;">${esc(it.name)}</div>
          </div>
          <div class="small muted mt-8">${annotateKw(it.text)}</div>
        </div>
        <button class="btn primary sm" data-buy-ritem ${canBuy ? '' : 'disabled'}>
          ${ro.item.sold ? 'Bought' : `Buy Relic · ${price}g`}
        </button>
      `;
      $('[data-buy-ritem]', ic).onclick = () => {
        const res = buyOfferInRun(run, ro.item);
        if (!res.ok) return toast(res.why);
        S.selectedStashIdx = run.stash.length - 1;
        render();
        showEventPopup({
          svg: itemIconSVG(it.id, it.rar, 54),
          eyebrow: `Rousing ${it.rar} Relic`,
          title: it.name,
          html: `${annotateKw(it.text)}<br/><span class="small muted">Added to your Item Stash!</span>`,
          tone: it.rar === 'Legendary' ? 'gold' : 'purple',
          cta: 'Equip Now',
        });
      };
      feat.appendChild(ic);
    }

    // 3. Featured Homebrew Rule Card
    if (ro.homebrew && HOMEBREWS[ro.homebrew.id]) {
      const def = HOMEBREWS[ro.homebrew.id];
      const price = curOfferPrice(run, ro.homebrew);
      const barFull = (run.homebrews || []).length >= HOMEBREW_MAX;
      const owned = (run.homebrews || []).some(h => h.id === ro.homebrew.id);
      const canBuy = !ro.homebrew.sold && !owned && !barFull && run.gold >= price;
      const hc = el('div', `rousing-card hb-card${ro.homebrew.sold ? ' sold' : ''}`);
      hc.innerHTML = `
        <div>
          <div class="row between">
            <span class="rar-pill rar-${esc(def.rar)}">${esc(def.rar)} Homebrew</span>
            <span class="small muted">${esc(def.cat)}</span>
          </div>
          <div class="item-head mt-8">
            <div style="flex-shrink:0;">${homebrewIconSVG(def.cat, def.rar, 36)}</div>
            <div class="serif" style="font-size:15.5px;font-weight:800;line-height:1.2;color:#2c1448;">${esc(def.name)}</div>
          </div>
          <div class="small muted mt-8">${annotateKw(def.text)}</div>
        </div>
        <button class="btn primary sm" data-buy-rhb ${canBuy ? '' : 'disabled'}>
          ${ro.homebrew.sold ? 'Adopted' : owned ? 'Owned' : barFull ? `Bar Full (${HOMEBREW_MAX}/${HOMEBREW_MAX})` : `Adopt Rule · ${price}g`}
        </button>
      `;
      $('[data-buy-rhb]', hc).onclick = () => {
        const res = buyOfferInRun(run, ro.homebrew);
        if (!res.ok) return toast(res.why);
        render();
        showEventPopup({
          svg: homebrewIconSVG(def.cat, def.rar, 54),
          eyebrow: 'Homebrew Rule Adopted',
          title: def.name,
          html: `${annotateKw(def.text)}<br/><span class="small muted">Active for all remaining fights!</span>`,
          tone: 'purple',
          cta: 'Awesome',
        });
      };
      feat.appendChild(hc);
    }

    const hRow = $('#rousingHeroes', left);
    for (const o of (ro.heroes || [])) {
      hRow.appendChild(renderHeroOfferCard(run, o));
    }

    body.appendChild(left);
    body.appendChild(renderPartyStashPanel(run));
    app.appendChild(wrap);
  }

  // ---------------- End Screen ----------------
  function renderEndScreen(app) {
    const run = S.run;
    const act = curAct(run);
    const won = S.screen === 'victory';
    const hbs = run.homebrews || [];
    const vicSrc = won ? npcArtSrc('event_victory_act3') : null;
    const panel = el('section', 'vellum-panel');
    panel.style.maxWidth = '960px';
    panel.style.margin = '16px auto';
    panel.style.textAlign = 'center';
    panel.innerHTML = `
      <div class="sec-label">${won ? 'All 3 Acts Cleared — Campaign Victory!' : `Run Ended in Defeat · Act ${act}`}</div>
      <h2 class="serif mt-8" style="font-size:30px;color:${won ? 'var(--emerald)' : 'var(--crimson)'};">
        ${won ? 'Orcus Falls · Heroes of the Nine Hells!' : `Defeated at Act ${act} Fight ${run.fight + 1}: ${esc(getRunEncounter(run).name)}`}
      </h2>
      ${vicSrc ? `<img class="act-banner-img mt-12" src="${vicSrc}" alt="Campaign Victory" />` : ''}
      <p class="muted">Seed #${S.seed} · Final Gold: ${run.gold}g · Fights Played: ${run.history.length} · Party Size: ${onBoard(run).length}/${curBoardMax(run)}</p>
      ${hbs.length ? `<div class="row mt-8" style="justify-content:center;gap:6px;">${hbs.map(h => { const d = HOMEBREWS[h.id]; return d ? `<span class="rar-pill rar-${esc(d.rar)}" ${tipAttr(d.name, d.text)}>${esc(d.name)}</span>` : ''; }).join('')}</div>` : ''}
      <div class="party-grid mt-12" style="text-align:left;" id="endParty"></div>
      <div class="row mt-12" style="justify-content:center;">
        <button class="btn primary lg" id="btnPlayAgain">Play Another Run</button>
        <button class="btn lg" id="btnReplaySeed">Replay Same Seed (#${S.seed})</button>
      </div>
    `;
    const pg = $('#endParty', panel);
    for (const rec of onBoard(run)) {
      const c = el('div', heroCardClass(rec.tier));
      c.innerHTML = heroCardHTML(rec.id, { rec, compact: true })
        + `<div class="hc-actions"><div class="item-slots">${rec.items.map(ir => { const it = ITEMS[ir.id]; return `<span class="slot-chip"><span class="item-ico-inline">${itemIconSVG(it.id, it.rar, 16)}</span><span>${esc(it.name)}</span></span>`; }).join('') || '<span class="small muted">No items</span>'}</div></div>`;
      pg.appendChild(c);
    }
    $('#btnPlayAgain', panel).onclick = () => startNewRun();
    $('#btnReplaySeed', panel).onclick = () => startNewRun(S.seed);
    app.appendChild(panel);
  }

  // ---------------- Modals ----------------
  function renderModal(app) {
    const m = S.modal;
    const bg = el('div', 'modal-backdrop');
    const box = el('div', 'modal-box');

    if (m.kind === 'path') {
      const rec = m.rec;
      const def = HEROES[rec.id];
      const card = HERO_CARDS[rec.id];
      box.innerHTML = `
        <div class="sec-label">Tier 2 Rank-Up — Choose Specialization</div>
        <div class="hc-top mt-8">
          <div class="portrait"><img src="${portraitSrc(rec.id)}" /><span class="tier-pip">T2</span></div>
          <div>
            <h2 class="serif" style="font-size:22px;">${esc(def.name)} Reaches Tier 2!</h2>
            <div class="small muted">+1 weapon die, higher HP, and stronger Tier 2 ability scaling. Pick one permanent path:</div>
          </div>
        </div>
        <div class="choice-grid" id="pathGrid"></div>
      `;
      const g = $('#pathGrid', box);
      card.paths.forEach((p, idx) => {
        const c = el('button', 'choice-card');
        c.innerHTML = `
          <div>
            <div class="rar-pill rar-${idx === 0 ? 'Rare' : 'Epic'}">Path ${idx === 0 ? 'A' : 'B'}</div>
            <div class="choice-title mt-8">${esc(p.name)}</div>
            <p class="small mt-8" style="color:var(--ink);">${annotateKw(p.text)}</p>
          </div>
          <span class="btn emerald sm">Choose ${esc(p.name)}</span>
        `;
        c.onclick = () => {
          rec.t2 = idx;
          S.modal = null;
          toast(`${def.name} specialized in ${p.name}!`);
          if (m.onDone) m.onDone();
          else render();
        };
        g.appendChild(c);
      });
    } else if (m.kind === 'classBoon') {
      const rec = m.rec;
      const def = HEROES[rec.id];
      box.innerHTML = `
        <div class="sec-label" style="color:#5b229c;">Tier 3 Ascension — Choose Class Boon</div>
        <div class="hc-top mt-8">
          <div class="portrait"><img src="${portraitSrc(rec.id)}" /><span class="tier-pip">T3</span></div>
          <div>
            <h2 class="serif" style="font-size:22px;">${esc(def.name)} Reaches Tier 3!</h2>
            <div class="small muted">+1 weapon die, higher HP, stronger Tier 3 ability scaling, and a permanent <b>${esc(def.cls)}</b> Class Boon${rec.mc ? ` (+ ${esc(rec.mc)} Multiclass pool)` : ''}:</div>
          </div>
        </div>
        <div class="choice-grid" id="boonGrid"></div>
      `;
      const g = $('#boonGrid', box);
      (m.offers || []).forEach(b => {
        const c = el('button', 'choice-card');
        c.innerHTML = `
          <div>
            <div class="rar-pill rar-Epic">${esc(b.cls)} Boon</div>
            <div class="choice-title mt-8">&#10022; ${esc(b.name)}</div>
            <p class="small mt-8" style="color:var(--ink);">${annotateKw(b.text)}</p>
          </div>
          <span class="btn primary sm">Claim ${esc(b.name)}</span>
        `;
        c.onclick = () => {
          rec.t3 = b.id;
          S.modal = null;
          toast(`${def.name} unlocked Class Boon: ${b.name}!`);
          if (m.onDone) m.onDone();
          else render();
        };
        g.appendChild(c);
      });
    } else if (m.kind === 'epicBoon') {
      const rec = m.rec;
      const def = HEROES[rec.id];
      box.innerHTML = `
        <div class="sec-label" style="color:#9e5a08;">Tier 4 Capstone — Choose Epic Boon</div>
        <div class="hc-top mt-8">
          <div class="portrait"><img src="${portraitSrc(rec.id)}" /><span class="tier-pip">T4</span></div>
          <div>
            <h2 class="serif" style="font-size:22px;">${esc(def.name)} Reaches Tier 4!</h2>
            <div class="small muted">Capstone Tier 4 power (+1 weapon die, massive HP, maximum ability scaling) plus one universal <b>Epic Boon</b>:</div>
          </div>
        </div>
        <div class="choice-grid" id="epicGrid"></div>
      `;
      const g = $('#epicGrid', box);
      (m.offers || []).forEach(b => {
        const c = el('button', 'choice-card');
        c.innerHTML = `
          <div>
            <div class="rar-pill rar-Legendary">Epic Boon</div>
            <div class="choice-title mt-8">&#9733; ${esc(b.name)}</div>
            <p class="small mt-8" style="color:var(--ink);">${annotateKw(b.text)}</p>
          </div>
          <span class="btn primary sm">Claim ${esc(b.name)}</span>
        `;
        c.onclick = () => {
          rec.t4 = b.id;
          S.modal = null;
          toast(`${def.name} ascended with ${b.name}!`);
          if (m.onDone) m.onDone();
          else render();
        };
        g.appendChild(c);
      });
    } else if (m.kind === 'autopsy') {
      const res = m.res;
      const win = res.result === 'win';
      const maxVal = Math.max(1, ...res.heroes.map(h => Math.max(h.dmg, h.heal + h.ward, h.taken)));
      const totalGold = win
        ? ((res.gold || 0) + (res.interest || 0) + (res.combatGold || 0))
        : (res.freeLoss ? (res.piggyPayout || 0) : 0);
      const goldLine = win
        ? `+${res.gold}g win · +${res.interest}g interest${res.combatGold ? ` · +${res.combatGold}g combat drops` : ''}${res.piggy ? ` · +${res.piggy}g piggy` : ''}`
        : (res.freeLoss ? `Piggy Bank broke! Paid out +${res.piggyPayout}g — retry after shopping.` : 'Second loss — your run has ended.');
      const shouldAnimateGold = totalGold > 0 && !res._goldAnimated;

      box.innerHTML = `
        <div class="row between" style="align-items:flex-start;gap:12px;">
          <div>
            <div class="sec-label">Act ${res.act || curAct(S.run)} · Fight ${res.fight + 1} Complete · ${res.t.toFixed(1)}s</div>
            <h2 class="serif" style="font-size:24px;color:${win ? 'var(--emerald)' : 'var(--crimson)'};">${win ? 'Victory!' : (res.freeLoss ? 'Defeat — Piggy Bank Saved You!' : 'Defeat')}</h2>
          </div>
          <div style="text-align:right;">
            ${totalGold > 0 ? `<div id="autopsyGoldWrap" style="font-family:var(--serif);font-size:24px;font-weight:900;color:#d99418;line-height:1.1;text-shadow:0 1px 0 rgba(0,0,0,0.22);transition:transform .16s cubic-bezier(.22,1.4,.36,1);">+<span id="autopsyGoldCount">${shouldAnimateGold ? 0 : totalGold}</span>g <span style="font-size:13px;font-weight:700;color:var(--muted);">earned</span></div>` : ''}
            <span class="pill gold" style="background:#261e14;color:#ffe6a6;margin-top:4px;display:inline-block;">${esc(goldLine)}</span>
          </div>
        </div>
        <div class="mt-12">
          ${res.heroes.map(h => `
            <div class="autopsy-row autopsy-clickable" data-autopsy-hero="${esc(h.id)}" title="Click to inspect ${esc(h.name)} on the endstate board">
              <div><b>${esc(h.name)}</b><div class="small muted">${h.alive ? `${Math.ceil(h.hp)}/${h.maxHp} HP` : `☠ Fell to ${esc(h.killedBy || '?')}`}</div></div>
              <div>
                <div class="bar-track" ${tipAttr('Damage Breakdown', `Total ${Math.round(h.dmg)} damage (${Math.round(Math.max(0, h.dmg - h.abDmg))} basic attacks in red, ${Math.round(h.abDmg)} abilities in orange).`)}>
                  <div class="bar-dmg" style="width:${Math.round(100 * Math.max(0, h.dmg - h.abDmg) / maxVal)}%"></div>
                  <div class="bar-ab" style="width:${Math.round(100 * h.abDmg / maxVal)}%"></div>
                </div>
                <div class="bar-track" style="margin-top:3px;" ${tipAttr('Support Breakdown', `Healing: ${Math.round(h.heal)} (green) · Ward: ${Math.round(h.ward)} (blue).`)}>
                  <div class="bar-heal" style="width:${Math.round(100 * h.heal / maxVal)}%"></div>
                  <div class="bar-ward" style="width:${Math.round(100 * h.ward / maxVal)}%"></div>
                </div>
              </div>
              <div class="small" style="text-align:right;">
                <b>${Math.round(h.dmg)}</b> dmg · <b>${Math.round(h.heal + h.ward)}</b> sup<br/>
                <span class="muted">${Math.round(h.taken)} taken</span>
              </div>
            </div>
          `).join('')}
        </div>
        <div class="row between mt-12" style="gap:10px;">
          <button class="btn" id="btnInspectBoard">🔍 Inspect Battlefield &amp; Units</button>
          <button class="btn primary lg" id="btnContinue">Continue &rarr;</button>
        </div>
      `;
      if (shouldAnimateGold) {
        res._goldAnimated = true;
        const countEl = $('#autopsyGoldCount', box);
        const wrapEl = $('#autopsyGoldWrap', box);
        const durMs = Math.min(1050, Math.max(550, totalGold * 28));
        const startT = performance.now();
        let lastVal = 0;
        let lastTickAt = 0;
        const stepGold = (now) => {
          if (!countEl || !countEl.isConnected) return;
          const p = Math.min(1, (now - startT) / durMs);
          const eased = 1 - Math.pow(1 - p, 2.4);
          const curVal = Math.round(eased * totalGold);
          if (curVal !== lastVal) {
            countEl.textContent = String(curVal);
            lastVal = curVal;
            if (p < 1 && now - lastTickAt >= 65) {
              lastTickAt = now;
              playSfx('goldCount', { pitch: 0.92 + 0.48 * p });
            }
          }
          if (p < 1) {
            requestAnimationFrame(stepGold);
          } else {
            countEl.textContent = String(totalGold);
            playSfx('goldChime');
            if (wrapEl) {
              wrapEl.style.transform = 'scale(1.18)';
              setTimeout(() => { if (wrapEl.isConnected) wrapEl.style.transform = 'scale(1)'; }, 180);
            }
          }
        };
        requestAnimationFrame(stepGold);
      }
      const enterAutopsyBoard = (heroId) => {
        S.autopsyInspect = true;
        S.modal = null;
        S.showInspector = true;
        S.showLog = true;
        if (S.fight) {
          const targetU = heroId
            ? S.fight.units.find(u => u.side === 'H' && !u.summon && u.id === heroId)
            : S.fight.units.find(u => u.side === 'H' && !u.summon);
          if (targetU) S.inspectTarget = { kind: 'unit', data: targetU };
        }
        render();
        drawFightCanvas(0);
      };
      $('#btnInspectBoard', box).onclick = () => enterAutopsyBoard(null);
      box.querySelectorAll('[data-autopsy-hero]').forEach(row => {
        row.onclick = () => enterAutopsyBoard(row.dataset.autopsyHero);
      });
      $('#btnContinue', box).onclick = proceedAfterAutopsy;
    } else if (m.kind === 'hero') {
      const mTier = m.rec ? m.rec.tier : 1;
      const cls = HEROES[m.id].cls;
      const clsBoons = CLASS_BOONS_BY_CLS[cls] || [];
      const mRec = m.rec || { uid: 0, id: m.id, tier: mTier, items: [], t2: null, mc: null, train: {} };
      const mSt = previewStats(mRec);
      box.innerHTML = `
        <div class="row between" style="margin-bottom:8px;">
          <span class="sec-label">Hero Full Sheet</span>
          <button class="btn sm" id="btnToggleDiceMode">${S.showRawDice ? '📊 Show Averages' : '🎲 Show D&D Dice'}</button>
        </div>
        <div class="${heroCardClass(mTier)}">${heroCardHTML(m.id, { rec: m.rec })}</div>
        <div class="sec-label mt-12">Tier 2 Specialization Paths</div>
        <div class="choice-grid">
          ${(HERO_CARDS[m.id].paths || []).map((p, i) => `
            <div class="item-card">
              <div class="rar-pill rar-${i === 0 ? 'Rare' : 'Epic'}">Path ${i === 0 ? 'A' : 'B'}</div>
              <div class="serif mt-8" style="font-weight:700;">${esc(p.name)}</div>
              <div class="small muted mt-8">${humanizeDice(p.text, mSt, Math.max(2, mTier))}</div>
            </div>
          `).join('')}
        </div>
        ${clsBoons.length ? `
          <div class="sec-label mt-12">Tier 3 ${esc(cls)} Class Boons</div>
          <div class="choice-grid">
            ${clsBoons.map(b => `
              <div class="item-card">
                <div class="rar-pill rar-Epic">&#10022; Class Boon</div>
                <div class="serif mt-8" style="font-weight:700;">${esc(b.name)}</div>
                <div class="small muted mt-8">${humanizeDice(b.text, mSt, Math.max(3, mTier))}</div>
              </div>
            `).join('')}
          </div>
        ` : ''}
        <div class="row mt-12" style="justify-content:flex-end;"><button class="btn vellum-btn" id="btnCloseM">Close</button></div>
      `;
      $('#btnToggleDiceMode', box).onclick = () => { S.showRawDice = !S.showRawDice; render(); };
      $('#btnCloseM', box).onclick = () => { S.modal = null; render(); };
      bg.onclick = e => { if (e.target === bg) { S.modal = null; render(); } };
    } else if (m.kind === 'party') {
      const run = S.run;
      const board = run ? onBoard(run) : [];
      const bench = run ? onBench(run) : [];
      const hbs = (run && run.homebrews) || [];
      const stash = (run && run.stash) || [];
      box.classList.add('modal-box-wide');
      const renderRosterGroup = (list, label) => {
        if (!list.length) return '';
        return `
          <div class="sec-label mt-12" style="margin-bottom:8px;">${label} (${list.length})</div>
          <div class="party-modal-grid">
            ${list.map(rec => {
              const itemsHtml = (rec.items && rec.items.length)
                ? `<div class="lcu-items" style="padding:0 10px 8px;">${rec.items.map(ir => { const it = ITEMS[ir.id]; return it ? `<span class="lcu-item-chip" ${tipAttr(it.name, it.text)}>${itemIconSVG(it.id, it.rar, 15)} ${esc(it.name)}</span>` : ''; }).join('')}</div>`
                : `<div class="small muted" style="padding:0 10px 8px;font-size:11px;">No items equipped</div>`;
              return `<div class="${heroCardClass(rec.tier)}">${heroCardHTML(rec.id, { rec })}${itemsHtml}</div>`;
            }).join('')}
          </div>
        `;
      };
      box.innerHTML = `
        <div class="row between" style="gap:8px;flex-wrap:wrap;">
          <div>
            <div class="sec-label">Current Party &amp; Loadout</div>
            <h2 class="serif" style="font-size:22px;margin-top:2px;">Active Roster (${board.length}/${curBoardMax(run)} Deployed${bench.length ? ` · ${bench.length} Bench` : ''})</h2>
          </div>
          <div class="row" style="gap:6px;">
            <button class="btn sm" id="btnPartyDiceToggle">${S.showRawDice ? '📊 Show Averages' : '🎲 Show D&D Dice'}</button>
            <button class="btn vellum-btn sm" id="btnCloseParty">Close</button>
          </div>
        </div>
        ${hbs.length ? `
          <div class="party-modal-strip mt-8">
            <span class="small" style="font-weight:800;color:#6e4a14;">✦ Active Homebrew Rules:</span>
            ${hbs.map(h => { const d = HOMEBREWS[h.id]; const st = hbStackLabel(h, run); return d ? `<span class="lcu-item-chip" ${tipAttr(d.name, `${d.text}${st ? ` Live bonus: ${st}.` : ''}`)}>${homebrewIconSVG(d.cat, d.rar, 14)} ${esc(d.name)}${st ? ` <span class="hb-stack-badge">${esc(st)}</span>` : ''}</span>` : ''; }).join('')}
          </div>
        ` : ''}
        ${stash.length ? `
          <div class="party-modal-strip mt-8">
            <span class="small" style="font-weight:800;color:#6e4a14;">🎒 Item Stash (${stash.length}):</span>
            ${stash.map(ir => { const it = ITEMS[ir.id]; return it ? `<span class="lcu-item-chip" ${tipAttr(it.name, it.text)}>${itemIconSVG(it.id, it.rar, 14)} ${esc(it.name)}</span>` : ''; }).join('')}
          </div>
        ` : ''}
        ${renderRosterGroup(board, 'Deployed Board')}
        ${renderRosterGroup(bench, 'Bench')}
        ${!board.length && !bench.length ? '<p class="small muted mt-12">No heroes recruited yet.</p>' : ''}
      `;
      $('#btnPartyDiceToggle', box).onclick = () => { S.showRawDice = !S.showRawDice; render(); };
      $('#btnCloseParty', box).onclick = () => { S.modal = null; render(); };
      bg.onclick = e => { if (e.target === bg) { S.modal = null; render(); } };
    } else if (m.kind === 'rules') {
      box.innerHTML = `
        <h2 class="serif">Basements &amp; Basilisks v0.25 — 3-Act Campaign Rules</h2>
        <ul class="small" style="line-height:1.55;padding-left:18px;">
          <li><b>3-Act Straight-Line Campaign:</b> Each Act runs 5 procedural fights (with Aftermath choices after Fights 1–4) &rarr; Campfire &rarr; Gate Boss. <b>Act 1:</b> Lost Mine of Phandelver (<i>Nezznar</i>) &rarr; <b>Act 2:</b> White Plume Mountain (<i>Blackrazor</i>) &rarr; <b>Act 3:</b> The Nine Hells (<i>Orcus</i>).</li>
          <li><b>Gold-Dependent Rousing Halls:</b> After defeating Nezznar or Blackrazor, carry your gold into the Rousing Hall to unlock permanent party slots (<b>4th Slot = 55g</b> before Act 2; <b>5th Slot = 75g</b> before Act 3), buy Epic/Legendary relics, adopt Homebrew Rules, or draft higher-tier veterans.</li>
          <li><b>Hero Tiers &amp; Boons:</b> Match same-tier copies in the shop to ascend: <b>T1 &rarr; T2</b> (15g copy) picks <b>Path A/B</b>; <b>T2 &rarr; T3</b> (25g copy, Act 2+) picks 1 of 3 <b>Class Boons</b>; <b>T3 &rarr; T4</b> (35g copy, Act 3) picks 1 of 3 universal <b>Epic Boons</b>.</li>
          <li><b>Homebrew Rules (4 Slots Max):</b> Party-wide rules (Uncommon 10g · Rare 18g · Epic 28g) managed in The Shop &amp; Rousing Hall. Sell any rule between fights (66% refund, or 85% with <i>Guild Discount</i>) to pivot your build.</li>
          <li><b>Terrain &amp; Hazards:</b> Deploy South (rows 6–8) vs Enemies North. Walls, Pillars, and Spell Forges block movement &amp; LOS; Water, Chasms, and Crates block movement only. Watchtowers grant +1 range; Webs Restrain; <b>Steam Vents</b> (Act 2) deal 3 magic/s; <b>Lava Vents</b> (Act 3) deal 4 fire/s + Burn.</li>
          <li><b>Abilities &amp; Attacks:</b> Casting an ability <b>pauses</b> a hero's attack timer; it picks up where it left off. An ability that adds a modifier adds it <b>&times;1 / &times;2 / &times;3 / &times;4</b> by ability size (Small / Medium / Big / Nuke), written on the card as <code>+ 2&times;WIS</code>. Attacks, passives and the d20 roll add it once.</li>
          <li><b>Combat Math &amp; Economy:</b> AC reduces physical and SR reduces magic by <code>R / (R + 20)</code>; <b>Radiant</b> ignores both. Every enemy's printed stats and dice are exact — zero hidden scaling multipliers. First defeat breaks the Piggy Bank for a free retry; mend it at the Campfire.</li>
        </ul>
        <div class="row mt-12" style="justify-content:flex-end;"><button class="btn primary" id="btnCloseR">Got It</button></div>
      `;
      $('#btnCloseR', box).onclick = () => { S.modal = null; render(); };
      bg.onclick = e => { if (e.target === bg) { S.modal = null; render(); } };
    }

    bg.appendChild(box);
    app.appendChild(bg);
  }

  // Dev/QA helper: jump straight into Rousing Hall for Act 2 or Act 3 with a realistic party
  function jumpAct(actNum, seedOpt) {
    cancelFightLoop();
    S.seed = seedOpt || 424242;
    S.run = newRun(S.seed);
    S.run.homebrews = [];
    S.modal = null;
    S.choiceSub = null;
    S.lastRes = null;
    if (actNum === 2) {
      S.run.gold = 115;
      S.run.boardMax = 3;
      const party = [
        { id: 'arthur', tier: 2, t2: 0, items: ['shield', 'cloak_protection'] },
        { id: 'lorcan', tier: 2, t2: 0, items: ['weapon1', 'bracers_haste'] },
        { id: 'bram', tier: 2, t2: 0, items: ['amulet_health', 'pearl_power'] },
      ];
      for (const p of party) {
        const rec = { uid: S.run.uid++, id: p.id, tier: p.tier, copies: 2, items: p.items.map(id => ({ id, wins: 3, paid: ITEMS[id].price })), t2: p.t2, t3: null, t4: null, mc: null, train: {}, pos: null, spent: 30 };
        S.run.roster.push(rec);
        autoPlace(S.run, rec, false);
      }
      enterRousingHall(S.run, 2);
    } else if (actNum === 3) {
      S.run.gold = 135;
      S.run.boardMax = 4;
      addHomebrew(S.run, 'hb_iron_con', 18);
      addHomebrew(S.run, 'hb_surge_training', 18);
      addHomebrew(S.run, 'hb_pack_hunt', 18);
      const party = [
        { id: 'arthur', tier: 3, t2: 0, t3: 'ftr_indomitable', items: ['displacement', 'cloak_protection'] },
        { id: 'lorcan', tier: 3, t2: 0, t3: 'rng_colossus', items: ['flame_tongue', 'bracers_haste'] },
        { id: 'bram', tier: 3, t2: 0, t3: 'clr_blessed_healer', items: ['staff_power', 'amulet_health'] },
        { id: 'dane', tier: 3, t2: 0, t3: 'pal_improved_smite', items: ['holy_weapon', 'belt_hill'] },
      ];
      for (const p of party) {
        const rec = { uid: S.run.uid++, id: p.id, tier: p.tier, copies: 4, items: p.items.map(id => ({ id, wins: 5, paid: ITEMS[id].price })), t2: p.t2, t3: p.t3, t4: null, mc: null, train: {}, pos: null, spent: 55 };
        S.run.roster.push(rec);
      }
      enterRousingHall(S.run, 3);
      for (const rec of S.run.roster) curAutoPlace(S.run, rec, false);
      render();
    } else {
      startNewRun(S.seed);
    }
  }

  // Expose tiny debug handle & boot
  window.BB = { state: S, startNewRun, jumpAct };
  document.addEventListener('DOMContentLoaded', render);
  if (document.readyState !== 'loading') render();
})();

