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
    burbrax:          [0.44, 0.27, 2.05],
    cinder:           [0.53, 0.31, 2.10],
    falcorn:          [0.38, 0.40, 2.15],
    father_gorr:      [0.53, 0.34, 2.15],
    flesh_homunculus: [0.56, 0.29, 2.05],
    flumphry:         [0.50, 0.46, 1.50],
    kaska:            [0.54, 0.42, 2.10],
    kaska_form:       [0.71, 0.46, 2.15],
    lorcan:           [0.47, 0.39, 2.15],
    lumen:            [0.57, 0.28, 2.05],
    malthrax:         [0.68, 0.28, 2.25],
    moxie:            [0.50, 0.31, 2.35],
    petra:            [0.56, 0.26, 2.15],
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
    inspectTarget: null, // { kind: 'hero'|'enemy'|'unit', data }
    modal: null, // { kind, ... }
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

  // ---------------- Generic Low-Poly SVG Item, Legendary & Homebrew Icons ----------------
  const RAR_COL = { Uncommon: '#4cc47c', Rare: '#54a6f5', Epic: '#b978ff', Legendary: '#ffbe3d' };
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
    } else if (id === 'holy_avenger') {
      body = `<polygon points="26,3 29,6 15,21 11,17" fill="#fff3b0" stroke="#140f0a" stroke-width="1.3"/>
              <polygon points="26,3 29,6 20,15 18,13" fill="#ffffff"/>
              <polygon points="7,14 18,25 16,27 5,16" fill="#ffbe3d" stroke="#140f0a" stroke-width="1.2"/>
              <polygon points="10,20 12,22 7,28 4,25" fill="#6b3e18" stroke="#140f0a" stroke-width="1.2"/>
              <circle cx="13" cy="19" r="2.2" fill="#7ce4ff"/>`;
    } else if (id === 'vorpal_blade') {
      body = `<polygon points="27,3 29,5 14,22 10,18" fill="#d8e4ff" stroke="#140f0a" stroke-width="1.3"/>
              <polygon points="27,3 23,13 18,12" fill="#b978ff"/>
              <polygon points="8,15 17,24 15,26 6,17" fill="#2c2438" stroke="#ffbe3d" stroke-width="1.2"/>
              <polygon points="10,21 12,23 6,28 4,26" fill="#4e2328" stroke="#140f0a" stroke-width="1.2"/>`;
    } else if (id === 'robe_archmagi') {
      body = `<polygon points="16,4 24,8 28,28 16,26 4,28 8,8" fill="#2c2168" stroke="#140f0a" stroke-width="1.4"/>
              <polygon points="16,4 21,11 16,15 11,11" fill="#ffbe3d"/>
              <polygon points="16,15 20,27 16,26 12,27" fill="#9a64ff" opacity="0.75"/>
              <circle cx="16" cy="9.5" r="2" fill="#fff4d6"/>`;
    } else if (id === 'cloak_invisibility') {
      body = `<polygon points="16,4 23,8 27,27 16,25 5,27 9,8" fill="#6ea8d8" opacity="0.58" stroke="#e4f2ff" stroke-width="1.4"/>
              <polygon points="16,4 21,10 16,14 11,10" fill="#dff4ff" opacity="0.8"/>
              <polygon points="12,18 16,14 20,18 16,24" fill="#ffffff" opacity="0.45"/>`;
    } else if (id === 'belt_storm') {
      body = `<rect x="4" y="11" width="24" height="10" rx="2" fill="#2f5682" stroke="#140f0a" stroke-width="1.4"/>
              <rect x="10" y="8" width="12" height="16" rx="2" fill="#ffbe3d" stroke="#140f0a" stroke-width="1.4"/>
              <polyline points="17,10 13,16 17,16 15,22" fill="none" stroke="#ffffff" stroke-width="2"/>`;
    } else if (id === 'ring_regeneration') {
      body = `<circle cx="16" cy="18" r="8.5" fill="none" stroke="#ffbe3d" stroke-width="3.8"/>
              <polygon points="16,4 22,11 16,16 10,11" fill="#3cd980" stroke="#140f0a" stroke-width="1.2"/>
              <polygon points="16,6 19,11 16,14 13,11" fill="#d8ffea"/>`;
    } else if (id === 'shield') {
      body = `<polygon points="16,3 27,7 25,20 16,29 7,20 5,7" fill="#8b98a8" stroke="#140f0a" stroke-width="1.4"/>
              <polygon points="16,3 27,7 25,20 16,29" fill="#637080"/>
              <polygon points="16,11 20,15 16,20 12,15" fill="${col}"/>`;
    } else if (/cloak|arachnida|displacement/.test(id)) {
      const c1 = id === 'arachnida' ? '#5c3880' : id === 'displacement' ? '#4a7cc8' : id === 'elven_cloak' ? '#3d8a56' : '#7a4b34';
      const c2 = id === 'arachnida' ? '#9e62e0' : id === 'displacement' ? '#8ec8ff' : id === 'elven_cloak' ? '#6cc986' : '#c9935a';
      body = `<polygon points="16,4 22,8 27,27 16,25 5,27 10,8" fill="${c1}" stroke="#140f0a" stroke-width="1.4"/>
              <polygon points="16,4 21,10 16,13 11,10" fill="${c2}"/>
              <polygon points="16,13 21,26 16,25 11,26" fill="${c2}" opacity="0.45"/>`;
    } else if (/weapon1|frost_brand|vicious|flame_tongue|holy_weapon/.test(id)) {
      const blade = id === 'frost_brand' ? '#7ce4ff' : id === 'flame_tongue' ? '#ff7a28' : id === 'holy_weapon' ? '#ffe066' : id === 'vicious' ? '#d94444' : '#cbd4de';
      body = `<polygon points="26,4 28,6 15,21 11,17" fill="${blade}" stroke="#140f0a" stroke-width="1.3"/>
              <polygon points="9,15 17,23 15,25 7,17" fill="${col}" stroke="#140f0a" stroke-width="1.2"/>
              <polygon points="10,20 12,22 7,27 5,25" fill="#7a4c28" stroke="#140f0a" stroke-width="1.2"/>`;
    } else if (/gloves|bracers/.test(id)) {
      body = `<polygon points="8,11 22,7 26,18 20,27 9,25" fill="${col}" stroke="#140f0a" stroke-width="1.4"/>
              <polygon points="12,13 20,11 22,18 14,20" fill="${hi}" opacity="0.55"/>
              <polyline points="11,21 16,17 21,20" fill="none" stroke="${hi}" stroke-width="1.8"/>`;
    } else if (id === 'belt_hill') {
      body = `<rect x="4" y="11" width="24" height="10" rx="2" fill="#824d26" stroke="#140f0a" stroke-width="1.4"/>
              <rect x="11" y="9" width="10" height="14" rx="2" fill="${col}" stroke="#140f0a" stroke-width="1.4"/>
              <rect x="14" y="13" width="4" height="6" fill="#2a1b10"/>`;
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
    } else if (id === 'spell_storing') {
      body = `<circle cx="16" cy="18" r="8.5" fill="none" stroke="#e8b848" stroke-width="3.6"/>
              <polygon points="16,4 21,10 16,14 11,10" fill="${col}" stroke="#140f0a" stroke-width="1.2"/>`;
    } else if (id === 'staff_power') {
      body = `<line x1="8" y1="27" x2="22" y2="9" stroke="#8a5a30" stroke-width="3.4" stroke-linecap="round"/>
              <polygon points="23,3 28,8 23,13 18,8" fill="${col}" stroke="${hi}" stroke-width="1.3"/>`;
    } else if (id === 'whetstone') {
      body = `<polygon points="5,20 21,8 27,13 11,25" fill="#9ea8b3" stroke="#140f0a" stroke-width="1.4"/>
              <polygon points="11,25 27,13 27,18 11,28" fill="#68727d" stroke="#140f0a" stroke-width="1.2"/>
              <polygon points="18,6 20,9 23,8 20,11" fill="${hi}"/>`;
    } else {
      // Amulets, charms, pearls, periapt, scarab
      body = `<path d="M9,6 Q16,13 23,6" fill="none" stroke="#e8b848" stroke-width="2"/>
              <polygon points="16,10 24,18 16,28 8,18" fill="${col}" stroke="#140f0a" stroke-width="1.4"/>
              <polygon points="16,13 20,18 16,23 12,18" fill="${hi}" opacity="0.72"/>`;
    }
    return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true">${body}</svg>`;
  }

  function homebrewIconSVG(cat, rar, size = 26) {
    const col = RAR_COL[rar] || '#b978ff';
    const hi = '#fff4d6';
    let inner = '';
    if (cat === 'Feature') {
      inner = `<polygon points="16,5 25,11 22,25 10,25 7,11" fill="${col}" stroke="#140f0a" stroke-width="1.4"/>
               <polygon points="16,8 20,15 16,22 12,15" fill="${hi}"/>`;
    } else if (cat === 'Stat') {
      inner = `<polygon points="16,4 27,16 16,28 5,16" fill="${col}" stroke="#140f0a" stroke-width="1.4"/>
               <polygon points="16,9 22,16 16,23 10,16" fill="${hi}" opacity="0.8"/>`;
    } else if (cat === 'Economy') {
      inner = `<circle cx="16" cy="16" r="11" fill="#e8b43c" stroke="#140f0a" stroke-width="1.5"/>
               <circle cx="16" cy="16" r="7" fill="none" stroke="#875e1c" stroke-width="1.5"/>
               <polygon points="16,10 19,16 16,22 13,16" fill="${hi}"/>`;
    } else if (cat === 'Status') {
      inner = `<polygon points="16,4 25,18 20,27 12,27 7,18" fill="${col}" stroke="#140f0a" stroke-width="1.4"/>
               <polygon points="16,11 21,20 16,25 11,20" fill="${hi}" opacity="0.82"/>`;
    } else {
      // Wildcard: d20 emblem
      inner = `<polygon points="16,3 28,10 28,22 16,29 4,22 4,10" fill="${col}" stroke="#140f0a" stroke-width="1.4"/>
               <polygon points="16,6 24,20 8,20" fill="${hi}" opacity="0.72"/>`;
    }
    return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true">${inner}</svg>`;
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
    wipeEl.classList.remove('wipe-in', 'wipe-out');
    void wipeEl.offsetWidth; // force reflow so transition restarts from left
    wipeEl.classList.add('wipe-in');
    setTimeout(() => {
      try { swapFn(); } catch (err) { console.error(err); }
      setTimeout(() => {
        wipeEl.classList.remove('wipe-in');
        wipeEl.classList.add('wipe-out');
        setTimeout(() => {
          wipeEl.classList.remove('wipe-out');
          S.wiping = false;
        }, 250);
      }, 95);
    }, 240);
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
  }

  // ---------------- Unified 3-Act Bridge Helpers (zero rules drift vs testbench) ----------------
  const ACT_META = {
    1: { name: 'Act 1 · Phandelver', short: 'Act 1: Phandelver', bossName: 'Nezznar, the Black Spider', bossSub: 'Act 1 Boss', extraEliteId: 'bugbear', campWardDice: '4d10', trainPts: 2, purse: ECON.purse },
    2: { name: 'Act 2 · White Plume', short: 'Act 2: White Plume', bossName: 'Blackrazor, Soul Drinker', bossSub: 'Act 2 Boss', extraEliteId: 'flesh_golem', campWardDice: '6d10', trainPts: (ACT2_CFG && ACT2_CFG.economy.trainingPts) || 3, purse: (ACT2_CFG && ACT2_CFG.economy.purse) || 22 },
    3: { name: 'Act 3 · The Hells', short: 'Act 3: The Hells', bossName: 'Orcus, Prince of Undeath', bossSub: 'Final Boss', extraEliteId: 'horned_devil', campWardDice: '8d10', trainPts: (ACT3_CFG && ACT3_CFG.economy.trainingPts) || 4, purse: (ACT3_CFG && ACT3_CFG.economy.purse) || 30 },
  };
  const curAct = run => (run && run.act) || 1;
  const curBoardMax = run => actBoardMax(run);
  const curSellRate = run => sellRate(run);
  const curEncOf = run => {
    const a = curAct(run);
    if (a === 3) return act3EncOf(run);
    if (a === 2) return act2EncOf(run);
    return encOf(run);
  };
  function curCellOpen(run, x, y) {
    if (!inb(x, y)) return false;
    if (SOUTH_NORTH && y < 5) return false;
    if (!SOUTH_NORTH && x > 3) return false;
    const enc = curEncOf(run);
    const blocked = (enc && enc.terrain || []).some(([k, tx, ty]) => tx === x && ty === y && ['wall', 'chasm', 'water', 'crates', 'forge', 'gate', 'rock'].includes(k));
    return !blocked;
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
    if (a === 3) { rollAct3Shop(run); return; }
    if (a === 2) { rollAct2Shop(run); return; }
    enterShop(run);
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
  function curCanBuyHero(run, o) {
    const a = curAct(run);
    const maxTier = a === 1 ? 2 : a === 2 ? 3 : 4;
    const owned = run.roster.find(r => r.id === o.id);
    if (owned) return owned.tier < maxTier && owned.tier === (o.tier || 1);
    return run.roster.length < curBoardMax(run) + ECON.benchMax;
  }
  function curBuyOffer(run, o) {
    if (!o || o.sold) return { ok: false, why: 'Already sold.' };
    const p = curOfferPrice(run, o);
    if (run.gold < p) return { ok: false, why: 'Not enough gold.' };
    if (o.kind === 'slot4' || o.kind === 'slot5') {
      run.gold -= p; o.sold = true;
      run.boardMax = o.kind === 'slot5' ? 5 : 4;
      const b = onBench(run)[0];
      if (b) curAutoPlace(run, b, false);
      return { ok: true, slotExpanded: run.boardMax };
    }
    if (o.kind === 'homebrew') {
      run.homebrews = run.homebrews || [];
      if (run.homebrews.some(h => h.id === o.id)) return { ok: false, why: 'You already have that Homebrew rule.' };
      if (run.homebrews.length >= HOMEBREW_MAX) return { ok: false, why: `Homebrew bar is full (${HOMEBREW_MAX}/${HOMEBREW_MAX}). Sell one from the top bar first to pivot!` };
      run.gold -= p; o.sold = true;
      addHomebrew(run, o.id, p);
      return { ok: true, homebrewId: o.id };
    }
    if (o.kind === 'item') {
      run.gold -= p; o.sold = true;
      run.stash.push({ id: o.id, wins: 0, paid: p });
      return { ok: true, itemId: o.id };
    }
    if (o.kind === 'hero') {
      const a = curAct(run);
      const maxTier = a === 1 ? 2 : a === 2 ? 3 : 4;
      const offerTier = o.tier || 1;
      const owned = run.roster.find(r => r.id === o.id);
      if (owned) {
        if (owned.tier >= maxTier) return { ok: false, why: `${HEROES[o.id].name} is already max tier for Act ${a}.` };
        if (owned.tier !== offerTier) return { ok: false, why: `Requires a Tier ${owned.tier} copy to rank up.` };
        run.gold -= p; o.sold = true;
        owned.tier++;
        owned.copies = owned.tier === 2 ? 2 : owned.tier === 3 ? 4 : 8;
        owned.spent = (owned.spent || 0) + p;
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
    const enc = curEncOf(run);
    const units = onBoard(run).map(r => makeHeroUnit(r));
    const meta = ACT_META[a];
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
      res.t = F.t;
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
        if (a === 2) { run.phase = 'rousing2'; }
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
    const sub = nextAct === 2 ? 'Act 1 Cleared · Prepare for White Plume Mountain' : 'Act 2 Cleared · Prepare for The Hells';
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
    S.starters = starterOffers();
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
    wipeTo('Camp Shop', 'Act 1 · Fight 1 of 6', () => {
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
      if (!curCellOpen(S.run, r.pos.x, r.pos.y)) {
        r.pos = null;
        curAutoPlace(S.run, r, false);
      }
    }
    const enc = curEncOf(S.run);
    const a = curAct(S.run);
    wipeTo(`Act ${a} · Fight ${S.run.fight + 1} / 6`, enc.name, () => {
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
      S.visUnits.set(u.fid, { x: u.x, y: u.y, lx: 0, ly: 0, flash: 0, castGlow: 0 });
    }
    S.visFx = [];
    if (S.combatFx) S.combatFx.reset();
    S.floaters = [];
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
    const res = curFinishFight(S.run, F);
    S.lastRes = res;
    S.modal = { kind: 'autopsy', res };
    render();
    drawFightCanvas(0);
  }

  function proceedAfterAutopsy() {
    const res = S.lastRes;
    const a = curAct(S.run);
    S.modal = null;
    const phase = S.run.phase;
    if (phase === 'rousing') {
      enterRousingHall(S.run, 2);
    } else if (phase === 'rousing2') {
      enterRousingHall(S.run, 3);
    } else if (phase === 'victory') {
      wipeTo('Campaign Victory!', 'Orcus, Prince of Undeath Falls!', () => { S.screen = 'victory'; render(); });
    } else if (phase === 'defeat') {
      wipeTo('Defeat', `Fallen in Act ${a} at Fight ${S.run.fight + 1}`, () => { S.screen = 'defeat'; render(); });
    } else if (phase === 'shop-retry') {
      const payout = (res && res.piggyPayout) || 0;
      wipeTo(`Act ${a} Shop`, 'Regroup & Retry', () => {
        curEnterShop(S.run);
        S.screen = 'shop';
        render();
        showEventPopup({
          svg: piggyIconSVG(true, 58),
          eyebrow: 'Safety Net Triggered',
          title: 'Piggy Bank Shattered!',
          html: `Your Piggy Bank broke and saved your run, paying out <b>+${payout}g</b>!<br/>Upgrade your party and retry Fight ${S.run.fight + 1}. <i>(Your next defeat ends the run unless mended at Campfire.)</i>`,
          tone: 'crimson',
          cta: 'Shop & Retry',
        });
      });
    } else if (phase === 'campfire') {
      wipeTo('Campfire Rest', `Before the Act ${a} Boss`, () => { S.screen = 'campfire'; render(); });
    } else if (phase === 'choice') {
      wipeTo('Aftermath', 'Choose Your Reward', () => {
        const n = S.run.extraCard ? 3 : 2;
        S.run.extraCard = false;
        if (a === 1) {
          S.choices = drawChoices(Object.assign(S.run, { extraCard: n === 3 }));
        } else {
          const deck = shuffle(a === 3 ? ACT3_CHOICE_DECK : ACT2_CHOICE_DECK);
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
      wipeTo(`Act ${a} Shop`, `Prepare for Fight ${S.run.fight + 1} of 6`, () => {
        curEnterShop(S.run);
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

  // ---------------- Live Stats Helper ----------------
  function previewStats(rec) {
    const u = makeHeroUnit(rec);
    return {
      hp: u.maxHp,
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

  // ---------------- Hero Card HTML ----------------
  function heroCardClass(tier, extra = '') {
    const t = Math.max(1, Math.min(4, tier || 1));
    return `hero-card card-full tier-${t}${extra ? ' ' + extra : ''}`;
  }
  function heroCardHTML(id, opts = {}) {
    const def = HEROES[id];
    const card = HERO_CARDS[id] || {};
    const rec = opts.rec || { uid: 0, id, tier: 1, items: [], t2: null, mc: null, train: {} };
    const tierNum = Math.max(1, Math.min(4, opts.displayTier || rec.tier || 1));
    const st = previewStats(rec);
    const clsColor = CLASS_COLORS[def.cls] || '#555';
    const hd = HIT_DIE[def.cls] || 8;
    const scoresHtml = STATS.map(k => {
      const val = st.stats[k];
      const m = mod(val);
      const isKey = k === def.key;
      const body = `${STAT_NAME[k]} ${val} (Modifier ${fmtMod(m)}). ${isKey ? 'Key stat for this hero’s d20 ability rolls. ' : ''}${STAT_ROLE[k]} Half-point modifiers round up or down at random.`;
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
      ? `<div class="mc-box"><b>✦ Multiclass — ${esc(rec.mc)}:</b> ${annotateKw(mcDesc)}</div>` : '';
    const evaChip = st.eva > 0
      ? ` · <span class="kw" data-tip-kw="Evasion">${Math.round(st.eva * 100)}% Eva</span>` : '';
    const hpTip = tipAttr(`Health: ${st.hp} HP`, `Base ${BASE_HP} + ${RULES.hp.hitDiceAtTier * rec.tier}d${hd} class Hit Dice + CON modifier (${fmtMod(mod(st.stats.CON))}) × ${RULES.hp.hitDiceAtTier * rec.tier}${rec.items.length ? ' + item HP' : ''}.`);
    const acTip = tipAttr(`Armor Class: ${st.ac} (${resistPct(st.ac)}%)`, `Reduces incoming physical damage by ${resistPct(st.ac)}% using AC / (AC + ${RESIST_K}). Radiant damage ignores AC.`);
    const srTip = tipAttr(`Spell Resistance: ${st.sr} (${resistPct(st.sr)}%)`, `Reduces incoming magic damage and enemy control durations by ${resistPct(st.sr)}% using SR / (SR + ${RESIST_K}). Radiant damage ignores SR.`);
    const atkName = (def.atk && def.atk.name) || 'Basic Attack';
    const atkTip = tipAttr(`${atkName} (${st.type})`, `Deals ${st.atkDice}${st.flat ? fmtMod(st.flat) : ''} ${st.type} damage every ${st.iv.toFixed(2)}s. Gains +1 weapon die per tier.`);
    const chgTip = tipAttr(`Ability Charge: ${st.maxCharge}`, `Starts fight with ${st.sc} charge (${def.job === 'hit' ? 'gains charge when hit' : def.job === 'attack' ? 'gains charge on basic attacks' : 'gains charge over time, faster with INT'}). Casts roll d20 + ${def.key} mod.`);
    const rngTip = tipAttr(`Attack Range: ${st.range}`, `Can target enemies up to ${st.range} square${st.range > 1 ? 's' : ''} away${st.range > 1 ? ' (requires line of sight)' : ' (melee)'}.`);

    return `
      <div class="hc-stage">
        <img class="hc-splash" src="${portraitSrc(id)}" alt="${esc(def.name)}" />
        <div class="hc-stage-fade"></div>
        ${opts.rankUp ? `<span class="hc-rankup-float">&uarr; Rank Up T${tierNum}</span>` : ''}
        <span class="hc-tier-badge">T${tierNum}</span>
      </div>
      <div class="hc-body">
        <div class="hc-title">
          <div class="hc-name">${esc(def.name)}</div>
          <div class="hc-meta">
            <span class="cls-tag" style="background:${clsColor}">${esc(def.cls)}</span>
            <span class="job-tag">${esc(def.cfg.benchJob || '')}</span>
            <span ${rngTip}>Range ${st.range}</span>${evaChip}
          </div>
        </div>
        <div class="hc-stats">
          <div class="stat-cell" ${hpTip}><b>${st.hp}</b><span>HP</span></div>
          <div class="stat-cell" ${acTip}><b>${st.ac}</b><span>AC (${resistPct(st.ac)}%)</span></div>
          <div class="stat-cell" ${srTip}><b>${st.sr}</b><span>SR (${resistPct(st.sr)}%)</span></div>
          <div class="stat-cell" ${atkTip}><b>${st.atkDice}${st.flat ? fmtMod(st.flat) : ''}</b><span>${st.iv.toFixed(2)}s</span></div>
        </div>
        <div class="hc-scores">${scoresHtml}</div>
        <div class="hc-box"><b ${chgTip}>${esc(card.abilityName || (def.cfg.ability && def.cfg.ability.name) || 'Ability')} (${st.maxCharge} chg):</b> ${annotateKw(card.ability || '')}</div>
        ${card.feature ? `<div class="hc-feat">${annotateKw(card.feature)}</div>` : ''}
        ${(pathInfo || t3Tag || t4Tag) ? `<div class="row" style="gap:4px;">${pathInfo}${t3Tag}${t4Tag}</div>` : ''}
        ${mcBox}
      </div>
    `;
  }

  // ---------------- Render Screens ----------------
  function render() {
    if (tipEl) tipEl.hidden = true;
    const app = $('#app');
    app.innerHTML = '';

    if (S.screen === 'title') {
      renderTitle(app);
      if (S.modal) renderModal(app);
      return;
    }

    app.appendChild(renderTopbar());
    if (S.run && (curAct(S.run) >= 2 || (S.run.homebrews && S.run.homebrews.length > 0))) {
      app.appendChild(renderHomebrewBar());
    }

    if (S.screen === 'starter') renderStarter(app);
    else if (S.screen === 'rousing') renderRousing(app);
    else if (S.screen === 'shop') renderShop(app);
    else if (S.screen === 'deploy' || S.screen === 'fight') renderBattleScreen(app);
    else if (S.screen === 'choice') renderChoiceScreen(app);
    else if (S.screen === 'campfire') renderCampfireScreen(app);
    else if (S.screen === 'victory' || S.screen === 'defeat') renderEndScreen(app);

    if (S.modal) renderModal(app);
  }

  function renderTitle(app) {
    const wrap = el('div', 'title-screen');
    const paradeIds = Object.keys(HEROES);
    wrap.innerHTML = `
      <div class="title-sub">Version 0.25 · Full 3-Act Campaign · Phandelver &rarr; White Plume Mountain &rarr; The Hells</div>
      <h1 class="title-h1">Basements <span class="amp">&amp;</span> Basilisks</h1>
      <p class="title-summary">
        Draft from ${paradeIds.length} D&amp;D heroes across 12 classes, build around 37 items (including 6 Legendaries) and 20 party-wide Homebrew Rules, unlock Tier 3 Class Boons &amp; Tier 4 Epic Boons, expand to a 5-hero party across Rousing Halls, and conquer Nezznar, Blackrazor, and Orcus.
      </p>
      <div class="parade">
        ${paradeIds.map(id => `<div class="parade-chip" title="${esc(HEROES[id].name)} (${esc(HEROES[id].cls)})"><img src="${portraitSrc(id)}" alt="${esc(HEROES[id].name)}" /></div>`).join('')}
      </div>
      <div class="title-actions">
        <button class="btn primary lg" id="btnNewRun">Start 3-Act Campaign</button>
        <input class="seed-input" id="seedInput" placeholder="Seed (optional)" value="" />
        <button class="btn lg" id="btnRules">v0.25 Rules</button>
      </div>
    `;
    app.appendChild(wrap);
    $('#btnNewRun', wrap).onclick = () => startNewRun($('#seedInput', wrap).value);
    $('#btnRules', wrap).onclick = () => { S.modal = { kind: 'rules' }; render(); };
  }

  function renderTopbar() {
    const run = S.run;
    const bar = el('header', 'topbar');
    const a = curAct(run);
    const meta = ACT_META[a];
    const fightNum = Math.min(6, run.fight + 1);
    const enc = curEncOf(run);
    const maxB = curBoardMax(run);
    const interest = Math.floor(Math.min(run.gold, ECON.interestCap) / ECON.interestPer);
    const piggyCls = run.piggy.broken ? 'pill broken' : 'pill piggy';
    const piggyTxt = run.piggy.broken ? 'Piggy Broken' : `Piggy: ${run.piggy.amt}g (Free Loss)`;
    const goldTip = tipAttr(`Gold & Interest (+${interest}g)`, `After winning a fight, earn +1g interest for every ${ECON.interestPer}g you hold (counts up to ${ECON.interestCap}g for max +${ECON.interestCap / ECON.interestPer}g).`);
    const piggyTip = tipAttr('Piggy Bank (Safety Net)', run.piggy.broken ? 'Already broken! Your next defeat ends the run (can be mended at the Campfire).' : `Grows by +${ECON.piggyPerWin}g each win. On your first defeat, it breaks, pays out ${run.piggy.amt}g, and lets you shop and retry the fight.`);
    const stageTxt = S.screen === 'rousing'
      ? `Rousing Hall · Before Act ${a}`
      : `Fight ${fightNum}/6: ${enc ? enc.name : 'Complete'}`;

    bar.innerHTML = `
      <div class="top-brand">
        <h2>Basements &amp; Basilisks</h2>
        <span class="ver">v0.25 · Seed #${S.seed}</span>
      </div>
      <div class="top-pills">
        <span class="pill ${meta.pillCls}" ${tipAttr(`Act ${a}: ${meta.name}`, `Gate Boss: ${meta.bossName}. Max party size: ${maxB}.`)}>Act ${a}: ${esc(meta.short)}</span>
        <span class="pill">${esc(stageTxt)}</span>
        <span class="pill" ${tipAttr('Active Party Size', `${onBoard(run).length} of ${maxB} board slots deployed (${onBench(run).length}/${ECON.benchMax} bench). Expand to 4th slot in Act 2 Rousing (55g) and 5th slot in Act 3 Rousing (75g).`)}>Party ${onBoard(run).length}/${maxB}</span>
        <span class="pill gold" ${goldTip}>Gold: ${run.gold}g (+${interest}g int)</span>
        <span class="${piggyCls}" ${piggyTip}>${piggyTxt}</span>
        ${run.bargainElite ? '<span class="pill elite">Bargain: +1 Elite (2x Gold)</span>' : ''}
        <button class="btn sm" id="btnTopRules">Rules</button>
        <button class="btn sm" id="btnTopRestart">New Run</button>
      </div>
    `;
    $('#btnTopRules', bar).onclick = () => { S.modal = { kind: 'rules' }; render(); };
    $('#btnTopRestart', bar).onclick = () => { cancelFightLoop(); S.screen = 'title'; S.modal = null; render(); };
    return bar;
  }

  function renderHomebrewBar() {
    const run = S.run;
    const hbs = run.homebrews || [];
    const canSell = S.screen === 'shop' || S.screen === 'rousing' || S.screen === 'deploy';
    const rate = curSellRate(run);
    const bar = el('section', 'homebrew-bar');
    bar.innerHTML = `
      <div class="hb-bar-label" ${tipAttr('Homebrew Rules (4 Slots Max)', `Party-wide rules active in every battle. Buy them in Rousing Halls, Act 2–3 Shops, or Aftermath events. Sell any rule between fights for ${Math.round(rate * 100)}% refund to pivot your build.`)}>
        <div class="hb-bar-title">Homebrew Rules</div>
        <div class="hb-bar-count">${hbs.length} / ${HOMEBREW_MAX} Active</div>
      </div>
      <div class="hb-slots" id="hbSlots"></div>
    `;
    const slots = $('#hbSlots', bar);
    for (let i = 0; i < HOMEBREW_MAX; i++) {
      const h = hbs[i];
      if (!h) {
        slots.appendChild(el('div', 'hb-slot empty', `Empty Rule Slot ${i + 1}`));
        continue;
      }
      const def = HOMEBREWS[h.id] || { name: h.id, rar: 'Rare', cat: 'Global', text: '', price: 18 };
      const refund = Math.max(1, Math.floor((h.paid || def.price || 15) * rate));
      const stackTxt = h.stacks > 0
        ? (h.id === 'hb_surge_training' ? `+${h.stacks * 4} dmg` : h.id === 'hb_iron_con' ? `+${h.stacks * 10} HP` : `${h.stacks}x`)
        : '';
      const slot = el('div', `hb-slot rar-${esc(def.rar)}`);
      slot.setAttribute('data-tip-title', `${def.name} (${def.rar} · ${def.cat})`);
      slot.setAttribute('data-tip-body', `${def.text}${stackTxt ? ` Current stacks: ${stackTxt}.` : ''}${canSell ? ` Click × to sell for +${refund}g.` : ''}`);
      slot.innerHTML = `
        <div style="flex-shrink:0;">${homebrewIconSVG(def.cat, def.rar, 28)}</div>
        <div class="hb-slot-info">
          <div class="hb-slot-name">${esc(def.name)}</div>
          <div class="hb-slot-meta">
            <span>${esc(def.rar)}</span>
            <span>·</span>
            <span>${esc(def.cat)}</span>
            ${stackTxt ? `<span class="hb-stack-badge">${esc(stackTxt)}</span>` : ''}
          </div>
        </div>
        ${canSell ? `<button class="hb-sell-btn" data-sell-hb="${i}" ${tipAttr('Sell Homebrew', `Sell ${def.name} for +${refund}g (${Math.round(rate * 100)}% refund) to free a slot.`)}>&times;</button>` : ''}
      `;
      const sellBtn = $('[data-sell-hb]', slot);
      if (sellBtn) sellBtn.onclick = e => { e.stopPropagation(); sellHomebrewAt(i); };
      slots.appendChild(slot);
    }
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

  function renderPartyStashPanel(run) {
    const maxB = curBoardMax(run);
    const sellRate = curSellRate(run);
    const sellPct = Math.round(sellRate * 100);
    const right = el('div', 'vellum-panel');
    right.innerHTML = `
      <div class="sec-head">
        <span class="sec-label">Item Stash (${run.stash.length})</span>
        <span class="small muted">${S.selectedStashIdx >= 0 ? 'Click a hero below to equip!' : 'Click item to equip'}</span>
      </div>
      <div class="stash-list" id="stashList"></div>
      <div class="sec-head mt-12">
        <span class="sec-label">Your Party — Board ${onBoard(run).length}/${maxB} · Bench ${onBench(run).length}/${ECON.benchMax}</span>
      </div>
      <div class="party-grid" id="partyGrid"></div>
    `;

    const stashList = $('#stashList', right);
    if (!run.stash.length) {
      stashList.innerHTML = '<span class="small muted">No items in stash. Buy wares on the left.</span>';
    } else {
      run.stash.forEach((ir, idx) => {
        const it = ITEMS[ir.id];
        const refund = Math.max(1, Math.floor((ir.paid || it.price) * sellRate));
        const chip = el('div', `stash-chip${S.selectedStashIdx === idx ? ' selected' : ''}`);
        chip.setAttribute('data-tip-title', `${it.name} (${it.rar})`);
        chip.setAttribute('data-tip-body', `${it.text} Click to select, then click a hero to equip.`);
        chip.innerHTML = `<span class="item-ico-inline">${itemIconSVG(it.id, it.rar, 18)}</span> <span class="rar-pill rar-${esc(it.rar)}">${esc(it.rar[0])}</span> <span>${esc(it.name)}</span> <button class="btn sm vellum-btn" style="padding:1px 5px;" data-sell ${tipAttr('Sell Item', `Sell for +${refund}g (${sellPct}% refund).`)}>&times;</button>`;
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
          </div>
        </div>
        <div class="item-slots" id="slots_${rec.uid}"></div>
        <div class="row between">
          <button class="btn vellum-btn sm" data-insp>Card</button>
          <div class="row" style="gap:4px;">
            <button class="btn vellum-btn sm" data-move>${rec.pos ? 'Bench' : 'Board'}</button>
            <button class="btn vellum-btn sm" data-sell ${tipAttr('Sell Hero', `Sell ${def.name} for +${heroRefund}g (${sellPct}% refund; equipped items return to stash).`)}>Sell</button>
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

  function renderHeroOfferCard(run, o) {
    const def = HEROES[o.id];
    const price = curOfferPrice(run, o);
    const offerTier = o.tier || 1;
    const owned = run.roster.find(r => r.id === o.id);
    const a = curAct(run);
    const maxTier = a === 1 ? 2 : a === 2 ? 3 : 4;
    const isRankUp = !!(owned && owned.tier < maxTier && owned.tier === offerTier);
    const displayTier = isRankUp ? Math.min(4, owned.tier + 1) : offerTier;
    const canBuy = !o.sold && run.gold >= price && curCanBuyHero(run, o);
    const tierNote = isRankUp
      ? `Rank Up T${displayTier}`
      : (offerTier > 1 ? `Buy T${offerTier} · ${price}g` : `Buy ${price}g`);
    const c = el('div', heroCardClass(displayTier, `${o.sold ? 'sold' : ''}${isRankUp ? ' rankup' : ''}`.trim()));
    c.innerHTML = `
      ${heroCardHTML(o.id, { compact: true, displayTier, rankUp: isRankUp })}
      <div class="hc-actions">
        <div class="row between">
          <button class="btn vellum-btn sm" data-inspect>Inspect</button>
          <button class="btn ${isRankUp ? 'emerald' : 'primary'} sm" data-buy ${canBuy ? '' : 'disabled'}>
            ${o.sold ? 'Sold' : tierNote}${o.sale && !o.sold ? ' <span class="sale-badge">-25%</span>' : ''}
          </button>
        </div>
      </div>
    `;
    $('[data-inspect]', c).onclick = () => { S.modal = { kind: 'hero', id: o.id }; render(); };
    $('[data-buy]', c).onclick = () => {
      const res = curBuyOffer(run, o);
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

  function renderShop(app) {
    const run = S.run;
    const a = curAct(run);
    const meta = ACT_META[a];
    const enc = curEncOf(run);
    const scout = el('div', 'scout-box');
    const enemyCounts = {};
    for (const e of enc.enemies) enemyCounts[e.id] = (enemyCounts[e.id] || 0) + 1;
    const terrTypes = [...new Set((enc.terrain || []).map(t => t[0]))];
    scout.innerHTML = `
      <div>
        <div class="small" style="color:var(--brass-hi);font-weight:700;text-transform:uppercase;letter-spacing:.08em;">
          Act ${a}: ${esc(meta.name)} — Fight ${run.fight + 1}/6${run.fight === 5 ? ` (ACT ${a} BOSS)` : ''}${enc.biome ? ` · ${esc(enc.biome)}` : ''}
        </div>
        <div class="serif" style="font-size:19px;color:#fff2d6;">${esc(enc.name)}</div>
        <div class="scout-enemies">
          ${Object.entries(enemyCounts).map(([eid, c]) => `<span class="enemy-pill ${ENEMIES[eid].rank === 'Boss' ? 'boss' : ''}" ${tipAttr(`${ENEMIES[eid].name} (${ENEMIES[eid].rank})`, ENEMY_NOTES[eid] || '')}>${c > 1 ? c + 'x ' : ''}${esc(ENEMIES[eid].name)}</span>`).join('')}
          ${terrTypes.map(t => { const ti = TERRAIN_INFO[t]; return `<span class="pill" style="font-size:11.5px;padding:2px 7px;" ${ti ? tipAttr(ti.name, ti.desc) : ''}>Terrain: ${esc(ti ? ti.name : t)}</span>`; }).join('')}
        </div>
      </div>
      <div class="row">
        <button class="btn primary lg" id="btnDeployFight">Deploy &amp; Fight &rarr;</button>
      </div>
    `;
    $('#btnDeployFight', scout).onclick = goToDeploy;
    app.appendChild(scout);

    const grid = el('div', 'shop-grid');

    // Act-themed innkeepers & shopkeepers
    const INN_BY_ACT = {
      1: [{ key: 'npc_toblen', name: 'Toblen Stonehill', place: 'Stonehill Inn', quip: 'Pull up a stool — fresh blades are always looking for coin.' }],
      2: [{ key: 'npc_toblen', name: 'Keraptis Waystation', place: 'Base of White Plume', quip: 'Tier 2 veterans cost 25g — match a T2 copy to unlock a Class Boon!' }],
      3: [{ key: 'npc_toblen', name: 'Stygian War-Camp', place: 'Avernus Outpost', quip: 'Match a Tier 3 copy (35g) to ascend to Tier 4 and claim an Epic Boon.' }],
    };
    const SHOP_BY_ACT = {
      1: [
        { key: 'npc_barthen', name: 'Elmar Barthen', place: "Barthen's Provisions", quip: 'Rope, rations, and a few relics left behind by old caravans.' },
        { key: 'npc_linene', name: 'Linene Graywind', place: 'Lionshield Coster', quip: "If you're marching on Cragmaw, bring proper steel." },
      ],
      2: [
        { key: 'npc_linene', name: 'Vault Quartermaster', place: 'White Plume Cache', quip: 'Epic arms and rare dungeon relics — forged for the volcanic halls.' },
      ],
      3: [
        { key: 'npc_peddler', name: 'Soulforged Quartermaster', place: 'Brimstone Exchange', quip: 'Epic and Legendary armaments pulled straight from fallen archdevils.' },
      ],
    };
    const innList = INN_BY_ACT[a] || INN_BY_ACT[1];
    const shopList = SHOP_BY_ACT[a] || SHOP_BY_ACT[1];
    const inn = innList[(S.seed + run.fight * 13) % innList.length];
    const shop = shopList[(S.seed + run.fight * 17) % shopList.length];
    const innSrc = npcArtSrc(inn.key);
    const shopSrc = npcArtSrc(shop.key);
    const rCost = curRerollCost(run);
    const priceLegend = a === 1
      ? 'Uncommon 8g · Rare 15g · Epic 24g'
      : 'Rare 15g · Epic 24g · Legendary 34g';

    // Left column: Shop offers
    const left = el('div', 'vellum-panel');
    left.innerHTML = `
      <div class="vendor-strip">
        <div class="vendor-id">
          ${innSrc ? `<img class="vendor-thumb" src="${innSrc}" alt="${esc(inn.name)}" />` : ''}
          <div>
            <div class="sec-label" style="margin-bottom:2px;">Tavern Recruits · ${esc(inn.place)}</div>
            <div class="vendor-name">${esc(inn.name)}</div>
            <div class="vendor-quip">&ldquo;${esc(inn.quip)}&rdquo;</div>
          </div>
        </div>
        <div class="row">
          <button class="btn vellum-btn sm" id="btnReroll" ${run.gold < rCost ? 'disabled' : ''}>Reroll Shop (${rCost === 0 ? 'FREE' : `${rCost}g`})</button>
        </div>
      </div>
      <div class="offer-row" id="heroOffers"></div>
      <div class="vendor-strip mt-12">
        <div class="vendor-id">
          ${shopSrc ? `<img class="vendor-thumb" src="${shopSrc}" alt="${esc(shop.name)}" />` : ''}
          <div>
            <div class="sec-label" style="margin-bottom:2px;">Quartermaster Wares · ${esc(shop.place)}</div>
            <div class="vendor-name">${esc(shop.name)}</div>
            <div class="vendor-quip">&ldquo;${esc(shop.quip)}&rdquo;</div>
          </div>
        </div>
        <span class="small muted" style="white-space:nowrap;">${priceLegend}</span>
      </div>
      <div class="offer-row" id="itemOffers"></div>
      <div id="shopHbMount"></div>
    `;
    $('#btnReroll', left).onclick = () => {
      if (curReroll(run)) render();
      else toast('Not enough gold to reroll.');
    };

    const hRow = $('#heroOffers', left);
    for (const o of run.offers.heroes) {
      hRow.appendChild(renderHeroOfferCard(run, o));
    }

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
            <div class="item-ico-box rar-${esc(it.rar)}">${itemIconSVG(it.id, it.rar, 32)}</div>
            <div class="serif" style="font-size:15px;font-weight:700;line-height:1.2;">${esc(it.name)}</div>
          </div>
          <div class="small muted mt-8">${annotateKw(it.text)}</div>
        </div>
        <button class="btn primary sm mt-8" data-buy ${canBuy ? '' : 'disabled'}>${o.sold ? 'Sold' : `Buy ${price}g`}</button>
      `;
      $('[data-buy]', c).onclick = () => {
        const res = curBuyOffer(run, o);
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

    // Act 2–3 Homebrew Shop Offer
    const hbOffer = run.offers.homebrew;
    if (hbOffer) {
      const def = HOMEBREWS[hbOffer.id];
      const price = curOfferPrice(run, hbOffer);
      const barFull = (run.homebrews || []).length >= HOMEBREW_MAX;
      const alreadyOwned = (run.homebrews || []).some(h => h.id === hbOffer.id);
      const canBuy = !hbOffer.sold && !alreadyOwned && !barFull && run.gold >= price;
      const strip = el('div', `shop-hb-strip${hbOffer.sold ? ' sold' : ''}`);
      strip.innerHTML = `
        <div class="row" style="gap:10px;flex:1;min-width:220px;">
          <div style="flex-shrink:0;">${homebrewIconSVG(def.cat, def.rar, 36)}</div>
          <div>
            <div class="row" style="gap:6px;">
              <span class="sec-label" style="color:#5b229c;">Homebrew Rule Offer</span>
              <span class="rar-pill rar-${esc(def.rar)}">${esc(def.rar)}</span>
              <span class="small muted">${esc(def.cat)}</span>
            </div>
            <div class="serif" style="font-size:15.5px;font-weight:700;color:#231830;">${esc(def.name)}</div>
            <div class="small muted">${annotateKw(def.text)}</div>
          </div>
        </div>
        <button class="btn primary sm" data-buy-hb ${canBuy ? '' : 'disabled'}>
          ${hbOffer.sold ? 'Bought' : alreadyOwned ? 'Owned' : barFull ? `Bar Full (${HOMEBREW_MAX}/${HOMEBREW_MAX})` : `Adopt Rule · ${price}g`}
        </button>
      `;
      $('[data-buy-hb]', strip).onclick = () => {
        const res = curBuyOffer(run, hbOffer);
        if (!res.ok) return toast(res.why);
        render();
        showEventPopup({
          svg: homebrewIconSVG(def.cat, def.rar, 54),
          eyebrow: `${def.rar} Homebrew Adopted`,
          title: def.name,
          html: `${annotateKw(def.text)}<br/><span class="small muted">Active in your top Homebrew bar for all future fights!</span>`,
          tone: 'purple',
          cta: 'Awesome',
        });
      };
      $('#shopHbMount', left).appendChild(strip);
    }

    grid.appendChild(left);
    grid.appendChild(renderPartyStashPanel(run));
    app.appendChild(grid);
  }

  // ---------------- Rousing Hall (Inter-Act Hub) ----------------
  function renderRousing(app) {
    const run = S.run;
    const a = curAct(run);
    const meta = ACT_META[a];
    const ro = run.rousingOffers || {};
    const slotOffer = a === 3 ? ro.slot5 : ro.slot4;
    const nextSlotNum = a === 3 ? 5 : 4;
    const prevAct = a - 1;

    const banner = el('section', 'rousing-banner');
    banner.innerHTML = `
      <div>
        <div class="small" style="color:var(--brass-hi);font-weight:800;text-transform:uppercase;letter-spacing:.1em;">
          Act ${prevAct} Cleared &middot; Gold-Dependent Rousing Hall
        </div>
        <h2 class="serif" style="font-size:24px;color:#fff2d6;margin:2px 0 4px;">Prepare for Act ${a}: ${esc(meta.name)}</h2>
        <p class="small" style="color:var(--ink-muted);margin:0;">
          Spend your spoils (${run.gold}g) on a permanent ${nextSlotNum}th party slot, a featured high-tier relic, a party-wide Homebrew Rule, or higher-tier veterans before marching ahead.
        </p>
      </div>
      <div class="row">
        <button class="btn primary lg" id="btnMarchAct">March into Act ${a} &rarr;</button>
      </div>
    `;
    $('#btnMarchAct', banner).onclick = () => {
      wipeTo(`Act ${a}: ${meta.name}`, `Camp Shop · Fight 1 of 6`, () => {
        curEnterShop(run);
        S.screen = 'shop';
        render();
      });
    };
    app.appendChild(banner);

    const grid = el('div', 'shop-grid');
    const left = el('div', 'vellum-panel');
    left.innerHTML = `
      <div class="sec-head">
        <span class="sec-label">Rousing Hall Exclusives</span>
        <span class="small muted">Gold carried over: <b>${run.gold}g</b></span>
      </div>
      <div class="rousing-featured" id="rousingFeatured"></div>
      <div class="sec-head mt-12">
        <span class="sec-label">Rousing Tavern Veterans</span>
        <span class="small muted">Match copies to unlock Tier ${a === 3 ? '3–4' : '2–3'} Boons</span>
      </div>
      <div class="offer-row" id="rousingHeroes"></div>
    `;

    const feat = $('#rousingFeatured', left);

    // 1. Party Slot Expansion Card
    const slotCard = el('div', `rousing-card slot-card${!slotOffer || slotOffer.sold ? ' sold' : ''}`);
    const slotPrice = slotOffer ? curOfferPrice(run, slotOffer) : (a === 3 ? 75 : 55);
    const canBuySlot = !!(slotOffer && !slotOffer.sold && run.gold >= slotPrice);
    slotCard.innerHTML = `
      <div>
        <div class="row between">
          <span class="rar-pill rar-Uncommon">Party Expansion</span>
          <span class="small" style="font-weight:800;color:#1b5c34;">${curBoardMax(run)} &rarr; ${nextSlotNum} Slots</span>
        </div>
        <div class="serif mt-8" style="font-size:17px;font-weight:700;color:#113922;">Unlock ${nextSlotNum}th Party Slot</div>
        <p class="small muted mt-8">
          Permanently deploy up to <b>${nextSlotNum} heroes</b> on the battlefield for the rest of the campaign. ${a === 3 ? 'Act 3 encounters are balanced around a 5-hero party!' : 'Act 2 encounters scale up for a 4-hero party!'}
        </p>
      </div>
      <button class="btn emerald sm mt-8" data-buy-slot ${canBuySlot ? '' : 'disabled'}>
        ${!slotOffer || slotOffer.sold ? `Unlocked (${curBoardMax(run)} Slots)` : `Unlock Slot · ${slotPrice}g`}
      </button>
    `;
    const slotBtn = $('[data-buy-slot]', slotCard);
    if (slotBtn && slotOffer) {
      slotBtn.onclick = () => {
        const res = curBuyOffer(run, slotOffer);
        if (!res.ok) return toast(res.why);
        render();
        showEventPopup({
          svg: itemIconSVG('crown', 'Legendary', 52),
          eyebrow: 'Party Expanded',
          title: `${nextSlotNum}th Party Slot Unlocked!`,
          body: `You can now field ${nextSlotNum} heroes at once. Any hero waiting on your bench has been moved onto the board.`,
          tone: 'emerald',
          cta: 'Onward!',
        });
      };
    }
    feat.appendChild(slotCard);

    // 2. Featured Relic Card
    if (ro.item) {
      const it = ITEMS[ro.item.id];
      const price = curOfferPrice(run, ro.item);
      const canBuy = !ro.item.sold && run.gold >= price;
      const ic = el('div', `rousing-card${ro.item.sold ? ' sold' : ''}`);
      ic.innerHTML = `
        <div>
          <div class="row between">
            <span class="rar-pill rar-${esc(it.rar)}">${esc(it.rar)} Relic</span>
          </div>
          <div class="item-head">
            <div class="item-ico-box rar-${esc(it.rar)}">${itemIconSVG(it.id, it.rar, 34)}</div>
            <div class="serif" style="font-size:16px;font-weight:700;line-height:1.2;">${esc(it.name)}</div>
          </div>
          <div class="small muted mt-8">${annotateKw(it.text)}</div>
        </div>
        <button class="btn primary sm mt-8" data-buy-ritem ${canBuy ? '' : 'disabled'}>
          ${ro.item.sold ? 'Bought' : `Buy Relic · ${price}g`}
        </button>
      `;
      $('[data-buy-ritem]', ic).onclick = () => {
        const res = curBuyOffer(run, ro.item);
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
    if (ro.homebrew) {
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
          <div class="item-head">
            <div style="flex-shrink:0;">${homebrewIconSVG(def.cat, def.rar, 36)}</div>
            <div class="serif" style="font-size:16px;font-weight:700;line-height:1.2;color:#2c1448;">${esc(def.name)}</div>
          </div>
          <div class="small muted mt-8">${annotateKw(def.text)}</div>
        </div>
        <button class="btn primary sm mt-8" data-buy-rhb ${canBuy ? '' : 'disabled'}>
          ${ro.homebrew.sold ? 'Adopted' : owned ? 'Owned' : barFull ? `Bar Full (${HOMEBREW_MAX}/${HOMEBREW_MAX})` : `Adopt Rule · ${price}g`}
        </button>
      `;
      $('[data-buy-rhb]', hc).onclick = () => {
        const res = curBuyOffer(run, ro.homebrew);
        if (!res.ok) return toast(res.why);
        render();
        showEventPopup({
          svg: homebrewIconSVG(def.cat, def.rar, 54),
          eyebrow: 'Homebrew Rule Adopted',
          title: def.name,
          html: `${annotateKw(def.text)}<br/><span class="small muted">Active in your top Homebrew bar!</span>`,
          tone: 'purple',
          cta: 'Awesome',
        });
      };
      feat.appendChild(hc);
    }

    // Rousing Hero offers
    const hRow = $('#rousingHeroes', left);
    for (const o of (ro.heroes || [])) {
      hRow.appendChild(renderHeroOfferCard(run, o));
    }

    grid.appendChild(left);
    grid.appendChild(renderPartyStashPanel(run));
    app.appendChild(grid);
  }


  // ---------------- Deployment & Live Battle Screen ----------------
  function renderBattleScreen(app) {
    const isFight = S.screen === 'fight';
    const enc = (isFight && S.fight) ? S.fight.enc : curEncOf(S.run);
    const layout = el('div', 'battle-layout');

    const left = el('div', 'canvas-shell');
    const bar = el('div', 'battle-bar');
    if (!isFight) {
      bar.innerHTML = `
        <div>
          <div class="serif" style="font-size:18px;color:#f7ebd2;">Deploy Party — ${esc(enc.name)}</div>
          <div class="small" style="color:var(--ink-muted);">Click or drag heroes across ${SOUTH_NORTH ? 'your South deployment zone (rows 6–8)' : 'columns 1–4'}. Click any enemy to scout its stats.</div>
        </div>
        <div class="row">
          <button class="btn" id="btnBackShop">&larr; Back to Shop</button>
          <button class="btn primary lg" id="btnStartFight">Start Fight!</button>
        </div>
      `;
      $('#btnBackShop', bar).onclick = () => { S.screen = 'shop'; render(); };
      $('#btnStartFight', bar).onclick = launchFight;
    } else {
      bar.innerHTML = `
        <div>
          <div class="serif" style="font-size:18px;color:#f7ebd2;">${esc(enc.name)} <span id="fightClock" class="small" style="color:var(--brass-hi);margin-left:8px;">${S.fight ? S.fight.t.toFixed(1) : '0.0'}s</span></div>
          <div class="small" style="color:var(--ink-muted);">Click any hero or enemy on the board to inspect live stats.</div>
        </div>
        <div class="row">
          <div class="speed-group">
            <button class="btn sm ${S.paused ? 'active' : ''}" id="btnPause">${S.paused ? 'Resume' : 'Pause'}</button>
            <button class="btn sm ${!S.paused && S.speed === 1 ? 'active' : ''}" data-spd="1">1&times;</button>
            <button class="btn sm ${!S.paused && S.speed === 2 ? 'active' : ''}" data-spd="2">2&times;</button>
            <button class="btn sm ${!S.paused && S.speed === 4 ? 'active' : ''}" data-spd="4">4&times;</button>
          </div>
          <button class="btn sm" id="btnSound">${window.BB_SFX && !window.BB_SFX.enabled ? '🔇 Muted' : '🔊 SFX'}</button>
          <button class="btn sm" id="btnSkip">Skip</button>
        </div>
      `;
      $('#btnPause', bar).onclick = () => { S.paused = !S.paused; render(); if (!S.paused && S.fight && !S.fight.over) drawFightCanvas(0); };
      bar.querySelectorAll('[data-spd]').forEach(b => {
        b.onclick = () => { S.paused = false; S.speed = Number(b.dataset.spd); render(); };
      });
      $('#btnSound', bar).onclick = () => {
        if (!window.BB_SFX) return;
        window.BB_SFX.setEnabled(!window.BB_SFX.enabled);
        if (window.BB_SFX.enabled) { window.BB_SFX.unlock(); window.BB_SFX.play('radiantChime', { ui: true, gainScale: 0.7 }); }
        render();
      };
      $('#btnSkip', bar).onclick = () => {
        if (!S.fight || S.fight.over) return;
        while (!S.fight.over) stepFight(S.fight);
        finishLiveFight();
      };
    }

    const canvas = el('canvas');
    canvas.id = 'battleCanvas';
    canvas.width = SOUTH_NORTH ? 720 : 880;
    canvas.height = SOUTH_NORTH ? 680 : 540;
    left.appendChild(bar);
    left.appendChild(canvas);

    if (isFight) {
      const logHead = el('div', 'sec-head mt-8', '<span class="sec-label" style="color:var(--brass-hi);">Combat Log</span>');
      const logBox = el('div', 'combat-log');
      logBox.id = 'combatLog';
      left.appendChild(logHead);
      left.appendChild(logBox);
    }

    // Right column: Inspector
    const right = el('aside', 'dark-panel');
    right.id = 'inspectorPane';
    right.innerHTML = renderInspectorHTML();

    layout.appendChild(left);
    layout.appendChild(right);
    app.appendChild(layout);

    bindCanvasEvents(canvas);
    if (!isFight) drawDeployCanvas();
    else { drawFightCanvas(0); syncCombatLog(); }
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
            <div class="stat-cell"><b>${e.atk.n}d${e.atk.x}${e.atk.flat ? '+' + e.atk.flat : ''}${e.atk.strikes > 1 ? ` ×${e.atk.strikes}` : ''}</b><span>${iv}s</span></div>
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
      const stList = [];
      if (u.st.marked) stList.push("Hunter's Mark");
      if (u.st.hexed) stList.push('Hex');
      if (u.st.burnT > 0) stList.push(`Burn ${u.st.burn}`);
      if (u.st.poison > 0) stList.push(`Poison ${u.st.poison}`);
      if (u.st.bleed > 0) stList.push(`Bleed ${u.st.bleed}`);
      if (u.st.necrosis > 0) stList.push(`Necrosis ${u.st.necrosis.toFixed(1)}s`);
      if (u.st.weaken > 0) stList.push(`Weakened ${u.st.weaken.toFixed(1)}s`);
      if (u.st.stun > 0) stList.push(`Stun ${u.st.stun.toFixed(1)}s`);
      if (u.st.root > 0) stList.push(`Restrained ${u.st.root.toFixed(1)}s`);
      if (u.st.slowT > 0) stList.push(`Slow ${Math.round(u.st.slow * 100)}%`);
      if (u.st.bond > 0) stList.push('Bonded');
      if (u.rage2 > 0) stList.push(`Rage ${u.rage2}`);
      if (u.ki > 0) stList.push(`Ki ${u.ki}`);
      if (u.sp > 0) stList.push(`SP ${u.sp}`);
      if (u.formHp > 0) stList.push(`Wild Shape ${Math.ceil(u.formHp)}`);
      if (u._devourStacks > 0) stList.push(`Devour Soul ×${u._devourStacks}`);
      const t3Boon = isHero && u.tier >= 3 && u.t3 && CLASS_BOONS[u.t3] ? CLASS_BOONS[u.t3] : null;
      const t4Boon = isHero && u.tier >= 4 && u.t4 && EPIC_BOONS[u.t4] ? EPIC_BOONS[u.t4] : null;

      return `
        <div class="sec-label" style="margin-bottom:8px;">Live Combatant</div>
        <div class="hero-card">
          <div class="hc-top">
            ${uSrc ? `<div class="portrait sm"><img src="${uSrc}" alt="" />${isHero ? `<span class="tier-pip">T${u.tier}</span>` : ''}</div>` : ''}
            <div class="hc-title">
              <div class="hc-name">${esc(u.name)}</div>
              <div class="small muted">${u.alive ? 'Alive' : 'Fallen'}${u.ward > 0 ? ` · Ward ${Math.ceil(u.ward)}` : ''}${u.formHp > 0 ? ` · Form ${Math.ceil(u.formHp)}` : ''}</div>
              ${(t3Boon || t4Boon) ? `<div class="row" style="gap:4px;">${t3Boon ? `<span class="hc-boon-tag t3">&#10022; ${esc(t3Boon.name)}</span>` : ''}${t4Boon ? `<span class="hc-boon-tag t4">&#9733; ${esc(t4Boon.name)}</span>` : ''}</div>` : ''}
            </div>
          </div>
          <div class="hc-stats">
            <div class="stat-cell"><b>${Math.max(0, Math.ceil(u.hp))}/${u.maxHp}</b><span>HP</span></div>
            <div class="stat-cell" ${tipAttr(`Armor Class: ${u.ac} (${resistPct(u.ac)}%)`, `Reduces incoming physical damage by ${resistPct(u.ac)}%.`)}><b>${u.ac}</b><span>AC (${resistPct(u.ac)}%)</span></div>
            <div class="stat-cell" ${tipAttr(`Spell Resistance: ${u.sr} (${resistPct(u.sr)}%)`, `Reduces incoming magic damage and control duration by ${resistPct(u.sr)}%.`)}><b>${u.sr}</b><span>SR (${resistPct(u.sr)}%)</span></div>
            <div class="stat-cell"><b>${Math.floor(u.charge)}/${u.maxCharge}</b><span>Charge</span></div>
          </div>
          <div class="hc-box">
            <b>Damage:</b> ${Math.round(u.stat.dmg)} (Ab: ${Math.round(u.stat.abDmg)})<br/>
            <b>Healing:</b> ${Math.round(u.stat.heal)} · <b>Ward:</b> ${Math.round(u.stat.ward)}<br/>
            <b>Taken:</b> ${Math.round(u.stat.taken)}
          </div>
          ${stList.length ? `<div class="hc-feat">${stList.map(s => annotateKw(s)).join(' · ')}</div>` : ''}
          ${isHero && HERO_CARDS[u.id] ? `<div class="small muted">${annotateKw(HERO_CARDS[u.id].ability)}</div>` : (!isHero && ENEMY_NOTES[u.id] ? `<div class="small muted">${annotateKw(ENEMY_NOTES[u.id])}</div>` : '')}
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
  const PAD_X = 28, PAD_Y = 26;
  function cellMetrics(canvas) {
    const cw = (canvas.width - PAD_X * 2) / COLS;
    const ch = (canvas.height - PAD_Y * 2) / ROWS;
    return { cw, ch, ox: PAD_X, oy: PAD_Y };
  }
  function cellCenter(canvas, gx, gy) {
    const m = cellMetrics(canvas);
    return { cx: m.ox + (gx + 0.5) * m.cw, cy: m.oy + (gy + 0.5) * m.ch };
  }
  function pointerToCell(canvas, e) {
    const rect = canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) * (canvas.width / rect.width);
    const py = (e.clientY - rect.top) * (canvas.height / rect.height);
    const m = cellMetrics(canvas);
    const gx = Math.floor((px - m.ox) / m.cw);
    const gy = Math.floor((py - m.oy) / m.ch);
    return inb(gx, gy) ? { x: gx, y: gy } : null;
  }

  function bindCanvasEvents(canvas) {
    canvas.onpointerdown = e => {
      const cell = pointerToCell(canvas, e);
      if (!cell) return;
      if (S.screen === 'deploy') {
        const enc = curEncOf(S.run);
        const heroAt = onBoard(S.run).find(r => r.pos && r.pos.x === cell.x && r.pos.y === cell.y);
        const enemyAt = enc.enemies.find(en => en.x === cell.x && en.y === cell.y);
        if (heroAt) {
          S.selectedDeployUid = heroAt.uid;
          S.draggingUid = heroAt.uid;
          S.inspectTarget = { kind: 'rec', data: heroAt };
          refreshInspector();
          drawDeployCanvas();
        } else if (enemyAt) {
          S.inspectTarget = { kind: 'enemy', data: enemyAt };
          refreshInspector();
          drawDeployCanvas();
        } else if (S.selectedDeployUid && curCellOpen(S.run, cell.x, cell.y)) {
          const rec = onBoard(S.run).find(r => r.uid === S.selectedDeployUid);
          if (rec) {
            rec.pos = { x: cell.x, y: cell.y };
            drawDeployCanvas();
          }
        }
      } else if (S.screen === 'fight' && S.fight) {
        const u = S.fight.units.find(o => o.alive && o.x === cell.x && o.y === cell.y);
        if (u) { S.inspectTarget = { kind: 'unit', data: u }; refreshInspector(); }
      }
    };

    canvas.onpointerup = e => {
      if (S.screen !== 'deploy' || !S.draggingUid) return;
      const cell = pointerToCell(canvas, e);
      const rec = onBoard(S.run).find(r => r.uid === S.draggingUid);
      S.draggingUid = null;
      if (!cell || !rec || !curCellOpen(S.run, cell.x, cell.y)) return;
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

  function drawBoardBase(ctx, canvas, enc, fireTiles, deployHighlight) {
    const m = cellMetrics(canvas);
    const a = curAct(S.run);
    const pal = a === 3
      ? { bg: '#160d0e', frame: 'rgba(232,96,68,0.48)', h1: '#2e1c1b', h2: '#251616', e1: '#281517', e2: '#201012', line: 'rgba(238,112,78,0.46)' }
      : a === 2
      ? { bg: '#11161c', frame: 'rgba(110,185,220,0.42)', h1: '#232b33', h2: '#1c232b', e1: '#1e212a', e2: '#171a22', line: 'rgba(122,198,236,0.42)' }
      : { bg: '#1b1610', frame: 'rgba(194,142,54,0.4)', h1: '#2d261c', h2: '#262018', e1: '#271e1a', e2: '#211915', line: 'rgba(223,168,71,0.42)' };

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle board frame
    ctx.strokeStyle = pal.frame;
    ctx.lineWidth = 2;
    ctx.strokeRect(m.ox - 2, m.oy - 2, COLS * m.cw + 4, ROWS * m.ch + 4);

    // Build terrain map
    const terr = {};
    for (const [k, tx, ty] of (enc.terrain || [])) terr[`${tx},${ty}`] = k;

    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const px = m.ox + x * m.cw;
        const py = m.oy + y * m.ch;
        const isHeroZone = SOUTH_NORTH ? (y >= 5) : (x <= 3);
        const alt = (x + y) % 2 === 0;
        ctx.fillStyle = isHeroZone
          ? (alt ? pal.h1 : pal.h2)
          : (alt ? pal.e1 : pal.e2);
        ctx.fillRect(px, py, m.cw, m.ch);

        if (deployHighlight && isHeroZone) {
          ctx.fillStyle = 'rgba(194, 142, 54, 0.07)';
          ctx.fillRect(px + 1, py + 1, m.cw - 2, m.ch - 2);
        }

        ctx.strokeStyle = 'rgba(255, 232, 185, 0.08)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px, py, m.cw, m.ch);

        const tk = terr[`${x},${y}`];
        if (tk) drawTerrainTile(ctx, tk, px, py, m.cw, m.ch);

        if (fireTiles && fireTiles[y * COLS + x]) {
          ctx.fillStyle = 'rgba(235, 95, 25, 0.34)';
          ctx.fillRect(px + 3, py + 3, m.cw - 6, m.ch - 6);
          ctx.strokeStyle = 'rgba(255, 175, 65, 0.7)';
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 4, py + 4, m.cw - 8, m.ch - 8);
        }
      }
    }

    // Dividing line between hero deployment zone and enemy territory
    ctx.strokeStyle = pal.line;
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2;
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

    // Zone headers
    ctx.fillStyle = 'rgba(239, 229, 209, 0.52)';
    ctx.font = '700 11px sans-serif';
    ctx.textAlign = 'center';
    if (SOUTH_NORTH) {
      ctx.fillText('ENEMIES (NORTH · ROWS 1–5)', m.ox + (COLS * m.cw) / 2, m.oy - 8);
      ctx.fillText('HERO DEPLOYMENT (SOUTH · ROWS 6–8)', m.ox + (COLS * m.cw) / 2, m.oy + ROWS * m.ch + 17);
    } else {
      ctx.fillText('HERO DEPLOYMENT (COLS 1-4)', m.ox + 2 * m.cw, m.oy - 8);
      ctx.fillText('ENEMIES (COLS 5-8)', m.ox + 6 * m.cw, m.oy - 8);
    }
  }

  function drawTerrainTile(ctx, kind, px, py, cw, ch) {
    ctx.save();
    if (kind === 'rock' || kind === 'wall' || kind === 'gate') {
      ctx.fillStyle = kind === 'wall' ? '#4a433a' : '#574c40';
      ctx.fillRect(px + 5, py + 5, cw - 10, ch - 10);
      ctx.strokeStyle = '#756859';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 5, py + 5, cw - 10, ch - 10);
      ctx.fillStyle = '#c8baa4';
      ctx.font = '700 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(kind === 'rock' ? 'PILLAR' : kind.toUpperCase(), px + cw / 2, py + ch / 2 + 4);
    } else if (kind === 'water') {
      ctx.fillStyle = '#1d4459';
      ctx.fillRect(px + 2, py + 2, cw - 4, ch - 4);
      ctx.strokeStyle = 'rgba(130, 205, 238, 0.45)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 3; i++) {
        const wy = py + ch * (0.28 + i * 0.22);
        ctx.beginPath();
        ctx.moveTo(px + 9, wy);
        ctx.quadraticCurveTo(px + cw * 0.35, wy - 4, px + cw * 0.5, wy);
        ctx.quadraticCurveTo(px + cw * 0.65, wy + 4, px + cw - 9, wy);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(186, 230, 250, 0.8)';
      ctx.font = '700 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WATER', px + cw / 2, py + ch - 7);
    } else if (kind === 'steam') {
      const cx = px + cw / 2, cy = py + ch / 2;
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, cw * 0.48);
      g.addColorStop(0, 'rgba(210, 245, 255, 0.65)');
      g.addColorStop(0.55, 'rgba(92, 180, 205, 0.32)');
      g.addColorStop(1, 'rgba(28, 56, 70, 0.12)');
      ctx.fillStyle = g;
      ctx.fillRect(px + 2, py + 2, cw - 4, ch - 4);
      ctx.strokeStyle = 'rgba(162, 228, 246, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 4, py + 4, cw - 8, ch - 8);
      ctx.fillStyle = '#d8f6ff';
      ctx.font = '800 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('STEAM 3/s', cx, py + ch - 7);
    } else if (kind === 'lava') {
      const cx = px + cw / 2, cy = py + ch / 2;
      const g = ctx.createRadialGradient(cx, cy, 5, cx, cy, cw * 0.5);
      g.addColorStop(0, '#ffe066');
      g.addColorStop(0.45, '#e8581a');
      g.addColorStop(1, '#5c140a');
      ctx.fillStyle = g;
      ctx.fillRect(px + 2, py + 2, cw - 4, ch - 4);
      ctx.strokeStyle = 'rgba(255, 194, 72, 0.78)';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(px + 3, py + 3, cw - 6, ch - 6);
      ctx.fillStyle = '#fff3cc';
      ctx.font = '800 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('LAVA 4/s', cx, py + ch - 7);
    } else if (kind === 'crates') {
      ctx.fillStyle = '#69492a';
      ctx.fillRect(px + 8, py + 8, cw - 16, ch - 16);
      ctx.strokeStyle = '#a67b4b';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(px + 8, py + 8, cw - 16, ch - 16);
      ctx.beginPath();
      ctx.moveTo(px + 8, py + 8); ctx.lineTo(px + cw - 8, py + ch - 8);
      ctx.moveTo(px + cw - 8, py + 8); ctx.lineTo(px + 8, py + ch - 8);
      ctx.stroke();
      ctx.fillStyle = '#f2d9b1';
      ctx.font = '700 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CRATE', px + cw / 2, py + ch / 2 + 3);
    } else if (kind === 'chasm') {
      ctx.fillStyle = '#090705';
      ctx.fillRect(px + 2, py + 2, cw - 4, ch - 4);
      ctx.strokeStyle = '#40342a';
      ctx.strokeRect(px + 4, py + 4, cw - 8, ch - 8);
      ctx.fillStyle = '#6e5e4e';
      ctx.font = '700 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CHASM', px + cw / 2, py + ch / 2 + 4);
    } else if (kind === 'forge') {
      const g = ctx.createRadialGradient(px + cw / 2, py + ch / 2, 6, px + cw / 2, py + ch / 2, cw * 0.45);
      g.addColorStop(0, '#ffae42');
      g.addColorStop(0.5, '#b8421b');
      g.addColorStop(1, '#3b2419');
      ctx.fillStyle = g;
      ctx.fillRect(px + 4, py + 4, cw - 8, ch - 8);
      ctx.fillStyle = '#fff0cc';
      ctx.font = '700 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FORGE', px + cw / 2, py + ch / 2 + 4);
    } else if (kind === 'web') {
      ctx.strokeStyle = 'rgba(230, 232, 240, 0.42)';
      ctx.lineWidth = 1.2;
      const cx = px + cw / 2, cy = py + ch / 2, r = Math.min(cw, ch) * 0.42;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.8, 0, Math.PI * 2); ctx.stroke();
    } else if (kind === 'tower') {
      ctx.fillStyle = 'rgba(85, 130, 175, 0.25)';
      ctx.fillRect(px + 4, py + 4, cw - 8, ch - 8);
      ctx.strokeStyle = '#6da6d8';
      ctx.strokeRect(px + 4, py + 4, cw - 8, ch - 8);
      ctx.fillStyle = '#b9dcfa';
      ctx.font = '700 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TOWER +1R', px + cw / 2, py + ch / 2 + 4);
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
    const { cx, cy: rawCy, r, side, id, name, tier, hp, maxHp, ward, formHp, charge, maxCharge, selected, unit, flash, castGlow } = opts;
    const isAir = !!(unit && unit.st && unit.st.airborne > 0);
    const cy = isAir ? rawCy - r * 0.55 : rawCy;
    ctx.save();
    if (unit && unit.st && unit.st.stealth > 0) ctx.globalAlpha = 0.52;
    if (unit && unit.summon) ctx.globalAlpha = 0.85;

    // Ground shadow when airborne (e.g. Falcorn dive)
    if (isAir) {
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(cx, rawCy + r * 0.45, r * 0.75, r * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Selection halo
    if (selected) {
      ctx.beginPath();
      ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
      ctx.strokeStyle = '#f5cb69';
      ctx.lineWidth = 3;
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
      if (tier >= 4) {
        ctx.beginPath();
        ctx.arc(cx, cy, r + 3.5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 223, 107, 0.55)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#241c14';
      ctx.fill();
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
        ctx.clip();
        drawTokenPortrait(ctx, img, hKey, cx, cy, r);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = tier >= 4 ? '#ffdf6b'
        : tier === 3 ? '#b978ff'
        : tier === 2 ? '#f2c155'
        : (unit && unit.summon ? '#80c8e8' : '#b89456');
      ctx.lineWidth = tier >= 4 ? 4 : tier >= 2 ? 3.5 : 2.5;
      ctx.stroke();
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
        ctx.lineWidth = def.rank === 'Boss' ? 3.5 : 2.8;
        ctx.stroke();
      } else {
        drawEnemyEmblem(ctx, id, cx, cy, r, def.rank);
      }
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

    // Bars below token
    const bw = r * 2.15, bx = cx - bw / 2, by = cy + r + 4;
    ctx.fillStyle = '#0e0b08';
    ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
    const hpFrac = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    ctx.fillStyle = side === 'H' ? '#3cb36d' : '#cc4135';
    ctx.fillRect(bx, by, bw * hpFrac, 5);

    if (ward > 0) {
      const wFrac = Math.min(1, ward / Math.max(1, maxHp));
      ctx.fillStyle = '#4ec7f2';
      ctx.fillRect(bx, by, bw * wFrac, 2.5);
    }
    if (formHp > 0) {
      const fFrac = Math.min(1, formHp / Math.max(1, maxHp));
      ctx.fillStyle = '#9be356';
      ctx.fillRect(bx, by - 3, bw * fFrac, 2.5);
    }

    // Charge bar
    if (maxCharge > 0 && charge !== undefined) {
      ctx.fillStyle = '#14100c';
      ctx.fillRect(bx, by + 6, bw, 3);
      ctx.fillStyle = '#e8ad38';
      ctx.fillRect(bx, by + 6, bw * Math.max(0, Math.min(1, charge / maxCharge)), 3);
    }

    // Name tag above token
    ctx.font = '700 10.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = tier >= 4 ? '#ffe484' : tier === 3 ? '#e4c2ff' : '#f5ead6';
    const shortName = name.length > 12 ? name.split(' ')[0] : name;
    const stars = tier >= 4 ? ' ★★★' : tier === 3 ? ' ★★' : tier === 2 ? ' ★' : '';
    ctx.fillText(shortName + stars, cx, cy - r - 4);

    // Status badges (compact top-right pips)
    if (unit && unit.st) {
      const badges = [];
      if (unit.st.necrosis > 0) badges.push(['N', '#9c5ad8']);
      if (unit.st.marked) badges.push(['M', '#3fb86c']);
      if (unit.st.hexed) badges.push(['H', '#a85cc8']);
      if (unit.st.burnT > 0) badges.push(['🔥', '#e86828']);
      if (unit.st.poison > 0) badges.push([`P${unit.st.poison}`, '#6eb838']);
      if (unit.st.bleed > 0) badges.push([`Bl${unit.st.bleed}`, '#d94545']);
      if (unit.st.stun > 0) badges.push(['⚡', '#ffd54f']);
      if (unit.st.root > 0) badges.push(['R', '#9e8b6b']);
      if (unit.st.weaken > 0) badges.push(['W', '#8a8298']);
      if (unit.st.bond > 0) badges.push(['B', '#68c2e8']);
      if (unit.rage2 > 0) badges.push([`R${unit.rage2}`, '#e04838']);
      if (unit._devourStacks > 0) badges.push([`D${unit._devourStacks}`, '#d48cff']);
      if (unit.st.dark > 0) badges.push(['🌑', '#555']);
      badges.slice(0, 3).forEach(([txt, col], idx) => {
        const px = cx + r - 2, py = cy - r + 8 + idx * 12;
        ctx.fillStyle = col;
        ctx.fillRect(px - 8, py - 6, 18, 11);
        ctx.fillStyle = '#111';
        ctx.font = '800 9px sans-serif';
        ctx.fillText(txt, px + 1, py + 3);
      });
    }
    ctx.restore();
  }

  function drawDeployCanvas() {
    const canvas = $('#battleCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const enc = curEncOf(S.run);
    drawBoardBase(ctx, canvas, enc, null, true);

    const m = cellMetrics(canvas);
    const r = Math.min(m.cw, m.ch) * 0.34;

    // Range preview for selected hero
    const sel = onBoard(S.run).find(x => x.uid === S.selectedDeployUid);
    if (sel && sel.pos) {
      const def = HEROES[sel.id];
      const rng = def.range;
      ctx.save();
      ctx.fillStyle = 'rgba(92, 184, 130, 0.12)';
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          if (Math.max(Math.abs(x - sel.pos.x), Math.abs(y - sel.pos.y)) <= rng) {
            ctx.fillRect(m.ox + x * m.cw + 2, m.oy + y * m.ch + 2, m.cw - 4, m.ch - 4);
          }
        }
      }
      ctx.restore();
    }

    for (const rec of onBoard(S.run)) {
      if (!rec.pos) continue;
      const st = previewStats(rec);
      const { cx, cy } = cellCenter(canvas, rec.pos.x, rec.pos.y);
      drawUnitToken(ctx, {
        cx, cy, r, side: 'H', id: rec.id, name: HEROES[rec.id].name,
        tier: rec.tier, hp: st.hp, maxHp: st.hp, ward: 0, formHp: 0,
        charge: st.sc, maxCharge: st.maxCharge, selected: rec.uid === S.selectedDeployUid,
      });
    }

    for (const en of enc.enemies) {
      const e = ENEMIES[en.id];
      const hp = Math.round(e.hp);
      const { cx, cy } = cellCenter(canvas, en.x, en.y);
      drawUnitToken(ctx, {
        cx, cy, r, side: 'E', id: en.id, name: e.name, tier: 1,
        hp, maxHp: hp, ward: 0, formHp: 0, charge: 0, maxCharge: 100, selected: false,
      });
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
      if (S.fight.over) {
        finishLiveFight();
        return;
      }
    }

    drawFightCanvas(dtReal);
    const clk = $('#fightClock');
    if (clk) clk.textContent = `${S.fight.t.toFixed(1)}s`;
    refreshInspector();
    S.rafId = requestAnimationFrame(fightLoop);
  }

  function ingestFightEvents() {
    const F = S.fight;
    const fxMgr = S.combatFx;
    while (S.evCursor < F.ev.length) {
      const e = F.ev[S.evCursor++];
      if (e.k === 'hit' && e.t) {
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
          } else if (!e.ability && fxMgr) {
            // On-hit / mark / passive proc
            fxMgr.burstParticles(e.t.x, e.t.y, e.type === 'radiant' ? '#ffe27a' : '#7ce8ff', '#ffffff', 5, 1.3, 0.3, 'diamond');
          }
          if (vs && e.attack) {
            const dx = Math.sign(e.t.x - e.s.x), dy = Math.sign(e.t.y - e.s.y);
            vs.lx = dx * lunge; vs.ly = dy * lunge;
          }
        }
        const dmgCol = e.crit ? '#ffe066' : e.dot === 'burn' ? '#ff9c4a' : e.dot === 'poison' ? '#9be858' : e.dot === 'bleed' ? '#ff6464' : e.type === 'radiant' ? '#fff098' : e.type === 'magic' ? '#a6dcff' : '#ffebe0';
        S.floaters.push({ x: e.t.x, y: e.t.y, text: `${e.crit ? '★' : ''}-${Math.round(e.v)}`, color: dmgCol, t: 0, dur: e.crit ? 1.0 : 0.82, big: !!e.crit });
      } else if (e.k === 'pulse' && e.u) {
        if (fxMgr) fxMgr.spawnAttack(e.u, { x: e.u.x, y: e.u.y - 1 }, {});
      } else if (e.k === 'heal' && e.t) {
        if (fxMgr) fxMgr.spawnHeal(e.s, e.t);
        S.floaters.push({ x: e.t.x, y: e.t.y, text: `+${Math.round(e.v)}`, color: '#6df09b', t: 0, dur: 0.85 });
      } else if (e.k === 'ward' && e.t) {
        if (fxMgr) fxMgr.spawnWard(e.s, e.t);
        S.floaters.push({ x: e.t.x, y: e.t.y, text: `🛡${Math.round(e.v)}`, color: '#6cd8ff', t: 0, dur: 0.85 });
      } else if ((e.k === 'dodge' || e.k === 'evade') && e.t) {
        if (fxMgr) fxMgr.spawnDodge(e.t);
        S.floaters.push({ x: e.t.x, y: e.t.y, text: e.k === 'dodge' ? 'DODGE' : 'EVADE', color: '#c4dcff', t: 0, dur: 0.75 });
      } else if (e.k === 'd20' && e.u) {
        const col = e.nat === 20 ? '#ffe066' : e.nat === 1 ? '#ff6b6b' : '#e0d6c2';
        const lbl = e.nat === 20 ? 'NAT 20!' : e.nat === 1 ? 'FIZZLE!' : `d20:${e.nat}`;
        S.floaters.push({ x: e.u.x, y: e.u.y - 0.35, text: lbl, color: col, t: 0, dur: 1.05, big: e.nat === 20 || e.nat === 1 });
        if (e.fizzle && fxMgr) fxMgr.spawnFizzle(e.u);
        F.log.push(`[${(e.t0 || F.t).toFixed(1)}s] ${e.u.name} casts (${lbl}).`);
      } else if (e.k === 'cast' && e.u) {
        const vu = S.visUnits.get(e.u.fid);
        if (vu) vu.castGlow = 1.0;
        const ab = fxMgr ? fxMgr.spawnAbility(e.u, e.target, { nat: e.nat, crit: e.crit }) : null;
        if (ab && ab.label && e.u.side === 'H') {
          S.floaters.push({ x: e.u.x, y: e.u.y - 0.65, text: ab.label, color: ab.col || '#ffe088', t: 0, dur: 0.95, big: true });
        }
      } else if (e.k === 'summon' && e.t) {
        if (fxMgr) fxMgr.spawnSummon(e.s, e.t);
      } else if (e.k === 'steal' && e.t) {
        if (fxMgr) fxMgr.spawnSteal(e.s, e.t, e.ally);
      } else if (e.k === 'die' && e.t) {
        if (fxMgr) fxMgr.spawnDeath(e.t);
      }
    }
    while (S.fxCursor < F.fx.length) {
      const f = F.fx[S.fxCursor++];
      S.floaters.push({ x: f.x, y: f.y - 0.2, text: f.text, color: f.color || '#ffe399', t: 0, dur: 1.0, big: f.big });
    }
    syncCombatLog();
  }

  function syncCombatLog() {
    const box = $('#combatLog');
    if (!box || !S.fight) return;
    const lines = S.fight.log.length ? S.fight.log.slice(-40) : [`[0.0s] ${S.fight.enc.name} begins!`];
    if (box.childElementCount !== lines.length || (lines.length === 1 && box.textContent !== lines[0])) {
      box.innerHTML = lines.map(l => `<div>${esc(l)}</div>`).join('');
      box.scrollTop = box.scrollHeight;
    }
  }

  function drawFightCanvas(dtReal) {
    const canvas = $('#battleCanvas');
    if (!canvas || !S.fight) return;
    const ctx = canvas.getContext('2d');
    const F = S.fight;
    const fxMgr = S.combatFx;
    if (fxMgr && !S.paused) fxMgr.step(dtReal);

    ctx.save();
    if (fxMgr && fxMgr.shake > 0.2 && !S.paused) {
      ctx.translate((Math.random() - 0.5) * fxMgr.shake, (Math.random() - 0.5) * fxMgr.shake);
    }

    drawBoardBase(ctx, canvas, F.enc, F.fireTiles, false);

    const m = cellMetrics(canvas);
    const cellSize = Math.min(m.cw, m.ch);
    const r = cellSize * 0.34;
    const lerpK = Math.min(1, dtReal * 14);
    const cc = (gx, gy) => cellCenter(canvas, gx, gy);

    // Persistent state-driven ground zones & tethers (Cloud of Daggers, Mushroom Pods, Fire Tiles, Bond/Taunt tethers, Bees, Auras)
    if (window.BB_PersistentFX) window.BB_PersistentFX.drawGround(ctx, F, cc, cellSize, F.t);

    // One-shot ground-layer ability VFX (beneath tokens)
    if (fxMgr) fxMgr.drawLayer(ctx, 'ground', cc, cellSize);

    // Draw units + persistent state-driven unit auras/statuses
    for (const u of F.units) {
      if (!u.alive) continue;
      let v = S.visUnits.get(u.fid);
      if (!v) { v = { x: u.x, y: u.y, lx: 0, ly: 0, flash: 0, castGlow: 0, prevWard: u.ward || 0 }; S.visUnits.set(u.fid, v); }
      if (v.prevWard > 0 && (u.ward || 0) <= 0 && fxMgr) fxMgr.spawnWardBreak(u);
      v.prevWard = u.ward || 0;
      v.x += (u.x - v.x) * lerpK;
      v.y += (u.y - v.y) * lerpK;
      v.lx *= Math.max(0, 1 - dtReal * 13);
      v.ly *= Math.max(0, 1 - dtReal * 13);
      v.flash = Math.max(0, (v.flash || 0) - dtReal * 5.2);
      v.castGlow = Math.max(0, (v.castGlow || 0) - dtReal * 2.2);

      const bob = Math.sin(F.t * 4.2 + u.fid * 1.7) * 1.4;
      const { cx, cy } = cc(v.x, v.y);
      const tx = cx + v.lx, ty = cy + v.ly + bob;
      drawUnitToken(ctx, {
        cx: tx, cy: ty, r, side: u.side, id: u.id, name: u.name,
        tier: u.tier, hp: u.hp, maxHp: u.maxHp, ward: u.ward, formHp: u.formHp || 0,
        charge: u.charge, maxCharge: u.maxCharge,
        selected: S.inspectTarget && S.inspectTarget.kind === 'unit' && S.inspectTarget.data === u,
        unit: u, flash: v.flash, castGlow: v.castGlow,
      });
      if (window.BB_PersistentFX) window.BB_PersistentFX.drawUnit(ctx, u, tx, ty, r, F.t);
    }

    // Air-layer projectiles, slashes, beams & faceted particles (above tokens)
    if (fxMgr) fxMgr.drawLayer(ctx, 'air', cc, cellSize);

    // Floating numbers & ability callouts
    for (let i = S.floaters.length - 1; i >= 0; i--) {
      const fl = S.floaters[i];
      fl.t += dtReal;
      if (fl.t >= fl.dur) { S.floaters.splice(i, 1); continue; }
      const p = fl.t / fl.dur;
      const c = cc(fl.x, fl.y);
      ctx.save();
      ctx.globalAlpha = 1 - p * p;
      ctx.font = `800 ${fl.big ? 14.5 : 12.5}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000';
      ctx.fillText(fl.text, c.cx + 1, c.cy - r * 0.5 - p * 34 + 1);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, c.cx, c.cy - r * 0.5 - p * 34);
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
    const trainPts = a === 3 ? (ACT3_CFG.economy.trainingPts || 4) : a === 2 ? (ACT2_CFG.economy.trainingPts || 3) : ECON.trainingPts;
    const freeDesc = a === 3 ? 'Receive a random Epic or Legendary item into your stash.'
      : a === 2 ? 'Receive a random Rare or Epic relic into your stash.'
      : 'Receive a random Uncommon item into your stash.';

    panel.innerHTML = `
      <div class="sec-label">Act ${a}: ${esc(ACT_META[a].name)}</div>
      <h2 class="serif mt-8" style="font-size:22px;">Aftermath — Choose a Reward</h2>
      <p class="small muted">Pick one card before visiting the next Camp Shop.</p>
      <div class="choice-grid" id="choiceGrid"></div>
    `;
    const CHOICE_NPC_ART = {
      multiclass: 'npc_trainer',
      training: 'npc_trainer',
      recruit: 'npc_toblen',
      bargain_elite: 'npc_peddler',
      bargain_more: 'npc_peddler',
      freeitem: 'npc_peddler',
      purse: 'npc_peddler',
      homebrew: 'npc_trainer',
      devils_bargain: 'npc_peddler',
    };
    const grid = $('#choiceGrid', panel);
    for (const c of S.choices) {
      const meta = CHOICE_META[c.id] || { icon: '★', desc: '' };
      let desc = meta.desc;
      if (c.id === 'purse') desc = `Immediately pocket +${purseAmt} gold for the next Camp Shop.`;
      else if (c.id === 'training') desc = `Permanently grant one hero +${trainPts} to their key stat.`;
      else if (c.id === 'freeitem') desc = freeDesc;
      const artKey = CHOICE_NPC_ART[c.id];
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
    const a = curAct(run);
    wipeTo(`Act ${a} Shop`, `Prepare for Fight ${run.fight + 1} of 6`, () => {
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
        img: npcArtSrc('npc_peddler'),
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
        img: npcArtSrc('npc_peddler'),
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
        img: npcArtSrc('npc_peddler'),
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
          img: npcArtSrc('npc_trainer'),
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
    const trainerSrc = npcArtSrc('npc_trainer');
    const trainerBanner = (title, note) => trainerSrc
      ? `<div class="npc-banner"><img src="${trainerSrc}" alt="Class Trainer" /><div><h2 class="serif" style="margin:0;">${title}</h2>${note ? `<p class="small muted" style="margin:4px 0 0;">${note}</p>` : ''}</div></div>`
      : `<h2 class="serif">${title}</h2>${note ? `<p class="small muted mt-8">${note}</p>` : ''}`;
    if (sub.kind === 'training') {
      const pts = a === 3 ? (ACT3_CFG.economy.trainingPts || 4) : a === 2 ? (ACT2_CFG.economy.trainingPts || 3) : ECON.trainingPts;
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
        ${trainerBanner('Homebrew Rule — Pick 1 of 3', barFull ? `Your 4 slots are full — picking a rule lets you sell & replace an active one, or take +${altGold}g instead.` : 'Adopt a permanent party-wide Homebrew Rule into your top bar for free.')}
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
            html: `${annotateKw(hb.text)}<br/><span class="small muted">Active in your top Homebrew bar!</span>`,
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
          <p class="small muted mt-8">Walk away from the cambion's contract and pocket +${vaultGold}g in infernal coin.</p>
        </div>
        <span class="btn vellum-btn sm">Take +${vaultGold}g</span>
      `;
      o3.onclick = () => {
        run.gold += vaultGold;
        S.choiceSub = null;
        showEventPopup({
          img: npcArtSrc('npc_peddler'),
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
        const c = el('div', heroCardClass(1));
        c.innerHTML = heroCardHTML(id, { compact: true }) + `<div class="hc-actions"><button class="btn primary sm" style="width:100%;" data-pick>Recruit ${esc(HEROES[id].name)}</button></div>`;
        $('[data-pick]', c).onclick = () => {
          const rec = { uid: run.uid++, id, tier: 1, copies: 1, items: [], t2: null, t3: null, t4: null, mc: null, train: {}, pos: null, spent: 0 };
          run.roster.push(rec);
          curAutoPlace(run, rec, false);
          S.choiceSub = null;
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
    const a = curAct(run);
    const meta = ACT_META[a];
    const maxTier = a === 1 ? 2 : a === 2 ? 3 : 4;
    const wardDice = a === 3 ? '8d10' : a === 2 ? '6d10' : '4d10';
    const piggySeed = a === 3 ? 20 : a === 2 ? 15 : 0;
    const bossBrief = a === 3
      ? 'Ahead waits Orcus, Prince of Undeath (Wand of Orcus AoE + Necrosis + Risen Thralls, enraged double-raise at 50% HP) alongside Erinyes, Horned Devil & Ice Devil on lava-lined obsidian.'
      : a === 2
      ? 'Ahead waits Blackrazor, the Soul-Devouring Champion (Soul Cleave + Necrosis + Devour Soul scaling on every kill, half-HP Ward + Enrage) guarded by Ctenmiir & Shadow Assassins.'
      : 'Ahead waits Nezznar (Web every 6s on 3 heroes, Darkness at 50% HP) + 3 Giant Spiders on webbed ground.';

    const panel = el('section', 'vellum-panel');
    panel.style.maxWidth = '920px';
    panel.style.margin = '12px auto';
    const promotable = run.roster.filter(r => r.tier < maxTier);
    const campSrc = npcArtSrc('event_campfire');

    panel.innerHTML = `
      <div class="sec-label">Campfire Before the Act ${a} Boss</div>
      <h2 class="serif mt-8" style="font-size:24px;">Rest Before ${esc(meta.bossName)}</h2>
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
        <p class="small muted mt-8">Promote any hero below Tier ${maxTier} by +1 Tier and immediately pick their ${a === 3 ? 'Path / Class Boon / Epic Boon' : a === 2 ? 'Path or Class Boon' : 'Tier 2 Path'}.</p>
      </div>
      <div class="row" id="campRankBtns"></div>
    `;
    const rb = $('#campRankBtns', c1);
    if (!promotable.length) {
      rb.innerHTML = `<span class="small muted">All heroes are already Tier ${maxTier}.</span>`;
    } else {
      for (const rec of promotable) {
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
        <p class="small muted mt-8">Every hero begins the boss fight against ${esc(meta.bossName)} with a ${wardDice} + CON Ward.</p>
      </div>
      <span class="btn primary sm">Bless Party</span>
    `;
    c2.onclick = () => {
      run.campWard = true;
      showEventPopup({
        svg: itemIconSVG('shield', 'Rare', 52),
        eyebrow: 'Campfire Blessing',
        title: 'Campfire Ward Bestowed!',
        body: `Every hero will begin the boss battle against ${meta.bossName} with a ${wardDice} + CON Ward.`,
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
          body: `Your Piggy Bank is whole again${piggySeed ? ` with ${run.piggy.amt}g inside` : ''}, restoring your free-loss safety net before ${meta.bossName}.`,
          tone: 'emerald',
          cta: 'Final Shop',
          onClose: () => wipeToShop(run),
        });
      };
    }
    g.appendChild(c3);

    app.appendChild(panel);
  }

  // ---------------- End Screen ----------------
  function renderEndScreen(app) {
    const run = S.run;
    const a = curAct(run);
    const enc = curEncOf(run);
    const won = S.screen === 'victory';
    const hbs = run.homebrews || [];
    const panel = el('section', 'vellum-panel');
    panel.style.maxWidth = '960px';
    panel.style.margin = '16px auto';
    panel.style.textAlign = 'center';
    panel.innerHTML = `
      <div class="sec-label">${won ? 'All 3 Acts Conquered — Campaign Complete!' : `Run Ended in Act ${a} (${esc(ACT_META[a].name)})`}</div>
      <h2 class="serif mt-8" style="font-size:30px;color:${won ? 'var(--emerald)' : 'var(--crimson)'};">
        ${won ? 'Orcus, Prince of Undeath Falls!' : `Defeated in Act ${a}, Fight ${run.fight + 1}: ${esc(enc ? enc.name : '')}`}
      </h2>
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
      const goldLine = win
        ? `+${res.gold}g win · +${res.interest}g interest${res.combatGold ? ` · +${res.combatGold}g combat drops` : ''}${res.piggy ? ` · +${res.piggy}g piggy` : ''}`
        : (res.freeLoss ? `Piggy Bank broke! Paid out +${res.piggyPayout}g — retry after shopping.` : 'Second loss — your run has ended.');

      box.innerHTML = `
        <div class="row between">
          <div>
            <div class="sec-label">Act ${res.act || curAct(S.run)} · Fight ${res.fight + 1} Complete · ${res.t.toFixed(1)}s</div>
            <h2 class="serif" style="font-size:24px;color:${win ? 'var(--emerald)' : 'var(--crimson)'};">${win ? 'Victory!' : (res.freeLoss ? 'Defeat — Piggy Bank Saved You!' : 'Defeat')}</h2>
          </div>
          <span class="pill gold" style="background:#261e14;">${esc(goldLine)}</span>
        </div>
        <div class="mt-12">
          ${res.heroes.map(h => `
            <div class="autopsy-row">
              <div><b>${esc(h.name)}</b><div class="small muted">${h.alive ? `${Math.ceil(h.hp)}/${h.maxHp} HP` : `Fell to ${esc(h.killedBy || '?')}`}</div></div>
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
        <div class="row mt-12" style="justify-content:flex-end;">
          <button class="btn primary lg" id="btnContinue">Continue &rarr;</button>
        </div>
      `;
      $('#btnContinue', box).onclick = proceedAfterAutopsy;
    } else if (m.kind === 'hero') {
      const mTier = m.rec ? m.rec.tier : 1;
      const cls = HEROES[m.id].cls;
      const clsBoons = CLASS_BOONS_BY_CLS[cls] || [];
      box.innerHTML = `
        <div class="${heroCardClass(mTier)}">${heroCardHTML(m.id, { rec: m.rec })}</div>
        <div class="sec-label mt-12">Tier 2 Specialization Paths</div>
        <div class="choice-grid">
          ${(HERO_CARDS[m.id].paths || []).map((p, i) => `
            <div class="item-card">
              <div class="rar-pill rar-${i === 0 ? 'Rare' : 'Epic'}">Path ${i === 0 ? 'A' : 'B'}</div>
              <div class="serif mt-8" style="font-weight:700;">${esc(p.name)}</div>
              <div class="small muted mt-8">${annotateKw(p.text)}</div>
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
                <div class="small muted mt-8">${annotateKw(b.text)}</div>
              </div>
            `).join('')}
          </div>
        ` : ''}
        <div class="row mt-12" style="justify-content:flex-end;"><button class="btn vellum-btn" id="btnCloseM">Close</button></div>
      `;
      $('#btnCloseM', box).onclick = () => { S.modal = null; render(); };
      bg.onclick = e => { if (e.target === bg) { S.modal = null; render(); } };
    } else if (m.kind === 'rules') {
      box.innerHTML = `
        <h2 class="serif">Basements &amp; Basilisks v0.25 — 3-Act Campaign Rules</h2>
        <ul class="small" style="line-height:1.55;padding-left:18px;">
          <li><b>3-Act Straight-Line Campaign:</b> Each Act runs 5 procedural fights (with Aftermath choices after Fights 1–4) &rarr; Campfire &rarr; Gate Boss. <b>Act 1:</b> Lost Mine of Phandelver (<i>Nezznar</i>) &rarr; <b>Act 2:</b> White Plume Mountain (<i>Blackrazor</i>) &rarr; <b>Act 3:</b> The Hells (<i>Orcus</i>).</li>
          <li><b>Gold-Dependent Rousing Halls:</b> After defeating Nezznar or Blackrazor, carry your gold into the Rousing Hall to unlock permanent party slots (<b>4th Slot = 55g</b> before Act 2; <b>5th Slot = 75g</b> before Act 3), buy Epic/Legendary relics, adopt Homebrew Rules, or draft higher-tier veterans.</li>
          <li><b>Hero Tiers &amp; Boons:</b> Match same-tier copies in the shop to ascend: <b>T1 &rarr; T2</b> (15g copy) picks <b>Path A/B</b>; <b>T2 &rarr; T3</b> (25g copy, Act 2+) picks 1 of 3 <b>Class Boons</b>; <b>T3 &rarr; T4</b> (35g copy, Act 3) picks 1 of 3 universal <b>Epic Boons</b>.</li>
          <li><b>Homebrew Rules (4 Slots Max):</b> Party-wide rules displayed in the top bar (Uncommon 10g · Rare 18g · Epic 28g). Sell any rule between fights (66% refund, or 85% with <i>Guild Discount</i>) to pivot your build.</li>
          <li><b>Terrain &amp; Hazards:</b> Deploy South (rows 6–8) vs Enemies North. Walls, Pillars, and Spell Forges block movement &amp; LOS; Water, Chasms, and Crates block movement only. Watchtowers grant +1 range; Webs Restrain; <b>Steam Vents</b> (Act 2) deal 3 magic/s; <b>Lava Vents</b> (Act 3) deal 4 fire/s + Burn.</li>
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
      addHomebrew(S.run, 'hb_vanguard_line', 18);
      addHomebrew(S.run, 'hb_tempo_surge', 18);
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

