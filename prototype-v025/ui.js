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
    delayedEvs: [],
    deathAnims: [],
    shopTab: 'inn',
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
  const RAR_COL = { Uncommon: '#4cc47c', Rare: '#54a6f5', Epic: '#b978ff' };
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

  // ---------------- Economy UI helpers (kept outside run.js so testbench stays untouched) ----------------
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
    const refund = Math.max(1, Math.floor((ir.paid || it.price) * ECON.sellBack));
    S.run.gold += refund;
    S.selectedStashIdx = -1;
    toast(`Sold ${it.name} for +${refund}g`);
    render();
  }
  function sellHeroRec(rec) {
    if (S.run.roster.length <= 1) return toast('Cannot sell your last hero!');
    const idx = S.run.roster.indexOf(rec);
    if (idx < 0) return;
    for (const ir of rec.items) S.run.stash.push(ir);
    S.run.roster.splice(idx, 1);
    const baseSpent = rec.spent || heroCost(rec.tier);
    const refund = Math.max(1, Math.floor(baseSpent * ECON.sellBack));
    S.run.gold += refund;
    if (onBoard(S.run).length === 0 && S.run.roster.length > 0) autoPlace(S.run, S.run.roster[0], false);
    toast(`Sold ${HEROES[rec.id].name} for +${refund}g`);
    render();
  }
  function toggleBoardBench(rec) {
    if (rec.pos) {
      if (onBoard(S.run).length <= 1) return toast('Keep at least 1 hero on the board.');
      if (onBench(S.run).length >= ECON.benchMax) return toast('Bench is full.');
      rec.pos = null;
    } else {
      if (onBoard(S.run).length >= ECON.boardMax) return toast(`Board is full (max ${ECON.boardMax}).`);
      autoPlace(S.run, rec, false);
    }
    render();
  }

  // ---------------- Flow ----------------
  function startNewRun(customSeed) {
    cancelFightLoop();
    if (typeof EXTRA_ENEMY_NOTES !== 'undefined') Object.assign(ENEMY_NOTES, EXTRA_ENEMY_NOTES);
    const parsed = parseInt(customSeed, 10);
    S.seed = Number.isFinite(parsed) && parsed > 0 ? parsed : (Math.floor(Math.random() * 900000) + 100000);
    S.run = newRun(S.seed);
    S.run.act = 1;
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

  function cellOpenForRun(run, x, y) {
    const enc = getRunEncounter(run);
    if (SOUTH_NORTH && y < 5) return false;
    if (!SOUTH_NORTH && x > 3) return false;
    return !(enc.terrain || []).some(([k, tx, ty]) => tx === x && ty === y && ['wall', 'chasm', 'water', 'crates', 'forge', 'gate', 'rock'].includes(k));
  }

  function canBuyHeroInRun(run, id) {
    const maxTier = getActMeta(run.act).maxTier || 2;
    const owned = run.roster.find(r => r.id === id);
    if (owned) return owned.tier < maxTier;
    return run.roster.length < ECON.boardMax + ECON.benchMax;
  }

  function buyOfferInRun(run, o) {
    if (o.kind !== 'hero') return buyOffer(run, o);
    if (o.sold) return { ok: false, why: 'Sold out' };
    const p = offerPrice(run, o);
    if (run.gold < p) return { ok: false, why: 'Not enough gold' };
    if (!canBuyHeroInRun(run, o.id)) return { ok: false, why: 'Party full or max tier for this Act' };
    run.gold -= p; o.sold = true;
    const owned = run.roster.find(r => r.id === o.id);
    if (owned) {
      owned.copies++; owned.spent += p;
      const maxTier = getActMeta(run.act).maxTier || 2;
      const nextTier = owned.copies >= 6 ? 4 : owned.copies >= 4 ? 3 : owned.copies >= 2 ? 2 : 1;
      if (nextTier > owned.tier && nextTier <= maxTier) {
        const wasT1 = owned.tier < 2;
        owned.tier = nextTier;
        run.rankUps = (run.rankUps || 0) + 1;
        return { ok: true, rankUp: wasT1 ? owned : null, tierUp: owned };
      }
      return { ok: true };
    }
    addHero(run, o.id, { spent: p });
    return { ok: true };
  }

  function pickStarter(id) {
    addHero(S.run, id, { spent: 0 });
    S.run.starter = id;
    const def = HEROES[id];
    wipeTo('Act 1 · Camp Shop', 'Prepare for Fight 1 of 6', () => {
      enterShop(S.run);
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
        autoPlace(S.run, r, false);
      }
    }
    const enc = getRunEncounter(S.run);
    const meta = getActMeta(S.run.act);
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
    const enc = getRunEncounter(S.run);
    const units = onBoard(S.run).map(r => makeHeroUnit(r));
    const F = makeFight(enc, units, { headless: false, extraElite: S.run.bargainElite && S.run.fight < 5, campWard: S.run.fight === 5 && S.run.campWard, runGold: S.run.gold });
    F.isBoss = S.run.fight === 5;
    F.doubleGold = S.run.bargainElite && S.run.fight < 5;
    applyHomebrewToFight(S.run, F);
    S.fight = F;
    S.visUnits.clear();
    for (const u of S.fight.units) {
      S.visUnits.set(u.fid, { x: u.x, y: u.y, lx: 0, ly: 0, flash: 0, castGlow: 0, dispHp: u.hp });
    }
    S.visFx = [];
    if (S.combatFx) S.combatFx.reset();
    S.floaters = [];
    S.delayedEvs = [];
    S.deathAnims = [];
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
    const res = finishFight(S.run, F);
    res.name = F.enc.name;
    if (res.result === 'win') {
      let hbGold = 0;
      if (hasHomebrew(S.run, 'hb_guild_treasury')) hbGold += 3;
      if (hasHomebrew(S.run, 'hb_bounty_board')) hbGold += 4;
      if (hbGold > 0) { S.run.gold += hbGold; res.gold += hbGold; }
    }
    S.lastRes = res;
    S.modal = { kind: 'autopsy', res };
    render();
    drawFightCanvas(0);
  }

  function advanceToNextAct() {
    const run = S.run;
    run.act = (run.act || 1) + 1;
    run.fight = 0;
    run.won = false;
    run.campWard = false;
    run.bargainElite = false;
    run.gold += 15;
    if (run.piggy.broken) { run.piggy.broken = false; run.piggy.amt = 4; }
    const meta = getActMeta(run.act);
    wipeTo(meta.name, meta.sub, () => {
      enterShop(run);
      S.screen = 'shop';
      render();
    });
  }

  function proceedAfterAutopsy() {
    const res = S.lastRes;
    S.modal = null;
    const run = S.run;
    const act = run.act || 1;
    const meta = getActMeta(act);
    const phase = run.phase;
    if (phase === 'rousing') {
      if (act < 3) {
        wipeTo(`Act ${act} Cleared!`, act === 1 ? 'Onward to White Plume Mountain' : 'Descend to the Nine Hells', () => {
          S.screen = 'act_clear';
          render();
        });
      } else {
        wipeTo('Campaign Victory!', 'Orcus Falls · All 3 Acts Cleared', () => { S.screen = 'victory'; render(); });
      }
    } else if (phase === 'defeat') {
      wipeTo('Defeat', `${meta.short} · Fallen at Fight ${run.fight + 1}`, () => { S.screen = 'defeat'; render(); });
    } else if (phase === 'shop-retry') {
      const payout = (res && res.piggyPayout) || 0;
      wipeTo('Camp Shop', 'Regroup & Retry', () => {
        enterShop(run);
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
        S.choices = drawChoices(run);
        S.choiceSub = null;
        S.screen = 'choice';
        render();
      });
    } else {
      wipeTo(`${meta.short} · Shop`, `Prepare for Fight ${run.fight + 1} of 6`, () => {
        enterShop(run);
        S.screen = 'shop';
        render();
      });
    }
  }

  function openPathPicker(rec, onDone) {
    S.modal = { kind: 'path', rec, onDone };
    render();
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
      pills.push(`<span class="scale-track-pill" ${tipAttr('Run Scaling · Duelist', 'Permanent Smite bonus earned from Duel kills across the run.')}>⚔ Duelist: ${st} kills (+${st}d4 Radiant)</span>`);
    }
    if (rec.id === 'lady_malice') {
      const hp = (rec.carry && rec.carry.conquestHp) || 0;
      const cap = (rec.tier >= 2 && rec.t2 === 0 ? 120 : 60) * (rec.tier || 1);
      pills.push(`<span class="scale-track-pill" ${tipAttr('Run Scaling · Conquest Aura', 'Permanent Max HP harvested from kills inside Conquest Aura across the run.')}>🩸 Harvested: +${hp}/${cap} Max HP</span>`);
    }
    if (rec.id === 'gains' && rec.tier >= 2 && rec.t2 === 0) {
      const g = (run && run.gold) || 0;
      const bonus = 3 + Math.min(8, 2 * Math.floor(g / 10));
      pills.push(`<span class="scale-track-pill" ${tipAttr('Live Scaling · Compound Interest', 'Bonus Gilded Beam dice from your current gold hoard.')}>💰 Hoard Bonus: +${bonus}d8 (${g}g)</span>`);
    }
    if (rec.train) {
      const tr = Object.entries(rec.train).filter(([, v]) => v > 0).map(([k, v]) => `+${v} ${k}`).join(', ');
      if (tr) pills.push(`<span class="scale-track-pill">▲ Trained: ${esc(tr)}</span>`);
    }
    return pills.length ? `<div class="row" style="gap:4px;flex-wrap:wrap;">${pills.join('')}</div>` : '';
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
    const mcDesc = rec.mc ? (MULTICLASS_INFO[rec.mc] || '') : '';
    const mcBox = rec.mc
      ? `<div class="mc-box"><b>✦ Multiclass — ${esc(rec.mc)}:</b> ${annotateKw(mcDesc)}</div>` : '';
    const evaChip = st.eva > 0
      ? ` · <span class="kw" data-tip-kw="Evasion">${Math.round(st.eva * 100)}% Eva</span>` : '';
    const hpTip = tipAttr(`Health: ${st.hp} HP`, `Base ${BASE_HP} + ${RULES.hp.hitDiceAtTier * rec.tier}d${hd} class Hit Dice + CON modifier (${fmtMod(mod(st.stats.CON))}) × ${RULES.hp.hitDiceAtTier * rec.tier}${rec.items.length ? ' + item HP' : ''}.`);
    const acTip = tipAttr(`Armor Class: ${st.ac} (${resistPct(st.ac)}%)`, `Reduces incoming physical damage by ${resistPct(st.ac)}% using AC / (AC + ${RESIST_K}). Radiant damage ignores AC.`);
    const srTip = tipAttr(`Spell Resistance: ${st.sr} (${resistPct(st.sr)}%)`, `Reduces incoming magic damage and enemy control durations by ${resistPct(st.sr)}% using SR / (SR + ${RESIST_K}). Radiant damage ignores SR.`);
    const atkName = (def.atk && def.atk.name) || 'Basic Attack';
    const isCinderFlame = id === 'cinder' && rec.tier >= 2 && rec.t2 === 1;
    const dispAtkDice = isCinderFlame ? `${rec.tier}d6` : st.atkDice;
    const dispAtkFlat = isCinderFlame ? mod(st.stats.CHA) : st.flat;
    const atkTip = tipAttr(`${atkName} (${st.type})`, `Deals ${dispAtkDice}${dispAtkFlat ? fmtMod(dispAtkFlat) : ''} ${st.type} damage every ${st.iv.toFixed(2)}s.${isCinderFlame ? ' Upgraded by Living Flame (1d6/tier + CHA).' : ' Gains +1 weapon die per tier.'}`);
    const chgTip = tipAttr(`Ability Charge: ${st.maxCharge}`, `Starts fight with ${st.sc} charge (${def.job === 'hit' ? 'gains charge when hit' : def.job === 'attack' ? 'gains charge on basic attacks' : 'gains charge over time, faster with INT'}). Casts roll d20 + ${def.key} mod.`);
    const rngTip = tipAttr(`Attack Range: ${st.range}`, `Can target enemies up to ${st.range} square${st.range > 1 ? 's' : ''} away${st.range > 1 ? ' (requires line of sight)' : ' (melee)'}.`);
    const SUMMON_HEROES = { toot: 'Coin Soldiers', father_gorr: 'Spiritual Weapon', tova: 'Falcon', bellin: 'Flesh Homunculus', saint: 'Mirror Double', morel: 'Mushroom Pods' };
    const summonTag = SUMMON_HEROES[id]
      ? `<span class="job-tag" style="background:rgba(20,120,160,0.14);color:#0d4f6b;border:1px solid rgba(20,120,160,0.42);" ${tipAttr('Summoner', `${def.name} summons ${SUMMON_HEROES[id]} onto the battlefield.`)}>✦ Summon</span>` : '';
    const dispAbName = isCinderFlame ? 'Living Flame' : (card.abilityName || (def.cfg.ability && def.cfg.ability.name) || 'Ability');
    const dispAbText = isCinderFlame ? 'Ignite 1 / 1 / 2 Flame stacks (+20% attack speed each and extra Fire Bolts per attack). Spends 4 Sorcery Points to double stacks.' : (card.ability || '');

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
            ${summonTag}
            <span ${rngTip}>Range ${st.range}</span>${evaChip}
          </div>
        </div>
        <div class="hc-stats">
          <div class="stat-cell" ${hpTip}><b>${st.hp}</b><span>HP</span></div>
          <div class="stat-cell" ${acTip}><b>${st.ac}</b><span>AC (${resistPct(st.ac)}%)</span></div>
          <div class="stat-cell" ${srTip}><b>${st.sr}</b><span>SR (${resistPct(st.sr)}%)</span></div>
          <div class="stat-cell" ${atkTip}><b>${dispAtkDice}${dispAtkFlat ? fmtMod(dispAtkFlat) : ''}</b><span>${st.iv.toFixed(2)}s</span></div>
        </div>
        <div class="hc-scores">${scoresHtml}</div>
        <div class="hc-box"><b ${chgTip}>${esc(dispAbName)} (${st.maxCharge} chg):</b> ${annotateKw(dispAbText)}</div>
        ${card.feature ? `<div class="hc-feat">${annotateKw(card.feature)}</div>` : ''}
        ${pathInfo ? `<div class="row">${pathInfo}</div>` : ''}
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
  function render() {
    if (tipEl) tipEl.hidden = true;
    const app = $('#app');
    app.innerHTML = '';
    const isArena = S.screen === 'deploy' || S.screen === 'fight';
    const isShop = S.screen === 'shop';
    app.classList.toggle('arena-mode', isArena || S.screen === 'title');
    app.classList.toggle('shop-mode', isShop);

    if (S.screen === 'title') { renderTitle(app); return; }

    if (!isArena && !isShop) app.appendChild(renderTopbar());

    if (S.screen === 'starter') renderStarter(app);
    else if (isShop) renderShop(app);
    else if (isArena) renderBattleScreen(app);
    else if (S.screen === 'choice') renderChoiceScreen(app);
    else if (S.screen === 'campfire') renderCampfireScreen(app);
    else if (S.screen === 'act_clear') renderActClearScreen(app);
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
    const act = run.act || 1;
    const meta = getActMeta(act);
    const fightNum = Math.min(6, run.fight + 1);
    const piggyCls = run.piggy.broken ? 'pill broken' : 'pill piggy';
    const piggyTxt = run.piggy.broken ? 'Piggy Broken' : `Piggy: ${run.piggy.amt}g`;
    const piggyTip = tipAttr('Piggy Bank (Safety Net)', run.piggy.broken ? 'Already broken! Your next defeat ends the run (can be mended at the Campfire).' : `Grows by +${ECON.piggyPerWin}g each win. On your first defeat, it breaks, pays out ${run.piggy.amt}g, and lets you shop and retry the fight.`);

    bar.innerHTML = `
      <div class="top-brand">
        <h2>Basements &amp; Basilisks</h2>
        <span class="ver">${esc(meta.short)} · Fight ${fightNum}/6 · Seed #${S.seed}</span>
      </div>
      <div class="top-pills">
        ${goldVaultHTML(run, false)}
        <span class="${piggyCls}" ${piggyTip}>${piggyTxt}</span>
        ${run.bargainElite ? '<span class="pill elite">+1 Elite (2x Gold)</span>' : ''}
        <button class="btn sm" id="btnTopRules">Rules</button>
        <button class="btn sm" id="btnTopRestart">New Run</button>
      </div>
    `;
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

  function renderShop(app) {
    const run = S.run;
    const act = run.act || 1;
    const meta = getActMeta(act);
    const enc = getRunEncounter(run);
    const activeTab = S.shopTab === 'shop' ? 'shop' : 'inn';
    const inn = meta.innkeepers[(S.seed + run.fight * 13) % meta.innkeepers.length];
    const shop = meta.shopkeepers[(S.seed + run.fight * 17) % meta.shopkeepers.length];
    const vendor = activeTab === 'inn' ? inn : shop;
    const bgSrc = npcArtSrc(vendor.key);

    // 1. Page-wide Shopkeeper Background (edges smoothly fade into vellum)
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
        <span class="${piggyCls}">${piggyTxt}</span>
        ${run.bargainElite ? '<span class="pill elite">+1 Elite (2x Gold)</span>' : ''}
      </div>
      <div class="shop-top-pill-group">
        <button class="btn sm" id="btnShopRules">Rules</button>
        <button class="btn sm" id="btnShopRestart">New Run</button>
        <button class="btn primary" id="btnDeployFight">⚔ Deploy &amp; Fight &rarr;</button>
      </div>
    `;
    $('#btnShopRules', topHud).onclick = () => { S.modal = { kind: 'rules' }; render(); };
    $('#btnShopRestart', topHud).onclick = () => { cancelFightLoop(); S.screen = 'title'; S.modal = null; render(); };
    $('#btnDeployFight', topHud).onclick = goToDeploy;
    app.appendChild(topHud);

    // 3. Vendor Plate (left), Prominent Gold Vault (front & center), & Enemy Scout Strip (right) above bottom-half shop window
    const enemyCounts = {};
    for (const e of enc.enemies) enemyCounts[e.id] = (enemyCounts[e.id] || 0) + 1;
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
      </div>
    `;
    app.appendChild(cap);

    // Ensure Homebrew offers are rolled whenever Homebrew is unlocked
    run.houseRules = run.houseRules || [];
    if (run.homebrewUnlocked && (!run.offers.homebrew || !run.offers.homebrew.length)) {
      run.offers.homebrew = rollHomebrewOffers(run, 2);
    }
    const effectiveReroll = (hasHomebrew(run, 'hb_quartermaster') && !run.rerolled) ? 0 : run.rerollCost;

    // 4. Bottom-Half Vellum Shop Window (Tabs right above what is on sale)
    const win = el('div', 'shop-bottom-window');
    const grid = el('div', 'shop-grid');

    // Left side: Tabs + Offers
    const left = el('div');
    left.innerHTML = `
      <div class="shop-tabs-bar">
        <div class="shop-tabs">
          <button class="shop-tab-btn ${activeTab === 'inn' ? 'active' : ''}" id="tabInn">🍺 The Inn · Heroes</button>
          <button class="shop-tab-btn ${activeTab === 'shop' ? 'active' : ''}" id="tabShop">⚒ The Shop · Items &amp; Homebrew${run.homebrewUnlocked ? ' ✦' : ''}</button>
        </div>
        <button class="btn sm" id="btnReroll" ${run.gold < effectiveReroll ? 'disabled' : ''}>🎲 Reroll (${effectiveReroll === 0 ? 'FREE' : effectiveReroll + 'g'})</button>
      </div>
      ${activeTab === 'inn' ? '<div class="offer-row mt-8" id="heroOffers"></div>' : `
        <div class="offer-row mt-8" id="itemOffers"></div>
        <div class="homebrew-shelf mt-12" id="hbShelf" style="display:block;"></div>
      `}
    `;
    $('#tabInn', left).onclick = () => { S.shopTab = 'inn'; render(); };
    $('#tabShop', left).onclick = () => { S.shopTab = 'shop'; render(); };
    $('#btnReroll', left).onclick = () => {
      if (effectiveReroll === 0) {
        run.rerolled = true;
        rollShop(run);
        if (run.homebrewUnlocked) run.offers.homebrew = rollHomebrewOffers(run, 2);
        render();
      } else if (reroll(run)) {
        if (run.homebrewUnlocked) run.offers.homebrew = rollHomebrewOffers(run, 2);
        render();
      } else toast('Not enough gold to reroll.');
    };

    if (activeTab === 'shop') {
      const hbShelf = $('#hbShelf', left);
      if (!run.homebrewUnlocked) {
        hbShelf.innerHTML = `
          <div class="row between">
            <div>
              <div class="hb-title">✦ Homebrew &amp; House Rules (Locked)</div>
              <div class="hb-desc">Defeat the Act 1 Boss (Nezznar) to visit the <b>Rousing Shop</b>, draft your first free Homebrew rule, and unlock permanent Homebrew wares here.</div>
            </div>
            <span class="pill" style="font-size:11.5px;">Unlocks at Rousing</span>
          </div>
        `;
      } else {
        hbShelf.innerHTML = `
          <div class="row between">
            <div class="hb-title">✦ Homebrew &amp; House Rules · Active ${run.houseRules.length}/${HOMEBREW_MAX}</div>
            <span class="small muted">Party-wide permanent modifiers (sell active rules for 50% gold)</span>
          </div>
          <div class="hb-active-strip" id="hbActiveStrip"></div>
          <div class="hb-grid" id="hbOffers"></div>
        `;
        const actStrip = $('#hbActiveStrip', hbShelf);
        if (!run.houseRules.length) {
          actStrip.innerHTML = '<span class="small muted">No active Homebrew rules yet.</span>';
        } else {
          run.houseRules.forEach((hk, idx) => {
            const hr = HOMEBREW_RULES[hk];
            if (!hr) return;
            const refund = Math.max(1, Math.floor((HOMEBREW_RARITY[hr.rar].cost) * 0.5));
            const chip = el('span', 'hb-active-chip', `${hr.glyph} ${esc(hr.name)} <button class="btn sm" style="padding:0 5px;font-size:11px;" data-sell-hb>&times;</button>`);
            chip.setAttribute('data-tip-title', `${hr.name} (${hr.rar})`);
            chip.setAttribute('data-tip-body', `${hr.text} Click × to sell for +${refund}g.`);
            $('[data-sell-hb]', chip).onclick = () => {
              run.houseRules.splice(idx, 1);
              run.gold += refund;
              toast(`Sold ${hr.name} for +${refund}g`);
              render();
            };
            actStrip.appendChild(chip);
          });
        }
        const hbRow = $('#hbOffers', hbShelf);
        for (const ho of (run.offers.homebrew || [])) {
          const hr = HOMEBREW_RULES[ho.id];
          if (!hr) continue;
          const cost = HOMEBREW_RARITY[hr.rar].cost;
          const canBuyHb = !ho.sold && run.gold >= cost && run.houseRules.length < HOMEBREW_MAX && !run.houseRules.includes(ho.id);
          const hc = el('div', `hb-card${ho.sold ? ' sold' : ''}`);
          hc.innerHTML = `
            <div>
              <div class="row between">
                <span class="rar-pill rar-${hr.rar === 'Legendary' ? 'Epic' : esc(hr.rar)}">${esc(hr.rar)}</span>
                <span style="font-size:15px;">${hr.glyph}</span>
              </div>
              <div class="serif mt-8" style="font-size:14px;font-weight:800;">${esc(hr.name)}</div>
              <div class="small muted" style="margin-top:4px;">${esc(hr.text)}</div>
            </div>
            <button class="btn primary sm" data-buy-hb ${canBuyHb ? '' : 'disabled'}>${ho.sold ? 'Active' : `Buy ${cost}g`}</button>
          `;
          $('[data-buy-hb]', hc).onclick = () => {
            if (!canBuyHb) return;
            run.gold -= cost;
            ho.sold = true;
            run.houseRules.push(ho.id);
            toast(`Activated Homebrew: ${hr.name}!`);
            render();
          };
          hbRow.appendChild(hc);
        }
      }
    }

    if (activeTab === 'inn') {
      const hRow = $('#heroOffers', left);
      for (const o of run.offers.heroes) {
        const def = HEROES[o.id];
        const price = offerPrice(run, o);
        const owned = run.roster.find(r => r.id === o.id);
        const maxTier = meta.maxTier || 2;
        const isRankUp = owned && owned.tier < maxTier;
        const offerTier = isRankUp ? Math.min(maxTier, owned.tier + 1) : 1;
        const canBuy = !o.sold && run.gold >= price && canBuyHeroInRun(run, o.id);
        const c = el('div', heroCardClass(offerTier, `${o.sold ? 'sold' : ''}${isRankUp ? ' rankup' : ''}`.trim()));
        c.innerHTML = `
          ${heroCardHTML(o.id, { compact: true, displayTier: offerTier, rankUp: isRankUp })}
          <div class="hc-actions">
            <div class="row between">
              <button class="btn vellum-btn sm" data-inspect>Inspect</button>
              <button class="btn ${isRankUp ? 'emerald' : 'primary'} sm" data-buy ${canBuy ? '' : 'disabled'}>
                ${o.sold ? 'Sold' : `Buy ${price}g`}${o.sale && !o.sold ? ' <span class="sale-badge">-25%</span>' : ''}
              </button>
            </div>
          </div>
        `;
        $('[data-inspect]', c).onclick = () => { S.modal = { kind: 'hero', id: o.id }; render(); };
        $('[data-buy]', c).onclick = () => {
          const res = buyOfferInRun(run, o);
          if (!res.ok) return toast(res.why);
          if (res.rankUp) {
            openPathPicker(res.rankUp, () => render());
          } else if (res.tierUp) {
            render();
            showEventPopup({
              img: portraitSrc(o.id),
              eyebrow: `Tier ${res.tierUp.tier} Rank-Up!`,
              title: `${def.name} Reaches Tier ${res.tierUp.tier}!`,
              body: `+1 weapon die, higher HP, and stronger Tier ${res.tierUp.tier} scaling.`,
              tone: 'gold',
              cta: 'Awesome',
            });
          } else {
            render();
            showEventPopup({
              img: portraitSrc(o.id),
              eyebrow: 'Tavern Recruit',
              title: `${def.name} Joined Your Party!`,
              body: `${def.name} (${def.cls}) is ready on your roster.`,
              tone: 'emerald',
              cta: 'Awesome',
            });
          }
        };
        hRow.appendChild(c);
      }
    } else {
      const iRow = $('#itemOffers', left);
      for (const o of run.offers.items) {
        const it = ITEMS[o.id];
        const price = offerPrice(run, o);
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
          const res = buyOffer(run, o);
          if (!res.ok) return toast(res.why);
          S.selectedStashIdx = run.stash.length - 1;
          render();
          const tone = it.rar === 'Epic' ? 'purple' : it.rar === 'Rare' ? 'cobalt' : 'emerald';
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
    }

    // Right side: Party & Stash
    const right = el('div', 'party-panel');
    right.innerHTML = `
      <div class="sec-head">
        <span class="sec-label">Item Stash (${run.stash.length})</span>
        <span class="small" style="color:${S.selectedStashIdx >= 0 ? '#1f7a46' : '#5f4d3a'};font-weight:700;">${S.selectedStashIdx >= 0 ? 'Click a hero below to equip!' : 'Click item to equip'}</span>
      </div>
      <div class="stash-list" id="stashList"></div>
      <div class="sec-head mt-12">
        <span class="sec-label">Your Party — Board ${onBoard(run).length}/${ECON.boardMax} · Bench ${onBench(run).length}/${ECON.benchMax}</span>
      </div>
      <div class="party-grid" id="partyGrid"></div>
    `;

    const stashList = $('#stashList', right);
    if (!run.stash.length) {
      stashList.innerHTML = '<span class="small muted">No items in stash. Switch to The Shop tab to browse wares.</span>';
    } else {
      run.stash.forEach((ir, idx) => {
        const it = ITEMS[ir.id];
        const chip = el('div', `stash-chip${S.selectedStashIdx === idx ? ' selected' : ''}`);
        chip.setAttribute('data-tip-title', `${it.name} (${it.rar})`);
        chip.setAttribute('data-tip-body', `${it.text} Click to select, then click a hero to equip.`);
        chip.innerHTML = `<span class="item-ico-inline">${itemIconSVG(it.id, it.rar, 18)}</span> <span class="rar-pill rar-${esc(it.rar)}">${esc(it.rar[0])}</span> <span>${esc(it.name)}</span> <button class="btn sm" style="padding:1px 5px;" data-sell ${tipAttr('Sell Item', `Sell for +${Math.max(1, Math.floor((ir.paid || it.price) * ECON.sellBack))}g (66% refund).`)}>&times;</button>`;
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

      rc.innerHTML = `
        <div class="hc-top">
          <div class="portrait sm">
            <img src="${portraitSrc(rec.id)}" alt="${esc(def.name)}" />
            <span class="tier-pip">T${rec.tier}</span>
          </div>
          <div class="hc-title">
            <div class="hc-name" style="font-size:14.5px;">${esc(def.name)}</div>
            <div class="small muted">${rec.pos ? `Board (${rec.pos.x + 1},${rec.pos.y + 1})` : 'Bench'} · ${st.hp} HP · AC ${st.ac} · SR ${st.sr}</div>
            ${pathObj ? `<div class="hc-path-tag" ${tipAttr(`Path: ${pathObj.name}`, pathObj.text)}>${esc(pathObj.name)}</div>` : ''}
            ${rec.mc ? `<div class="hc-path-tag" style="background:rgba(44,98,156,0.14);color:#1d4e85;" ${tipAttr(`Multiclass: ${rec.mc}`, MULTICLASS_INFO[rec.mc] || '')}>✦ ${esc(rec.mc)}</div>` : ''}
            ${runScalingHTML(rec, run)}
          </div>
        </div>
        <div class="item-slots" id="slots_${rec.uid}"></div>
        <div class="row between">
          <button class="btn sm" data-insp>Card</button>
          <div class="row" style="gap:4px;">
            <button class="btn sm" data-move>${rec.pos ? 'Bench' : 'Board'}</button>
            <button class="btn sm" data-sell ${tipAttr('Sell Hero', `Sell ${def.name} for +${Math.max(1, Math.floor((rec.spent || heroCost(rec.tier)) * ECON.sellBack))}g (equipped items return to stash).`)}>Sell</button>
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

    grid.appendChild(left);
    grid.appendChild(right);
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

    // Maximal full-height combat board canvas
    const wrap = el('div', 'arena-canvas-wrap');
    const canvas = el('canvas');
    canvas.id = 'battleCanvas';
    canvas.width = SOUTH_NORTH ? 960 : 1040;
    canvas.height = SOUTH_NORTH ? 960 : 680;
    wrap.appendChild(canvas);
    stage.appendChild(wrap);

    // Top-Left Floating HUD: Encounter + Clock + Prominent Gold Vault
    const hudTL = el('div', 'hud-float hud-top-left');
    hudTL.innerHTML = `
      ${goldVaultHTML(run, true)}
      <div>
        <div class="hud-enc-title">${esc(enc.name)}</div>
        <div class="hud-enc-sub">
          <span>${esc(meta.short)} · Fight ${fightNum}/6${run.fight === 5 ? ' · BOSS' : ''}</span>
          ${isFight ? `<span>·</span><span id="fightClock" class="hud-clock">${S.fight ? S.fight.t.toFixed(1) : '0.0'}s</span>` : '<span>· Deploy Phase</span>'}
        </div>
      </div>
    `;
    stage.appendChild(hudTL);

    // Top-Right Floating HUD: Action / Speed Controls + Drawers
    const hudTR = el('div', 'hud-float hud-top-right');
    if (!isFight) {
      hudTR.innerHTML = `
        <button class="btn sm" id="btnBackShop">&larr; Shop</button>
        <button class="btn sm ${S.showInspector ? 'primary' : ''}" id="btnToggleInsp">Inspect</button>
        <button class="btn primary" id="btnStartFight">⚔ Start Fight!</button>
      `;
      $('#btnBackShop', hudTR).onclick = () => { S.screen = 'shop'; render(); };
      $('#btnToggleInsp', hudTR).onclick = () => { S.showInspector = !S.showInspector; render(); };
      $('#btnStartFight', hudTR).onclick = launchFight;
    } else {
      hudTR.innerHTML = `
        <div class="speed-group">
          <button class="btn sm ${S.paused ? 'active' : ''}" id="btnPause">${S.paused ? '▶' : '⏸'}</button>
          <button class="btn sm ${!S.paused && S.speed === 1 ? 'active' : ''}" data-spd="1">1&times;</button>
          <button class="btn sm ${!S.paused && S.speed === 2 ? 'active' : ''}" data-spd="2">2&times;</button>
          <button class="btn sm ${!S.paused && S.speed === 4 ? 'active' : ''}" data-spd="4">4&times;</button>
        </div>
        <button class="btn sm" id="btnSound" title="Toggle SFX">${window.BB_SFX && !window.BB_SFX.enabled ? '🔇' : '🔊'}</button>
        <button class="btn sm ${S.showLog ? 'primary' : ''}" id="btnToggleLog">Log</button>
        <button class="btn sm ${S.showInspector ? 'primary' : ''}" id="btnToggleInsp">Inspect</button>
        <button class="btn sm" id="btnSkip">Skip</button>
      `;
      $('#btnPause', hudTR).onclick = () => { S.paused = !S.paused; render(); if (!S.paused && S.fight && !S.fight.over) drawFightCanvas(0); };
      hudTR.querySelectorAll('[data-spd]').forEach(b => {
        b.onclick = () => { S.paused = false; S.speed = Number(b.dataset.spd); render(); };
      });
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
    }

    // Floating Collapsible Inspector Drawer (Overlaps Right Margin)
    const insp = el('aside', `hud-inspector${S.showInspector ? '' : ' collapsed'}`);
    insp.id = 'inspectorPane';
    insp.innerHTML = renderInspectorHTML();
    stage.appendChild(insp);

    // Floating Collapsible Combat Log Drawer (Bottom-Left)
    if (isFight) {
      const logDrawer = el('div', `hud-log-drawer${S.showLog ? '' : ' collapsed'}`);
      logDrawer.innerHTML = `<div class="sec-head" style="margin-bottom:2px;"><span class="sec-label" style="color:var(--brass-hi);font-size:11px;">Combat Log</span></div><div class="combat-log" id="combatLog"></div>`;
      stage.appendChild(logDrawer);
    }

    app.appendChild(stage);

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
      const sc = RULES.enemyScale || { damage: 1, attackSpeed: 0, hp: 1 };
      const hp = Math.round(e.hp * (sc.hp || 1));
      const iv = (e.atk.iv / (1 + (sc.attackSpeed || 0))).toFixed(2);
      const eSrc = enemyPortraitSrc(it.data.id);
      return `
        <div class="sec-label" style="margin-bottom:8px;">Enemy Scout</div>
        <div class="hero-card">
          <div class="hc-top">
            ${eSrc ? `<div class="portrait sm"><img src="${eSrc}" alt="${esc(e.name)}" /></div>` : ''}
            <div class="hc-title">
              <div class="hc-name">${esc(e.name)}</div>
              <div class="hc-meta"><span class="cls-tag" style="background:${e.rank === 'Boss' ? '#9c6818' : '#8c2d24'}">${esc(e.rank)}</span><span>Range ${e.range || 1}</span></div>
            </div>
          </div>
          <div class="hc-stats">
            <div class="stat-cell"><b>${hp}</b><span>HP</span></div>
            <div class="stat-cell" ${tipAttr(`Armor Class: ${e.ac} (${resistPct(e.ac)}%)`, `Reduces incoming physical damage by ${resistPct(e.ac)}%. Radiant ignores AC.`)}><b>${e.ac}</b><span>AC (${resistPct(e.ac)}%)</span></div>
            <div class="stat-cell" ${tipAttr(`Spell Resistance: ${e.sr} (${resistPct(e.sr)}%)`, `Reduces incoming magic damage and control duration by ${resistPct(e.sr)}%. Radiant ignores SR.`)}><b>${e.sr}</b><span>SR (${resistPct(e.sr)}%)</span></div>
            <div class="stat-cell"><b>${e.atk.n}d${e.atk.x}${e.atk.flat ? '+' + e.atk.flat : ''}</b><span>${iv}s</span></div>
          </div>
          <div class="hc-box">${annotateKw(ENEMY_NOTES[it.data.id] || '')}</div>
          ${e.ab ? `<div class="hc-feat"><b>Ability:</b> ${esc(e.ab.name || 'Special')} (every ${e.ab.iv || '?'}s)</div>` : ''}
        </div>
      `;
    }
    if (it.kind === 'unit') {
      const u = it.data;
      const isHero = u.side === 'H';
      const uSrc = isHero ? portraitSrc(u.id) : enemyPortraitSrc(u.id);
      const st = u.st || {};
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
      if (u.flameStacks > 0) tags.push(['res', `🔥 Living Flame ×${u.flameStacks}`]);
      if (u.rage2 > 0 || u.rage > 0) tags.push(['res', `💢 Rage ${u.rage2 || u.rage}`]);
      if (u.ki2 > 0 || u.ki > 0) tags.push(['res', `☯ Ki ${u.ki2 || u.ki}`]);
      if (u.sp > 0) tags.push(['res', `✴ SP ${u.sp}/4`]);
      if (u.cd > 0) tags.push(['res', `☀ Channel Divinity Ready`]);
      // Debuffs
      if (st.stun > 0) tags.push(['debuff', `⚡ Stunned (${st.stun.toFixed(1)}s)`]);
      if (st.root > 0) tags.push(['debuff', `🕸 Restrained (${st.root.toFixed(1)}s)`]);
      if (st.slowT > 0 && st.slow > 0) tags.push(['debuff', `❄ Slowed ${Math.round(st.slow * 100)}% (${st.slowT.toFixed(1)}s)`]);
      if (st.taunt > 0) tags.push(['debuff', `🎯 Taunted (${st.taunt.toFixed(1)}s)`]);
      if (st.burnT > 0 && st.burn > 0) tags.push(['debuff', `🔥 Burn ${st.burn}/s (${st.burnT.toFixed(1)}s)`]);
      if (st.poison > 0) tags.push(['debuff', `☠ Poison ${st.poison}`]);
      if (st.bleed > 0) tags.push(['debuff', `🩸 Bleed ${st.bleed}`]);
      if (st.necrosis > 0) tags.push(['debuff', `💀 Necrosis (${st.necrosis.toFixed(1)}s)`]);
      if (st.marked) tags.push(['debuff', `◎ Hunter's Mark`]);
      if (st.hexed) tags.push(['debuff', `☽ Hexed`]);
      if (st.weakenT > 0 && st.weaken > 0) tags.push(['debuff', `⬇ Weakened ${Math.round(st.weaken * 100)}%`]);
      if (st.reverb > 0) tags.push(['debuff', `🔔 Reverberate (${st.reverb.toFixed(1)}s)`]);
      if (st.disadv > 0) tags.push(['debuff', `🎲 Disadvantage (${st.disadv.toFixed(1)}s)`]);
      if (st.dark > 0) tags.push(['debuff', `🌑 Darkness (${st.dark.toFixed(1)}s)`]);
      if (st.acModT > 0 && st.acMod < 0) tags.push(['debuff', `AC ${st.acMod} (${st.acModT.toFixed(1)}s)`]);
      if (st.srModT > 0 && st.srMod < 0) tags.push(['debuff', `SR ${st.srMod} (${st.srModT.toFixed(1)}s)`]);

      const tagsHtml = tags.length
        ? `<div class="st-tags">${tags.map(([kind, txt]) => `<span class="st-tag ${kind}">${esc(txt)}</span>`).join('')}</div>`
        : '<div class="small muted mt-8">No active buffs or debuffs.</div>';

      return `
        <div class="sec-label" style="margin-bottom:8px;">Live Combatant</div>
        <div class="hero-card">
          <div class="hc-top">
            ${uSrc ? `<div class="portrait sm"><img src="${uSrc}" alt="" />${isHero ? `<span class="tier-pip">T${u.tier}</span>` : ''}</div>` : ''}
            <div class="hc-title">
              <div class="hc-name">${esc(u.name)}</div>
              <div class="small muted">${u.alive ? 'Alive' : 'Fallen'}${u.ward > 0 ? ` · Ward ${Math.ceil(u.ward)}` : ''}${u.formHp > 0 ? ` · Form ${Math.ceil(u.formHp)}` : ''}</div>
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
          <div class="hc-feat">
            <b>Buffs &amp; Status Effects</b>
            ${tagsHtml}
          </div>
          ${isHero && u.rec ? runScalingHTML(u.rec, S.run) : ''}
          ${isHero && HERO_CARDS[u.id] ? `<div class="small muted">${annotateKw(HERO_CARDS[u.id].ability)}</div>` : ''}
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
  const PAD_X = 14, PAD_Y = 14;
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
        const u = S.fight.units.find(o => o.alive && o.x === cell.x && o.y === cell.y);
        if (u) { S.inspectTarget = { kind: 'unit', data: u }; revealInspector(); }
      }
    };

    canvas.onpointerup = e => {
      if (S.screen !== 'deploy' || !S.draggingUid) return;
      const cell = pointerToCell(canvas, e);
      const rec = onBoard(S.run).find(r => r.uid === S.draggingUid);
      S.draggingUid = null;
      if (!cell || !rec || !cellOpenForRun(S.run, cell.x, cell.y)) return;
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
    styx:     { bg: '#0e1318', hA: '#1e2832', hB: '#172029', eA: '#1c222b', eB: '#151a22', grid: 'rgba(138,186,214,0.11)', accent: '#4f82a8', frame: '#4a7899' },
    hellfire: { bg: '#1a0c0a', hA: '#331915', hB: '#291310', eA: '#381512', eB: '#2c100e', grid: 'rgba(242,118,68,0.13)', accent: '#d94828', frame: '#c43e22' },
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
    const pal = BIOME_PALETTES[enc && enc.biome] || BIOME_PALETTES.dungeon;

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
    const { cx, cy: rawCy, r, side, id, name, tier, hp, maxHp, dispHp, ward, formHp, charge, maxCharge, selected, unit, flash, castGlow, cellSize } = opts;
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
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = unit && unit.minionTag === 'spiritual_weapon' ? '#ffe268'
        : (unit && unit.summon ? '#72d0f4' : (tier >= 2 ? '#f2c155' : '#b89456'));
      ctx.lineWidth = unit && unit.summon ? 3 : (tier >= 2 ? 3.8 : 2.8);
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
        ctx.lineWidth = def.rank === 'Boss' ? 3.8 : 3.0;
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

    // In-cell top header: Name + Chunky HP Bar with Damage Feedback Trail + Charge Bar
    const topY = rawCy - cs * 0.45;
    const bw = cs * 0.86;
    const bx = cx - bw / 2;

    // Crisp outlined unit name at very top of cell
    ctx.font = '800 11px sans-serif';
    ctx.textAlign = 'center';
    const shortName = unit && unit.minionTag === 'spiritual_weapon' ? 'Sp. Weapon'
      : unit && unit.minionTag === 'coin' ? 'Coin'
      : (name.length > 12 ? name.split(' ')[0] : name);
    const labelTxt = shortName + (tier >= 2 && !(unit && unit.summon) ? ' ★' : '');
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.82)';
    ctx.strokeText(labelTxt, cx, topY + 8);
    ctx.fillStyle = unit && unit.minionTag === 'spiritual_weapon' ? '#ffe896' : (unit && unit.summon ? '#a8e4ff' : '#f7eedc');
    ctx.fillText(labelTxt, cx, topY + 8);

    // Chunky In-Cell Health Bar (skip for untargetable spectral summons)
    if (!(unit && unit.untargetable)) {
      const by = topY + 11;
      const bh = 9;
      ctx.fillStyle = '#090705';
      ctx.fillRect(bx - 1.5, by - 1.5, bw + 3, bh + 3);
      ctx.strokeStyle = flash && flash > 0.2 ? '#ffe082' : 'rgba(218, 178, 102, 0.32)';
      ctx.lineWidth = 1;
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
        hpGrad.addColorStop(0, '#4ed486');
        hpGrad.addColorStop(1, '#26854c');
      } else {
        hpGrad.addColorStop(0, '#eb594b');
        hpGrad.addColorStop(1, '#9c241c');
      }
      ctx.fillStyle = hpGrad;
      ctx.fillRect(bx, by, bw * hpFrac, bh);

      // Ward overlay (bright cyan strip across top of HP bar)
      if (ward > 0) {
        const wFrac = Math.min(1, ward / safeMax);
        ctx.fillStyle = '#5ee0ff';
        ctx.fillRect(bx, by, bw * wFrac, 3.2);
      }
      // Wild Shape Form HP overlay (vivid lime strip along bottom of HP bar)
      if (formHp > 0) {
        const fFrac = Math.min(1, formHp / safeMax);
        ctx.fillStyle = '#a4f058';
        ctx.fillRect(bx, by + bh - 3, bw * fFrac, 3);
      }

      // Charge bar tucked cleanly below HP bar
      if (maxCharge > 0 && charge !== undefined && !(unit && unit.summon)) {
        const cyBar = by + bh + 2;
        ctx.fillStyle = '#120e0a';
        ctx.fillRect(bx, cyBar, bw, 3.5);
        ctx.fillStyle = '#f2b840';
        ctx.fillRect(bx, cyBar, bw * Math.max(0, Math.min(1, charge / maxCharge)), 3.5);
      }
    }

    // Status badges (compact right-edge pips beside portrait)
    if (unit && unit.st) {
      const badges = [];
      if (unit.flameStacks > 0) badges.push([`🔥${unit.flameStacks}`, '#ff8c32']);
      if (unit.st.marked) badges.push(['M', '#3fb86c']);
      if (unit.st.hexed) badges.push(['H', '#a85cc8']);
      if (unit.st.burnT > 0) badges.push(['🔥', '#e86828']);
      if (unit.st.poison > 0) badges.push([`P${unit.st.poison}`, '#6eb838']);
      if (unit.st.stun > 0) badges.push(['⚡', '#ffd54f']);
      if (unit.st.root > 0) badges.push(['R', '#9e8b6b']);
      if (unit.st.bond > 0) badges.push(['B', '#68c2e8']);
      if (unit.rage2 > 0) badges.push([`R${unit.rage2}`, '#e04838']);
      if (unit.st.dark > 0) badges.push(['🌑', '#555']);
      badges.slice(0, 3).forEach(([txt, col], idx) => {
        const px = cx + r - 1, py = cy - r + 10 + idx * 13;
        ctx.fillStyle = col;
        ctx.fillRect(px - 9, py - 6, 20, 12);
        ctx.fillStyle = '#111';
        ctx.font = '800 9.5px sans-serif';
        ctx.fillText(txt, px + 1, py + 3);
      });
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
    const r = cellSize * 0.345;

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

    for (const rec of onBoard(S.run)) {
      if (!rec.pos) continue;
      const st = previewStats(rec);
      const { cx, cy } = cellCenter(canvas, rec.pos.x, rec.pos.y);
      drawUnitToken(ctx, {
        cx, cy, r, cellSize, side: 'H', id: rec.id, name: HEROES[rec.id].name,
        tier: rec.tier, hp: st.hp, maxHp: st.hp, dispHp: st.hp, ward: 0, formHp: 0,
        charge: st.sc, maxCharge: st.maxCharge, selected: rec.uid === S.selectedDeployUid,
      });
    }

    const sc = RULES.enemyScale || { hp: 1 };
    for (const en of enc.enemies) {
      const e = ENEMIES[en.id];
      const hp = Math.round(e.hp * (sc.hp || 1));
      const { cx, cy } = cellCenter(canvas, en.x, en.y);
      drawUnitToken(ctx, {
        cx, cy, r, cellSize, side: 'E', id: en.id, name: e.name, tier: 1,
        hp, maxHp: hp, dispHp: hp, ward: 0, formHp: 0, charge: 0, maxCharge: 100, selected: false,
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
    const dmgCol = e.crit ? '#ffe066' : e.dot === 'burn' ? '#ff9c4a' : e.dot === 'poison' ? '#9be858' : e.dot === 'bleed' ? '#ff6464' : e.type === 'radiant' ? '#fff098' : e.type === 'magic' ? '#a6dcff' : '#ffebe0';
    const ox = staggerIdx > 0 ? (((staggerIdx % 3) - 1) * 0.24 + (staggerIdx % 2 === 0 ? -0.06 : 0.06)) : 0;
    const oy = staggerIdx > 0 ? (-0.10 * Math.min(4, staggerIdx)) : 0;
    S.floaters.push({ x: e.t.x + ox, y: e.t.y + oy, text: `${e.crit ? '★' : ''}-${Math.round(e.v)}`, color: dmgCol, t: 0, dur: e.crit ? 1.0 : 0.85, big: !!e.crit });
  }

  function ingestFightEvents() {
    const F = S.fight;
    const fxMgr = S.combatFx;
    const srcHitCounts = new Map();
    while (S.evCursor < F.ev.length) {
      const e = F.ev[S.evCursor++];
      if (e.k === 'hit' && e.t) {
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
    const r = cellSize * 0.345;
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

      const bob = Math.sin(F.t * 4.2 + u.fid * 1.7) * 1.4;
      const { cx, cy } = cc(v.x, v.y);
      const tx = cx + v.lx, ty = cy + v.ly + bob;
      drawUnitToken(ctx, {
        cx: tx, cy: ty, r, cellSize, side: u.side, id: u.id, name: u.name,
        tier: u.tier, hp: u.hp, maxHp: u.maxHp, dispHp: v.dispHp, ward: u.ward, formHp: u.formHp || 0,
        charge: u.charge, maxCharge: u.maxCharge,
        selected: S.inspectTarget && S.inspectTarget.kind === 'unit' && S.inspectTarget.data === u,
        unit: u, flash: v.flash, castGlow: v.castGlow,
      });
      if (window.BB_PersistentFX) window.BB_PersistentFX.drawUnit(ctx, u, tx, ty + cellSize * 0.11, r, F.t);
    }

    // 1.5s sliced-in-half fading death animations
    if (S.deathAnims.length) drawDeathSlices(ctx, cc, dtReal, r, cellSize);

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
    const panel = el('section', 'vellum-panel');
    panel.style.maxWidth = '900px';
    panel.style.margin = '12px auto';

    if (S.choiceSub) {
      renderChoiceSubPicker(panel);
      app.appendChild(panel);
      return;
    }

    panel.innerHTML = `
      <h2 class="serif" style="font-size:22px;">Aftermath — Choose a Reward</h2>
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
    };
    const grid = $('#choiceGrid', panel);
    for (const c of S.choices) {
      const meta = CHOICE_META[c.id] || { icon: '★', desc: '' };
      const artKey = CHOICE_NPC_ART[c.id];
      const artSrc = artKey ? npcArtSrc(artKey) : '';
      const card = el('button', 'choice-card');
      card.innerHTML = `
        <div>
          ${artSrc ? `<img class="choice-art" src="${artSrc}" alt="${esc(c.name)}" />` : `<div class="choice-icon">${meta.icon}</div>`}
          <div class="choice-title mt-8">${esc(c.name)}</div>
          <p class="small muted mt-8">${esc(meta.desc)}</p>
        </div>
        <span class="btn primary sm">Select</span>
      `;
      card.onclick = () => handleChoiceCard(c);
      grid.appendChild(card);
    }
    app.appendChild(panel);
  }

  function wipeToShop(run) {
    wipeTo('Camp Shop', `Prepare for Fight ${run.fight + 1} of 6`, () => {
      enterShop(run);
      S.screen = 'shop';
      render();
    });
  }

  function handleChoiceCard(c) {
    const run = S.run;
    if (c.id === 'purse') {
      run.gold += ECON.purse;
      showEventPopup({
        img: npcArtSrc('npc_peddler'),
        eyebrow: 'Aftermath Reward',
        title: `Coin Purse (+${ECON.purse}g)`,
        body: `You pocket +${ECON.purse} gold for the next Camp Shop.`,
        tone: 'gold',
        cta: 'To the Shop',
        onClose: () => wipeToShop(run),
      });
    } else if (c.id === 'freeitem') {
      const it = pick(ITEM_LIST.filter(i => i.rar === 'Uncommon'));
      run.stash.push({ id: it.id, wins: 0, paid: 0 });
      showEventPopup({
        svg: itemIconSVG(it.id, it.rar, 52),
        eyebrow: 'Item Added to Inventory',
        title: it.name,
        html: `${annotateKw(it.text)}<br/><span class="small muted">Added to your Item Stash!</span>`,
        tone: 'emerald',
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
    } else if (c.id === 'multiclass') {
      const eligible = run.roster.filter(r => !r.mc);
      if (!eligible.length) {
        run.gold += 15;
        showEventPopup({
          img: npcArtSrc('npc_trainer'),
          eyebrow: 'Training Bonus',
          title: '+15g Compensation',
          body: 'Every hero in your party already has a Multiclass! The trainer hands you +15g instead.',
          tone: 'gold',
          cta: 'To the Shop',
          onClose: () => wipeToShop(run),
        });
        return;
      }
      S.choiceSub = { kind: 'multiclass', hero: null }; render();
    } else if (c.id === 'recruit') {
      if (run.roster.length >= ECON.boardMax + ECON.benchMax) {
        run.gold += 15;
        showEventPopup({
          img: npcArtSrc('npc_toblen'),
          eyebrow: 'Roster Full',
          title: '+15g Tavern Rebate',
          body: 'Your board and bench are full! Toblen slides you +15g instead.',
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
    const sub = S.choiceSub;
    const trainerSrc = npcArtSrc('npc_trainer');
    const trainerBanner = (title, note) => trainerSrc
      ? `<div class="npc-banner"><img src="${trainerSrc}" alt="Class Trainer" /><div><h2 class="serif" style="margin:0;">${title}</h2>${note ? `<p class="small muted" style="margin:4px 0 0;">${note}</p>` : ''}</div></div>`
      : `<h2 class="serif">${title}</h2>${note ? `<p class="small muted mt-8">${note}</p>` : ''}`;
    if (sub.kind === 'training') {
      panel.innerHTML = `${trainerBanner('Training — Pick a Hero (+2 Key Stat)', 'A seasoned veteran drills one hero in their primary discipline.')}<div class="choice-grid" id="subGrid"></div>`;
      const g = $('#subGrid', panel);
      for (const rec of run.roster) {
        const def = HEROES[rec.id];
        const b = el('button', 'choice-card');
        b.innerHTML = `<div class="hc-top"><div class="portrait sm"><img src="${portraitSrc(rec.id)}" /></div><div><div class="choice-title">${esc(def.name)}</div><div class="small muted">+2 ${def.key} (now ${previewStats(rec).stats[def.key]} &rarr; ${previewStats(rec).stats[def.key] + 2})</div></div></div>`;
        b.onclick = () => {
          rec.train[def.key] = (rec.train[def.key] || 0) + 2;
          S.choiceSub = null;
          showEventPopup({
            img: portraitSrc(rec.id),
            eyebrow: 'Training Complete',
            title: `${def.name} Gained +2 ${def.key}!`,
            body: `${def.name}'s ${STAT_NAME[def.key]} is now ${previewStats(rec).stats[def.key]}.`,
            tone: 'emerald',
            cta: 'To the Shop',
            onClose: () => wipeToShop(run),
          });
        };
        g.appendChild(b);
      }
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
          addHero(run, id, { spent: 0 });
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
    const act = run.act || 1;
    const meta = getActMeta(act);
    const bossEnc = getRunEncounter(run);
    const panel = el('section', 'vellum-panel');
    panel.style.maxWidth = '920px';
    panel.style.margin = '12px auto';
    const maxTier = meta.maxTier || 2;
    const promoHeroes = run.roster.filter(r => r.tier < maxTier);
    const campSrc = npcArtSrc(meta.campfireArt || 'event_campfire');

    panel.innerHTML = `
      <div class="sec-label">Campfire Before the Act ${act} Boss</div>
      <h2 class="serif mt-8" style="font-size:24px;">Rest Before ${esc(bossEnc.name)}</h2>
      ${campSrc ? `<img class="campfire-scene" src="${campSrc}" alt="Campfire Rest" />` : ''}
      <p class="small muted">Choose one Campfire blessing before facing the Act ${act} Boss:</p>
      <div class="choice-grid" id="campGrid"></div>
    `;
    const g = $('#campGrid', panel);

    // 1. Rank Up
    const c1 = el('div', 'choice-card');
    c1.innerHTML = `
      <div>
        <div class="choice-icon">⚔</div>
        <div class="choice-title mt-8">Rank Up a Hero</div>
        <p class="small muted mt-8">Promote a hero to their next tier (up to Tier ${maxTier} in Act ${act}).</p>
      </div>
      <div class="row" id="campRankBtns"></div>
    `;
    const rb = $('#campRankBtns', c1);
    if (!promoHeroes.length) {
      rb.innerHTML = `<span class="small muted">All heroes are already Tier ${maxTier}.</span>`;
    } else {
      for (const rec of promoHeroes) {
        const b = el('button', 'btn emerald sm', `Promote ${esc(HEROES[rec.id].name)} → T${rec.tier + 1}`);
        b.onclick = () => {
          const wasT1 = rec.tier < 2;
          rec.tier++;
          if (wasT1) openPathPicker(rec, () => wipeToShop(run));
          else wipeToShop(run);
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
        <div class="choice-title mt-8">Campfire Ward</div>
        <p class="small muted mt-8">Every hero begins the Act ${act} Boss fight with a 4d10 + CON Ward.</p>
      </div>
      <span class="btn primary sm">Bless Party</span>
    `;
    c2.onclick = () => {
      run.campWard = true;
      showEventPopup({
        svg: itemIconSVG('shield', 'Rare', 52),
        eyebrow: 'Campfire Blessing',
        title: 'Campfire Ward Bestowed!',
        body: `Every hero will begin ${bossEnc.name} with a 4d10 + CON Ward.`,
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
        <p class="small muted mt-8">${run.piggy.broken ? 'Restore your broken Piggy Bank for another free loss safety net.' : 'Your Piggy Bank is still intact!'}</p>
      </div>
      <span class="btn primary sm">${run.piggy.broken ? 'Restore Free Loss' : 'Already Intact'}</span>
    `;
    if (run.piggy.broken) {
      c3.onclick = () => {
        run.piggy.broken = false;
        showEventPopup({
          svg: piggyIconSVG(false, 56),
          eyebrow: 'Campfire Repair',
          title: 'Piggy Bank Mended!',
          body: `Your Piggy Bank is whole again before ${bossEnc.name}.`,
          tone: 'emerald',
          cta: 'Final Shop',
          onClose: () => wipeToShop(run),
        });
      };
    }
    g.appendChild(c3);

    app.appendChild(panel);
  }

  // ---------------- Rousing Shop & Act Clear (Act 1 -> 2, Act 2 -> 3) ----------------
  function renderActClearScreen(app) {
    const run = S.run;
    const act = run.act || 1;
    const nextMeta = getActMeta(act + 1);
    run.homebrewUnlocked = true;
    run.houseRules = run.houseRules || [];
    if (!S.rousingDraft || S.rousingDraftAct !== act) {
      S.rousingDraft = rollHomebrewOffers(run, 3);
      S.rousingDraftAct = act;
      S.rousingPicked = false;
    }
    const artKey = act === 1 ? 'event_rousing_act2' : 'event_campfire_act3';
    const artSrc = npcArtSrc(artKey);
    const panel = el('section', 'vellum-panel');
    panel.style.maxWidth = '960px';
    panel.style.margin = '14px auto';
    panel.style.textAlign = 'center';
    panel.innerHTML = `
      <div class="sec-label">Act ${act} Cleared — Rousing Shop &amp; Homebrew Unlock!</div>
      <h2 class="serif mt-8" style="font-size:28px;color:var(--emerald);">
        ${act === 1 ? 'Nezznar Falls! Homebrew Rules Unlocked!' : 'Blackrazor Shattered! Descend to the Nine Hells'}
      </h2>
      ${artSrc ? `<img class="act-banner-img mt-12" src="${artSrc}" alt="${esc(nextMeta.name)}" />` : ''}
      <p class="muted" style="max-width:680px;margin:0 auto;">
        ${S.rousingPicked
          ? `Homebrew rule claimed! Your party also receives <b>+15g</b>, a mended Piggy Bank, <b>Tier ${nextMeta.maxTier}</b> rank-ups, and permanent access to the <b>Homebrew</b> shelf in The Shop.`
          : `Choose <b>1 of 3 Homebrew (House Rules)</b> for FREE to kick off <b>${esc(nextMeta.name)}</b>. Homebrew is now permanently unlocked in The Shop!`}
      </p>
      <div class="hb-grid mt-12" id="rousingHbGrid" style="text-align:left;"></div>
      <div class="row mt-12" style="justify-content:center;">
        <button class="btn primary lg" id="btnNextAct" ${S.rousingPicked ? '' : 'disabled'}>⚔ Enter ${esc(nextMeta.name)} (+15g) &rarr;</button>
      </div>
    `;
    const g = $('#rousingHbGrid', panel);
    for (const ho of S.rousingDraft) {
      const hr = HOMEBREW_RULES[ho.id];
      if (!hr) continue;
      const pickedThis = S.rousingPicked === ho.id;
      const c = el('div', `hb-card${S.rousingPicked && !pickedThis ? ' sold' : ''}`);
      c.innerHTML = `
        <div>
          <div class="row between">
            <span class="rar-pill rar-${hr.rar === 'Legendary' ? 'Epic' : esc(hr.rar)}">${esc(hr.rar)}</span>
            <span style="font-size:16px;">${hr.glyph}</span>
          </div>
          <div class="serif mt-8" style="font-size:15px;font-weight:800;">${esc(hr.name)}</div>
          <div class="small muted" style="margin-top:4px;">${esc(hr.text)}</div>
        </div>
        <button class="btn ${pickedThis ? 'emerald' : 'primary'} sm" data-pick-hb ${S.rousingPicked ? 'disabled' : ''}>${pickedThis ? '✓ Claimed' : 'Claim Free Rule'}</button>
      `;
      $('[data-pick-hb]', c).onclick = () => {
        if (S.rousingPicked) return;
        S.rousingPicked = ho.id;
        if (!run.houseRules.includes(ho.id) && run.houseRules.length < HOMEBREW_MAX) run.houseRules.push(ho.id);
        toast(`Homebrew Activated: ${hr.name}!`);
        render();
      };
      g.appendChild(c);
    }
    $('#btnNextAct', panel).onclick = () => {
      S.rousingDraft = null;
      S.rousingPicked = false;
      advanceToNextAct();
    };
    app.appendChild(panel);
  }

  // ---------------- End Screen ----------------
  function renderEndScreen(app) {
    const run = S.run;
    const act = run.act || 1;
    const won = S.screen === 'victory';
    const vicSrc = won ? npcArtSrc('event_victory_act3') : null;
    const panel = el('section', 'vellum-panel');
    panel.style.maxWidth = '920px';
    panel.style.margin = '16px auto';
    panel.style.textAlign = 'center';
    panel.innerHTML = `
      <div class="sec-label">${won ? 'All 3 Acts Cleared — Campaign Victory!' : `Run Ended in Defeat · Act ${act}`}</div>
      <h2 class="serif mt-8" style="font-size:30px;color:${won ? 'var(--emerald)' : 'var(--crimson)'};">
        ${won ? 'Orcus Falls · Heroes of the Nine Hells!' : `Defeated at Act ${act} Fight ${run.fight + 1}: ${esc(getRunEncounter(run).name)}`}
      </h2>
      ${vicSrc ? `<img class="act-banner-img mt-12" src="${vicSrc}" alt="Campaign Victory" />` : ''}
      <p class="muted">Seed #${S.seed} · Final Gold: ${run.gold}g · Fights Played: ${run.history.length}</p>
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
            <div class="sec-label">Fight ${res.fight + 1} Complete · ${res.t.toFixed(1)}s</div>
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
        <div class="row mt-12" style="justify-content:flex-end;"><button class="btn vellum-btn" id="btnCloseM">Close</button></div>
      `;
      $('#btnCloseM', box).onclick = () => { S.modal = null; render(); };
      bg.onclick = e => { if (e.target === bg) { S.modal = null; render(); } };
    } else if (m.kind === 'rules') {
      box.innerHTML = `
        <h2 class="serif">Basements &amp; Basilisks v0.25 Rules</h2>
        <ul class="small" style="line-height:1.55;padding-left:18px;">
          <li><b>Act 1 Loop:</b> Pick 1 of 3 starters &rarr; Shop &rarr; 5 Procedural Phandelver Fights on 8&times;8 South-vs-North maps (Choice Cards after Fights 1–4) &rarr; Campfire &rarr; Boss <b>Nezznar</b>.</li>
          <li><b>Terrain &amp; Deployment:</b> Deploy in the South (rows 6–8) facing enemies in the North. Walls, Pillars, and the Spell Forge block movement and ranged line of sight; Water, Chasms, and Crates block movement but can be shot over. Watchtowers grant +1 range; Webs Restrain heroes.</li>
          <li><b>Tiers &amp; Growth:</b> Buying a 2nd copy of a hero ranks them up to <b>Tier 2</b> (+1 weapon die, higher HP, stronger ability, and a permanent Path A/B choice).</li>
          <li><b>Resistance &amp; Evasion:</b> AC reduces physical damage and SR reduces magic damage by <code>R / (R + 20)</code>. <b>Radiant</b> ignores both. <b>Evasion</b> (cap 50%) dodges attacks only; <b>Pierce</b> reduces enemy Evasion.</li>
          <li><b>Ability Rolls:</b> Every cast rolls <code>d20 + key modifier</code> (half-point modifiers round randomly on .5). Nat 1 = Fizzle (half charge back); Nat 20 = Crit (dice doubled).</li>
          <li><b>Conditions:</b> Hover any underlined keyword on a card to see its rules. <i>Restrained</i> stops movement, slows attacks 50%, and casts with Disadvantage. <i>Hunter's Mark</i> and <i>Hex</i> stay on the target until it dies. <i>Wild Shape</i> grants a bonus HP bar until depleted.</li>
          <li><b>Items &amp; Economy:</b> Uncommon (8g) · Rare (15g) · Epic (24g), 2 slots per hero, 66% sell-back. Win +20g, interest +1g per 5g saved (up to 20g). First loss breaks the Piggy Bank for a free retry; second loss ends the run.</li>
        </ul>
        <div class="row mt-12" style="justify-content:flex-end;"><button class="btn primary" id="btnCloseR">Got It</button></div>
      `;
      $('#btnCloseR', box).onclick = () => { S.modal = null; render(); };
      bg.onclick = e => { if (e.target === bg) { S.modal = null; render(); } };
    }

    bg.appendChild(box);
    app.appendChild(bg);
  }

  // Expose tiny debug handle & boot
  window.BB = { state: S, startNewRun };
  document.addEventListener('DOMContentLoaded', render);
  if (document.readyState !== 'loading') render();
})();
