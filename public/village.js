'use strict';
/* La scène : Cendreval, un village en feu, la nuit. Tout est animé en continu :
   flammes, fumée, braises, étoiles, brume, lucioles, yeux des loups dans la forêt,
   et les joueurs assis autour du grand feu de camp. */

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
  let hover = null, onPick = null, meId = null;
  // conseil autour du feu : rondins, déplacements libres pendant le débat
  let geo = null, slots = [], phaseCour = 'lobby', movable = false, onMove = null, marque = null;
  const cur = new Map();
  let flashCol = null, flashT = 0;
  let houses = [], trees = [], stars = [], hills = [], hills2 = [], eyes = [], flies = [], clouds = [];
  const parts = [];
  let sprites = {};
  let lightCv, lctx, burning = 0;
  // Vue plongeante : l'horizon est haut, le feu au milieu de la place.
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

  /** Maisons en rangées vers l'horizon, de plus en plus petites, autour de la place (aucune en feu au départ). */
  function buildHouses() {
    const L = focusL, span = Math.max(400, (focusR || W) - focusL);
    const cx = L + span / 2, cy = H * FEU;
    const ryJ = Math.max(Math.min(span * 0.42 * 0.55, H * 0.21), 150 * S);
    const rx = Math.max(span * 0.42, ryJ * 1.3) + 40 * S, ry = ryJ + 30 * S;
    houses = [];
    const rangees = [[HOR + 0.03, 0.42], [HOR + 0.075, 0.6], [HOR + 0.135, 0.8]];
    let k = 0;
    for (const [fy, sc] of rangees) {
      const y0 = H * fy, pas = 340 * S * sc;
      const n = Math.floor(span / pas);
      for (let i = 0; i < n; i++) {
        const w = rand(95, 135) * S * sc;
        const x = L + (i + 0.5) * (span / n) + rand(-0.3, 0.3) * pas;
        const y = y0 + rand(-10, 10) * S * sc;
        // pas de maison sur la place (là où se tiennent les joueurs)
        const dy = (y - cy) / ry;
        if (Math.abs(dy) < 1 && Math.abs(x - cx) < rx * Math.sqrt(1 - dy * dy) + w * 0.6) continue;
        if (Math.random() < 0.25) continue;
        houses.push({
          x, y, w, h: w * rand(0.55, 0.7), roof: w * rand(0.45, 0.6), sc,
          wall: ['#6e5a45', '#7a6650', '#5d4c3b', '#857057'][k % 4], roofCol: ['#4a3826', '#5a4029', '#3f3022', '#6b4a2b'][(k * 3) % 4],
          fire: false, fireAmt: 0, seed: Math.random() * 10, win: Math.random() < 0.8,
        });
        k++;
      }
    }
    houses.sort((a, b) => a.y - b.y);
    const n = burning; burning = 0;
    for (let i = 0; i < n; i++) igniteOne(false);
  }

  /** Une maison de plus prend feu, du côté du village qui brûle le moins. */
  function igniteOne(anime) {
    const cx = (focusL + focusR) / 2;
    const calmes = houses.filter((h) => !h.fire);
    if (!calmes.length) return;
    const cote = (h) => (h.x < cx ? 'g' : 'd');
    const feux = { g: 0, d: 0 };
    houses.filter((h) => h.fire).forEach((h) => feux[cote(h)]++);
    let choix = feux.g === feux.d ? (Math.random() < 0.5 ? 'g' : 'd') : feux.g < feux.d ? 'g' : 'd';
    let pool = calmes.filter((h) => cote(h) === choix);
    if (!pool.length) pool = calmes;
    const h = pool[Math.floor(Math.random() * pool.length)];
    h.fire = true;
    burning++;
    if (!anime) { h.fireAmt = rand(0.75, 1); return; }
    h.fireAmt = 0.15;
    const grow = setInterval(() => { h.fireAmt = Math.min(1, h.fireAmt + 0.04); if (h.fireAmt >= 1) clearInterval(grow); }, 200);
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
    // grand feu de camp
    for (let i = 0; i < 4; i++) emit('flame', fc.x + rand(-26, 26) * S, fc.y - rand(0, 10) * S, { vy: rand(-110, -60) * S, size: rand(16, 30) * S, max: rand(0.45, 0.9) });
    if (Math.random() < 0.5) emit('ember', fc.x + rand(-20, 20) * S, fc.y - 20 * S, { vy: rand(-140, -60) * S, vx: rand(-30, 30) * S, size: rand(1.2, 2.6) * S, max: rand(1.5, 3.5) });
    if (Math.random() < 0.25) emit('smoke', fc.x + rand(-10, 10) * S, fc.y - 70 * S, { vy: rand(-40, -25) * S, size: rand(20, 30) * S, max: rand(3, 5) });
    // maisons en feu
    for (const h of houses) {
      if (!h.fire) continue;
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
    // sol
    const g = ctx.createLinearGradient(0, H * HOR, 0, H);
    g.addColorStop(0, rgb(mix([86, 110, 60], [20, 22, 24], n)));
    g.addColorStop(1, rgb(mix([110, 90, 55], [28, 20, 16], n)));
    ctx.fillStyle = g; ctx.fillRect(0, H * HOR, W, H * (1 - HOR));
    // place de terre battue autour du feu
    const fc = fireCenter();
    const pl = ctx.createRadialGradient(fc.x, fc.y, 0, fc.x, fc.y, Math.max(260 * S, (focusR - focusL) * 0.45));
    pl.addColorStop(0, rgb(mix([150, 120, 80], [70, 45, 30], n), 0.9)); pl.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.translate(fc.x, fc.y); ctx.scale(1, 0.55); ctx.translate(-fc.x, -fc.y);
    ctx.fillStyle = pl; ctx.beginPath(); ctx.arc(fc.x, fc.y, Math.max(260 * S, (focusR - focusL) * 0.45), 0, 7); ctx.fill();
    ctx.restore();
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
      if (h.win || h.fire) {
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
    // lueur d'incendie
    if (h.fire) {
      const g = 0.55 + Math.sin(T * 7 + h.seed) * 0.15;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = g * h.fireAmt;
      ctx.drawImage(sprites.glowO, x - w * 1.3, y - hh - h.roof - w * 0.9, w * 2.6, w * 2.4);
      ctx.restore();
    }
  }

  function drawBonfire() {
    const fc = fireCenter();
    // pierres
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const x = fc.x + Math.cos(a) * 42 * S, y = fc.y + Math.sin(a) * 22 * S;
      ctx.fillStyle = shade('#6a6670', -0.2 - nightT * 0.3 + (Math.sin(a) > 0 ? 0.1 : -0.2));
      ctx.beginPath(); ctx.ellipse(x, y, 10 * S, 6.5 * S, 0, 0, 7); ctx.fill();
    }
    // bûches
    ctx.fillStyle = '#3a2414';
    for (const r of [-0.5, 0.45, 0.05]) {
      ctx.save(); ctx.translate(fc.x, fc.y - 4 * S); ctx.rotate(r);
      ctx.beginPath(); ctx.roundRect(-34 * S, -5 * S, 68 * S, 10 * S, 5 * S); ctx.fill();
      ctx.fillStyle = '#ff7b2a'; ctx.globalAlpha = 0.5 + Math.sin(T * 6 + r * 9) * 0.3; ctx.fillRect(-20 * S, -2 * S, 40 * S, 3 * S); ctx.globalAlpha = 1;
      ctx.fillStyle = '#3a2414';
      ctx.restore();
    }
    const fl = 1 + Math.sin(T * 8) * 0.06 + Math.sin(T * 19) * 0.04;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5;
    ctx.drawImage(sprites.glowO, fc.x - 180 * S * fl, fc.y - 200 * S * fl, 360 * S * fl, 300 * S * fl);
    drawParticles('flame');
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
  }

  function echelle(y) {
    if (!geo) return S;
    const depth = Math.max(0, Math.min(1.25, (y - (geo.fc.y - geo.ry)) / (2 * geo.ry)));
    return S * (0.78 + depth * 0.55) * geo.k;
  }

  /** Où le joueur veut être : position libre, rondin choisi, debout près du sien pendant le débat, ou assis. */
  function cible(p) {
    const { fc, rx, ry } = geo;
    if (p.pos) return { x: fc.x + p.pos[0] * rx, y: fc.y + p.pos[1] * ry, assis: p.siege != null };
    const h = p.home;
    const enJeu = p.inGame && p.alive;
    if (phaseCour === 'debat' && enJeu) return { x: fc.x + (h.x - fc.x) * 0.8, y: fc.y + (h.y - fc.y) * 0.8, assis: false };
    return { x: h.x, y: h.y, assis: enJeu };
  }

  function bouger(dt) {
    if (!geo) return;
    const v = 150 * S;
    for (const p of players) {
      const t = cible(p);
      let c = cur.get(p.id);
      if (!c) { c = { x: t.x, y: t.y }; cur.set(p.id, c); }
      const dx = t.x - c.x, dy = t.y - c.y, d = Math.hypot(dx, dy);
      if (d > 1) {
        const k = Math.min(1, (v * dt) / d);
        c.x += dx * k; c.y += dy * k;
        p.dir = dx < -0.5 ? -1 : dx > 0.5 ? 1 : p.dir;
      }
      p.moving = d > 1;
      p.assis = t.assis && !p.moving;
      p.x = c.x; p.y = c.y; p.sc = echelle(c.y);
    }
  }

  function rondinLibre(i) {
    const sl = slots[i];
    return sl && sl.owner.alive && sl.owner.inGame && !players.some((p) => p.id !== meId && p.alive && p.siege === i);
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

  /** Clic sur le sol pendant le débat : on marche jusque-là (ou on s'assied sur le rondin visé). */
  function clicSol(e) {
    if (!movable || !geo || !onMove) return;
    const r = cv.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    const { fc, rx, ry } = geo;
    let best = null, bd = Infinity;
    for (const sl of slots) {
      const d = Math.hypot(x - sl.x, (y - sl.y) * 1.6);
      if (d < 34 * echelle(sl.y) && d < bd && rondinLibre(sl.i)) { best = sl; bd = d; }
    }
    let nx, ny, siege = null;
    if (best) { nx = (best.x - fc.x) / rx; ny = (best.y - fc.y) / ry; siege = best.i; }
    else {
      nx = (x - fc.x) / rx; ny = (y - fc.y) / ry;
      const d = Math.hypot(nx, ny);
      if (d < 0.4) { const k = 0.4 / Math.max(d, 0.01); nx *= k; ny *= k; }
      nx = Math.max(-2, Math.min(2, nx)); ny = Math.max(-1.25, Math.min(1.35, ny));
    }
    marque = { x: fc.x + nx * rx, y: fc.y + ny * ry, t: T };
    const moi = players.find((p) => p.id === meId);
    if (moi) { moi.pos = [nx, ny]; moi.siege = siege; const d = data.find((p) => p.id === meId); if (d) { d.pos = moi.pos; d.siege = siege; } }
    onMove({ x: nx, y: ny, siege });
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

  function drawPlayer(p) {
    const dead = !p.alive && p.inGame;
    const da = deathAnim.get(p.id);
    const k = da ? (T - da) / 1.6 : 2;
    if (dead && k >= 1) { drawTomb(p, k - 0.2); }
    else {
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(p.sc, p.sc);
      if (dead) { ctx.rotate(Math.min(1, k * 1.6) * 1.4); ctx.globalAlpha = 1 - k; }
      if (!p.connected) ctx.globalAlpha *= 0.45;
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
    hole(fc.x, fc.y - 30 * S, Math.max(340 * S, (focusR - focusL) * 0.42) * fl, 1);
    for (const h of houses) {
      if (h.fire) hole(h.x, h.y - h.h, h.w * 1.6 * (0.9 + Math.sin(T * 6 + h.seed) * 0.08), 0.85 * h.fireAmt);
      else if (h.win) hole(h.x, h.y - h.h * 0.6, h.w * 0.6, 0.4);
    }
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
    const enPartie = players.some((p) => p.inGame);
    const scene = [
      ...(enPartie ? slots.filter((sl) => sl.owner.alive).map((sl) => [sl.y + 0.5, () => drawRondin(sl)]) : []),
      ...houses.map((h) => [h.y, () => drawHouse(h)]),
      ...players.map((p) => [p.y, () => drawPlayer(p)]),
      [fc.y, drawBonfire],
    ];
    scene.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f());
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; drawParticles('ember'); ctx.restore();
    drawLighting();
    drawFog();
    // braises et flammes par-dessus l'obscurité pour qu'elles brillent
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; drawParticles('flame'); drawParticles('ember'); ctx.restore();
    drawVoteLines();
    drawMarque();
    players.forEach(drawBubble);
    drawMood();
    requestAnimationFrame(frame);
  }

  function pick(ev) {
    const r = cv.getBoundingClientRect();
    const x = ev.clientX - r.left, y = ev.clientY - r.top;
    let best = null;
    for (const p of [...players].sort((a, b) => b.y - a.y)) {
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
        cv.style.cursor = hover != null ? 'pointer' : movable ? 'crosshair' : 'default';
      });
      cv.addEventListener('click', (e) => {
        const p = pick(e);
        if (p && targetable.has(p.id) && onPick) onPick(p.id);
        else clicSol(e);
      });
      requestAnimationFrame(frame);
    },
    /** Zone libre de l'écran (hors panneaux) : le feu de camp s'y centre. */
    setFocus(l, r) { if (l !== focusL || r !== focusR) { focusL = l; focusR = r; buildHouses(); layout(); } },
    setPlayers(list, me) {
      meId = me;
      for (const p of list) {
        const was = prevAlive.get(p.id);
        if (was === true && p.alive === false && p.inGame) { deathAnim.set(p.id, T); Village.flash('180,0,0'); }
        if (p.alive || !p.inGame) deathAnim.delete(p.id);
        prevAlive.set(p.id, p.alive);
      }
      data = list; layout();
    },
    setNight(n) { nightTarget = n ? 1 : 0; },
    setMood(m) { mood = m; },
    setTargets(ids, sel = []) { targetable = new Set(ids); selected = new Set(sel); },
    setVotes(lines, counts) { voteLines = lines; votesCount = counts; },
    bubble(id, text) { bubbles.set(id, { text, start: T, until: T + Math.min(8, 2.5 + text.length / 18) }); },
    flash(col) { flashCol = col; flashT = T; },
    /** Autant de maisons en feu que d'innocents morts (0 = le village est intact). */
    setBurning(n) {
      if (n <= 0) { houses.forEach((h) => { h.fire = false; h.fireAmt = 0; }); burning = 0; return; }
      while (burning < n && houses.some((h) => !h.fire)) igniteOne(true);
    },
    onPick(cb) { onPick = cb; },
    onMove(cb) { onMove = cb; },
    setPhase(ph) { phaseCour = ph; },
    setMovable(on) { movable = on; },
    /** Mon propre rondin, pour y retourner d'un clic. */
    monRondin() {
      const sl = slots.find((s) => s.owner.id === meId);
      if (!sl || !geo) return null;
      return { x: (sl.x - geo.fc.x) / geo.rx, y: (sl.y - geo.fc.y) / geo.ry, siege: sl.i, libre: rondinLibre(sl.i) };
    },
  };
})();
