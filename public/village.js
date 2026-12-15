'use strict';
/* La scène : Winton, un village en feu, la nuit. Tout est animé en continu :
   flammes, fumée, braises, étoiles, brume, lucioles, yeux des loups dans la forêt,
   et les joueurs réunis sur la place pavée, autour du puits. */

const Village = (() => {
  let cv, ctx, W = 0, H = 0, S = 1, DPR = 1;
  let focusL = 0, focusR = 0;
  let last = performance.now() / 1000, T = 0;
  let nightT = 1, nightTarget = 1;
  let mood = 'normal', moodT = 0;
  let players = [];            // ce qu'on dessine (positions calculées)
  let data = [];               // données reçues
  const bubbles = new Map();   // id -> {text, until}
  const deathAnim = new Map(); // id -> début
  const prevAlive = new Map();
  let targetable = new Set(), selected = new Set(), voteLines = [], votesCount = new Map();
  let hover = null, onPick = null, meId = null, panneau = null;
  let spots = [], cleMaisons = '', brulees = new Set(); // emplacements possibles des maisons ; une maison bâtie par joueur
  const NUIT_PHASES = new Set(['voleur', 'cupidon', 'amoureux', 'enfant_sauvage', 'voyante', 'garde', 'loups', 'loup_noir', 'loup_blanc', 'sorciere', 'joueur_flute']);
  // conseil autour du puits : rondins, déplacements libres pendant le débat
  let geo = null, slots = [], phaseCour = 'lobby', movable = false, onMove = null, marque = null, portee = false, ombres = [];
  const cur = new Map();
  let flashCol = null, flashT = 0;
let houses = [], trees = [], stars = [], hills = [], hills2 = [], eyes = [], flies = [], clouds = [];
  const parts = [];
  let sprites = {};
  let lightCv, lctx;
let pave = null, paveCle = '', braseros = [], etals = [];
let place = null, sol = null, mairie = null, decor = [], tours = [];
let bordel = null; // la maison close de Bérangère, sur un emplacement que personne n'habite
  // Vue plongeante : l'horizon est haut, le puits au milieu de la place.
  const HOR = 0.30, FEU = 0.62;

  // ---------------------------------------------------------------- préparation

  function sprite(r, stops) {
    const c = document.createElement('canvas');
    c.width = c.height = r * 2;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(r, r, 0, r, r, r);
    stops.forEach(([o, col]) => gr.addColorStop(o, col));
    g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2);
    return c;
  }

  function rand(a, b) { return a + Math.random() * (b - a); }

  function build() {
    const horizon = H * HOR;
    stars = Array.from({ length: 220 }, () => ({ x: Math.random(), y: Math.random() * (HOR - 0.02), r: Math.random() * 1.4 + 0.3, ph: Math.random() * 7, sp: rand(0.5, 2.5) }));
    const ridge = (n, base, amp, seed) => Array.from({ length: n + 1 }, (_, i) => {
      const x = i / n;
      return base - (Math.sin(x * 7 + seed) * 0.5 + Math.sin(x * 17 + seed * 2) * 0.3 + Math.sin(x * 37 + seed) * 0.15) * amp;
    });
    hills = ridge(80, horizon - 40 * S, 55 * S, 1.3);
    hills2 = ridge(80, horizon - 5 * S, 30 * S, 4.1);
    trees = [];
    for (let x = -20; x < W + 20; x += rand(9, 18) * S) trees.push({ x, h: rand(40, 85) * S, w: rand(14, 22) * S, y: horizon + rand(-4, 6) * S });
    clouds = Array.from({ length: 6 }, () => ({ x: Math.random() * W, y: rand(0.06, 0.3) * H, w: rand(160, 320) * S, sp: rand(4, 12) * S }));

    buildHouses();
    eyes = Array.from({ length: 7 }, () => ({ x: Math.random(), y: rand(-6, 14), open: 0, next: rand(2, 12), dur: rand(2, 5), size: rand(0.8, 1.3) }));
    flies = Array.from({ length: 26 }, () => ({ x: Math.random() * W, y: rand(horizon, H), vx: rand(-10, 10), vy: rand(-6, 6), ph: Math.random() * 7 }));
  }

  /** Taille d'une maison selon sa profondeur : minuscules à l'horizon, grandes au premier plan. */
  function tailleMaison(y) {
    const f = y / H;
    if (f <= HOR + 0.135) return 0.42 + ((f - HOR - 0.03) / 0.105) * 0.38;
    return Math.min(1.6, 0.8 + ((f - HOR - 0.135) / 0.25) * 0.7);
  }

  /** Le village entier : la place au centre, des maisons tout autour jusqu'aux bords, la mairie, le rempart. */
  function buildHouses() {
    const L = focusL, span = Math.max(400, (focusR || W) - focusL);
    const cx = L + span / 2, cy = H * FEU;
    const ryJ = Math.max(Math.min(span * 0.42 * 0.55, H * 0.21), 150 * S);
    const rx = Math.max(span * 0.42, ryJ * 1.3) + 40 * S, ry = ryJ + 30 * S;
    place = { cx, cy, rx, ry };
    spots = []; cleMaisons = '';
    // tirage fixe : le village ne se redessine pas autrement à chaque arrivée
    let graine = 20241207;
    const alea = () => {
      graine = (graine + 0x6D2B79F5) | 0;
      let t = Math.imul(graine ^ (graine >>> 15), 1 | graine);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const rand = (a, b) => a + alea() * (b - a);
    // le panneau à l'entrée du village, côté gauche de la place
    panneau = { x: L + span * 0.07 + 50 * S, y: H * (HOR + 0.2), sc: S * 0.95 };
    // la mairie, face à la place, dans l'axe du feu
    mairie = { x: cx, y: cy - ry + 6 * S };
    const libre = (x, y, w, hTot) => {
      const dy = (y - cy) / ry;
      // pas sur la place, ni devant elle
      if (Math.abs(dy) < 1 && Math.abs(x - cx) < rx * Math.sqrt(1 - dy * dy) + w * 0.7) return false;
      if (y > cy) {
        // devant la place : le toit ne doit pas mordre sur le cercle des joueurs
        const dyT = (y - hTot - cy) / ry, bord = Math.abs(x - cx) - w / 2;
        if (Math.abs(dyT) < 1 && bord < rx * 0.86 * Math.sqrt(1 - dyT * dyT)) return false;
        if (y - hTot < cy + ry && bord < rx * 0.5) return false;
      }
      if (Math.abs(x - panneau.x) < 110 * S && Math.abs(y - panneau.y) < 90 * S) return false;
      if (Math.abs(x - mairie.x) < 150 * S + w * 0.5 && y > mairie.y - 70 * S && y < mairie.y + 50 * S) return false;
      return true;
    };
    let k = 0;
    // rangées successives de l'horizon jusqu'au bas de l'écran
    for (let y0 = H * (HOR + 0.03); y0 < H * 1.08;) {
      const sc = tailleMaison(y0);
      const pas = 215 * S * sc;
      for (let x = -40 * S + alea() * pas * 0.5; x < W + 60 * S; x += pas * rand(0.85, 1.2)) {
        const w = rand(95, 135) * S * sc;
        const y = y0 + rand(-8, 8) * S * sc;
        const hh = w * rand(0.55, 0.7), roof = w * rand(0.45, 0.6);
        if (!libre(x, y, w, hh + roof)) continue;
        if (alea() < 0.16) continue; // une ruelle
        spots.push({
          x, y, w, h: hh, roof, sc,
          wall: ['#6e5a45', '#7a6650', '#5d4c3b', '#857057', '#8c7a62', '#6a5442'][k % 6], roofCol: ['#4a3826', '#5a4029', '#3f3022', '#6b4a2b', '#7a3a26'][(k * 3) % 5],
          fire: false, fireAmt: 0, seed: alea() * 10, win: alea() < 0.7,
        });
        k++;
      }
      y0 += 62 * S * sc;
    }
    // tonneaux, charrettes, caisses dans les ruelles (jamais là où une maison pourrait se bâtir)
    decor = [];
    for (let essai = 0; essai < 300 && decor.length < 12; essai++) {
      const x = rand(0, W), y = rand(H * (HOR + 0.06), H * 0.98), sc = tailleMaison(y) * 0.8;
      if (!libre(x, y, 90 * S * sc, 60 * S * sc)) continue;
      if (spots.some((h) => Math.abs(h.x - x) < h.w * 0.75 + 30 * S * sc && Math.abs(h.y - y) < 40 * S * sc)) continue;
      if (decor.some((d) => Math.hypot(d.x - x, d.y - y) < 120 * S)) continue;
      decor.push({ x, y, sc, type: ['tonneaux', 'charrette', 'caisses', 'tonneaux', 'foin'][decor.length % 5] });
    }
    // le rempart à l'horizon, avec ses tours
    tours = [];
    for (let x = rand(30, 120) * S; x < W; x += rand(200, 300) * S) tours.push(x);
    sol = null; paveCle = '';
    choisirMaisons();
  }

  /**
   * Une maison par villageois : on bâtit les emplacements les plus proches de la place,
   * et chacun reçoit celle qui fait face à son rondin. Plus il y a de joueurs, plus le village s'étend.
   */
  function choisirMaisons() {
    if (!place) return;
    const gens = data.filter((p) => !p.spectator);
    const cle = gens.map((p) => p.id).join(',') + '|' + spots.length;
    if (cle !== cleMaisons) {
      cleMaisons = cle;
      const avant = new Map(houses.map((h) => [h.owner, h]));
      const loin = (h) => Math.hypot((h.x - place.cx) / place.rx, (h.y - place.cy) / place.ry);
      const pool = [...spots].sort((a, b) => loin(a) - loin(b)).slice(0, gens.length);
      const n = gens.length;
      houses = [];
      gens.forEach((p, i) => {
        const a = Math.PI / 2 + (i / Math.max(1, n)) * Math.PI * 2 + (n % 2 ? 0 : Math.PI / n);
        const sx = place.cx + Math.cos(a) * place.rx, sy = place.cy + Math.sin(a) * place.ry;
        let best = -1, bd = Infinity;
        pool.forEach((h, j) => { if (h) { const d = Math.hypot(h.x - sx, (h.y - sy) * 1.4); if (d < bd) { bd = d; best = j; } } });
        if (best < 0) return;
        const h = { ...pool[best], owner: p.id };
        pool[best] = null;
        const o = avant.get(p.id);
        if (o) { h.fire = o.fire; h.fireAmt = o.fireAmt; } else if (brulees.has(p.id)) { h.fire = true; h.fireAmt = 0.9; }
        houses.push(h);
      });
      houses.sort((a, b) => a.y - b.y);
      placerBordel(loin);
    }
    for (const h of houses) h.name = gens.find((p) => p.id === h.owner)?.name || '';
  }

  /** Bérangère garde sa maison tant que l'emplacement reste libre ; sinon elle s'installe au plus près de la place. */
  function placerBordel(loin) {
    const pris = (s) => houses.some((h) => h.x === s.x && h.y === s.y);
    if (bordel && spots.some((s) => s.x === bordel.x && s.y === bordel.y) && !pris(bordel)) return;
    const ok = (s) => !pris(s) && s.x > W * 0.06 && s.x < W * 0.94 && s.y > H * (HOR + 0.07) && s.y < H * 0.92;
    const s = [...spots].sort((a, b) => loin(a) - loin(b)).find(ok);
    bordel = s ? { ...s, seed: s.seed + 3 } : null;
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * DPR; cv.height = H * DPR;
    lightCv.width = Math.ceil(W / 2); lightCv.height = Math.ceil(H / 2);
    S = Math.max(0.55, Math.min(1.6, Math.min(H / 900, W / 1300)));
    if (!focusR) focusR = W;
    build();
    layout();
  }

  // ---------------------------------------------------------------- particules

  function emit(type, x, y, o = {}) {
    if (parts.length > 900) return;
    const p = { type, x, y, vx: o.vx ?? rand(-8, 8) * S, vy: o.vy ?? rand(-70, -30) * S, life: 0, max: o.max ?? rand(0.6, 1.2), size: o.size ?? rand(10, 22) * S, rot: Math.random() * 7 };
    parts.push(p);
  }

  function fireCenter() {
    return { x: (focusL + focusR) / 2, y: H * FEU };
  }

  function updateParticles(dt) {
    const fc = fireCenter();
    const vent = Math.sin(T * 0.3) * 12 * S + 8 * S;
    // braseros de la place
    for (const b of braseros) {
      const z = b.sc, by = b.y - 44 * z;
      emit('flame', b.x + rand(-8, 8) * z, by - rand(0, 4) * z, { vy: rand(-70, -40) * z, size: rand(7, 13) * z, max: rand(0.35, 0.7) });
      if (Math.random() < 0.15) emit('ember', b.x + rand(-6, 6) * z, by - 8 * z, { vy: rand(-100, -50) * z, vx: rand(-20, 20) * z, size: rand(1, 2) * z, max: rand(1, 2.5) });
      if (Math.random() < 0.05) emit('smoke', b.x, by - 30 * z, { vy: rand(-30, -20) * z, size: rand(10, 16) * z, max: rand(2, 4) });
    }
    // maisons en feu
    for (const h of houses) {
      if (!h.fire) continue;
      if (h.fireAmt < 1) h.fireAmt = Math.min(1, h.fireAmt + dt * 0.2);
      const k = h.fireAmt, z = S * (h.sc || 1);
      for (let i = 0; i < 3 * k; i++) {
        const u = Math.random();
        const rx = h.x - h.w / 2 + u * h.w;
        const ry = h.y - h.h - (1 - Math.abs(u - 0.5) * 2) * h.roof * 0.9;
        emit('flame', rx, ry + rand(0, 10) * z, { vy: rand(-90, -40) * z, size: rand(12, 26) * z * k, max: rand(0.4, 0.9) });
      }
      if (Math.random() < 0.3 * k) emit('ember', h.x + rand(-h.w / 3, h.w / 3), h.y - h.h - h.roof * 0.6, { vy: rand(-120, -50) * z, vx: rand(-20, 40) * z, size: rand(1, 2.2) * z, max: rand(2, 4) });
      if (Math.random() < 0.35 * k) emit('smoke', h.x + rand(-h.w / 4, h.w / 4), h.y - h.h - h.roof, { vy: rand(-35, -20) * z, size: rand(30, 50) * z, max: rand(4, 7) });
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += dt;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      const k = p.life / p.max;
      if (p.type === 'flame') { p.vx += (fc.x - p.x) * 0.0 + vent * 0.4 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      else if (p.type === 'smoke') { p.x += (p.vx + vent * (0.6 + k)) * dt; p.y += p.vy * dt; p.size += 14 * S * dt; }
      else { p.vx += Math.sin(T * 3 + p.rot) * 20 * S * dt + vent * 0.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy *= 0.995; }
    }
  }

  function drawParticles(type) {
    for (const p of parts) {
      if (p.type !== type) continue;
      const k = p.life / p.max;
      if (type === 'flame') {
        const spr = k < 0.25 ? sprites.flameW : k < 0.6 ? sprites.flameO : sprites.flameR;
        const s = p.size * (1 - k * 0.6);
        ctx.globalAlpha = (1 - k) * 0.9;
        ctx.drawImage(spr, p.x - s, p.y - s, s * 2, s * 2);
      } else if (type === 'smoke') {
        ctx.globalAlpha = Math.sin(k * Math.PI) * (0.16 + 0.12 * (1 - nightT));
        ctx.drawImage(sprites.smoke, p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
      } else {
        ctx.globalAlpha = (1 - k) * (0.6 + Math.sin(T * 20 + p.rot) * 0.4);
        ctx.fillStyle = k < 0.5 ? '#ffd27a' : '#ff7a2a';
        ctx.fillRect(p.x, p.y, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- décor

  function mix(a, b, t) { return a.map((v, i) => v + (b[i] - v) * t); }
  function rgb(c, a = 1) { return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`; }

  function drawSky() {
    const n = nightT;
    const top = mix([92, 150, 205], [6, 8, 24], n);
    const mid = mix([170, 200, 225], [26, 18, 48], n);
    const bot = mix([245, 205, 150], [96, 36, 22], n);
    const g = ctx.createLinearGradient(0, 0, 0, H * 0.56);
    g.addColorStop(0, rgb(top)); g.addColorStop(0.6, rgb(mid)); g.addColorStop(1, rgb(bot));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.56);

    // étoiles
    if (n > 0.05) {
      for (const s of stars) {
        const a = (0.5 + Math.sin(T * s.sp + s.ph) * 0.5) * n * 0.9;
        ctx.fillStyle = `rgba(255,250,235,${a})`;
        ctx.fillRect(s.x * W, s.y * H, s.r * S, s.r * S);
      }
      // étoile filante
      const cyc = T % 13;
      if (cyc < 0.8) {
        const k = cyc / 0.8, sx = W * 0.2 + k * W * 0.3, sy = H * 0.08 + k * H * 0.12;
        const g2 = ctx.createLinearGradient(sx, sy, sx - 80 * S, sy - 32 * S);
        g2.addColorStop(0, `rgba(255,255,255,${(1 - k) * n})`); g2.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g2; ctx.lineWidth = 1.5 * S;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 80 * S, sy - 32 * S); ctx.stroke();
      }
    }
    // lune / soleil
    const mx = focusR - (focusR - focusL) * 0.14, my = H * (0.13 + (1 - n) * 0.5);
    if (n > 0.02) {
      ctx.globalAlpha = n;
      ctx.drawImage(sprites.moonGlow, mx - 150 * S, my - 150 * S, 300 * S, 300 * S);
      ctx.fillStyle = '#f4ecd2'; ctx.beginPath(); ctx.arc(mx, my, 38 * S, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(180,170,140,0.45)';
      for (const [dx, dy, r] of [[-12, -8, 8], [10, 6, 6], [-4, 14, 5], [14, -12, 4], [-16, 8, 3]]) { ctx.beginPath(); ctx.arc(mx + dx * S, my + dy * S, r * S, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    if (n < 0.98) {
      const sx = focusL + (focusR - focusL) * 0.16, sy = H * (0.12 + n * 0.5);
      ctx.globalAlpha = 1 - n;
      ctx.drawImage(sprites.sunGlow, sx - 160 * S, sy - 160 * S, 320 * S, 320 * S);
      ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(sx, sy, 34 * S, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // nuages
    for (const c of clouds) {
      c.x += c.sp * 0.016; if (c.x - c.w > W) c.x = -c.w;
      ctx.globalAlpha = 0.18 + (1 - n) * 0.35;
      ctx.drawImage(n > 0.5 ? sprites.cloudN : sprites.cloudD, c.x - c.w / 2, c.y - c.w * 0.18, c.w, c.w * 0.36);
    }
    ctx.globalAlpha = 1;
  }

  function drawRidge(pts, col) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(0, H);
    pts.forEach((y, i) => ctx.lineTo((i / (pts.length - 1)) * W, y));
    ctx.lineTo(W, H); ctx.fill();
  }

  function drawLandscape() {
    const n = nightT;
    drawRidge(hills, rgb(mix([110, 130, 150], [20, 18, 40], n)));
    drawRidge(hills2, rgb(mix([80, 105, 90], [15, 16, 30], n)));
    // forêt
    ctx.fillStyle = rgb(mix([45, 75, 50], [8, 12, 20], n));
    for (const t of trees) {
      ctx.beginPath(); ctx.moveTo(t.x - t.w / 2, t.y); ctx.lineTo(t.x, t.y - t.h); ctx.lineTo(t.x + t.w / 2, t.y); ctx.fill();
    }
    // yeux des loups
    if (n > 0.4) {
      const loups = mood === 'loups';
      for (const e of eyes) {
        e.next -= 0.016;
        if (e.next <= 0) { e.open = e.dur; e.next = rand(loups ? 1 : 4, loups ? 4 : 14); e.x = Math.random(); e.dur = rand(2, 5); }
        if (e.open > 0) {
          e.open -= 0.016;
          const blink = (e.open % 1.7) < 0.1 ? 0.15 : 1;
          const a = Math.min(1, e.open, e.dur - e.open) * blink * (n - 0.4) * 1.6;
          const x = e.x * W, y = H * HOR + e.y * S, s = e.size * S * (loups ? 1.5 : 1);
          ctx.fillStyle = `rgba(255,${loups ? 60 : 200},${loups ? 30 : 60},${a})`;
          ctx.beginPath(); ctx.ellipse(x - 5 * s, y, 2.4 * s, 1.5 * s, 0.2, 0, 7); ctx.ellipse(x + 5 * s, y, 2.4 * s, 1.5 * s, -0.2, 0, 7); ctx.fill();
        }
      }
    }
    // sol : les ruelles pavées couvrent tout le village
    if (!sol) sol = solPave();
    ctx.drawImage(sol, 0, H * HOR, W, H * (1 - HOR));
    if (n > 0.01) { ctx.fillStyle = `rgba(10,8,22,${0.66 * n})`; ctx.fillRect(0, H * HOR, W, H * (1 - HOR)); }
    drawRempart();
    // la place pavée
    const pv = placePavee();
    if (pv) {
      ctx.drawImage(pv.cv, pv.x, pv.y, pv.w, pv.h);
      if (n > 0.01) {
        ctx.save(); ctx.translate(pv.cx, pv.cy); ctx.scale(1, pv.ry / pv.rx);
        ctx.fillStyle = `rgba(10,8,22,${0.62 * n})`; ctx.beginPath(); ctx.arc(0, 0, pv.rx + 2, 0, 7); ctx.fill();
        ctx.restore();
      }
    }
  }

  /** Pavés des ruelles, en perspective : minuscules au loin, plus gros devant. */
  function solPave() {
    const c = document.createElement('canvas');
    c.width = Math.ceil(W); c.height = Math.ceil(H * (1 - HOR));
    const g = c.getContext('2d');
    g.fillStyle = '#4a4038'; g.fillRect(0, 0, c.width, c.height);
    let y = 0, row = 0;
    while (y < c.height) {
      const prof = y / c.height;
      const ph = (2.5 + prof * 12) * S, pw = ph * 1.8;
      let x = (row % 2 ? -pw / 2 : 0) - Math.random() * pw * 0.3;
      while (x < c.width) {
        const w = pw * (0.75 + Math.random() * 0.45);
        const v = 92 + Math.random() * 34 | 0, t = Math.random() * 12 - 6;
        g.fillStyle = `rgb(${v + t + 6},${v + t * 0.5 - 2},${v - 14})`;
        g.beginPath(); g.roundRect(x + 0.8, y + 0.8, w - 1.8, ph - 1.8, Math.min(3, ph * 0.3)); g.fill();
        if (ph > 5) { g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x + 2, y + 1.2, w - 5, Math.max(1, ph * 0.16)); }
        if (Math.random() < 0.03) { g.fillStyle = 'rgba(80,100,50,0.5)'; g.fillRect(x + w - 2, y + 1, 2, ph - 2); }
        x += w;
      }
      y += ph; row++;
    }
    // le sol s'assombrit vers l'horizon (brume)
    const f = g.createLinearGradient(0, 0, 0, c.height * 0.35);
    f.addColorStop(0, 'rgba(120,120,130,0.55)'); f.addColorStop(1, 'rgba(120,120,130,0)');
    g.fillStyle = f; g.fillRect(0, 0, c.width, c.height * 0.35);
    return c;
  }

  /** Le rempart de pierre qui ceint le village, devant la forêt. */
  function drawRempart() {
    const n = nightT, y = H * HOR + 8 * S, h = 20 * S;
    const pierre = rgb(mix([128, 120, 108], [30, 28, 38], n)), ombre = rgb(mix([96, 90, 82], [20, 19, 28], n));
    ctx.fillStyle = pierre; ctx.fillRect(0, y - h, W, h);
    ctx.fillStyle = ombre; ctx.fillRect(0, y - 3 * S, W, 3 * S);
    for (let x = 0; x < W; x += 12 * S) ctx.fillRect(x, y - h - 6 * S, 7 * S, 6 * S);
    ctx.fillStyle = pierre;
    for (let x = 0; x < W; x += 12 * S) ctx.fillRect(x, y - h - 6 * S, 6 * S, 6 * S);
    for (const tx of tours) {
      ctx.fillStyle = ombre; ctx.fillRect(tx - 15 * S, y - 50 * S, 30 * S, 50 * S);
      ctx.fillStyle = pierre; ctx.fillRect(tx - 15 * S, y - 50 * S, 24 * S, 50 * S);
      ctx.fillStyle = rgb(mix([122, 58, 38], [32, 16, 18], n));
      ctx.beginPath(); ctx.moveTo(tx - 19 * S, y - 50 * S); ctx.lineTo(tx, y - 80 * S); ctx.lineTo(tx + 19 * S, y - 50 * S); ctx.fill();
      ctx.fillStyle = n > 0.4 ? `rgba(255,190,90,${n * 0.9})` : '#2a2420';
      ctx.fillRect(tx - 2 * S, y - 40 * S, 4 * S, 7 * S);
    }
  }

  /** La mairie de Winton, face à la place : halle à arcades, étage à colombages, beffroi à horloge. */
  function drawMairie() {
    const { x, y } = mairie, n = nightT;
    const c = (hex) => shade(hex, -n * 0.5);
    const lueur = (a) => `rgba(255,${200 + Math.sin(T * 2.5) * 15 | 0},120,${a})`;
    ctx.save(); ctx.translate(x, y); ctx.scale(S, S);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 3, 125, 11, 0, 0, 7); ctx.fill();
    // marches
    ctx.fillStyle = c('#8d8270'); ctx.fillRect(-22, -3, 44, 5);
    ctx.fillStyle = c('#9e937f'); ctx.fillRect(-17, -7, 34, 4);
    // rez-de-chaussée : halle de pierre à arcades
    ctx.fillStyle = c('#a39883'); ctx.fillRect(-88, -44, 176, 44);
    ctx.fillStyle = c('#8d8270'); for (let i = 1; i < 4; i++) ctx.fillRect(-88, -44 + i * 11, 176, 1.2);
    for (const ax of [-64, -32, 0, 32, 64]) {
      ctx.fillStyle = c('#2a2018'); ctx.beginPath(); ctx.roundRect(ax - 11, -36, 22, 36, [11, 11, 0, 0]); ctx.fill();
      if (n > 0.2) { ctx.fillStyle = lueur(0.15 + n * 0.25); ctx.beginPath(); ctx.roundRect(ax - 11, -36, 22, 36, [11, 11, 0, 0]); ctx.fill(); }
      ctx.strokeStyle = c('#6e6252'); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ax, -25, 12, Math.PI, 0); ctx.stroke();
    }
    // porte de la salle du conseil, sous l'arcade centrale
    ctx.fillStyle = c('#5a3a1f'); ctx.beginPath(); ctx.roundRect(-8, -24, 16, 24, [8, 8, 0, 0]); ctx.fill();
    ctx.fillStyle = c('#c9a24a'); ctx.beginPath(); ctx.arc(4, -11, 1.4, 0, 7); ctx.fill();
    // étage à colombages, en encorbellement
    ctx.fillStyle = c('#5a3a1f'); ctx.fillRect(-94, -48, 188, 5);
    ctx.fillStyle = c('#e3d3a8'); ctx.fillRect(-92, -98, 184, 50);
    ctx.strokeStyle = c('#5a3a1f'); ctx.lineWidth = 3.5;
    ctx.strokeRect(-92, -98, 184, 50);
    for (let bx = -92; bx <= 92; bx += 23) { ctx.beginPath(); ctx.moveTo(bx, -98); ctx.lineTo(bx, -48); ctx.stroke(); }
    ctx.lineWidth = 2.5;
    for (let bx = -92; bx < 92; bx += 46) { ctx.beginPath(); ctx.moveTo(bx, -48); ctx.lineTo(bx + 23, -73); ctx.moveTo(bx + 46, -48); ctx.lineTo(bx + 23, -73); ctx.stroke(); }
    // fenêtres à meneaux
    for (const fx of [-69, -23, 23, 69]) {
      ctx.fillStyle = n > 0.2 ? lueur(0.5 + n * 0.45) : c('#3a4a6a');
      ctx.beginPath(); ctx.roundRect(fx - 8, -92, 16, 18, [3, 3, 0, 0]); ctx.fill();
      ctx.strokeStyle = c('#3d2814'); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(fx, -92); ctx.lineTo(fx, -74); ctx.moveTo(fx - 8, -83); ctx.lineTo(fx + 8, -83); ctx.stroke();
    }
    // balcon d'honneur et blason de Winton
    ctx.fillStyle = c('#5a3a1f'); ctx.fillRect(-20, -54, 40, 4);
    ctx.strokeStyle = c('#5a3a1f'); ctx.lineWidth = 1.5;
    for (let bx = -18; bx <= 18; bx += 6) { ctx.beginPath(); ctx.moveTo(bx, -54); ctx.lineTo(bx, -62); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-20, -62); ctx.lineTo(20, -62); ctx.stroke();
    ctx.fillStyle = c('#8a1f1f'); ctx.beginPath(); ctx.moveTo(-8, -72); ctx.lineTo(8, -72); ctx.lineTo(8, -63); ctx.quadraticCurveTo(0, -56, -8, -63); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c('#e0b84a'); ctx.beginPath(); ctx.moveTo(0, -70); ctx.lineTo(3, -66); ctx.lineTo(0, -61); ctx.lineTo(-3, -66); ctx.closePath(); ctx.fill();
    // bannières aux couleurs de Winton, agitées par le vent
    for (const bx of [-80, 80]) {
      const v = Math.sin(T * 1.6 + bx) * 2;
      ctx.fillStyle = c('#8a1f1f'); ctx.beginPath();
      ctx.moveTo(bx - 6, -96); ctx.lineTo(bx + 6, -96); ctx.lineTo(bx + 6 + v, -60); ctx.lineTo(bx + v, -66); ctx.lineTo(bx - 6 + v, -60); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c('#e0b84a'); ctx.fillRect(bx - 6, -92, 12, 3);
    }
    // toit d'ardoise et lucarnes
    ctx.fillStyle = c('#4a4450'); ctx.beginPath(); ctx.moveTo(-104, -96); ctx.lineTo(-70, -142); ctx.lineTo(70, -142); ctx.lineTo(104, -96); ctx.fill();
    ctx.strokeStyle = c('#3a3440'); ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) { const yy = -96 - i * 9.2, dx = 104 - i * 6.8; ctx.beginPath(); ctx.moveTo(-dx, yy); ctx.lineTo(dx, yy); ctx.stroke(); }
    for (const lx of [-55, 55]) {
      ctx.fillStyle = c('#e3d3a8'); ctx.fillRect(lx - 8, -124, 16, 16);
      ctx.fillStyle = n > 0.2 ? lueur(0.4 + n * 0.4) : c('#3a4a6a'); ctx.fillRect(lx - 5, -120, 10, 10);
      ctx.fillStyle = c('#4a4450'); ctx.beginPath(); ctx.moveTo(lx - 11, -123); ctx.lineTo(lx, -134); ctx.lineTo(lx + 11, -123); ctx.fill();
    }
    // beffroi
    ctx.fillStyle = c('#988c78'); ctx.fillRect(-20, -196, 40, 56);
    ctx.fillStyle = c('#857a68'); ctx.fillRect(-20, -196, 7, 56);
    // horloge
    ctx.fillStyle = c('#6e6252'); ctx.beginPath(); ctx.arc(0, -162, 13, 0, 7); ctx.fill();
    ctx.fillStyle = n > 0.2 ? lueur(0.55 + n * 0.4) : c('#efe6cc'); ctx.beginPath(); ctx.arc(0, -162, 10.5, 0, 7); ctx.fill();
    ctx.fillStyle = c('#2a2018');
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ctx.fillRect(Math.cos(a) * 8.5 - 0.7, -162 + Math.sin(a) * 8.5 - 0.7, 1.4, 1.4); }
    ctx.strokeStyle = c('#2a2018'); ctx.lineCap = 'round';
    const aM = T * 0.25, aH = T * 0.25 / 12;
    ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, -162); ctx.lineTo(Math.sin(aH) * 5.5, -162 - Math.cos(aH) * 5.5); ctx.stroke();
    ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(0, -162); ctx.lineTo(Math.sin(aM) * 8, -162 - Math.cos(aM) * 8); ctx.stroke();
    ctx.lineCap = 'butt';
    // chambre des cloches, la cloche se balance
    ctx.fillStyle = c('#8d8270'); ctx.fillRect(-24, -200, 48, 5);
    ctx.fillStyle = c('#988c78'); ctx.fillRect(-18, -228, 36, 28);
    ctx.fillStyle = c('#1d1814'); ctx.beginPath(); ctx.roundRect(-11, -224, 22, 22, [11, 11, 0, 0]); ctx.fill();
    ctx.save(); ctx.translate(0, -221); ctx.rotate(Math.sin(T * 1.2) * 0.15);
    ctx.fillStyle = c('#b58a2a'); ctx.beginPath(); ctx.moveTo(-6, 14); ctx.quadraticCurveTo(-6, 2, 0, 1); ctx.quadraticCurveTo(6, 2, 6, 14); ctx.closePath(); ctx.fill();
    ctx.restore();
    // créneaux, flèche et girouette
    ctx.fillStyle = c('#8d8270'); ctx.fillRect(-22, -232, 44, 5);
    for (let i = -22; i < 22; i += 11) ctx.fillRect(i, -239, 6, 7);
    ctx.fillStyle = c('#4a4450'); ctx.beginPath(); ctx.moveTo(-15, -232); ctx.lineTo(0, -282); ctx.lineTo(15, -232); ctx.fill();
    ctx.strokeStyle = c('#c9a24a'); ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(0, -282); ctx.lineTo(0, -298); ctx.stroke();
    const fl = Math.sin(T * 2) * 2;
    ctx.fillStyle = c('#8a1f1f'); ctx.beginPath(); ctx.moveTo(0, -298); ctx.lineTo(16, -295 + fl); ctx.lineTo(0, -290); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  /** Petits objets dans les ruelles. */
  function drawDecor(d) {
    const z = d.sc * S, n = nightT;
    const c = (hex) => shade(hex, -n * 0.5);
    ctx.save(); ctx.translate(d.x, d.y); ctx.scale(z, z);
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(0, 2, 34, 7, 0, 0, 7); ctx.fill();
    const tonneau = (x, y) => {
      ctx.fillStyle = c('#6b4423'); ctx.beginPath(); ctx.roundRect(x - 10, y - 26, 20, 26, 6); ctx.fill();
      ctx.fillStyle = c('#3d3d42'); ctx.fillRect(x - 10, y - 20, 20, 2); ctx.fillRect(x - 10, y - 8, 20, 2);
      ctx.fillStyle = c('#8a5a30'); ctx.beginPath(); ctx.ellipse(x, y - 26, 10, 3, 0, 0, 7); ctx.fill();
    };
    const caisse = (x, y, t) => {
      ctx.fillStyle = c('#9a7a4a'); ctx.fillRect(x - t / 2, y - t, t, t);
      ctx.strokeStyle = c('#5e4426'); ctx.lineWidth = 1.5; ctx.strokeRect(x - t / 2, y - t, t, t);
      ctx.beginPath(); ctx.moveTo(x - t / 2, y - t); ctx.lineTo(x + t / 2, y); ctx.stroke();
    };
    if (d.type === 'tonneaux') { tonneau(-12, 0); tonneau(10, 2); tonneau(-1, -24); }
    else if (d.type === 'caisses') { caisse(-10, 0, 20); caisse(12, 2, 16); caisse(-4, -20, 16); }
    else if (d.type === 'foin') {
      ctx.fillStyle = c('#c9a24a'); ctx.beginPath(); ctx.roundRect(-24, -20, 48, 20, 5); ctx.fill();
      ctx.strokeStyle = c('#9a7a30'); ctx.lineWidth = 1;
      for (let i = -20; i < 22; i += 5) { ctx.beginPath(); ctx.moveTo(i, -19); ctx.lineTo(i + 2, -1); ctx.stroke(); }
      ctx.fillStyle = c('#7a5530'); ctx.fillRect(-24, -12, 48, 2.5);
    } else {
      // charrette de foin
      ctx.fillStyle = c('#c9a24a'); ctx.beginPath(); ctx.ellipse(2, -30, 28, 14, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = c('#7a5530'); ctx.fillRect(-28, -30, 60, 12);
      ctx.strokeStyle = c('#5a3a1f'); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(32, -22); ctx.lineTo(58, -14); ctx.stroke();
      for (const rx2 of [-16, 20]) {
        ctx.fillStyle = c('#4a3018'); ctx.beginPath(); ctx.arc(rx2, -10, 11, 0, 7); ctx.fill();
        ctx.fillStyle = c('#8a6a42'); ctx.beginPath(); ctx.arc(rx2, -10, 3, 0, 7); ctx.fill();
        ctx.strokeStyle = c('#8a6a42'); ctx.lineWidth = 1.5;
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(rx2 - Math.cos(a) * 9, -10 - Math.sin(a) * 9); ctx.lineTo(rx2 + Math.cos(a) * 9, -10 + Math.sin(a) * 9); ctx.stroke(); }
      }
    }
    ctx.restore();
  }

  /** Les pavés de la place, dessinés une fois (en perspective) puis réutilisés à chaque image. */
  function placePavee() {
    if (!geo || !place) return null;
    const fc = geo.fc;
    const rx = Math.max(geo.rx * 1.32, place.rx * 1.02), ry = Math.max(geo.ry * 1.38, place.ry * 1.05);
    const cle = [W, H, fc.x | 0, fc.y | 0, rx | 0, ry | 0, slots.length].join(',');
    if (cle !== paveCle) {
      paveCle = cle;
      const c = document.createElement('canvas');
      c.width = Math.ceil(rx * 2 + 4); c.height = Math.ceil(ry * 2 + 4);
      const g = c.getContext('2d'), ox = rx + 2, oy = ry + 2;
      // bordure de terre usée
      const bord = g.createRadialGradient(ox, oy, 0, ox, oy, rx);
      g.save(); g.translate(ox, oy); g.scale(1, ry / rx);
      bord.addColorStop(0.88, 'rgba(96,84,70,1)'); bord.addColorStop(1, 'rgba(96,84,70,0)');
      g.fillStyle = '#5e564c'; g.beginPath(); g.arc(0, 0, rx * 0.97, 0, 7); g.fill();
      g.clip();
      g.setTransform(1, 0, 0, 1, 0, 0);
      // rangées de pavés : plus petits vers le fond
      let y = 0, row = 0;
      while (y < c.height) {
        const prof = y / c.height;
        const ph = (7 + prof * 7) * S, pw = ph * 1.7;
        let x = (row % 2 ? -pw / 2 : 0) - Math.random() * pw * 0.3;
        while (x < c.width) {
          const w = pw * (0.75 + Math.random() * 0.45);
          const v = 110 + Math.random() * 40 | 0, t = Math.random() * 14 - 7;
          g.fillStyle = `rgb(${v + t},${v + t * 0.6 - 4},${v - 10})`;
          g.beginPath(); g.roundRect(x + 1, y + 1, w - 2.2, ph - 2.2, Math.min(4, ph * 0.35)); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x + 2, y + 1.5, w - 5, Math.max(1, ph * 0.18));
          if (Math.random() < 0.05) { g.fillStyle = 'rgba(70,90,50,0.55)'; g.fillRect(x + w - 2, y + 1, 2, ph - 2); }
          x += w;
        }
        y += ph; row++;
      }
      // anneau de pavés plus sombres autour du puits
      g.strokeStyle = 'rgba(40,34,30,0.35)'; g.lineWidth = 7 * S;
      g.beginPath(); g.ellipse(ox, oy, 70 * S, 38 * S, 0, 0, 7); g.stroke();
      // fondu du bord
      g.globalCompositeOperation = 'destination-in';
      g.translate(ox, oy); g.scale(1, ry / rx);
      const fade = g.createRadialGradient(0, 0, rx * 0.8, 0, 0, rx);
      fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = fade; g.fillRect(-rx - 4, -rx - 4, rx * 2 + 8, rx * 2 + 8);
      g.restore();
      pave = { cv: c, cx: fc.x, cy: fc.y, rx, ry, x: fc.x - ox, y: fc.y - oy, w: c.width, h: c.height };
      // braseros et étals autour de la place
      // braseros entre deux joueurs, près des diagonales ; étals aux coins arrière de la place
      const nS = Math.max(1, slots.length), a0 = slots.length ? slots[0].a : Math.PI / 2;
      braseros = [0.25, 0.75, 1.25, 1.75].map((k) => {
        let a = Math.PI * k;
        if (slots.length > 1) {
          const pas = (Math.PI * 2) / nS;
          const i = Math.round((a - a0 - pas / 2) / pas);
          a = a0 + pas / 2 + i * pas;
        }
        const x = fc.x + Math.cos(a) * geo.rx * 1.12, y2 = fc.y + Math.sin(a) * geo.ry * 1.12;
        return { x, y: y2, sc: echelle(y2) };
      });
      etals = [-1, 1].map((cote) => {
        const x = fc.x + cote * rx * 0.74, y2 = fc.y - ry * 0.74;
        return { x, y: y2, sc: echelle(y2) * 0.9, cote, toile: cote < 0 ? '#9c2a24' : '#2a5a8c' };
      });
    }
    return pave;
  }

  function drawHouse(h) {
    const n = nightT, x = h.x, y = h.y, w = h.w, hh = h.h;
    const dark = 1 - n * 0.55;
    const c = (hex, f = 0) => shade(hex, f - (1 - dark));
    // murs
    ctx.fillStyle = c(h.wall); ctx.fillRect(x - w / 2, y - hh, w, hh);
    ctx.fillStyle = c('#3b2a1c');
    ctx.fillRect(x - w / 2, y - hh, w, 4 * S); ctx.fillRect(x - w / 2, y - 5 * S, w, 5 * S);
    ctx.fillRect(x - w / 2, y - hh, 4 * S, hh); ctx.fillRect(x + w / 2 - 4 * S, y - hh, 4 * S, hh);
    ctx.fillRect(x - 2 * S, y - hh, 4 * S, hh * 0.4);
    ctx.save(); ctx.strokeStyle = c('#3b2a1c'); ctx.lineWidth = 3 * S;
    ctx.beginPath(); ctx.moveTo(x - w / 2, y - hh * 0.55); ctx.lineTo(x - w / 4, y - hh); ctx.moveTo(x + w / 2, y - hh * 0.55); ctx.lineTo(x + w / 4, y - hh); ctx.stroke();
    ctx.restore();
    // porte
    ctx.fillStyle = c('#2b1c12'); ctx.beginPath(); ctx.roundRect(x - w * 0.09, y - hh * 0.55, w * 0.18, hh * 0.55, [8 * S, 8 * S, 0, 0]); ctx.fill();
    // fenêtres
    const fl = 0.75 + Math.sin(T * 9 + h.seed) * 0.12 + Math.sin(T * 23 + h.seed) * 0.08;
    for (const sx of [-0.3, 0.3]) {
      const wx = x + sx * w - w * 0.08, wy = y - hh * 0.62, ww = w * 0.16, wh = hh * 0.24;
      if (h.win || h.fire || players.some((p) => p.dedans && p.maison === h)) {
        const col = h.fire ? `rgba(255,${120 + fl * 60 | 0},40,${0.95})` : `rgba(255,${190 + fl * 30 | 0},100,${0.35 + n * 0.6 * fl})`;
        ctx.fillStyle = col; ctx.fillRect(wx, wy, ww, wh);
        if (n > 0.3) { ctx.globalAlpha = n * 0.5 * fl; ctx.drawImage(sprites.glowO, wx - ww, wy - wh, ww * 3, wh * 3); ctx.globalAlpha = 1; }
      } else { ctx.fillStyle = c('#1d1510'); ctx.fillRect(wx, wy, ww, wh); }
      ctx.fillStyle = c('#3b2a1c'); ctx.fillRect(wx + ww / 2 - 1 * S, wy, 2 * S, wh); ctx.fillRect(wx, wy + wh / 2 - 1 * S, ww, 2 * S);
    }
    // toit de chaume (noirci s'il brûle)
    ctx.fillStyle = h.fire ? c('#2a1a12') : c(h.roofCol);
    ctx.beginPath(); ctx.moveTo(x - w / 2 - 12 * S, y - hh + 2 * S); ctx.lineTo(x, y - hh - h.roof); ctx.lineTo(x + w / 2 + 12 * S, y - hh + 2 * S); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = h.fire ? 'rgba(255,90,20,0.35)' : 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.2 * S;
    for (let i = 1; i < 6; i++) {
      const k = i / 6;
      ctx.beginPath(); ctx.moveTo(x - (w / 2 + 12 * S) * (1 - k), y - hh - h.roof * k); ctx.lineTo(x + (w / 2 + 12 * S) * (1 - k), y - hh - h.roof * k); ctx.stroke();
    }
    // cheminée
    ctx.fillStyle = c('#4d4440'); ctx.fillRect(x + w * 0.2, y - hh - h.roof * 0.75, 10 * S, h.roof * 0.45);
    if (!h.fire && Math.random() < 0.06) emit('smoke', x + w * 0.2 + 5 * S, y - hh - h.roof * 0.78, { vy: -18 * S, size: 10 * S, max: 4 });
    // la maison d'un loup démasqué est condamnée
    const o = data.find((p) => p.id === h.owner);
    if (o && o.inGame && !o.alive && estLoup(o.role)) drawPlanches(h, c);
    drawEnseigne(h, c);
    // lueur d'incendie
    if (h.fire) {
      const g = 0.55 + Math.sin(T * 7 + h.seed) * 0.15;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = g * h.fireAmt;
      ctx.drawImage(sprites.glowO, x - w * 1.3, y - hh - h.roof - w * 0.9, w * 2.6, w * 2.4);
      ctx.restore();
    }
  }

  /** La maison close de Bérangère : colombages roses, lanterne rouge, rideaux tirés et enseigne au cœur. */
  function drawBordel(b) {
    const n = nightT, x = b.x, y = b.y, w = b.w * 1.1, hh = b.h * 1.25, z = S * b.sc;
    const c = (hex) => shade(hex, -n * 0.55);
    const roof = b.roof * 0.9;
    // murs crépis rosés et colombages
    ctx.fillStyle = c('#a8746a'); ctx.fillRect(x - w / 2, y - hh, w, hh);
    ctx.fillStyle = c('#3b2a1c');
    ctx.fillRect(x - w / 2, y - hh, w, 4 * z); ctx.fillRect(x - w / 2, y - 5 * z, w, 5 * z);
    ctx.fillRect(x - w / 2, y - hh, 4 * z, hh); ctx.fillRect(x + w / 2 - 4 * z, y - hh, 4 * z, hh);
    ctx.fillRect(x - w / 2, y - hh * 0.5, w, 3 * z);
    ctx.save(); ctx.strokeStyle = c('#3b2a1c'); ctx.lineWidth = 3 * z;
    ctx.beginPath();
    for (const k of [-1, 1]) { ctx.moveTo(x + k * w / 2, y - hh * 0.5); ctx.lineTo(x + k * w * 0.18, y - hh); ctx.moveTo(x + k * w / 2, y); ctx.lineTo(x + k * w * 0.32, y - hh * 0.5); }
    ctx.stroke(); ctx.restore();
    // fenêtres rouges, rideaux à demi tirés ; Bérangère se tient à celle de l'étage
    const fl = 0.8 + Math.sin(T * 7 + b.seed) * 0.1 + Math.sin(T * 19) * 0.06;
    const fen = (wx, wy, ww, wh, dame) => {
      ctx.fillStyle = `rgba(255,${70 + fl * 40 | 0},${90 + fl * 30 | 0},${0.55 + n * 0.45})`; ctx.fillRect(wx, wy, ww, wh);
      if (dame) {
        // silhouette : chignon, épaules, et un balancement nonchalant
        const sx = wx + ww * 0.5 + Math.sin(T * 0.9 + b.seed) * ww * 0.12, sy = wy + wh;
        ctx.fillStyle = 'rgba(40,8,18,0.85)';
        ctx.beginPath(); ctx.ellipse(sx, sy, ww * 0.34, wh * 0.3, 0, Math.PI, 0); ctx.fill();
        ctx.beginPath(); ctx.arc(sx, sy - wh * 0.42, ww * 0.15, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(sx + ww * 0.1, sy - wh * 0.58, ww * 0.1, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.moveTo(sx - ww * 0.06, sy - wh * 0.3); ctx.lineTo(sx + ww * 0.06, sy - wh * 0.3); ctx.lineTo(sx + ww * 0.05, sy - wh * 0.15); ctx.lineTo(sx - ww * 0.05, sy - wh * 0.15); ctx.fill();
      }
      ctx.fillStyle = c('#8e1630');
      ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + ww * 0.32, wy); ctx.quadraticCurveTo(wx + ww * 0.1, wy + wh * 0.5, wx + ww * 0.2, wy + wh); ctx.lineTo(wx, wy + wh); ctx.fill();
      ctx.beginPath(); ctx.moveTo(wx + ww, wy); ctx.lineTo(wx + ww * 0.68, wy); ctx.quadraticCurveTo(wx + ww * 0.9, wy + wh * 0.5, wx + ww * 0.8, wy + wh); ctx.lineTo(wx + ww, wy + wh); ctx.fill();
      ctx.strokeStyle = c('#3b2a1c'); ctx.lineWidth = 2 * z; ctx.strokeRect(wx, wy, ww, wh);
      if (n > 0.3) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = n * 0.45 * fl; ctx.drawImage(sprites.glowR, wx - ww, wy - wh, ww * 3, wh * 3); ctx.restore(); }
    };
    const ww = w * 0.17, wh = hh * 0.2;
    fen(x - w * 0.3 - ww / 2, y - hh * 0.88, ww, wh, false);
    fen(x + w * 0.3 - ww * 0.55, y - hh * 0.9, ww * 1.1, wh * 1.1, true);
    // porte basse, tenture rouge
    const dw = w * 0.2, dh = hh * 0.42;
    ctx.fillStyle = c('#2b1c12'); ctx.beginPath(); ctx.roundRect(x - dw / 2, y - dh, dw, dh, [10 * z, 10 * z, 0, 0]); ctx.fill();
    ctx.fillStyle = c('#a0203a'); ctx.beginPath(); ctx.roundRect(x - dw / 2 + 3 * z, y - dh + 3 * z, dw - 6 * z, dh - 3 * z, [8 * z, 8 * z, 0, 0]); ctx.fill();
    ctx.strokeStyle = c('#6e1024'); ctx.lineWidth = 1.2 * z;
    for (let i = 1; i < 4; i++) { const px = x - dw / 2 + (dw * i) / 4; ctx.beginPath(); ctx.moveTo(px, y - dh + 6 * z); ctx.lineTo(px, y); ctx.stroke(); }
    // toit de tuiles rouges
    ctx.fillStyle = c('#8a3324');
    ctx.beginPath(); ctx.moveTo(x - w / 2 - 14 * z, y - hh + 2 * z); ctx.lineTo(x, y - hh - roof); ctx.lineTo(x + w / 2 + 14 * z, y - hh + 2 * z); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.2 * z;
    for (let i = 1; i < 6; i++) { const k = i / 6; ctx.beginPath(); ctx.moveTo(x - (w / 2 + 14 * z) * (1 - k), y - hh - roof * k); ctx.lineTo(x + (w / 2 + 14 * z) * (1 - k), y - hh - roof * k); ctx.stroke(); }
    // cheminée : des petits cœurs s'en échappent au lieu de la fumée
    const chx = x - w * 0.22, chy = y - hh - roof * 0.7;
    ctx.fillStyle = c('#4d4440'); ctx.fillRect(chx, chy, 10 * z, roof * 0.4);
    const cy0 = (T * 0.35 + b.seed) % 1;
    ctx.save(); ctx.globalAlpha = (1 - cy0) * 0.85; ctx.fillStyle = '#e0466a';
    coeur(chx + 5 * z + Math.sin(cy0 * 9) * 4 * z, chy - cy0 * 40 * z, (4 + cy0 * 3) * z); ctx.restore();
    // lanterne rouge qui se balance à côté de la porte
    const lx = x + dw / 2 + 12 * z, ly = y - dh - 4 * z, a = Math.sin(T * 1.6 + b.seed) * 0.12;
    ctx.strokeStyle = c('#2e2a28'); ctx.lineWidth = 2 * z;
    ctx.beginPath(); ctx.moveTo(x + dw / 2, ly - 8 * z); ctx.lineTo(lx + 4 * z, ly - 8 * z); ctx.stroke();
    ctx.save(); ctx.translate(lx, ly - 8 * z); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 6 * z); ctx.stroke();
    ctx.fillStyle = `rgba(255,${40 + fl * 40 | 0},50,1)`; ctx.beginPath(); ctx.roundRect(-5 * z, 6 * z, 10 * z, 13 * z, 3 * z); ctx.fill();
    ctx.fillStyle = '#2e2a28'; ctx.fillRect(-6 * z, 5 * z, 12 * z, 2 * z); ctx.fillRect(-6 * z, 18 * z, 12 * z, 2 * z);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 + n * 0.5 * fl;
    ctx.drawImage(sprites.glowR, -40 * z, -28 * z, 80 * z, 80 * z);
    ctx.restore();
    // enseigne pendue à une potence : « Chez Bérangère », un cœur, et ce qu'on y trouve
    const px = x - w / 2 - 2 * z, py = y - hh * 0.72;
    ctx.strokeStyle = c('#2e2a28'); ctx.lineWidth = 2.5 * z;
    ctx.beginPath(); ctx.moveTo(px + 6 * z, py); ctx.lineTo(px - 64 * z, py); ctx.stroke();
    const sw = 84 * z, sh = 46 * z, sx = px - 32 * z, sa = Math.sin(T * 1.1 + b.seed) * 0.05;
    ctx.save(); ctx.translate(sx, py); ctx.rotate(sa);
    ctx.lineWidth = 1.2 * z; ctx.beginPath(); ctx.moveTo(-sw * 0.35, 0); ctx.lineTo(-sw * 0.35, 6 * z); ctx.moveTo(sw * 0.35, 0); ctx.lineTo(sw * 0.35, 6 * z); ctx.stroke();
    ctx.fillStyle = c('#6e1a2a'); ctx.beginPath(); ctx.roundRect(-sw / 2, 6 * z, sw, sh, 5 * z); ctx.fill();
    ctx.strokeStyle = c('#d9a441'); ctx.lineWidth = 1.6 * z; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const lum = 0.95 - n * 0.15;
    ctx.fillStyle = `rgba(255,${120 + fl * 40 | 0},150,${lum})`; coeur(0, 6 * z + sh * 0.2, 5 * z);
    ctx.fillStyle = `rgba(255,225,190,${lum})`;
    ctx.font = `italic bold ${Math.max(7, 12 * z)}px Georgia, serif`; ctx.fillText('Chez Bérangère', 0, 6 * z + sh * 0.5, sw * 0.92);
    ctx.font = `${Math.max(6, 8 * z)}px Georgia, serif`; ctx.fillStyle = `rgba(240,190,170,${lum})`;
    ctx.fillText('~ Maison close ~', 0, 6 * z + sh * 0.8, sw * 0.92);
    ctx.restore();
  }

  /** Un petit cœur centré en (x, y). */
  function coeur(x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y + r);
    ctx.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.8, y - r * 1.4, x, y - r * 0.5);
    ctx.bezierCurveTo(x + r * 0.8, y - r * 1.4, x + r * 1.6, y - r * 0.2, x, y + r);
    ctx.fill();
  }

  /** Le puits au milieu de la place. */
  function drawPuits() {
    const fc = fireCenter(), n = nightT;
    const c = (hex, f = 0) => shade(hex, f - n * 0.45);
    ctx.save(); ctx.translate(fc.x, fc.y); ctx.scale(S, S);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(4, 4, 48, 15, 0, 0, 7); ctx.fill();
    // margelle : cylindre de pierres
    ctx.fillStyle = c('#77716a'); ctx.beginPath(); ctx.ellipse(0, 0, 40, 14, 0, 0, Math.PI); ctx.lineTo(-40, -28); ctx.ellipse(0, -28, 40, 14, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill();
    for (let r = 0; r < 3; r++) {
      for (let i = 0; i < 7; i++) {
        const a0 = Math.PI * ((i + (r % 2) * 0.5) / 7), a1 = a0 + Math.PI / 7 - 0.05;
        if (a1 > Math.PI) continue;
        const y0 = -28 + r * 9.5;
        ctx.fillStyle = c(['#8a847b', '#7d776f', '#948d82'][(i + r) % 3]);
        ctx.beginPath(); ctx.ellipse(0, y0 + 1, 40, 14, 0, a0, a1); ctx.ellipse(0, y0 + 9, 40, 14, 0, a1, a0, true); ctx.fill();
      }
    }
    // rebord et eau sombre
    ctx.fillStyle = c('#a39b8e'); ctx.beginPath(); ctx.ellipse(0, -28, 41, 14.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#0f1a22'; ctx.beginPath(); ctx.ellipse(0, -28, 32, 10, 0, 0, 7); ctx.fill();
    ctx.fillStyle = `rgba(160,190,220,${0.15 + Math.sin(T * 1.5) * 0.05})`; ctx.beginPath(); ctx.ellipse(-6 + Math.sin(T) * 3, -27, 12, 3, 0, 0, 7); ctx.fill();
    // montants, toit et treuil
    ctx.fillStyle = c('#5a3a1f');
    ctx.fillRect(-36, -92, 6, 66); ctx.fillRect(30, -92, 6, 66);
    ctx.fillStyle = c('#6e4a2a'); ctx.fillRect(-36, -70, 72, 4);
    ctx.fillStyle = c('#3a2a1c'); ctx.beginPath(); ctx.arc(0, -68, 4, 0, 7); ctx.fill();
    ctx.strokeStyle = c('#c8b48a'); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, -66); ctx.lineTo(0, -48); ctx.stroke();
    // seau
    ctx.fillStyle = c('#6b4a2b'); ctx.beginPath(); ctx.moveTo(-7, -48); ctx.lineTo(7, -48); ctx.lineTo(5.5, -36); ctx.lineTo(-5.5, -36); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c('#3d3d42'); ctx.fillRect(-7, -46, 14, 1.6); ctx.fillRect(-6, -39, 12, 1.6);
    // toit de tuiles
    ctx.fillStyle = c('#7a3a26');
    ctx.beginPath(); ctx.moveTo(-50, -86); ctx.lineTo(0, -116); ctx.lineTo(50, -86); ctx.lineTo(44, -82); ctx.lineTo(0, -108); ctx.lineTo(-44, -82); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c('#8e4a30'); ctx.beginPath(); ctx.moveTo(-44, -88); ctx.lineTo(0, -114); ctx.lineTo(44, -88); ctx.lineTo(0, -104); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c('#5a2618'); ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) { const k = i / 4; ctx.beginPath(); ctx.moveTo(-44 * (1 - k), -88 - 26 * k); ctx.lineTo(44 * (1 - k), -88 - 26 * k); ctx.stroke(); }
    ctx.restore();
  }

  function drawBrasero(b) {
    const z = b.sc, n = nightT;
    ctx.save(); ctx.translate(b.x, b.y); ctx.scale(z, z);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 2, 16, 5, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = shade('#2e2a28', -n * 0.2); ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-11, 2); ctx.lineTo(-3, -36); ctx.moveTo(11, 2); ctx.lineTo(3, -36); ctx.moveTo(0, 3); ctx.lineTo(0, -36); ctx.stroke();
    ctx.fillStyle = '#3a3532'; ctx.beginPath(); ctx.moveTo(-15, -44); ctx.lineTo(15, -44); ctx.lineTo(9, -34); ctx.lineTo(-9, -34); ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(255,${120 + Math.sin(T * 9 + b.x) * 40 | 0},30,0.95)`; ctx.beginPath(); ctx.ellipse(0, -44, 13, 3, 0, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 + n * 0.35;
    ctx.drawImage(sprites.glowO, -60, -100, 120, 110);
    ctx.restore();
  }

  /** Étal de marché, toile rayée, tonneaux et caisses. */
  function drawEtal(e) {
    const z = e.sc, n = nightT;
    const c = (hex) => shade(hex, -n * 0.5);
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(z * e.cote, z);
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(0, 3, 62, 9, 0, 0, 7); ctx.fill();
    ctx.fillStyle = c('#5a3a1f'); ctx.fillRect(-46, -62, 4, 62); ctx.fillRect(42, -62, 4, 62);
    // comptoir et marchandises
    ctx.fillStyle = c('#7a5530'); ctx.fillRect(-48, -26, 96, 22);
    ctx.fillStyle = c('#5e3e22'); ctx.fillRect(-48, -28, 96, 4);
    for (let i = 0; i < 6; i++) { ctx.fillStyle = c(['#c0392b', '#e1a32a', '#6a9a3a', '#c0392b', '#d35400', '#8e5a2a'][i]); ctx.beginPath(); ctx.arc(-36 + i * 14, -32, 5, 0, 7); ctx.fill(); }
    // toile rayée
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = c(i % 2 ? '#efe4cf' : e.toile);
      ctx.beginPath(); ctx.moveTo(-54 + i * 13.5, -62); ctx.lineTo(-40 + i * 10, -84); ctx.lineTo(-30 + i * 10, -84); ctx.lineTo(-40.5 + (i + 1) * 13.5, -62); ctx.closePath(); ctx.fill();
    }
    for (let i = 0; i < 8; i++) { ctx.fillStyle = c(i % 2 ? '#efe4cf' : e.toile); ctx.beginPath(); ctx.arc(-47 + i * 13.5, -62, 6.75, 0, Math.PI); ctx.fill(); }
    // tonneau et caisse
    ctx.fillStyle = c('#6b4423'); ctx.beginPath(); ctx.roundRect(54, -24, 20, 26, 6); ctx.fill();
    ctx.fillStyle = c('#3d3d42'); ctx.fillRect(54, -18, 20, 2); ctx.fillRect(54, -6, 20, 2);
    ctx.fillStyle = c('#8a6a42'); ctx.fillRect(-74, -16, 20, 18); ctx.strokeStyle = c('#5a4026'); ctx.lineWidth = 1.5; ctx.strokeRect(-74, -16, 20, 18);
    ctx.restore();
  }

  // ---------------------------------------------------------------- personnages

  function layout() {
    const fc = fireCenter();
    const shown = data.filter((p) => !p.spectator);
    const n = shown.length;
    const span = Math.max(300 * S, focusR - focusL);
    let rx = Math.min(span * 0.42, 140 * S + n * 32 * S);
    const ry = Math.max(Math.min(rx * 0.55, H * 0.21), 150 * S);
    // assez de place pour que le joueur de devant ne soit pas dans les flammes
    if (rx < ry * 1.3) rx = ry * 1.3;
    geo = { fc, rx, ry, k: n > 14 ? 0.85 : 1 };
    slots = shown.map((p, i) => {
      const a = Math.PI / 2 + (i / Math.max(1, n)) * Math.PI * 2 + (n % 2 ? 0 : Math.PI / n);
      return { i, a, x: fc.x + Math.cos(a) * rx, y: fc.y + Math.sin(a) * ry, owner: p };
    });
    players = shown.map((p, i) => {
      const sl = slots[i];
      const c = cur.get(p.id);
      const q = { ...p, a: sl.a, home: sl, x: c ? c.x : sl.x, y: c ? c.y : sl.y, seed: (p.id * 2.37) % 7 };
      q.sc = echelle(q.y);
      return q;
    });
    choisirMaisons();
  }

  /** Planches clouées en croix sur la porte et les fenêtres. */
  function drawPlanches(h, c) {
    const { x, y, w } = h, hh = h.h, ep = Math.max(2, 5 * S * h.sc);
    const croix = (cx, cy, lw, lh) => {
      ctx.save(); ctx.translate(cx, cy);
      for (const s of [1, -1]) {
        ctx.save(); ctx.rotate(s * Math.atan2(lh, lw));
        const L = Math.hypot(lw, lh) * 0.55;
        ctx.fillStyle = c('#6b5236'); ctx.fillRect(-L, -ep / 2, L * 2, ep);
        ctx.fillStyle = c('#2a2018'); ctx.fillRect(-L * 0.8, -1, 2, 2); ctx.fillRect(L * 0.8 - 2, -1, 2, 2);
        ctx.restore();
      }
      ctx.restore();
    };
    croix(x, y - hh * 0.28, w * 0.2, hh * 0.55);
    for (const sx of [-0.3, 0.3]) croix(x + sx * w, y - hh * 0.5, w * 0.18, hh * 0.26);
  }

  /** Une ombre qui file devant une maison : ce que le guetteur a aperçu. */
  function drawOmbre(o) {
    const k = (T - o.t0) / 3.2;
    if (k > 1) return;
    const h = o.h, sc = S * Math.max(0.5, h.sc);
    const x = h.x + o.dir * (k * 2 - 1) * h.w * 0.9, y = h.y + 6 * sc;
    ctx.save(); ctx.translate(x, y); ctx.scale(sc * (o.dir < 0 ? -1 : 1), sc);
    ctx.globalAlpha = Math.sin(k * Math.PI) * 0.85;
    ctx.fillStyle = 'rgba(4,4,10,1)';
    // une silhouette encapuchonnée, voûtée, qui presse le pas
    const pas = Math.sin(T * 14) * 3;
    ctx.beginPath(); ctx.ellipse(0, 0, 14, 3, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-12, 0); ctx.quadraticCurveTo(-14, -30, -2, -48); ctx.quadraticCurveTo(10, -46, 12, -30); ctx.lineTo(14 + pas, 0); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(6, -50, 8, 9, 0.4, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,60,30,0.9)'; ctx.fillRect(9, -52, 2, 1.5); ctx.fillRect(12, -51, 2, 1.5);
    ctx.restore();
  }

  /** Jusqu'où porte un chuchotement (même calcul que le serveur). */
  function drawPortee() {
    if (!portee || !movable || !geo) return;
    const moi = players.find((p) => p.id === meId);
    if (!moi || !moi.alive) return;
    const R = 0.42, rx = geo.rx * R, ry = (geo.ry * R) / 1.3;
    ctx.save();
    ctx.setLineDash([6 * S, 6 * S]); ctx.lineDashOffset = -T * 12;
    ctx.strokeStyle = 'rgba(200,170,255,0.55)'; ctx.lineWidth = 1.5 * S;
    ctx.fillStyle = 'rgba(160,130,230,0.08)';
    ctx.beginPath(); ctx.ellipse(moi.x, moi.y, rx, ry, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  /** L'enseigne au-dessus de la porte, avec le nom de l'habitant. */
  function drawEnseigne(h, c) {
    if (!h.name) return;
    const mienne = h.owner === meId;
    const fs = Math.max(8, 12 * S * h.sc);
    ctx.save();
    ctx.font = `bold ${fs}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const txt = (mienne ? '★ ' : '') + h.name;
    const tw = Math.min(ctx.measureText(txt).width, h.w * 0.9), pw = tw + fs * 0.9, ph = fs * 1.45;
    const ex = h.x, ey = h.y - h.h * 0.78;
    ctx.fillStyle = h.fire ? c('#2a1a12') : c(mienne ? '#8a6232' : '#6b4a2b');
    ctx.beginPath(); ctx.roundRect(ex - pw / 2, ey - ph / 2, pw, ph, 3 * S * h.sc); ctx.fill();
    ctx.strokeStyle = c(mienne ? '#e3bd62' : '#3b2a1c'); ctx.lineWidth = Math.max(1, 1.5 * S * h.sc); ctx.stroke();
    ctx.fillStyle = h.fire ? 'rgba(255,150,80,0.8)' : `rgba(255,230,180,${0.95 - nightT * 0.25})`;
    ctx.fillText(txt, ex, ey + fs * 0.05, h.w * 0.9);
    ctx.restore();
  }

  function echelle(y) {
    if (!geo) return S;
    const y0 = geo.fc.y - geo.ry, yR = H * (HOR + 0.135);
    if (y < y0) {
      // au-delà de la place, on rejoint l'échelle des maisons (un villageois à peine plus grand que sa porte)
      const rang = (yy) => 0.42 + ((yy - H * (HOR + 0.03)) / (H * 0.105)) * 0.38;
      if (y <= yR) return S * Math.max(0.12, 0.6 * rang(y));
      const k = (y - yR) / Math.max(1, y0 - yR);
      return S * (0.6 * 0.8 + k * (0.78 * geo.k - 0.48));
    }
    const depth = Math.max(0, Math.min(1.25, (y - (geo.fc.y - geo.ry)) / (2 * geo.ry)));
    return S * (0.78 + depth * 0.55) * geo.k;
  }

  /** Où le joueur veut être : position libre, rondin choisi, debout près du sien pendant le débat, ou assis. */
  function cible(p) {
    const { fc, rx, ry } = geo;
    // un mort repose devant sa maison (après être tombé là où il était)
    if (p.inGame && !p.alive) {
      const da = deathAnim.get(p.id), c = cur.get(p.id), m = maisonDe(p);
      if (m && !(c && da && T - da < 1.8)) return { x: m.x + m.w * 0.36, y: m.y + 10 * S * m.sc, assis: false };
      if (c) return { x: c.x, y: c.y, assis: false };
    }
    if (p.pos) return { x: fc.x + p.pos[0] * rx, y: fc.y + p.pos[1] * ry, assis: p.siege != null };
    const h = p.home;
    const enJeu = p.inGame && p.alive;
    const m = enJeu && NUIT_PHASES.has(phaseCour) && maisonDe(p);
    if (m) return { x: m.x, y: m.y + 1, assis: false, maison: m };
    if (phaseCour === 'debat' && enJeu) return { x: fc.x + (h.x - fc.x) * 0.8, y: fc.y + (h.y - fc.y) * 0.8, assis: false };
    return { x: h.x, y: h.y, assis: enJeu };
  }

  /** La maison d'un joueur : toujours la sienne, celle qui porte son nom. */
  function maisonDe(p) {
    return houses.find((h) => h.owner === p.id) || null;
  }

  // ---------------------------------------------------------------- clavier (débat)

  const CLES = { ArrowLeft: 'g', ArrowRight: 'd', ArrowUp: 'h', ArrowDown: 'b', KeyA: 'g', KeyD: 'd', KeyW: 'h', KeyS: 'b' };
  const touches = new Set();
  let clavierT = -9, envoiT = -9, envoiDu = false;

  /** Place mon villageois (coordonnées relatives au puits) sans attendre le serveur. */
  function placer(nx, ny, siege) {
    for (const q of [players.find((p) => p.id === meId), data.find((p) => p.id === meId)]) {
      if (q) { q.pos = [nx, ny]; q.siege = siege; }
    }
  }

  function envoyerPos() {
    const moi = players.find((p) => p.id === meId);
    envoiT = T; envoiDu = false;
    if (moi && moi.pos && onMove) onMove({ x: moi.pos[0], y: moi.pos[1], siege: moi.siege ?? null });
  }

  /** Flèches / WASD (ZQSD en AZERTY) : on marche, la position part au serveur par petites touches. */
  function pasClavier(dt) {
    const moi = players.find((p) => p.id === meId);
    if (!moi || !moi.alive) return;
    let vx = 0, vy = 0;
    if (touches.has('g')) vx -= 1;
    if (touches.has('d')) vx += 1;
    if (touches.has('h')) vy -= 1;
    if (touches.has('b')) vy += 1;
    if (vx || vy) {
      const { fc, rx, ry } = geo;
      let nx, ny;
      if (moi.pos) [nx, ny] = moi.pos;
      else { const c = cur.get(meId) || moi; nx = (c.x - fc.x) / rx; ny = (c.y - fc.y) / ry; }
      const pas = (140 * S * dt) / Math.hypot(vx, vy);
      nx += (vx * pas) / rx; ny += (vy * pas) / ry;
      const d = Math.hypot(nx, ny);
      if (d < 0.4) { const k = 0.4 / Math.max(d, 0.01); nx *= k; ny *= k; }
      nx = Math.max(-2, Math.min(2, nx)); ny = Math.max(-1.25, Math.min(1.35, ny));
      placer(nx, ny, null);
      clavierT = T; envoiDu = true;
    }
    if (envoiDu && T - envoiT > 0.12) envoyerPos();
  }

  /** Espace : on va s'asseoir sur le rondin libre le plus proche. */
  function asseoir() {
    const c = cur.get(meId);
    if (!c || !geo) return;
    let best = null, bd = Infinity;
    for (const sl of slots) {
      if (!rondinLibre(sl.i)) continue;
      const d = Math.hypot(c.x - sl.x, (c.y - sl.y) * 1.6);
      if (d < bd) { best = sl; bd = d; }
    }
    if (!best) return;
    const { fc, rx, ry } = geo;
    placer((best.x - fc.x) / rx, (best.y - fc.y) / ry, best.i);
    marque = { x: best.x, y: best.y, t: T };
    clavierT = T;
    envoyerPos();
  }

  function bouger(dt) {
    if (!geo) return;
    if (movable && onMove) pasClavier(dt);
    const v = 150 * S;
    for (const p of players) {
      const t = cible(p);
      let c = cur.get(p.id);
      if (!c || (p.inGame && !p.alive)) { c = { x: t.x, y: t.y }; cur.set(p.id, c); }
      const dx = t.x - c.x, dy = t.y - c.y, d = Math.hypot(dx, dy);
      if (d > 1) {
        // contourner le puits plutôt que de le traverser
        let wx = t.x, wy = t.y;
        const fc = geo.fc, R = 62 * S;
        const u = Math.max(0, Math.min(1, ((fc.x - c.x) * dx + (fc.y - c.y) * dy) / (d * d)));
        const px = c.x + dx * u - fc.x, py = (c.y + dy * u - fc.y) * 1.8;
        if (u > 0 && u < 1 && Math.hypot(px, py) < R) {
          const cote = (c.x + dx * u) >= fc.x ? 1 : -1;
          wx = fc.x + cote * R * 1.5; wy = fc.y;
        }
        const ex = wx - c.x, ey = wy - c.y, e = Math.hypot(ex, ey) || 1;
        const k = Math.min(1, (v * dt) / e);
        c.x += ex * k; c.y += ey * k;
        p.dir = ex < -0.5 ? -1 : ex > 0.5 ? 1 : p.dir;
      }
      p.moving = d > 1;
      p.assis = t.assis && !p.moving;
      p.maison = t.maison || null;
      // il s'efface en passant la porte, et réapparaît en sortant
      c.fondu = Math.min(1, t.maison ? Math.min(c.fondu ?? 1, d / (12 * S)) : (c.fondu ?? 1) + dt * 3);
      p.fondu = c.fondu;
      p.dedans = !!t.maison && d <= 1;
      p.x = c.x; p.y = c.y; p.sc = echelle(c.y);
    }
  }

  function rondinLibre(i) {
    const sl = slots[i];
    return sl && sl.owner.alive && sl.owner.inGame && !players.some((p) => p.id !== meId && p.alive && p.siege === i);
  }

  /** Panneau de bois planté à l'entrée : « Winton ». */
  function drawPanneau() {
    const { x, y, sc } = panneau;
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 2, 62, 7, 0, 0, 7); ctx.fill();
    // poteaux
    for (const px of [-44, 44]) {
      ctx.fillStyle = '#4a2f18'; ctx.beginPath(); ctx.roundRect(px - 4, -78, 8, 80, 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,160,0.12)'; ctx.fillRect(px - 4, -78, 2.5, 80);
      ctx.fillStyle = '#3a2412'; ctx.beginPath(); ctx.moveTo(px - 5, -78); ctx.lineTo(px, -85); ctx.lineTo(px + 5, -78); ctx.fill();
    }
    // planche, légèrement de travers
    ctx.save(); ctx.translate(0, -52); ctx.rotate(-0.03 + Math.sin(T * 0.7) * 0.004);
    ctx.fillStyle = '#7a5230'; ctx.beginPath(); ctx.roundRect(-60, -20, 120, 40, 5); ctx.fill();
    ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(40,20,8,0.35)'; ctx.lineWidth = 1;
    for (const yy of [-9, 4, 13]) { ctx.beginPath(); ctx.moveTo(-56, yy); ctx.bezierCurveTo(-20, yy - 2, 20, yy + 2, 56, yy); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(-30, 9, 4, 2, 0, 0, 7); ctx.stroke();
    // clous
    ctx.fillStyle = '#2a2a2a';
    for (const [cx, cy] of [[-52, -12], [52, -12], [-52, 12], [52, 12]]) { ctx.beginPath(); ctx.arc(cx, cy, 2, 0, 7); ctx.fill(); }
    // nom gravé
    ctx.font = 'bold 26px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,225,170,0.35)'; ctx.fillText('Winton', 1, 2);
    ctx.fillStyle = '#2a1608'; ctx.fillText('Winton', 0, 1);
    ctx.restore();
    // petite lanterne accrochée au poteau droit
    const fl = 0.85 + Math.sin(T * 11) * 0.08 + Math.sin(T * 5.3) * 0.06;
    const g = ctx.createRadialGradient(50, -70, 0, 50, -70, 30 * fl);
    g.addColorStop(0, `rgba(255,200,100,${0.35 * nightT + 0.1})`); g.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(50, -70, 30 * fl, 0, 7); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(48, -79); ctx.lineTo(54, -79); ctx.lineTo(54, -76); ctx.stroke();
    ctx.fillStyle = '#333'; ctx.fillRect(50, -76, 8, 2); ctx.fillRect(50, -64, 8, 2);
    ctx.fillStyle = `rgba(255,${200 + fl * 30 | 0},110,0.95)`; ctx.fillRect(51, -74, 6, 10);
    ctx.restore();
  }

  function drawRondin(sl) {
    const sc = echelle(sl.y);
    ctx.save(); ctx.translate(sl.x, sl.y + 3 * sc); ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 5, 28, 5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#5b3a1f'; ctx.beginPath(); ctx.roundRect(-26, -5, 52, 11, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(30,15,5,0.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-18, -1); ctx.lineTo(10, -2); ctx.moveTo(-8, 3); ctx.lineTo(18, 2); ctx.stroke();
    ctx.fillStyle = '#c29a63'; ctx.beginPath(); ctx.ellipse(26, 0.5, 3.2, 5.5, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#7a5530'; ctx.beginPath(); ctx.ellipse(26, 0.5, 1.6, 3, 0, 0, 7); ctx.stroke();
    ctx.restore();
  }

  function drawMarque() {
    if (!marque) return;
    const k = (T - marque.t) / 0.8;
    if (k > 1) { marque = null; return; }
    ctx.strokeStyle = `rgba(255,220,150,${1 - k})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(marque.x, marque.y, (8 + k * 16) * S, (3 + k * 6) * S, 0, 0, 7); ctx.stroke();
  }

  function drawTomb(p, k) {
    const { x, y, sc } = p;
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, 0, 18, 4, 0, 0, 7); ctx.fill();
    const rise = Math.min(1, k);
    ctx.translate(0, (1 - rise) * 30);
    ctx.beginPath(); ctx.rect(-30, -60, 60, 60); ctx.clip();
    ctx.fillStyle = shade('#8a8790', -nightT * 0.35);
    ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-16, -30); ctx.arc(0, -30, 16, Math.PI, 0); ctx.lineTo(16, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,15,25,0.8)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-1.5, -34, 3, 18); ctx.fillRect(-7, -29, 14, 3);
    ctx.fillStyle = '#3f6b35'; for (let i = -16; i < 16; i += 4) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 2, -5 - (i % 3)); ctx.lineTo(i + 4, 0); ctx.fill(); }
    ctx.restore();
    // fantôme
    ctx.save(); ctx.translate(x, y - 40 * sc + Math.sin(T * 1.5 + p.seed) * 4 * sc); ctx.scale(sc * 0.7, sc * 0.7);
    ctx.globalAlpha = 0.18 * Math.min(1, k);
    ctx.filter = 'grayscale(1) brightness(1.6)';
    drawAvatar(ctx, p.avatar, { t: T, seed: p.seed });
    ctx.restore();
  }

  function label(x, y, text, col = '#f4e6c8', bg = 'rgba(20,12,8,0.72)') {
    ctx.font = `600 ${Math.round(12 * Math.max(0.85, S))}px Georgia, serif`;
    const w = ctx.measureText(text).width + 12;
    ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 9, w, 18, 9); ctx.fill();
    ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + 0.5);
  }

  /** Joueur rentré chez lui : rien qu'une porte entrouverte, et son nom s'il peut être désigné. */
  function drawDedans(p) {
    const h = p.maison, dw = h.w * 0.18, dh = h.h * 0.55;
    const cible = targetable.has(p.id), sel = selected.has(p.id), hov = hover === p.id;
    if (cible || sel) {
      const pulse = 0.5 + Math.sin(T * 5) * 0.25;
      ctx.save();
      ctx.globalAlpha = sel ? 0.9 : hov ? 0.8 : pulse * 0.6;
      ctx.drawImage(sel ? sprites.glowR : sprites.glowW, h.x - h.w * 0.6, h.y - h.h * 1.3, h.w * 1.2, h.h * 1.6);
      ctx.restore();
    }
    // rai de lumière sous la porte
    ctx.fillStyle = `rgba(255,200,110,${0.25 + nightT * 0.5})`;
    ctx.fillRect(h.x - dw / 2, h.y - 2 * S * h.sc, dw, 1.6 * S * h.sc);
  }
  /** Noms au-dessus de tout, pour qu'aucune maison ne les cache. */
  function drawNomDedans(p) {
    if (!p.dedans || !p.alive || !p.maison) return;
    const h = p.maison, cible = targetable.has(p.id), sel = selected.has(p.id);
    if (!(cible || sel || p.id === meId)) return;
    const nm = (p.id === meId ? '★ ' : '') + p.name;
    label(h.x, h.y + 10 * S * Math.max(0.6, h.sc), nm, sel ? '#ff9a80' : p.id === meId ? '#ffd98a' : '#f4e6c8');
  }

  function drawPlayer(p) {
    if (p.dedans && p.alive) return drawDedans(p);
    const dead = !p.alive && p.inGame;
    const da = deathAnim.get(p.id);
    const k = da ? (T - da) / 1.6 : 2;
    if (dead && k >= 1) { drawTomb(p, k - 0.2); }
    else {
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(p.sc, p.sc);
      if (dead) { ctx.rotate(Math.min(1, k * 1.6) * 1.4); ctx.globalAlpha = 1 - k; }
      if (!p.connected) ctx.globalAlpha *= 0.45;
      if (p.fondu != null && p.fondu < 1) ctx.globalAlpha *= p.fondu;
      // halo des cibles possibles
      if (targetable.has(p.id) || selected.has(p.id)) {
        const sel = selected.has(p.id), hov = hover === p.id;
        const col = sel ? '255,80,60' : hov ? '255,220,140' : '255,200,120';
        const pulse = 0.5 + Math.sin(T * 5) * 0.25;
        ctx.strokeStyle = `rgba(${col},${sel ? 0.95 : hov ? 0.9 : pulse * 0.7})`; ctx.lineWidth = sel ? 3 : 2;
        ctx.beginPath(); ctx.ellipse(0, 0, 22, 7, 0, 0, 7); ctx.stroke();
        if (sel || hov) { ctx.globalAlpha *= 0.35; ctx.drawImage(sel ? sprites.glowR : sprites.glowW, -40, -90, 80, 100); ctx.globalAlpha = p.connected ? 1 : 0.45; }
      }
      const regard = p.moving ? (p.dir || 0) : Math.max(-1, Math.min(1, -(p.x - (geo ? geo.fc.x : p.x)) / 120));
      if (p.assis && !dead) ctx.translate(0, 8);
      drawAvatar(ctx, p.avatar, { t: T, seed: p.seed, parle: bubbles.has(p.id) && bubbles.get(p.id).until > T, regard, marche: p.moving ? 1 : 0 });
      ctx.restore();
      if (dead) deathAnim.set(p.id, da ?? T);
      if (dead && da && k < 1) drawTomb(p, k);
    }
    // étiquettes
    const top = p.y - 78 * p.sc;
    const nm = (p.id === meId ? '★ ' : '') + p.name + (p.connected ? '' : ' 💤');
    label(p.x, p.y + 14 * p.sc, nm, p.id === meId ? '#ffd98a' : dead ? '#b9b2a6' : '#f4e6c8');
    if (dead && p.epitaphe && k >= 1) {
      ctx.save(); ctx.globalAlpha = 0.85;
      label(p.x, p.y + 32 * p.sc, '✝ ' + p.epitaphe, '#d8cfc0', 'rgba(30,26,30,0.7)');
      ctx.restore();
    }
    let icons = '';
    if (p.captain) icons += '🎖';
    if (p.lover) icons += '💘';
    if (p.ready) icons += '✅';
    if (p.host && !p.inGame) icons += '👑';
    if (icons) { ctx.font = `${Math.round(16 * p.sc)}px serif`; ctx.textAlign = 'center'; ctx.fillText(icons, p.x, top - 6 * p.sc); }
    if (p.role && ROLES[p.role]) {
      const r = ROLES[p.role];
      const bx = p.x + 20 * p.sc, by = p.y - 58 * p.sc;
      ctx.fillStyle = r.couleur; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(bx, by, 10 * p.sc, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      ctx.strokeStyle = '#1a120c'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.font = `${Math.round(12 * p.sc)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(r.emoji, bx, by + 1);
    }
    const nv = votesCount.get(p.id);
    if (nv) {
      const bx = p.x - 22 * p.sc, by = p.y - 58 * p.sc;
      ctx.fillStyle = '#b8261b'; ctx.beginPath(); ctx.arc(bx, by, 10 * p.sc, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(12 * p.sc)}px Georgia`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(nv, bx, by + 1);
    }
  }

  function drawBubble(p) {
    if (p.dedans) return;
    const b = bubbles.get(p.id);
    if (!b || b.until < T) return;
    const a = Math.min(1, (b.until - T) * 2, (T - b.start) * 6);
    ctx.font = `${Math.round(13 * Math.max(0.85, S))}px Georgia, serif`;
    const words = b.text.split(' '); const lines = []; let cur = '';
    for (const w of words) { if (ctx.measureText(cur + ' ' + w).width > 170 * Math.max(0.85, S) && cur) { lines.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; }
    if (cur) lines.push(cur);
    const ls = lines.slice(0, 3); if (lines.length > 3) ls[2] += '…';
    const lh = 16 * Math.max(0.85, S);
    const w = Math.max(...ls.map((l) => ctx.measureText(l).width)) + 18, h = ls.length * lh + 10;
    const x = p.x, y = p.y - 92 * p.sc - h;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(252,244,226,0.95)';
    ctx.beginPath(); ctx.roundRect(x - w / 2, y, w, h, 10); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 6, y + h); ctx.lineTo(x, y + h + 8); ctx.lineTo(x + 6, y + h); ctx.fill();
    ctx.fillStyle = '#2a1a10'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ls.forEach((l, i) => ctx.fillText(l, x, y + 6 + i * lh));
    ctx.globalAlpha = 1;
  }

  function drawVoteLines() {
    const pos = new Map(players.map((p) => [p.id, p]));
    for (const [from, to, col] of voteLines) {
      const a = pos.get(from), b = pos.get(to);
      if (!a || !b) continue;
      const ax = a.x, ay = a.y - 40 * a.sc, bx = b.x, by = b.y - 45 * b.sc;
      const mx = (ax + bx) / 2, my = Math.min(ay, by) - 60 * S;
      ctx.strokeStyle = col; ctx.lineWidth = 2 * S; ctx.setLineDash([6 * S, 5 * S]); ctx.lineDashOffset = -T * 30;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, bx, by); ctx.stroke();
      ctx.setLineDash([]);
      const ang = Math.atan2(by - my, bx - mx);
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(bx, by);
      ctx.lineTo(bx - Math.cos(ang - 0.4) * 10 * S, by - Math.sin(ang - 0.4) * 10 * S);
      ctx.lineTo(bx - Math.cos(ang + 0.4) * 10 * S, by - Math.sin(ang + 0.4) * 10 * S); ctx.fill();
    }
  }

  // ---------------------------------------------------------------- lumière et ambiance

  function drawLighting() {
    const n = nightT;
    if (n < 0.02) return;
    const lw = lightCv.width, lh = lightCv.height, k = lw / W;
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, lw, lh);
    const dg = lctx.createLinearGradient(0, lh * 0.18, 0, lh * 0.42);
    dg.addColorStop(0, 'rgba(4,6,22,0)'); dg.addColorStop(1, `rgba(4,6,22,${0.52 * n})`);
    lctx.fillStyle = dg;
    lctx.fillRect(0, 0, lw, lh);
    lctx.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a = 1) => {
      lctx.globalAlpha = a;
      lctx.drawImage(sprites.hole, (x - r) * k, (y - r) * k, r * 2 * k, r * 2 * k);
    };
    const fc = fireCenter();
    const fl = 1 + Math.sin(T * 8) * 0.05 + Math.sin(T * 21) * 0.03;
    hole(fc.x, fc.y - 30 * S, Math.max(340 * S, (focusR - focusL) * 0.42), 0.55);
    for (const b of braseros) hole(b.x, b.y - 40 * b.sc, 230 * b.sc * fl, 0.85);
    for (const h of houses) {
      if (h.fire) hole(h.x, h.y - h.h, h.w * 1.6 * (0.9 + Math.sin(T * 6 + h.seed) * 0.08), 0.85 * h.fireAmt);
      else if (h.win) hole(h.x, h.y - h.h * 0.6, h.w * 0.6, 0.4);
    }
    if (mairie) hole(mairie.x, mairie.y - 90 * S, 130 * S, 0.5);
    if (bordel) hole(bordel.x, bordel.y - bordel.h * 0.7, bordel.w * 0.9, 0.6);
    if (panneau) hole(panneau.x + 30 * panneau.sc, panneau.y - 62 * panneau.sc, 120 * S, 0.65);
    for (const p of players) {
      if (p.alive && p.avatar && (['lanterne', 'torche', 'bougie', 'boule'].includes(p.avatar.accessoire) || ['feufollet'].includes(p.avatar.compagnon) || p.avatar.chapeau === 'aureole')) hole(p.x, p.y - 30 * p.sc, 90 * p.sc, 0.7);
    }
    lctx.globalAlpha = 1;
    ctx.drawImage(lightCv, 0, 0, W, H);
  }

  function drawMood() {
    const target = { loups: 1, voyante: 1, sorciere: 1, amoureux: 1, cupidon: 1 }[mood] ? 1 : 0;
    moodT += (target - moodT) * 0.04;
    const cols = { loups: '150,10,10', voyante: '110,60,200', sorciere: '30,150,70', amoureux: '220,60,130', cupidon: '220,60,130' };
    const col = cols[mood] || cols.loups;
    if (moodT > 0.01) {
      const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
      g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},${(0.35 + Math.sin(T * 2) * 0.08) * moodT})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    // vignette
    const v = ctx.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.35, W / 2, H * 0.55, Math.max(W, H) * 0.8);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${0.35 + nightT * 0.3})`);
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    if (flashCol && T - flashT < 1.2) {
      ctx.fillStyle = `rgba(${flashCol},${(1 - (T - flashT) / 1.2) * 0.45})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawFog() {
    const n = nightT;
    ctx.globalAlpha = 0.07 + n * 0.08;
    for (let i = 0; i < 6; i++) {
      const x = ((T * (6 + i * 3) * S + i * 330 * S) % (W + 600 * S)) - 300 * S;
      const y = H * (0.6 + (i % 3) * 0.09);
      ctx.drawImage(sprites.smoke, x - 300 * S, y - 60 * S, 600 * S, 120 * S);
    }
    ctx.globalAlpha = 1;
    if (n > 0.3) {
      for (const f of flies) {
        f.ph += 0.016; f.vx += rand(-20, 20) * 0.016; f.vy += rand(-20, 20) * 0.016;
        f.vx *= 0.98; f.vy *= 0.98; f.x += f.vx * 0.016 * S; f.y += f.vy * 0.016 * S;
        if (f.x < 0) f.x = W; if (f.x > W) f.x = 0; if (f.y < H * 0.5) f.vy += 5; if (f.y > H) f.vy -= 5;
        const a = (0.5 + Math.sin(f.ph * 3) * 0.5) * (n - 0.3);
        ctx.globalAlpha = a; ctx.drawImage(sprites.fly, f.x - 6 * S, f.y - 6 * S, 12 * S, 12 * S);
      }
      ctx.globalAlpha = 1;
    }
  }

  // ---------------------------------------------------------------- boucle

  function frame() {
    const now = performance.now() / 1000;
    const dt = Math.min(0.05, now - last); last = now; T += dt;
    nightT += (nightTarget - nightT) * Math.min(1, dt * 0.7);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    updateParticles(dt);
    drawSky();
    drawLandscape();
    ctx.save(); ctx.globalCompositeOperation = 'source-over'; drawParticles('smoke'); ctx.restore();
    const fc = fireCenter();
    bouger(Math.min(0.05, dt));
    drawPortee();
    ombres = ombres.filter((o) => T - o.t0 < 3.2);
    const enPartie = players.some((p) => p.inGame);
    const scene = [
      ...(enPartie ? slots.filter((sl) => sl.owner.alive).map((sl) => [sl.y + 0.5, () => drawRondin(sl)]) : []),
      ...houses.map((h) => [h.y, () => drawHouse(h)]),
      ...ombres.map((o) => [o.h.y + 1, () => drawOmbre(o)]),
      ...players.map((p) => [p.y, () => drawPlayer(p)]),
      [fc.y, drawPuits],
      ...(mairie ? [[mairie.y, drawMairie]] : []),
      ...(bordel ? [[bordel.y, () => drawBordel(bordel)]] : []),
      ...decor.map((d) => [d.y, () => drawDecor(d)]),
      ...braseros.map((b) => [b.y, () => drawBrasero(b)]),
      ...etals.map((e) => [e.y, () => drawEtal(e)]),
      ...(panneau ? [[panneau.y, drawPanneau]] : []),
    ];
    scene.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f());
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; drawParticles('ember'); ctx.restore();
    drawLighting();
    drawFog();
    // braises et flammes par-dessus l'obscurité pour qu'elles brillent
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; drawParticles('flame'); drawParticles('ember'); ctx.restore();
    drawVoteLines();
    drawMarque();
    players.forEach(drawNomDedans);
    players.forEach(drawBubble);
    drawMood();
    requestAnimationFrame(frame);
  }

  function pick(ev) {
    const r = cv.getBoundingClientRect();
    const x = ev.clientX - r.left, y = ev.clientY - r.top;
    let best = null;
    for (const p of [...players].sort((a, b) => b.y - a.y)) {
      if (p.dedans && p.maison) {
        const h = p.maison;
        if (x > h.x - h.w / 2 && x < h.x + h.w / 2 && y > h.y - h.h - h.roof && y < h.y + 14 * S) { best = p; break; }
        continue;
      }
      if (x > p.x - 22 * p.sc && x < p.x + 22 * p.sc && y > p.y - 80 * p.sc && y < p.y + 20 * p.sc) { best = p; break; }
    }
    return best;
  }

  // ---------------------------------------------------------------- API

  return {
    init(canvas) {
      cv = canvas; ctx = cv.getContext('2d');
      lightCv = document.createElement('canvas'); lctx = lightCv.getContext('2d');
      sprites = {
        flameW: sprite(32, [[0, 'rgba(255,250,210,1)'], [0.4, 'rgba(255,200,80,0.8)'], [1, 'rgba(255,120,20,0)']]),
        flameO: sprite(32, [[0, 'rgba(255,190,70,0.95)'], [0.5, 'rgba(255,110,20,0.6)'], [1, 'rgba(200,40,0,0)']]),
        flameR: sprite(32, [[0, 'rgba(230,80,20,0.8)'], [0.6, 'rgba(160,30,10,0.35)'], [1, 'rgba(80,10,0,0)']]),
        smoke: sprite(64, [[0, 'rgba(120,110,110,0.9)'], [0.6, 'rgba(90,85,90,0.4)'], [1, 'rgba(60,60,70,0)']]),
        glowO: sprite(64, [[0, 'rgba(255,160,60,0.9)'], [0.4, 'rgba(255,110,30,0.35)'], [1, 'rgba(255,80,0,0)']]),
        glowR: sprite(64, [[0, 'rgba(255,60,40,0.9)'], [1, 'rgba(255,0,0,0)']]),
        glowW: sprite(64, [[0, 'rgba(255,230,170,0.9)'], [1, 'rgba(255,200,120,0)']]),
        moonGlow: sprite(128, [[0, 'rgba(255,245,210,0.5)'], [0.3, 'rgba(200,210,255,0.15)'], [1, 'rgba(150,160,255,0)']]),
        sunGlow: sprite(128, [[0, 'rgba(255,240,180,0.8)'], [0.3, 'rgba(255,220,150,0.25)'], [1, 'rgba(255,200,120,0)']]),
        cloudN: sprite(64, [[0, 'rgba(70,60,90,0.9)'], [1, 'rgba(70,60,90,0)']]),
        cloudD: sprite(64, [[0, 'rgba(255,255,255,0.95)'], [1, 'rgba(255,255,255,0)']]),
        hole: sprite(64, [[0, 'rgba(0,0,0,1)'], [0.5, 'rgba(0,0,0,0.75)'], [1, 'rgba(0,0,0,0)']]),
        fly: sprite(8, [[0, 'rgba(230,255,140,1)'], [1, 'rgba(180,255,80,0)']]),
      };
      window.addEventListener('resize', resize);
      resize();
      cv.addEventListener('mousemove', (e) => {
        const p = pick(e);
        hover = p && targetable.has(p.id) ? p.id : null;
        cv.style.cursor = hover != null ? 'pointer' : 'default';
      });
      cv.addEventListener('click', (e) => {
        const p = pick(e);
        if (p && targetable.has(p.id) && onPick) onPick(p.id);
      });
      const ignore = (e) => {
        const t = e.target;
        return e.ctrlKey || e.altKey || e.metaKey || (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)));
      };
      window.addEventListener('keydown', (e) => {
        if (!movable || ignore(e)) return;
        const k = CLES[e.code];
        if (k) { touches.add(k); e.preventDefault(); }
        else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) asseoir(); }
      });
      window.addEventListener('keyup', (e) => { const k = CLES[e.code]; if (k) touches.delete(k); });
      window.addEventListener('blur', () => touches.clear());
      requestAnimationFrame(frame);
    },
    /** Zone libre de l'écran (hors panneaux) : la place s'y centre. */
    setFocus(l, r) { if (l !== focusL || r !== focusR) { focusL = l; focusR = r; buildHouses(); layout(); } },
    setPlayers(list, me) {
      meId = me;
      for (const p of list) {
        const was = prevAlive.get(p.id);
        if (was === true && p.alive === false && p.inGame) { deathAnim.set(p.id, T); Village.flash('180,0,0'); }
        if (p.alive || !p.inGame) deathAnim.delete(p.id);
        prevAlive.set(p.id, p.alive);
      }
      // pendant que je marche au clavier, ma position locale est en avance sur celle du serveur
      if (T - clavierT < 1.5) {
        const avant = data.find((p) => p.id === me), apres = list.find((p) => p.id === me);
        if (avant && apres && avant.pos) { apres.pos = avant.pos; apres.siege = avant.siege; }
      }
      data = list; layout();
    },
    setNight(n) { nightTarget = n ? 1 : 0; },
    setMood(m) { mood = m; },
    setTargets(ids, sel = []) { targetable = new Set(ids); selected = new Set(sel); },
    setVotes(lines, counts) { voteLines = lines; votesCount = counts; },
    bubble(id, text) { bubbles.set(id, { text, start: T, until: T + Math.min(8, 2.5 + text.length / 18) }); },
    flash(col) { flashCol = col; flashT = T; },
    /** La maison de chaque innocent mort brûle (liste vide = le village est intact). */
    setBurning(ids) {
      const feu = new Set(ids);
      for (const h of houses) {
        if (feu.has(h.owner) && !h.fire) { h.fire = true; h.fireAmt = 0.15; }
        else if (!feu.has(h.owner)) { h.fire = false; h.fireAmt = 0; }
      }
      brulees = feu;
    },
    onPick(cb) { onPick = cb; },
    onMove(cb) { onMove = cb; },
    setPhase(ph) { phaseCour = ph; },
    setMovable(on) { movable = on; if (!on) touches.clear(); },
    /** Montre (ou non) le cercle où mes chuchotements portent. */
    setPortee(on) { portee = on; },
    /** Une silhouette file devant la maison de ce joueur. */
    ombre(id) {
      const h = houses.find((m) => m.owner === id);
      if (h) ombres.push({ h, t0: T, dir: Math.random() < 0.5 ? -1 : 1 });
    },
    /** Déplacement demandé par un bouton : même chemin que le clavier. */
    aller(x, y, siege) { placer(x, y, siege); clavierT = T; envoyerPos(); },
    /** Mon propre rondin, pour y retourner d'un clic. */
    monRondin() {
      const sl = slots.find((s) => s.owner.id === meId);
      if (!sl || !geo) return null;
      return { x: (sl.x - geo.fc.x) / geo.rx, y: (sl.y - geo.fc.y) / geo.ry, siege: sl.i, libre: rondinLibre(sl.i) };
    },
  };
})();
